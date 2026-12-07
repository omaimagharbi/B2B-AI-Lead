// Routes (sous basePath, défaut /api/finance) :
//  GET /meta · GET /summary · GET /entries · GET /export · POST /entries · POST /entries/:id/void · POST /workspaces
// authorize(req) est OBLIGATOIRE et renvoie :
//   { id, role: 'admin'|'accountant'|'viewer', platforms: '*' | [...], workspaces: '*' | ['incubateur-x', ...] } ou null.
// workspaces '*' = propriétaire PiloBrain (tous les espaces, vue consolidée 'all').
// Un client a UNIQUEMENT son/ses espaces : l'isolation est vérifiée ici, jamais côté navigateur.
import { FinanceError, WS_RE, toCsv } from '../src/index.js';

const WRITE = ['admin', 'accountant'];

export function financeHandler(fin, { authorize, basePath = '/api/finance' } = {}) {
  if (typeof authorize !== 'function') throw new Error('financeHandler: authorize(req) est obligatoire');
  const defaultWs = fin.meta().defaultWorkspace;

  return async function handler(req, res) {
    const send = (status, body, type = 'application/json; charset=utf-8', headers = {}) => {
      res.statusCode = status;
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'no-store');
      for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    try {
      const user = await authorize(req);
      if (!user || !['admin', 'accountant', 'viewer'].includes(user.role)) throw new FinanceError('Non autorisé', 401);
      const url = new URL(req.url, 'http://localhost');
      const parts = url.pathname.slice(url.pathname.startsWith(basePath) ? basePath.length : 0).split('/').filter(Boolean);
      const q = Object.fromEntries(url.searchParams);

      const platAllowed = user.platforms === '*' ? null : (Array.isArray(user.platforms) ? user.platforms : []);
      const wsAllowed = user.workspaces === '*' ? null : (Array.isArray(user.workspaces) ? user.workspaces : []);
      const isOwner = wsAllowed === null;
      const canSeePlat = (p) => !platAllowed || platAllowed.includes(p);
      const canSeeWs = (w) => isOwner || wsAllowed.includes(w);

      // Espace(s) ciblé(s) : 'all' réservé au propriétaire (lecture seule).
      const workspacesFor = async (requested, { write = false } = {}) => {
        if (requested === 'all') {
          if (!isOwner || write) throw new FinanceError('Espace non autorisé', 403);
          return fin.listWorkspaces();
        }
        if (requested) {
          if (!WS_RE.test(requested) || !canSeeWs(requested)) throw new FinanceError('Espace non autorisé', 403);
          return [requested];
        }
        if (isOwner) return [defaultWs];
        if (wsAllowed.length === 1) return [wsAllowed[0]];
        throw new FinanceError('Espace requis', 400);
      };
      const scopePlat = () => {
        if (q.platform) {
          if (!canSeePlat(q.platform)) throw new FinanceError('Plateforme non autorisée', 403);
          return [q.platform];
        }
        return platAllowed || undefined;
      };
      const filters = async () => ({
        from: q.from, to: q.to, platforms: scopePlat(), type: q.type, category: q.category,
        includeVoided: q.voided === '1', workspaces: await workspacesFor(q.workspace),
      });

      if (req.method === 'GET' && parts[0] === 'meta') {
        const m = fin.meta();
        const spaces = isOwner ? ['all', ...(await fin.listWorkspaces())] : wsAllowed;
        return send(200, { ...m, platforms: m.platforms.filter(canSeePlat), workspaces: spaces, role: user.role });
      }
      if (req.method === 'GET' && parts[0] === 'summary') return send(200, await fin.summary(await filters()));
      if (req.method === 'GET' && parts[0] === 'entries') return send(200, { entries: await fin.listEntries(await filters()) });
      if (req.method === 'GET' && parts[0] === 'export') {
        const csv = toCsv(await fin.listEntries(await filters()));
        return send(200, csv, 'text/csv; charset=utf-8', { 'Content-Disposition': 'attachment; filename="journal-financier.csv"' });
      }

      if (req.method === 'POST') {
        if (!WRITE.includes(user.role)) throw new FinanceError('Droits insuffisants', 403);
        let body = req.body;
        if (typeof body === 'string') body = JSON.parse(body || '{}');
        if (!body) { let raw = ''; for await (const c of req) raw += c; body = JSON.parse(raw || '{}'); }

        if (parts[0] === 'workspaces') {                        // créer l'espace d'un nouveau client : propriétaire seulement
          if (!isOwner || user.role !== 'admin') throw new FinanceError('Réservé au propriétaire', 403);
          return send(200, { workspace: await fin.registerWorkspace(String(body.id || '')) });
        }
        if (parts[0] === 'entries') {
          const [ws] = await workspacesFor(body.workspace, { write: true });
          if (parts[2] === 'void') {
            const found = await fin.getEntry(parts[1], ws);
            if (!found) throw new FinanceError('Écriture introuvable', 404);
            if (!canSeePlat(found.platform)) throw new FinanceError('Plateforme non autorisée', 403);
            if (found.source === 'payment' && !(user.role === 'admin' && isOwner)) throw new FinanceError('Seul le propriétaire peut annuler une vente en ligne', 403);
            return send(200, { entry: await fin.voidEntry(parts[1], user.id, body.reason, ws) });
          }
          if (!canSeePlat(body.platform)) throw new FinanceError('Plateforme non autorisée', 403);
          const { ref, meta, source, ...clean } = body;         // ref/source/meta réservés au système
          return send(200, await fin.addEntry({ ...clean, workspace: ws }, user.id, 'manual'));
        }
      }
      return send(404, { error: 'Route inconnue' });
    } catch (e) {
      const status = e instanceof FinanceError ? e.status : 500;
      if (status >= 500) console.error('[pilobrain-finance]', e);
      return send(status, { error: status >= 500 ? 'Erreur serveur' : e.message });
    }
  };
}
