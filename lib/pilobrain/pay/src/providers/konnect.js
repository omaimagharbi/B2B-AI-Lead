// Konnect (Tunisie) : cartes bancaires, e-DINAR, wallet. Montants en millimes (TND uniquement).
import { PayError } from '../errors.js';

export function konnect({
  apiKey = process.env.KONNECT_API_KEY,
  walletId = process.env.KONNECT_WALLET_ID,
  sandbox = process.env.KONNECT_SANDBOX !== 'false',
  baseUrl,
  lifespanMin = 30,
  fetchImpl = fetch,
} = {}) {
  if (!apiKey || !walletId) throw new Error('Konnect: KONNECT_API_KEY et KONNECT_WALLET_ID requis');
  const base = baseUrl || (sandbox
    ? 'https://api.sandbox.konnect.network/api/v2'
    : 'https://api.konnect.network/api/v2');

  async function call(path, init = {}) {
    const res = await fetchImpl(base + path, {
      ...init,
      headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
    if (!res.ok) throw new PayError(`Konnect ${res.status}: ${text.slice(0, 200)}`, 502);
    return json;
  }

  return {
    name: 'konnect',
    currencies: ['TND'],

    async createCheckout(order, { successUrl, failUrl, webhookUrl, description }) {
      if (order.currency !== 'TND') throw new PayError('Konnect: seul le TND est supporté', 400);
      const c = order.customer || {};
      const j = await call('/payments/init-payment', {
        method: 'POST',
        body: JSON.stringify({
          receiverWalletId: walletId,
          token: 'TND',
          amount: Math.round(order.price * 1000), // millimes
          type: 'immediate',
          description,
          acceptedPaymentMethods: ['wallet', 'bank_card', 'e-DINAR'],
          lifespan: lifespanMin,
          checkoutForm: !c.email,
          addPaymentFeesToAmount: false,
          firstName: c.firstName,
          lastName: c.lastName,
          phoneNumber: c.phone,
          email: c.email,
          orderId: order.id,
          webhook: webhookUrl,
          silentWebhook: true,
          successUrl,
          failUrl,
        }),
      });
      if (!j.paymentRef || !j.payUrl) throw new PayError('Konnect: réponse invalide', 502);
      return { ref: j.paymentRef, url: j.payUrl };
    },

    // Ne jamais faire confiance au webhook : on relit le paiement chez Konnect avec la clé API.
    async verify(ref) {
      const j = await call('/payments/' + encodeURIComponent(ref));
      const p = j.payment || j;
      return {
        paid: String(p.status || '').toLowerCase() === 'completed',
        orderId: p.orderId,
        raw: p,
      };
    },

    // Konnect appelle : GET <webhook>?payment_ref=XXXX
    parseWebhook({ query = {}, body } = {}) {
      let b = body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
      return query.payment_ref || (b && b.payment_ref) || null;
    },
  };
}
