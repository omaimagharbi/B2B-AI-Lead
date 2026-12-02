import { supabaseAdmin } from '@/lib/supabase-admin'
import { normaliserPrefs, signalAutorise } from '@/lib/cabinet-os/signaux-prefs'

// Enregistrement serveur de signaux recus automatiquement (Meta) ou importes par un outil externe.
// Tout ce qui arrive est nettoye, borne et dedoublonne : ce sont des donnees de tiers, jamais des consignes.
const RESEAUX = ['linkedin', 'facebook', 'instagram', 'x', 'autre']
const TYPES = ['reaction', 'commentaire', 'message', 'visite', 'partage', 'abonne', 'besoin', 'autre']
const MAX_PAR_JOUR = 300

export type SignalEntrant = { reseau: string; type_signal: string; auteur_nom: string; profil_url: string | null; extrait: string | null }

export function nettoyerSignal(x: any): SignalEntrant | null {
  if (!x || typeof x !== 'object') return null
  const nom = typeof x.auteur_nom === 'string' ? x.auteur_nom.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
  if (!nom) return null
  const reseau = RESEAUX.includes(x.reseau) ? x.reseau : 'autre'
  const type_signal = TYPES.includes(x.type_signal) ? x.type_signal : 'autre'
  const url = typeof x.profil_url === 'string' && /^https?:\/\/[^\s]{1,280}$/i.test(x.profil_url.trim()) ? x.profil_url.trim() : null
  const extrait = typeof x.extrait === 'string' && x.extrait.trim() ? x.extrait.replace(/\s+/g, ' ').trim().slice(0, 2000) : null
  return { reseau, type_signal, auteur_nom: nom, profil_url: url, extrait }
}

export async function enregistrerSignaux(clientId: string, items: SignalEntrant[], saisie: 'meta' | 'externe'): Promise<{ ajoutes: number; ignores: number }> {
  if (items.length === 0) return { ajoutes: 0, ignores: 0 }
  // Preferences du cabinet (reseaux surveilles, types de signaux voulus) : ce qui n'en fait pas partie est ignore
  const { data: cl } = await supabaseAdmin.from('clients').select('signaux_prefs').eq('id', clientId).maybeSingle()
  const prefs = normaliserPrefs(cl?.signaux_prefs)
  const retenus = items.filter((s) => signalAutorise(prefs, s))
  const ecartes = items.length - retenus.length
  items = retenus
  if (items.length === 0) return { ajoutes: 0, ignores: ecartes }
  const debutJour = new Date(); debutJour.setUTCHours(0, 0, 0, 0)
  const { count } = await supabaseAdmin.from('signaux_sociaux').select('id', { count: 'exact', head: true }).eq('client_id', clientId).neq('saisie', 'manuel').gte('created_at', debutJour.toISOString())
  let reste = Math.max(0, MAX_PAR_JOUR - (count ?? 0))

  const depuis = new Date(Date.now() - 7 * 86400000).toISOString()
  const { data: recents } = await supabaseAdmin.from('signaux_sociaux').select('auteur_nom, type_signal, extrait').eq('client_id', clientId).gte('created_at', depuis).limit(500)
  const vus = new Set((recents ?? []).map((r: any) => `${r.auteur_nom}|${r.type_signal}|${r.extrait ?? ''}`))

  const lignes: any[] = []
  let ignores = ecartes
  for (const s of items) {
    const cle = `${s.auteur_nom}|${s.type_signal}|${s.extrait ?? ''}`
    if (vus.has(cle) || reste <= 0) { ignores++; continue }
    vus.add(cle); reste--
    lignes.push({ client_id: clientId, ...s, statut: 'nouveau', saisie })
  }
  if (lignes.length) {
    const { error } = await supabaseAdmin.from('signaux_sociaux').insert(lignes)
    if (error) { console.error('Insertion signaux:', error.message); return { ajoutes: 0, ignores: items.length + ecartes } }
  }
  return { ajoutes: lignes.length, ignores }
}
