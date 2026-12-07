// Adaptateur « Web standard » : (Request) => Response.
// Fonctionne sur Next.js (App Router), Cloudflare Workers (avec nodejs_compat), Deno, Bun, Netlify, Vercel Edge/Node.
import { nodeHandler } from './node.js';

export function webHandler(pay, opts = {}) {
  const handle = nodeHandler(pay, opts);
  return async function (request) {
    const hasBody = !['GET', 'HEAD'].includes(request.method);
    const rawBody = hasBody ? await request.text() : '';
    const req = { method: request.method, url: new URL(request.url).pathname + new URL(request.url).search, headers: Object.fromEntries(request.headers), rawBody, body: rawBody };
    let status = 200, out = '';
    const headers = new Headers();
    const res = {
      set statusCode(v) { status = v; }, get statusCode() { return status; },
      setHeader: (k, v) => headers.set(k, v),
      end: (s) => { out = s; },
    };
    await handle(req, res);
    return new Response(out, { status, headers });
  };
}
