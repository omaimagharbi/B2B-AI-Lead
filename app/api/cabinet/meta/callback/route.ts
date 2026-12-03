import { siteUrl } from '@/lib/site-url'
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { GRAPH, chiffrer } from '@/lib/meta'

const SITE_URL = siteUrl('cabinet')

// Retour de Meta apres l'autorisation. Echange le code contre un jeton longue duree (chiffre, temporaire) puis renvoie vers l'espace cabinet.
function retour(statut: 'ok' | 'erreur', message?: string) {
  const u = new URL(`${SITE_URL}/cabinet/equipe`)
  u.searchParams.set('meta', statut)
  if (message) u.searchParams.set('message', message.slice(0, 200))
  return NextResponse.redirect(u, 303)
}

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams
  if (q.get('error')) return retour('erreur', q.get('error_description') ?? 'Connexion refusee')
  const code = q.get('code')
  const state = q.get('state')
  const appId = process.env.META_APP_ID
  const secret = process.env.META_APP_SECRET
  if (!code || !state || !appId || !secret) return retour('erreur', 'Parametres manquants')

  let clientId = ''
  let nonce = ''
  try {
    const s = JSON.parse(Buffer.from(state, 'base64url').toString())
    clientId = String(s.clientId ?? ''); nonce = String(s.nonce ?? '')
  } catch { return retour('erreur', 'Etat invalide') }

  const { data: ligne } = await supabaseAdmin.from('connexions_sociales').select('client_id, oauth_state').eq('client_id', clientId).maybeSingle()
  if (!ligne || !ligne.oauth_state || ligne.oauth_state !== nonce) return retour('erreur', 'Session de connexion expiree, recommencez')

  try {
    const redirectUri = `${SITE_URL}/api/cabinet/meta/callback`
    const r1 = await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, client_secret: secret, code })}`)
    const j1 = await r1.json()
    if (!r1.ok || !j1.access_token) return retour('erreur', j1?.error?.message ?? 'Echange du code impossible')
    const r2 = await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: appId, client_secret: secret, fb_exchange_token: j1.access_token })}`)
    const j2 = await r2.json()
    const jeton = r2.ok && j2.access_token ? j2.access_token : j1.access_token

    await supabaseAdmin
      .from('connexions_sociales')
      .update({ meta_user_token: chiffrer(jeton), meta_etat: 'page_a_choisir', oauth_state: null, updated_at: new Date().toISOString() })
      .eq('client_id', clientId)
    return retour('ok')
  } catch (e) {
    console.error('Callback Meta:', e)
    return retour('erreur', 'Erreur lors de la connexion a Meta')
  }
}
