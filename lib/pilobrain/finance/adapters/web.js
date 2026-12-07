// Adaptateur « Web standard » : (Request) => Response (Next.js App Router, Cloudflare Workers avec nodejs_compat, Deno, Bun, Netlify…).
import { financeHandler } from './node.js';

export function webFinanceHandler(fin, opts = {}) {
  const handle = financeHandler(fin, opts);
  return async function (request) {
    const hasBody = !['GET', 'HEAD'].includes(request.method);
    const rawBody = hasBody ? await request.text() : '';
    const u = new URL(request.url);
    const req = { method: request.method, url: u.pathname + u.search, headers: Object.fromEntries(request.headers), body: rawBody };
    let status = 200, out = '';
    const headers = new Headers();
    const res = { set statusCode(v) { status = v; }, get statusCode() { return status; }, setHeader: (k, v) => headers.set(k, v), end: (s) => { out = s; } };
    await handle(req, res);
    return new Response(out, { status, headers });
  };
}
