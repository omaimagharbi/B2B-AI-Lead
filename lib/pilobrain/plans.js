// Catalogue des offres (PRIX FIXES COTE SERVEUR : le navigateur n'envoie que l'identifiant de l'offre).
//   spaces : secteurs ouverts au client apres paiement (null = on garde ses espaces actuels)
//   platform : plateforme du journal financier ('cabinet' | 'real-estate' | 'site' ...)
//   months : duree payee (l'echeance du client est prolongee d'autant)
// Une offre sans prix (price: null) n'est ni affichee ni vendable : renseignez le prix pour l'activer.
export const SPACE_CABINET = 'cabinet-formation'
export const SPACE_IMMO = 'immobilier'

export const PLANS = {
  // Offre actuelle de la plateforme (plan_tarifaire « 400dt_mois » deja utilise dans l'admin)
  '400dt_mois': { name: 'Abonnement PiloBrain - 1 mois', price: 400, currency: 'TND', months: 1, spaces: null, platform: 'cabinet' },

  // A activer en renseignant le prix :
  cabinet_mois: { name: 'PiloBrain Cabinet - 1 mois', price: null, currency: 'TND', months: 1, spaces: [SPACE_CABINET], platform: 'cabinet' },
  immo_mois: { name: 'PiloBrain Real Estate - 1 mois', price: null, currency: 'TND', months: 1, spaces: [SPACE_IMMO], platform: 'real-estate' },
  cabinet_immo_mois: { name: 'PiloBrain Cabinet + Real Estate - 1 mois', price: null, currency: 'TND', months: 1, spaces: [SPACE_CABINET, SPACE_IMMO], platform: 'cabinet' },
}

export const plansVendables = () => Object.entries(PLANS).filter(([, p]) => typeof p.price === 'number' && p.price > 0)
