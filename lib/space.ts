// Un lien (sous-domaine) par interface : cabinet.pilobrain.com ouvre le Cabinet, immo.pilobrain.com ouvre Real Estate.
// Code pur, sans dependance : utilise par le middleware (serveur), par le navigateur et par les tests.
//
// Comment le site reconnait un espace :
//  1. avec NEXT_PUBLIC_CABINET_URL / NEXT_PUBLIC_IMMO_URL : le nom de domaine de ces adresses (la methode recommandee, une seule source) ;
//  2. sinon, d'apres le premier mot du nom de domaine : cabinet / formation / training -> Cabinet ; immo / realestate / immobilier -> Real Estate.
// Le domaine racine (pilobrain.com) et les adresses de test Vercel ne sont jamais un espace : le site se comporte comme avant.

export type Space = 'cabinet' | 'immo'
export type SpaceEnv = { cabinetUrl?: string; immoUrl?: string }

const CABINET_LABELS = ['cabinet', 'formation', 'training']
const IMMO_LABELS = ['immo', 'realestate', 'real-estate', 'immobilier']

export const normHost = (h: string | null | undefined): string => (h || '').trim().toLowerCase().split(':')[0].replace(/\.$/, '')
const hostOfUrl = (u?: string): string => { try { return u ? normHost(new URL(u).host) : '' } catch { return '' } }
const originOf = (u?: string): string => { try { return u ? new URL(u).origin : '' } catch { return '' } }

export function spaceForHost(host: string | null | undefined, env: SpaceEnv): Space | null {
  const h = normHost(host)
  if (!h) return null
  if (h === hostOfUrl(env.cabinetUrl)) return 'cabinet'
  if (h === hostOfUrl(env.immoUrl)) return 'immo'
  const parts = h.split('.')
  if (parts.length < 3 && parts[parts.length - 1] !== 'localhost') return null // « pilobrain.com » : domaine racine, jamais un espace
  if (parts.length < 2) return null
  const first = parts[0]
  if (CABINET_LABELS.includes(first)) return 'cabinet'
  if (IMMO_LABELS.includes(first)) return 'immo'
  return null
}

export type Decision =
  | { type: 'next' }
  | { type: 'rewrite'; pathname: string }
  | { type: 'redirect'; url: string }

// Que faire d'une requete ?
//  - la racine « / » d'un espace affiche l'interface de cet espace (reecriture interne : l'adresse reste « immo.pilobrain.com/ ») ;
//  - une page de l'AUTRE espace est renvoyee vers l'adresse de cet autre espace (si elle est configuree) ;
//  - tout le reste (connexion, tableau de bord, pages de l'espace, API) passe sans changement.
export function routeDecision(req: { host: string | null | undefined; pathname: string; search?: string }, env: SpaceEnv): Decision {
  const space = spaceForHost(req.host, env)
  if (!space) return { type: 'next' }
  if (req.pathname === '/') return { type: 'rewrite', pathname: `/${space}` }
  const other: Space = space === 'cabinet' ? 'immo' : 'cabinet'
  if (req.pathname === `/${other}` || req.pathname.startsWith(`/${other}/`)) {
    const base = other === 'cabinet' ? originOf(env.cabinetUrl) : originOf(env.immoUrl)
    if (base && normHost(new URL(base).host) !== normHost(req.host)) return { type: 'redirect', url: `${base}${req.pathname}${req.search || ''}` }
  }
  return { type: 'next' }
}

// Lecture des adresses publiques (les NEXT_PUBLIC_ sont integrees au site a la compilation : on les ecrit en toutes lettres)
export const publicSpaceEnv = (): SpaceEnv => ({ cabinetUrl: process.env.NEXT_PUBLIC_CABINET_URL, immoUrl: process.env.NEXT_PUBLIC_IMMO_URL })

// Adresse d'un lien vers un autre espace : absolue si l'adresse de l'espace est configuree, sinon relative (tests, adresses Vercel)
export function spaceUrl(space: Space | 'invest', path: string): string {
  const base = space === 'cabinet' ? process.env.NEXT_PUBLIC_CABINET_URL : space === 'immo' ? process.env.NEXT_PUBLIC_IMMO_URL : process.env.NEXT_PUBLIC_INVEST_URL
  const o = originOf(base)
  if (space === 'invest') return o || path
  return o ? `${o}${path}` : path
}

// Apres la connexion : l'accueil de l'espace dans lequel on se trouve (ou rien si c'est le site principal)
export function spaceHome(hostname: string | null | undefined): string | null {
  const s = spaceForHost(hostname, publicSpaceEnv())
  return s ? `/${s}` : null
}
