// Adaptateur HTTP générique (Vercel Functions, Express, http natif).
// Routes sous basePath : POST /create · GET /status/:id · GET|POST /webhook/:provider
import { PayError } from '../src/errors.js';

async function readRaw(req) {
  if (req.rawBody != null) return Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : String(req.rawBody);
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body); // déjà parsé : signature Stripe impossible
  const chunks = [];
  for await (const c of req) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * @param {ReturnType<import('../src/index.js').createPay>} pay
 * @param {{basePath?:string, getCustomer?:(req:any,body:any)=>Promise<{customer?:object,meta?:object}>}} opts
 *   getCustomer : à brancher sur TON authentification (renvoie l'utilisateur connecté + meta serveur, ex. {userId}, et optionnellement urls:{success,fail} choisies côté serveur, jamais fournies par le navigateur).
 */
export function nodeHandler(pay, { basePath = '/api/pay', getCustomer } = {}) {
  return async function handler(req, res) {
    const send = (status, body) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(body));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname.startsWith(basePath) ? url.pathname.slice(basePath.length) : url.pathname;
      const [action, arg] = path.split('/').filter(Boolean);

      if (action === 'create' && req.method === 'POST') {
        const raw = await readRaw(req);
        const body = raw ? JSON.parse(raw) : {};
        const ctx = getCustomer ? await getCustomer(req, body) : { customer: body.customer };
        const r = await pay.createOrder({
          planId: body.planId, provider: body.provider,
          customer: ctx?.customer || {}, meta: ctx?.meta || {}, urls: ctx?.urls,
        });
        return send(200, r);
      }
      if (action === 'status' && arg) return send(200, await pay.getStatus(arg));
      if (action === 'webhook' && arg) {
        const rawBody = req.method === 'POST' ? await readRaw(req) : '';
        const r = await pay.handleWebhook(arg, {
          method: req.method,
          query: Object.fromEntries(url.searchParams),
          headers: req.headers,
          rawBody,
          body: rawBody,
        });
        return send(200, { ok: true, ...r });
      }
      return send(404, { error: 'Route inconnue' });
    } catch (e) {
      const status = e instanceof PayError ? e.status : 500;
      if (status >= 500) console.error('[pilobrain-pay]', e);
      return send(status, { error: status >= 500 ? 'Erreur serveur' : e.message });
    }
  };
}
