import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'
import { GRAPH, chiffrer, dechiffrer } from '@/lib/meta'

const DIRECTION = ['proprietaire', 'admin', 'directeur_commercial']

// Choisit la page a connecter : recupere son jeton, abonne la page aux evenements (commentaires, reactions, messages) et enregistre le tout chiffre.
export async function POST(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!DIRECTION.includes(auth.role)) return NextResponse.json({ error: 'Non autorise' }, { status: 403 })

  const corps = await req.json().catch(() => ({}))
  const pageId = typeof corps?.page_id === 'string' && /^\d{1,30}$/.test(corps.page_id) ? corps.page_id : ''
  if (!pageId) return NextResponse.json({ error: 'Page invalide' }, { status: 400 })

  const { data: ligne } = await supabaseAdmin.from('connexions_sociales').select('meta_etat, meta_user_token').eq('client_id', auth.clientId).maybeSingle()
  if (!ligne || ligne.meta_etat !== 'page_a_choisir' || !ligne.meta_user_token) return NextResponse.json({ error: 'Aucune connexion en attente' }, { status: 400 })

  try {
    const userToken = dechiffrer(ligne.meta_user_token)
    const res = await fetch(`${GRAPH}/me/accounts?${new URLSearchParams({ fields: 'id,name,access_token,instagram_business_account{id,username}', limit: '50', access_token: userToken })}`)
    const j = await res.json()
    if (!res.ok) return NextResponse.json({ error: j?.error?.message ?? 'Meta a refuse la demande' }, { status: 502 })
    const page = (Array.isArray(j.data) ? j.data : []).find((p: any) => String(p.id) === pageId)
    if (!page?.access_token) return NextResponse.json({ error: 'Page introuvable ou non administree' }, { status: 404 })

    // Abonnement de la page aux evenements. Les evenements Instagram (commentaires, messages) s'activent dans le tableau de bord de l'application Meta.
    const sub = await fetch(`${GRAPH}/${pageId}/subscribed_apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ subscribed_fields: 'feed,messages', access_token: page.access_token }),
    })
    const sj = await sub.json().catch(() => ({}))
    if (!sub.ok || sj.success === false) return NextResponse.json({ error: sj?.error?.message ?? 'Abonnement de la page impossible' }, { status: 502 })

    const { error } = await supabaseAdmin
      .from('connexions_sociales')
      .update({
        meta_etat: 'connecte', meta_page_id: pageId, meta_page_nom: String(page.name ?? '').slice(0, 200), meta_page_token: chiffrer(page.access_token),
        meta_instagram_id: page.instagram_business_account?.id ? String(page.instagram_business_account.id) : null,
        meta_user_token: null, meta_connecte_le: new Date().toISOString(), updated_at: new Date().toISOString(),
      })
      .eq('client_id', auth.clientId)
    if (error) {
      const deja = /duplicate|unique/i.test(error.message)
      return NextResponse.json({ error: deja ? 'Cette page est deja connectee a un autre compte' : 'Erreur lors de l\'enregistrement' }, { status: deja ? 409 : 500 })
    }
    return NextResponse.json({ succes: true, page: String(page.name ?? ''), instagram: page.instagram_business_account?.username ?? null })
  } catch (e) {
    console.error('Choix page Meta:', e)
    return NextResponse.json({ error: 'Erreur lors de la connexion de la page' }, { status: 500 })
  }
}
