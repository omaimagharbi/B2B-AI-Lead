import type { Apprenant, Data, Diag, Evt, Offre, Prospect, Session } from './types'

// Calculs d'affichage du tableau de bord, du catalogue et des clients : fonctions pures, testables.

/** Evolution en % entre deux valeurs. null si la valeur precedente est nulle (pas de base de comparaison). */
export function tendance(courant: number, precedent: number): number | null {
  if (!(precedent > 0)) return null
  return Math.round(((courant - precedent) / precedent) * 100)
}

export function bornesMois(now: Date) {
  const debut = new Date(now.getFullYear(), now.getMonth(), 1)
  const debutPrec = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return { debut, debutPrec }
}

const avant = (iso: string | null | undefined, limite: Date) => !iso || new Date(iso) < limite

/** Croissance du total depuis la fin du mois dernier (les elements sans date comptent comme anciens). */
export function croissanceCumulee<T>(items: T[], date: (x: T) => string | null | undefined, now: Date): number | null {
  const { debut } = bornesMois(now)
  return tendance(items.length, items.filter((x) => avant(date(x), debut)).length)
}

const enMois = (d: string, debut: Date, fin: Date) => { const t = new Date(d + 'T12:00'); return t >= debut && t < fin }

export const ETAPES_CLIENT = ['proposition', 'rdv_planifie', 'negociation', 'gagne']
export const estClientEntreprise = (p: Prospect, apprenants: Apprenant[]) => ETAPES_CLIENT.includes(p.etape_pipeline) || apprenants.some((a) => a.target_id === p.id)

export type KpiTableau = { cle: string; valeur: number; tendance: number | null }
export function kpisTableau(data: Data, now: Date): KpiTableau[] {
  const { debut, debutPrec } = bornesMois(now)
  const finMois = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const actives = data.sessions.filter((s) => s.statut !== 'annulee')
  const ceMois = actives.filter((s) => enMois(s.date_session, debut, finMois)).length
  const moisPrec = actives.filter((s) => enMois(s.date_session, debutPrec, debut)).length
  return [
    { cle: 'prospects', valeur: data.prospects.length, tendance: croissanceCumulee(data.prospects, (p) => p.created_at, now) },
    { cle: 'diagnostics', valeur: data.diagnostics.length, tendance: croissanceCumulee<Diag>(data.diagnostics, (d) => d.created_at, now) },
    { cle: 'clients', valeur: data.prospects.filter((p) => estClientEntreprise(p, data.apprenants)).length, tendance: null },
    { cle: 'apprenants', valeur: data.apprenants.length, tendance: croissanceCumulee(data.apprenants, (a) => a.created_at, now) },
    { cle: 'prestations', valeur: ceMois, tendance: tendance(ceMois, moisPrec) },
    { cle: 'gagnes', valeur: data.prospects.filter((p) => p.etape_pipeline === 'gagne').length, tendance: null },
  ]
}

/** Chiffre d'affaires mensuel de l'annee (sessions terminees) et variation du mois en cours vs le mois precedent. */
export function caAnnee(sessions: Session[], now: Date) {
  const an = now.getFullYear()
  const mois = Array.from({ length: 12 }, () => 0)
  for (const s of sessions) {
    if (s.statut !== 'terminee') continue
    const d = new Date(s.date_session + 'T12:00')
    if (d.getFullYear() === an) mois[d.getMonth()] += s.chiffre_affaires ?? 0
  }
  const m = now.getMonth()
  return { mois, total: mois.reduce((a, b) => a + b, 0), variation: m > 0 ? tendance(mois[m], mois[m - 1]) : null, jusqua: m }
}

/** Repartition en % (arrondie) des valeurs non vides, triee, limitee a n entrees. */
export function repartition(valeurs: (string | null | undefined)[], n = 5): { label: string; pct: number; nb: number }[] {
  const c = new Map<string, number>()
  for (const v of valeurs) { const k = (v ?? '').trim(); if (k) c.set(k, (c.get(k) ?? 0) + 1) }
  const total = [...c.values()].reduce((a, b) => a + b, 0)
  if (!total) return []
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([label, nb]) => ({ label, nb, pct: Math.round((nb / total) * 100) }))
}

/** Taux d'occupation d'un service : places remplies / places des sessions non annulees rattachees a ce service. null si aucune session. */
export function tauxOccupation(o: Offre, sessions: Session[]): number | null {
  const l = sessions.filter((s) => s.statut !== 'annulee' && (s.offre_id === o.id || (!s.offre_id && s.titre.toLowerCase().startsWith(o.nom.toLowerCase()))))
  const places = l.reduce((a, s) => a + s.places, 0)
  if (!places) return null
  return Math.min(100, Math.round((l.reduce((a, s) => a + s.inscrits, 0) / places) * 100))
}

const UNITES: Record<string, string> = { jour: ' / jour', mois: ' / mois', heure: ' / heure', personne: ' / personne' }
export const UNITES_TARIF: { v: string; fr: string; en: string; ar: string }[] = [
  { v: '', fr: 'Forfait', en: 'Flat fee', ar: 'مبلغ جزافي' },
  { v: 'jour', fr: 'Par jour', en: 'Per day', ar: 'في اليوم' },
  { v: 'heure', fr: 'Par heure', en: 'Per hour', ar: 'في الساعة' },
  { v: 'mois', fr: 'Par mois', en: 'Per month', ar: 'في الشهر' },
  { v: 'personne', fr: 'Par personne', en: 'Per person', ar: 'للشخص' },
]
/** Suffixe de prix : lit mode_facturation (« jour », « par mois », « /jour »...). */
export function uniteTarif(modeFacturation: string | null | undefined, lang: string = 'fr'): string {
  const m = (modeFacturation ?? '').toLowerCase()
  const k = Object.keys(UNITES).find((x) => m.includes(x)) ?? ''
  if (!k) return ''
  const t = UNITES_TARIF.find((u) => u.v === k)!
  return ' / ' + (lang === 'en' ? t.en.replace('Per ', '') : lang === 'ar' ? t.ar : t.fr.replace('Par ', ''))
}
export const cleUnite = (modeFacturation: string | null | undefined) => Object.keys(UNITES).find((x) => (modeFacturation ?? '').toLowerCase().includes(x)) ?? ''

/** Abreviation affichee sur la vignette d'un service : sigle (PMP, IA) sinon premier mot significatif. */
export function abrege(nom: string): string {
  const sigle = nom.match(/\b[A-ZÉ]{2,6}\b/)
  if (sigle) return sigle[0]
  const vides = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'et', 'en', 'pour', 'mise', 'place', "l'", 'à', 'preparation', 'préparation', 'gestion', 'analyse', 'audit'])
  const mots = nom.replace(/[®™&]/g, ' ').split(/[\s’']+/).filter((m) => m.length > 1)
  const mot = mots.find((m) => !vides.has(m.toLowerCase())) ?? mots[0] ?? nom
  return mot.length > 9 ? mot.slice(0, 9) : mot
}

/** Dernier contact : dernier message connu, sinon derniere relance, sinon creation. */
export function dernierContactISO(p: Prospect, dates: string[]): string | null {
  const l = [...dates, p.derniere_relance_at ?? '', p.created_at ?? ''].filter(Boolean).sort()
  return l.length ? l[l.length - 1] : null
}
export function dateRelative(iso: string | null, now: Date, lang: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  const jours = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000)
  const hm = d.toLocaleTimeString(lang === 'en' ? 'en-GB' : lang === 'ar' ? 'ar-TN' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })
  if (jours <= 0) return (lang === 'en' ? 'Today ' : lang === 'ar' ? 'اليوم ' : 'Auj. ') + hm
  if (jours === 1) return lang === 'en' ? 'Yesterday' : lang === 'ar' ? 'أمس' : 'Hier'
  return lang === 'en' ? `${jours} d ago` : lang === 'ar' ? `منذ ${jours} أيام` : `Il y a ${jours} j`
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Prochains creneaux libres d'une heure : du lundi au vendredi, de 9 h a 17 h, hors evenements deja programmes, a partir de maintenant. */
export function creneauxLibres(events: Evt[], now: Date, n = 4, jours = 14): { date: string; heure: string }[] {
  const out: { date: string; heure: string }[] = []
  for (let j = 0; j < jours && out.length < n; j++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + j)
    if (d.getDay() === 0 || d.getDay() === 6) continue
    const occupes = events.filter((e) => e.date_evenement === ymd(d) && e.heure_debut).map((e) => {
      const [h, m] = (e.heure_debut as string).split(':').map(Number)
      const debut = h * 60 + (m || 0)
      return [debut, debut + (e.duree_minutes ?? 60)] as const
    })
    for (let h = 9; h < 17 && out.length < n; h++) {
      if (j === 0 && h * 60 <= now.getHours() * 60 + now.getMinutes()) continue
      if (occupes.some(([a, b]) => h * 60 < b && h * 60 + 60 > a)) continue
      out.push({ date: ymd(d), heure: `${String(h).padStart(2, '0')}:00` })
    }
  }
  return out
}
