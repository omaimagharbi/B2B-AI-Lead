// Prévenir N'IMPORTE QUELLE plateforme (PHP, Python, WordPress, Laravel, Django…) qu'un paiement est confirmé.
// Requête POST JSON signée (HMAC-SHA256). Le récepteur vérifie la signature puis active l'accès.
// Si le récepteur répond autre chose que 2xx, une erreur est levée : le paiement n'est pas marqué "payé" et le webhook sera rejoué.
import { createHmac, timingSafeEqual } from 'node:crypto';

export function sign(secret, timestamp, body) {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

export function signedWebhook({ url, secret, fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  if (!url || !secret) throw new Error('signedWebhook: url et secret requis');
  return async function onPaid(order) {
    const body = JSON.stringify({
      event: 'order.paid',
      order: {
        id: order.id, planId: order.planId, price: order.price, currency: order.currency,
        provider: order.provider, customer: order.customer, meta: order.meta, paidAt: order.paidAt,
      },
    });
    const t = Math.floor(Date.now() / 1000);
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pilo-Signature': `t=${t},v1=${sign(secret, t, body)}`, 'X-Pilo-Event': 'order.paid' },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Webhook plateforme refusé (${res.status})`);
  };
}

// Côté récepteur Node (les autres langages : voir integrations/).
export function verifySignature({ secret, header, rawBody, toleranceSec = 300 }) {
  const parts = Object.fromEntries(String(header || '').split(',').map((x) => x.split('=')));
  if (!parts.t || !parts.v1 || Math.abs(Date.now() / 1000 - Number(parts.t)) > toleranceSec) return false;
  const a = Buffer.from(sign(secret, parts.t, rawBody)), b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Enchaîne plusieurs actions (ex. finance puis notification). Dès qu'une échoue, tout est réessayé : chaque action doit être idempotente.
export const onPaidAll = (...fns) => async (order) => { for (const f of fns) await f(order); };
