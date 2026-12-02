import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'
import { GRAPH, dechiffrer } from '@/lib/meta'

const DIRECTION = ['proprietaire', 'admin', 'directeur_commercial']

// Deconnecte la page : se desabonne chez Meta (meilleur effort) puis efface tous les jetons.
export async function POST(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!DIRECTION.includes(auth.role)) return NextResponse.json({ error: 'Non autorise' }, { status: 403 })

  const { data: ligne } = await supabaseAdmin.from('connexions_sociales').select('meta_page_id, meta_page_token').eq('client_id', auth.clientId).maybeSingle()
  if (ligne?.meta_page_id && ligne.meta_page_token) {
    try {
      await fetch(`${GRAPH}/${ligne.meta_page_id}/subscribed_apps?${new URLSearchParams({ access_token: dechiffrer(ligne.meta_page_token) })}`, { method: 'DELETE' })
    } catch (e) {
      console.error('Desabonnement Meta (non bloquant):', e)
    }
  }
  const { error } = await supabaseAdmin
    .from('connexions_sociales')
    .update({ meta_etat: 'deconnecte', oauth_state: null, meta_user_token: null, meta_page_id: null, meta_page_nom: null, meta_page_token: null, meta_instagram_id: null, meta_connecte_le: null, updated_at: new Date().toISOString() })
    .eq('client_id', auth.clientId)
  if (error) return NextResponse.json({ error: 'Erreur' }, { status: 500 })
  return NextResponse.json({ succes: true })
}
