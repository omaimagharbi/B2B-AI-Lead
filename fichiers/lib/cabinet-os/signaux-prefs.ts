// Preferences de detection des signaux sociaux (page Ciblage), partagees entre l'interface et le serveur.
export type ServiceSignal = 'formation' | 'coaching' | 'accompagnement' | 'conseil'
export type SignauxPrefs = {
  besoin: boolean                       // detecter les besoins compatibles avec le catalogue
  services: ServiceSignal[]             // types de services pris en compte pour cette detection
  interactions: boolean                 // suivre les interactions avec les reseaux du cabinet
  types: { likes: boolean; commentaires: boolean; partages: boolean; abonnes: boolean; visites: boolean; messages: boolean }
  reseaux: { linkedin: boolean; facebook: boolean; instagram: boolean; x: boolean }
  scoreMin: number                      // score minimum de correspondance (0-100)
}

export const SERVICES_SIGNAL: ServiceSignal[] = ['formation', 'coaching', 'accompagnement', 'conseil']
export const PREFS_DEFAUT: SignauxPrefs = {
  besoin: true, services: [...SERVICES_SIGNAL], interactions: true,
  types: { likes: false, commentaires: true, partages: true, abonnes: true, visites: true, messages: true },
  reseaux: { linkedin: true, facebook: true, instagram: false, x: false }, scoreMin: 60,
}

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)

/** Lecture defensive de ce qui est stocke en base : toute valeur absente ou invalide retombe sur le defaut. */
export function normaliserPrefs(raw: unknown): SignauxPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as any
  const d = PREFS_DEFAUT
  const sm = Number(r.scoreMin)
  return {
    besoin: bool(r.besoin, d.besoin),
    services: Array.isArray(r.services) ? SERVICES_SIGNAL.filter((s) => r.services.includes(s)) : [...d.services],
    interactions: bool(r.interactions, d.interactions),
    types: Object.fromEntries(Object.keys(d.types).map((k) => [k, bool(r.types?.[k], (d.types as any)[k])])) as SignauxPrefs['types'],
    reseaux: Object.fromEntries(Object.keys(d.reseaux).map((k) => [k, bool(r.reseaux?.[k], (d.reseaux as any)[k])])) as SignauxPrefs['reseaux'],
    scoreMin: Number.isFinite(sm) ? Math.max(0, Math.min(100, Math.round(sm))) : d.scoreMin,
  }
}

const TYPE_VERS_PREF: Record<string, keyof SignauxPrefs['types']> = { reaction: 'likes', commentaire: 'commentaires', partage: 'partages', abonne: 'abonnes', visite: 'visites', message: 'messages' }

/** Un signal recu automatiquement est-il retenu ? Reseau surveille, et type voulu (interaction ou besoin). */
export function signalAutorise(p: SignauxPrefs, s: { reseau: string; type_signal: string }): boolean {
  if (s.reseau in p.reseaux && !(p.reseaux as Record<string, boolean>)[s.reseau]) return false
  const t = s.type_signal
  const parInteraction = p.interactions && t in TYPE_VERS_PREF && p.types[TYPE_VERS_PREF[t]]
  const parBesoin = p.besoin && (t === 'besoin' || t === 'commentaire' || t === 'message')
  return Boolean(parInteraction || parBesoin || (t === 'autre' && (p.interactions || p.besoin)))
}
