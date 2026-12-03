// Adresse publique du site, selon l'espace. Sert aux liens envoyes par e-mail, aux retours de connexion (Meta, Google), aux paiements et au webhook WhatsApp.
//  - cabinet : NEXT_PUBLIC_CABINET_URL (sinon NEXT_PUBLIC_SITE_URL)
//  - immo    : NEXT_PUBLIC_IMMO_URL    (sinon NEXT_PUBLIC_SITE_URL)
//  - main    : NEXT_PUBLIC_SITE_URL    (le site principal, comme avant)
export type SiteSpace = 'main' | 'cabinet' | 'immo'

export function siteUrl(space: SiteSpace = 'main'): string {
  const main = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  const own = space === 'cabinet' ? process.env.NEXT_PUBLIC_CABINET_URL : space === 'immo' ? process.env.NEXT_PUBLIC_IMMO_URL : undefined
  return (own || main).replace(/\/+$/, '')
}
