import { AR_CANAUX, AR_SOURCES } from './ar'
import type { CanalStat, Evt, Prospect } from './types'

export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'
export const hue = (n: string) => Array.from(n).reduce((a, c) => a + c.charCodeAt(0), 0) % 360
export const fm = (n: number | null | undefined) => (n == null ? '—' : Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' '))
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '')

// Poids de chaque etape pour estimer la chaleur quand la base n'a pas encore de score
export const STAGE_WEIGHT: Record<string, number> = {
  nouveau: 5, contacte: 12, discussion_engagee: 35, qualifie: 55, proposition: 70, rdv_planifie: 75, negociation: 88, gagne: 100, a_recontacter: 20, perdu: 0,
}

// Score "client chaud" 0-100 : valeur reelle de la base (score_chaleur) si elle existe, sinon estimation par etape
export function chaleur(p: Prospect): number {
  if (typeof p.score_chaleur === 'number') return Math.max(0, Math.min(100, Math.round(p.score_chaleur)))
  return STAGE_WEIGHT[p.etape_pipeline] ?? 0
}
export const chaleurColor = (s: number) => (s >= 70 ? ['#DCFCE7', '#16A34A'] : s >= 40 ? ['#FEF3C7', '#B45309'] : ['#FEE2E2', '#DC2626'])

export const SOURCES_OUTBOUND = ['linkedin', 'import', 'google_maps', 'web']
export const SOURCES_INBOUND = ['cv', 'webinaire', 'facebook', 'site', 'recommandation']
export const SOURCE_LABEL: Record<string, string> = {
  linkedin: 'LinkedIn', import: 'Import', google_maps: 'Google Maps', web: 'Recherche web', cv: 'CV', webinaire: 'Webinaire', facebook: 'Facebook', site: 'Site web', recommandation: 'Recommandation',
}
// Origine deduite quand la colonne n'est pas encore renseignee
export function origine(p: Prospect): { type: 'outbound' | 'inbound'; source: string } {
  if (p.origine_type) return { type: p.origine_type, source: p.origine_source ?? '' }
  // Prospects trouves par le sourcing automatique : source_scraping vaut "apify_<source>" -> outbound
  if (p.source_scraping?.startsWith('apify_')) return { type: 'outbound', source: p.source_scraping.slice(6) }
  return { type: 'outbound', source: p.origine_source ?? 'web' }
}

// ---- Diagnostic : relecture des reponses du prospect (la phrase brute est un texte a lignes "Libelle : valeur") ----
export type DiagReponses = { defiMajeur: string; defi: string; depuis: string; dejaEssaye: string; urgence: string; besoins: string[] }
export function parseDiag(phrase: string | null | undefined): DiagReponses {
  const out: DiagReponses = { defiMajeur: '', defi: '', depuis: '', dejaEssaye: '', urgence: '', besoins: [] }
  for (const ligne of (phrase ?? '').split('\n')) {
    const i = ligne.indexOf(':')
    if (i < 0) continue
    const k = ligne.slice(0, i).trim().toLowerCase()
    const v = ligne.slice(i + 1).trim()
    if (k.startsWith('défi majeur')) out.defiMajeur = v
    else if (k.startsWith('défi / objectif')) out.defi = v
    else if (k.startsWith('depuis')) out.depuis = v
    else if (k.startsWith('déjà essayé')) out.dejaEssaye = v
    else if (k.startsWith('urgence')) out.urgence = v
    else if (k.startsWith('besoin exprimé')) out.besoins = v.split(',').map((x) => x.trim()).filter(Boolean)
  }
  if (!out.defi && phrase && !phrase.includes('\n')) out.defi = phrase.trim() // ancien format : texte libre
  return out
}

// ---- Creneaux libres reels : 1 h, lundi-vendredi, 9 h-17 h, hors evenements existants ----
const mins = (t: string | null | undefined) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0)
export function freeSlots(events: Evt[], max = 6, days = 10): string[] {
  const out: string[] = []
  const now = new Date()
  for (let i = 0; i < days && out.length < max; i++) {
    const d = new Date()
    d.setDate(d.getDate() + i)
    if (d.getDay() === 0 || d.getDay() === 6) continue
    const k = dayKey(d)
    for (let h = 9; h < 17 && out.length < max; h++) {
      const s = h * 60
      const busy = events.some((x) => x.date_evenement === k && x.heure_debut && mins(x.heure_debut) < s + 60 && s < mins(x.heure_debut) + (x.duree_minutes ?? 60))
      const past = k === dayKey(now) && s <= now.getHours() * 60 + now.getMinutes()
      if (!busy && !past) out.push(`${k} ${String(h).padStart(2, '0')}:00`)
    }
  }
  return out
}
export const slotLabel = (s: string, loc = 'fr-FR') => `${new Date(s.split(' ')[0] + 'T12:00').toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' })} · ${s.split(' ')[1]}`

export const totalNonLus = (stats: Record<string, CanalStat>) => Object.values(stats).reduce((a, s) => a + s.nonLus, 0)
export const totalRecus = (stats: Record<string, CanalStat>) => Object.values(stats).reduce((a, s) => a + s.recus, 0)

// Libelle d'un objet { fr, en, ar? } selon la langue (arabe : repli sur le francais si absent)
export const lib = (o: { fr: string; en: string; ar?: string }, lang: string) => (lang === 'en' ? o.en : lang === 'ar' ? (o.ar ?? o.fr) : o.fr)
// Locale pour les dates : chiffres latins pour l'arabe (ar-TN)
export const locale = (lang: string) => (lang === 'en' ? 'en-GB' : lang === 'ar' ? 'ar-TN' : 'fr-FR')

export const srcLabel = (s: string, lang: string) => (lang === 'ar' ? AR_SOURCES[s] : undefined) ?? SOURCE_LABEL[s] ?? s
export const canalNom = (c: { v: string; l: string }, lang: string) => (lang === 'ar' ? AR_CANAUX[c.v] : undefined) ?? c.l
