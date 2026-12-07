// pilobrain-finance : journal des flux (recettes / dépenses) multi-plateformes.
// Montants stockés en entiers (millimes pour le TND, centimes pour EUR/USD) : pas d'erreurs d'arrondi.
// Aucune suppression : une écriture erronée est ANNULÉE (traçable), jamais effacée.
import { randomBytes } from 'node:crypto';

export class FinanceError extends Error {
  constructor(message, status = 400) { super(message); this.name = 'FinanceError'; this.status = status; }
}

const DECIMALS = { TND: 3 };
const dec = (c) => DECIMALS[c] ?? 2;
export const toMinor = (a, c) => Math.round(Number(a) * 10 ** dec(c));
export const fromMinor = (m, c) => m / 10 ** dec(c);

export const DEFAULT_CATEGORIES = {
  income: ['ventes', 'formations', 'accompagnement', 'subventions', 'autres-recettes'],
  expense: ['hebergement-logiciels', 'marketing', 'salaires-prestataires', 'frais-paiement', 'remboursements', 'impots-taxes', 'autres-depenses'],
};

const monthOf = (d) => d.slice(0, 7);
export const WS_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.slice(0, 7).split('-').map(Number);
  const [ty, tm] = to.slice(0, 7).split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

/**
 * @param {object} cfg
 * @param {{get:Function,set:Function,setNX:Function,del:Function}} cfg.store  même interface que pilobrain-pay (memoryStore / upstashStore)
 * @param {string[]} cfg.platforms   ex. ['simulateur','pm-coach','site']
 */
export function createFinance({
  store,
  platforms = ['simulateur', 'pm-coach', 'site'],
  currencies = ['TND', 'EUR', 'USD'],
  categories = DEFAULT_CATEGORIES,
  feeRates = {},            // optionnel : { konnect: 0.018 } -> écrit automatiquement une dépense « frais-paiement »
  defaultWorkspace = 'pilobrain',   // espace du propriétaire ; chaque client a le sien (ex. 'incubateur-x')
  now = () => new Date(),
} = {}) {
  if (!store) throw new Error('createFinance: store requis');
  const today = () => now().toISOString().slice(0, 10);

  async function withLock(key, fn) {
    for (let i = 0; i < 40; i++) {
      if (await store.setNX('finlock:' + key, '1', 15)) {
        try { return await fn(); } finally { await store.del('finlock:' + key); }
      }
      await sleep(50);
    }
    throw new FinanceError('Journal occupé, réessayez', 503);
  }

  const mkey = (ws, month) => `fin:${ws}:${month}`;

  // Registre des espaces (clients). Toujours inclut l'espace par défaut.
  async function registerWorkspace(ws) {
    if (!WS_RE.test(ws)) throw new FinanceError('Espace invalide');
    const cur = (await store.get('finws')) || [];
    if (cur.includes(ws)) return ws;
    await withLock('ws-index', async () => {
      const list = (await store.get('finws')) || [];
      if (!list.includes(ws)) { list.push(ws); await store.set('finws', list); }
    });
    return ws;
  }
  async function listWorkspaces() {
    const l = (await store.get('finws')) || [];
    return [...new Set([defaultWorkspace, ...l])];
  }

  const present = (e) => ({ ...e, amountMinor: e.amount, amount: fromMinor(e.amount, e.currency) });

  function validate(i) {
    const type = i.type;
    if (!['income', 'expense'].includes(type)) throw new FinanceError('Type invalide');
    const currency = String(i.currency || '').toUpperCase();
    if (!currencies.includes(currency)) throw new FinanceError('Devise non gérée');
    const n = Number(i.amount);
    if (!Number.isFinite(n) || n <= 0) throw new FinanceError('Montant invalide');
    const amount = toMinor(n, currency);
    if (amount <= 0 || amount > 1e12) throw new FinanceError('Montant invalide');
    if (!categories[type].includes(i.category)) throw new FinanceError('Catégorie invalide');
    if (!platforms.includes(i.platform)) throw new FinanceError('Plateforme inconnue');
    const date = i.date || today();
    if (!isDate(date)) throw new FinanceError('Date invalide (AAAA-MM-JJ)');
    const label = String(i.label || '').trim().slice(0, 200);
    if (!label) throw new FinanceError('Libellé requis');
    const workspace = i.workspace || defaultWorkspace;
    if (!WS_RE.test(workspace)) throw new FinanceError('Espace invalide');
    return { type, currency, amount, category: i.category, platform: i.platform, date, label, workspace };
  }

  // Ajoute une écriture. `ref` rend l'ajout idempotent (ex. 'order:ord_123' : jamais comptée deux fois).
  async function addEntry(input, actor = 'system', source = 'manual') {
    const v = validate(input);
    const ref = input.ref ? String(input.ref).slice(0, 120) : null;
    const month = monthOf(v.date);
    const ws = v.workspace;
    const id = `fin_${month}_${randomBytes(6).toString('hex')}`;
    await registerWorkspace(ws);
    if (ref && !(await store.setNX(`finref:${ws}:${ref}`, { id, month }))) {
      const prev = await store.get(`finref:${ws}:${ref}`);
      const list = (await store.get(mkey(ws, prev.month))) || [];
      const found = list.find((e) => e.id === prev.id);
      return { duplicate: true, entry: found ? present(found) : null };
    }
    const entry = {
      id, ...v, ref, source, meta: input.meta || undefined,
      createdBy: actor, createdAt: now().toISOString(), voided: false,
    };
    try {
      await withLock(`${ws}:${month}`, async () => {
        const list = (await store.get(mkey(ws, month))) || [];
        list.push(entry);
        await store.set(mkey(ws, month), list);
      });
    } catch (e) { if (ref) await store.del(`finref:${ws}:${ref}`); throw e; }
    return { duplicate: false, entry: present(entry) };
  }

  async function voidEntry(id, actor, reason = '', ws = defaultWorkspace) {
    const m = /^fin_(\d{4}-\d{2})_/.exec(id || '');
    if (!m || !WS_RE.test(ws)) throw new FinanceError('Écriture introuvable', 404);
    return withLock(`${ws}:${m[1]}`, async () => {
      const list = (await store.get(mkey(ws, m[1]))) || [];
      const e = list.find((x) => x.id === id);
      if (!e) throw new FinanceError('Écriture introuvable', 404);
      if (e.voided) return present(e);
      e.voided = true; e.voidedBy = actor; e.voidedAt = now().toISOString();
      e.voidReason = String(reason).slice(0, 200);
      await store.set(mkey(ws, m[1]), list);
      return present(e);
    });
  }

  async function getEntry(id, ws = defaultWorkspace) {
    const m = /^fin_(\d{4}-\d{2})_/.exec(id || '');
    if (!m || !WS_RE.test(ws)) return null;
    const e = ((await store.get(mkey(ws, m[1]))) || []).find((x) => x.id === id);
    return e ? present(e) : null;
  }

  async function listEntries({ from, to, platforms: ps, type, category, includeVoided = false, workspaces: wss } = {}) {
    const spaces = wss && wss.length ? wss : [defaultWorkspace];
    if (!spaces.every((w) => WS_RE.test(w))) throw new FinanceError('Espace invalide');
    const end = to || today();
    const start = from || new Date(Date.UTC(+end.slice(0, 4), +end.slice(5, 7) - 12, 1)).toISOString().slice(0, 10);
    if (!isDate(start) || !isDate(end)) throw new FinanceError('Période invalide');
    const months = monthsBetween(start, end);
    if (months.length > 60) throw new FinanceError('Période trop longue (60 mois max)');
    let all = [];
    for (const w of spaces) for (const mo of months) all = all.concat((await store.get(mkey(w, mo))) || []);
    return all
      .filter((e) => e.date >= start && e.date <= end)
      .filter((e) => includeVoided || !e.voided)
      .filter((e) => !ps || ps.includes(e.platform))
      .filter((e) => !type || e.type === type)
      .filter((e) => !category || e.category === category)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt < b.createdAt ? 1 : -1))
      .map(present);
  }

  // Totaux par devise (jamais de mélange TND/EUR), puis par catégorie, plateforme et mois.
  async function summary(filters = {}) {
    const entries = await listEntries(filters);
    const out = {};
    const add = (o, k, type, amt) => { o[k] ??= { income: 0, expense: 0 }; o[k][type] += amt; };
    for (const e of entries) {
      const c = (out[e.currency] ??= { income: 0, expense: 0, net: 0, byCategory: {}, byPlatform: {}, byMonth: {}, byWorkspace: {} });
      c[e.type] += e.amountMinor;
      add(c.byCategory, e.category, e.type, e.amountMinor);
      add(c.byPlatform, e.platform, e.type, e.amountMinor);
      add(c.byWorkspace, e.workspace, e.type, e.amountMinor);
      add(c.byMonth, monthOf(e.date), e.type, e.amountMinor);
    }
    const conv = (o, cur) => Object.fromEntries(Object.entries(o).map(([k, v]) =>
      [k, { income: fromMinor(v.income, cur), expense: fromMinor(v.expense, cur), net: fromMinor(v.income - v.expense, cur) }]));
    for (const [cur, c] of Object.entries(out)) {
      c.net = fromMinor(c.income - c.expense, cur);
      c.income = fromMinor(c.income, cur); c.expense = fromMinor(c.expense, cur);
      c.byCategory = conv(c.byCategory, cur); c.byPlatform = conv(c.byPlatform, cur); c.byWorkspace = conv(c.byWorkspace, cur);
      c.byMonth = Object.fromEntries(Object.entries(conv(c.byMonth, cur)).sort());
    }
    return { count: entries.length, currencies: out };
  }

  // À appeler depuis onPaid de pilobrain-pay : enregistre la vente (+ frais si feeRates). Idempotent.
  async function recordOrder(order) {
    const platform = order.meta?.platform && platforms.includes(order.meta.platform) ? order.meta.platform : platforms[0];
    const date = (order.paidAt || now().toISOString()).slice(0, 10);
    const workspace = WS_RE.test(order.meta?.workspace || '') ? order.meta.workspace : defaultWorkspace;
    const base = { currency: order.currency, platform, date, workspace, meta: { orderId: order.id, provider: order.provider, planId: order.planId } };
    const sale = await addEntry({ ...base, type: 'income', amount: order.price, category: 'ventes', label: `Vente ${order.planId}`, ref: 'order:' + order.id }, 'system', 'payment');
    let fee = null;
    if (feeRates[order.provider]) {
      fee = await addEntry({ ...base, type: 'expense', amount: Math.max(order.price * feeRates[order.provider], 10 ** -dec(order.currency)), category: 'frais-paiement', label: `Frais ${order.provider} ${order.planId}`, ref: 'fee:' + order.id }, 'system', 'payment');
    }
    return { sale, fee };
  }

  async function recordRefund({ orderId, amount, currency, platform, date, reason = '' }, actor) {
    return addEntry({ type: 'expense', amount, currency, platform, date, category: 'remboursements', label: `Remboursement ${orderId} ${reason}`.trim(), ref: 'refund:' + orderId }, actor, 'manual');
  }

  const meta = () => ({ platforms, currencies, categories, defaultWorkspace });

  return { addEntry, voidEntry, getEntry, listEntries, summary, recordOrder, recordRefund, registerWorkspace, listWorkspaces, meta };
}

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;           // anti-injection de formules Excel
  return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

export function toCsv(entries) {
  const head = ['date', 'espace', 'type', 'plateforme', 'categorie', 'libelle', 'montant', 'devise', 'source', 'reference', 'annulee'];
  const rows = entries.map((e) => [e.date, e.workspace, e.type === 'income' ? 'recette' : 'depense', e.platform, e.category, e.label,
    e.amount.toFixed(dec(e.currency)), e.currency, e.source, e.ref || '', e.voided ? 'oui' : '']);
  return '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}
