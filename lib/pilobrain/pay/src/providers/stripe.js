// Stripe Checkout (EUR/USD, clients internationaux). Sans SDK, via fetch.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PayError } from '../errors.js';

const form = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null) p.append(k, String(v));
  return p;
};

export function stripe({
  secretKey = process.env.STRIPE_SECRET_KEY,
  webhookSecret = process.env.STRIPE_WEBHOOK_SECRET,
  fetchImpl = fetch,
  toleranceSec = 300,
} = {}) {
  if (!secretKey) throw new Error('Stripe: STRIPE_SECRET_KEY requis');
  const api = 'https://api.stripe.com/v1';

  async function call(path, init = {}) {
    const res = await fetchImpl(api + path, {
      ...init,
      headers: { Authorization: `Bearer ${secretKey}`, ...(init.headers || {}) },
    });
    const j = await res.json();
    if (!res.ok) throw new PayError(`Stripe ${res.status}: ${j.error?.message || ''}`, 502);
    return j;
  }

  return {
    name: 'stripe',
    currencies: ['EUR', 'USD'],

    async createCheckout(order, { successUrl, failUrl, description }) {
      const sep = successUrl.includes('?') ? '&' : '?';
      const j = await call('/checkout/sessions', {
        method: 'POST',
        body: form({
          mode: 'payment',
          'line_items[0][quantity]': 1,
          'line_items[0][price_data][currency]': order.currency.toLowerCase(),
          'line_items[0][price_data][unit_amount]': Math.round(order.price * 100),
          'line_items[0][price_data][product_data][name]': description,
          success_url: `${successUrl}${sep}session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: failUrl,
          client_reference_id: order.id,
          'metadata[orderId]': order.id,
          customer_email: order.customer?.email,
        }),
      });
      return { ref: j.id, url: j.url };
    },

    async verify(ref) {
      const s = await call('/checkout/sessions/' + encodeURIComponent(ref));
      return { paid: s.payment_status === 'paid', orderId: s.client_reference_id, raw: s };
    },

    // Vérifie la signature Stripe (rawBody indispensable : corps non modifié).
    parseWebhook({ headers = {}, rawBody = '' } = {}) {
      if (!webhookSecret) throw new PayError('Stripe: STRIPE_WEBHOOK_SECRET manquant', 500);
      const header = headers['stripe-signature'] || '';
      const parts = header.split(',').map((x) => x.split('='));
      const t = parts.find(([k]) => k === 't')?.[1];
      const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
      if (!t || !sigs.length) throw new PayError('Signature Stripe absente', 400);
      if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) throw new PayError('Signature expirée', 400);
      const raw = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
      const expected = Buffer.from(createHmac('sha256', webhookSecret).update(`${t}.${raw}`).digest('hex'));
      const ok = sigs.some((s) => {
        const b = Buffer.from(s);
        return b.length === expected.length && timingSafeEqual(b, expected);
      });
      if (!ok) throw new PayError('Signature Stripe invalide', 400);
      const ev = JSON.parse(raw);
      if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type)) {
        return ev.data?.object?.id || null;
      }
      return null;
    },
  };
}
