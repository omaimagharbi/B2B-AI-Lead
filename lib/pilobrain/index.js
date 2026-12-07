// Assemblage des modules pilobrain-pay et pilobrain-finance pour cette plateforme (Next.js + Supabase).
import { createPay, konnect, stripe } from './pay/src/index.js'
import { PayError } from './pay/src/errors.js'
import { createFinance } from './finance/src/index.js'
import { supabaseStore } from './supabase-store.js'
import { PLANS, plansVendables } from './plans.js'
import { clientConnecte } from './auth.js'
import { supabaseAdmin } from '@/lib/supabase-admin'

// Plateformes du journal : les produits PiloBrain (les 3 premiers existent deja dans les autres plateformes)
export const PLATEFORMES = ['simulateur', 'pm-coach', 'site', 'cabinet', 'real-estate']

let finCache
export function getFinance() {
  // feeRates : a renseigner (ex. { konnect: 0.018 }) une fois le taux confirme par Konnect
  finCache ??= createFinance({ store: supabaseStore({ prefix: 'finance:' }), platforms: PLATEFORMES, feeRates: {} })
  return finCache
}

// Ouvre l'acces du client apres paiement. Idempotent : la commande appliquee est memorisee DANS la meme mise a jour.
async function activerClient(order) {
  const clientId = order.meta?.clientId
  if (!clientId) return
  const plan = PLANS[order.planId]
  const { data: c, error } = await supabaseAdmin
    .from('clients')
    .select('id, verticals_autorises, date_echeance_paiement, derniere_commande_pay, verticals(slug)')
    .eq('id', clientId)
    .single()
  if (error || !c) throw new Error('Client introuvable pour la commande ' + order.id)
  if (c.derniere_commande_pay === order.id) return                       // deja applique

  const v = Array.isArray(c.verticals) ? c.verticals[0] : c.verticals
  const actuels = Array.isArray(c.verticals_autorises) && c.verticals_autorises.length ? c.verticals_autorises : v?.slug ? [v.slug] : []
  const echeance = c.date_echeance_paiement && new Date(c.date_echeance_paiement) > new Date() ? new Date(c.date_echeance_paiement) : new Date()
  echeance.setMonth(echeance.getMonth() + (plan?.months ?? 1))

  const maj = {
    acces_active: true,
    statut_abonnement: 'payant',
    statut_paiement: 'paye',
    plan_tarifaire: order.planId,
    montant_abonnement: order.price,
    devise_abonnement: order.currency,
    mode_paiement: order.provider,
    date_echeance_paiement: echeance.toISOString().slice(0, 10),
    derniere_commande_pay: order.id,
  }
  if (plan?.spaces) maj.verticals_autorises = [...new Set([...actuels, ...plan.spaces])]
  const { error: e2 } = await supabaseAdmin.from('clients').update(maj).eq('id', clientId)
  if (e2) throw new Error('Activation impossible : ' + e2.message)
}

// Appele UNE fois par paiement confirme. Finance d'abord (idempotente), activation en dernier (idempotente aussi).
async function onPaid(order) {
  await getFinance().recordOrder(order)
  await activerClient(order)
}

export function fournisseurs() {
  const p = {}
  if (process.env.KONNECT_API_KEY && process.env.KONNECT_WALLET_ID) p.konnect = konnect()
  if (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET) p.stripe = stripe()
  return p
}

export function getPay(origin) {
  const providers = fournisseurs()
  const base = (process.env.SITE_URL || origin).replace(/\/$/, '')
  const plans = Object.fromEntries(plansVendables().map(([id, p]) => [id, { name: p.name, price: p.price, currency: p.currency }]))
  const pay = createPay({
    plans,
    providers,
    urls: { success: `${base}/abonnement/resultat`, fail: `${base}/abonnement/echec`, webhookBase: `${base}/api/pay/webhook` },
    store: supabaseStore({ prefix: 'pay:' }),
    onPaid,
  })
  return { pay, providers }
}

// Le client qui paie est TOUJOURS celui de la session : jamais un identifiant envoye par le navigateur.
export async function getCustomer(req, body) {
  const cu = await clientConnecte(req.headers)
  if (!cu) throw new PayError('Connexion requise', 401)
  const plan = PLANS[body?.planId]
  return { customer: { email: cu.email }, meta: { clientId: cu.clientId, userId: cu.userId, platform: plan?.platform ?? 'cabinet' } }
}
