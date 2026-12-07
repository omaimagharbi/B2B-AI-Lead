// pilobrain-pay : cœur du module. Les prix viennent TOUJOURS du catalogue serveur, jamais du client.
import { randomBytes } from 'node:crypto';
import { memoryStore } from './store.js';
import { PayError } from './errors.js';

export { memoryStore, upstashStore, fileStore } from './store.js';
export { signedWebhook, verifySignature, onPaidAll } from './notify.js';
export { konnect } from './providers/konnect.js';
export { stripe } from './providers/stripe.js';
export { PayError } from './errors.js';

/**
 * @param {object} cfg
 * @param {Record<string,{name:string,price:number,currency:string,provider?:string}>} cfg.plans  prix en unité principale (ex. 49 = 49 TND)
 * @param {Record<string,object>} cfg.providers  ex. { konnect: konnect(), stripe: stripe() }
 * @param {{success:string,fail:string,webhookBase:string}} cfg.urls  webhookBase ex. https://site.com/api/pay/webhook
 * @param {(order:object)=>Promise<void>} cfg.onPaid  appelé UNE fois par commande payée : activer l'accès ici. Doit lever une erreur si l'activation échoue (le prestataire réessaiera).
 */
export function createPay({ plans, providers, urls, onPaid = async () => {}, store = memoryStore() }) {
  if (!plans || !providers || !urls) throw new Error('createPay: plans, providers et urls requis');

  const defaultProviderFor = (currency) =>
    Object.values(providers).find((p) => p.currencies.includes(currency))?.name;

  async function findOrder(idOrRef) {
    const direct = await store.get('order:' + idOrRef);
    if (direct) return direct;
    const id = await store.get('ref:' + idOrRef);
    return id ? store.get('order:' + id) : null;
  }

  async function createOrder({ planId, provider, customer = {}, meta = {}, urls: override }) {
    const u = { ...urls, ...(override || {}) };
    const plan = plans[planId];
    if (!plan) throw new PayError('Offre inconnue', 400);
    const providerName = provider || plan.provider || defaultProviderFor(plan.currency);
    const prov = providers[providerName];
    if (!prov) throw new PayError('Moyen de paiement indisponible', 400);
    if (!prov.currencies.includes(plan.currency)) throw new PayError(`${providerName} ne gère pas ${plan.currency}`, 400);

    const order = {
      id: 'ord_' + randomBytes(9).toString('hex'),
      planId,
      price: plan.price,
      currency: plan.currency,
      provider: providerName,
      status: 'pending',
      customer: {
        email: customer.email, firstName: customer.firstName,
        lastName: customer.lastName, phone: customer.phone,
      },
      meta,
      createdAt: new Date().toISOString(),
    };

    const checkout = await prov.createCheckout(order, {
      successUrl: u.success,
      failUrl: u.fail,
      webhookUrl: `${urls.webhookBase.replace(/\/$/, '')}/${providerName}`,
      description: plan.name,
    });
    order.ref = checkout.ref;
    await store.set('order:' + order.id, order);
    await store.set('ref:' + checkout.ref, order.id);
    return { orderId: order.id, url: checkout.url };
  }

  // Vérifie auprès du prestataire puis active l'accès une seule fois (idempotent, verrou anti-concurrence).
  async function settle(order) {
    if (order.status === 'paid') return order;
    const v = await providers[order.provider].verify(order.ref);
    if (!v.paid) return order;
    if (v.orderId && v.orderId !== order.id) throw new PayError('Commande incohérente', 409);

    if (!(await store.setNX('lock:' + order.id, '1', 60))) return (await store.get('order:' + order.id)) || order;
    try {
      const fresh = await store.get('order:' + order.id);
      if (fresh.status === 'paid') return fresh;
      fresh.paidAt = new Date().toISOString();
      await onPaid(fresh);               // si ça échoue : statut reste "pending", le webhook sera rejoué
      fresh.status = 'paid';
      await store.set('order:' + fresh.id, fresh);
      return fresh;
    } finally {
      await store.del('lock:' + order.id);
    }
  }

  async function handleWebhook(providerName, req) {
    const prov = providers[providerName];
    if (!prov) throw new PayError('Prestataire inconnu', 404);
    const ref = prov.parseWebhook(req);
    if (!ref) return { ignored: true };
    const order = await findOrder(ref);
    if (!order) return { ignored: true };
    const o = await settle(order);
    return { orderId: o.id, status: o.status };
  }

  // Pour la page de retour : accepte l'id de commande ou la référence du prestataire.
  async function getStatus(idOrRef) {
    const order = await findOrder(idOrRef);
    if (!order) throw new PayError('Commande introuvable', 404);
    let o = order;
    try { o = await settle(order); } catch { /* en cours de traitement */ }
    return { orderId: o.id, status: o.status, planId: o.planId };
  }

  return { createOrder, handleWebhook, getStatus, findOrder };
}
