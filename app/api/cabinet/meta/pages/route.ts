import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'
import { GRAPH, dechiffrer } from '@/lib/meta'

const DIRECTION = ['proprietaire', 'admin', 'directeur_commercial']

// Liste les pages Facebook que l'utilisateur administre (noms et identifiants seulement, jamais de jeton).
export async function GET(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!DIRECTION.includes(auth.role)) return NextResponse.json({ error: 'Non autorise' }, { status: 403 })

  const { data: ligne } = await supabaseAdmin.from('connexions_sociales').select('meta_etat, meta_user_token').eq('client_id', auth.clientId).maybeSingle()
  if (!ligne || ligne.meta_etat !== 'page_a_choisir' || !ligne.meta_user_token) return NextResponse.json({ error: 'Aucune connexion en attente' }, { status: 400 })

  try {
    const token = dechiffrer(ligne.meta_user_token)
    const res = await fetch(`${GRAPH}/me/accounts?${new URLSearchParams({ fields: 'id,name,instagram_business_account{id,username}', limit: '50', access_token: token })}`)
    const j = await res.json()
    if (!res.ok) return NextResponse.json({ error: j?.error?.message ?? 'Meta a refuse la demande' }, { status: 502 })
    const pages = (Array.isArray(j.data) ? j.data : []).map((p: any) => ({ id: String(p.id), nom: String(p.name ?? ''), instagram: p.instagram_business_account?.username ?? null }))
    return NextResponse.json({ pages })
  } catch (e) {
    console.error('Pages Meta:', e)
    return NextResponse.json({ error: 'Erreur lors de la lecture des pages' }, { status: 500 })
  }
}
