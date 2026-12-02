import crypto from 'crypto'

// Connexion Meta (Facebook / Instagram / Messenger) : fonctions pures et utilitaires serveur.
export const GRAPH = 'https://graph.facebook.com/v21.0'
export const SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_metadata', 'pages_messaging', 'instagram_basic', 'instagram_manage_comments', 'instagram_manage_messages']

// ---- Chiffrement des jetons (AES-256-GCM). Cle : META_TOKEN_KEY si definie, sinon derivee de META_APP_SECRET.
function cle(): Buffer {
  const base = process.env.META_TOKEN_KEY || process.env.META_APP_SECRET
  if (!base) throw new Error('META_APP_SECRET manquant')
  return crypto.createHash('sha256').update('pilobrain-meta:' + base).digest()
}
export function chiffrer(texte: string): string {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', cle(), iv)
  const enc = Buffer.concat([c.update(texte, 'utf8'), c.final()])
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.')
}
export function dechiffrer(blob: string): string {
  const [v, iv, tag, enc] = blob.split('.')
  if (v !== 'v1' || !iv || !tag || !enc) throw new Error('Jeton illisible')
  const d = crypto.createDecipheriv('aes-256-gcm', cle(), Buffer.from(iv, 'base64'))
  d.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8')
}

// ---- Signature des webhooks Meta : en-tete X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(corps brut, secret de l'application)
export function signatureValide(corps: string, entete: string | null, secret: string): boolean {
  if (!entete || !entete.startsWith('sha256=')) return false
  const attendu = crypto.createHmac('sha256', secret).update(corps).digest('hex')
  const recu = entete.slice(7)
  if (recu.length !== attendu.length) return false
  return crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu))
}

// ---- Jeton de l'import externe : aleatoire, on ne stocke que son empreinte
export const nouveauJeton = () => crypto.randomBytes(32).toString('hex')
export const empreinte = (jeton: string) => crypto.createHash('sha256').update(jeton).digest('hex')

// ---- OAuth
export function urlAutorisationMeta(appId: string, redirectUri: string, state: string): string {
  const p = new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, state, scope: SCOPES.join(','), response_type: 'code' })
  return `https://www.facebook.com/v21.0/dialog/oauth?${p.toString()}`
}

// ---- Evenements recus : on ne retient que ce qui est utile (commentaire, reaction, message d'une AUTRE personne que la page)
export type EvenementSocial = { entryId: string; reseau: 'facebook' | 'instagram'; type: 'commentaire' | 'reaction' | 'message'; auteurId: string; auteurNom: string | null; texte: string | null }

const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, 2000) : null)

export function evenementsDepuisPayload(p: any): EvenementSocial[] {
  const out: EvenementSocial[] = []
  if (!p || typeof p !== 'object' || !Array.isArray(p.entry)) return out
  const reseau: 'facebook' | 'instagram' = p.object === 'instagram' ? 'instagram' : 'facebook'
  for (const e of p.entry) {
    if (!e || e.id == null) continue
    const entryId = String(e.id)
    for (const ch of Array.isArray(e.changes) ? e.changes : []) {
      const v = ch?.value ?? {}
      const from = v.from
      if (!from?.id || String(from.id) === entryId) continue
      if (ch.field === 'feed') {
        if (v.verb && v.verb !== 'add') continue
        if (v.item === 'comment') out.push({ entryId, reseau, type: 'commentaire', auteurId: String(from.id), auteurNom: txt(from.name), texte: txt(v.message) })
        else if (v.item === 'reaction') out.push({ entryId, reseau, type: 'reaction', auteurId: String(from.id), auteurNom: txt(from.name), texte: null })
      } else if (ch.field === 'comments') {
        out.push({ entryId, reseau: 'instagram', type: 'commentaire', auteurId: String(from.id), auteurNom: txt(from.username) ?? txt(from.name), texte: txt(v.text) })
      }
    }
    for (const m of Array.isArray(e.messaging) ? e.messaging : []) {
      if (!m?.sender?.id || String(m.sender.id) === entryId) continue
      if (m.message?.is_echo) continue
      const texte = txt(m.message?.text)
      if (!texte) continue
      out.push({ entryId, reseau, type: 'message', auteurId: String(m.sender.id), auteurNom: null, texte })
    }
  }
  return out
}

// Nom d'une personne qui ecrit a la page (Messenger / Instagram) : meilleur effort, jamais bloquant
export async function nomVisiteur(id: string, tokenPage: string, reseau: 'facebook' | 'instagram'): Promise<string | null> {
  try {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 4000)
    const champs = reseau === 'instagram' ? 'name,username' : 'name'
    const res = await fetch(`${GRAPH}/${encodeURIComponent(id)}?fields=${champs}&access_token=${encodeURIComponent(tokenPage)}`, { signal: ctl.signal })
    clearTimeout(t)
    if (!res.ok) return null
    const j = await res.json()
    return txt(j.name) ?? txt(j.username)
  } catch {
    return null
  }
}
