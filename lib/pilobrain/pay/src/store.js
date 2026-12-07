// Stockage des commandes. memoryStore = tests/dev ; upstashStore = production (Vercel + Upstash Redis).
export function memoryStore() {
  const m = new Map();
  const alive = (e) => e && (!e.exp || e.exp > Date.now());
  return {
    async get(k) { const e = m.get(k); return alive(e) ? structuredClone(e.v) : null; },
    async set(k, v) { m.set(k, { v: structuredClone(v) }); },
    async setNX(k, v, ttlSec) {
      if (alive(m.get(k))) return false;
      m.set(k, { v, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
      return true;
    },
    async del(k) { m.delete(k); },
  };
}

export function upstashStore({
  url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
  prefix = 'pay:',
  fetchImpl = fetch,
} = {}) {
  if (!url || !token) throw new Error('Upstash: URL/token manquants');
  async function cmd(args) {
    const r = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error('Upstash: ' + (j.error || r.status));
    return j.result;
  }
  return {
    async get(k) { const v = await cmd(['GET', prefix + k]); return v ? JSON.parse(v) : null; },
    async set(k, v) { await cmd(['SET', prefix + k, JSON.stringify(v)]); },
    async setNX(k, v, ttlSec) {
      const a = ['SET', prefix + k, JSON.stringify(v), 'NX'];
      if (ttlSec) a.push('EX', ttlSec);
      return (await cmd(a)) === 'OK';
    },
    async del(k) { await cmd(['DEL', prefix + k]); },
  };
}

// Stockage fichier JSON : pour un serveur classique (VPS, Docker avec volume, cPanel Node). UN SEUL processus.
// Écriture atomique (fichier temporaire puis renommage). Les verrous (TTL) restent en mémoire.
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function fileStore({ path = './data/store.json' } = {}) {
  let data = {};
  if (existsSync(path)) {
    try { data = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { throw new Error('fileStore: fichier illisible ' + path); }
  } else mkdirSync(dirname(path), { recursive: true });
  const locks = new Map();
  let chain = Promise.resolve();
  const persist = () => {
    chain = chain.then(() => { writeFileSync(path + '.tmp', JSON.stringify(data)); renameSync(path + '.tmp', path); });
    return chain;
  };
  return {
    async get(k) { return k in data ? structuredClone(data[k]) : null; },
    async set(k, v) { data[k] = structuredClone(v); await persist(); },
    async setNX(k, v, ttlSec) {
      if (ttlSec) {                                   // verrou temporaire : mémoire seulement
        const e = locks.get(k);
        if (e && e > Date.now()) return false;
        locks.set(k, Date.now() + ttlSec * 1000);
        return true;
      }
      if (k in data) return false;
      data[k] = structuredClone(v); await persist(); return true;
    },
    async del(k) { locks.delete(k); if (k in data) { delete data[k]; await persist(); } },
  };
}
