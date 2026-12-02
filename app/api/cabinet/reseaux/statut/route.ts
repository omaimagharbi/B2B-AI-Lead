import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'

// Etat des connexions reseaux du cabinet. Ne renvoie JAMAIS de jeton : seulement des etats et des noms.
export async function GET(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })

  const { data } = await supabaseAdmin
    .from('connexions_sociales')
    .select('meta_etat, meta_page_nom, meta_instagram_id, meta_connecte_le, webhook_token_cree_le, webhook_token_hash')
    .eq('client_id', auth.clientId)
    .maybeSingle()

  return NextResponse.json({
    metaConfiguree: !!(process.env.META_APP_ID && process.env.META_APP_SECRET && process.env.META_VERIFY_TOKEN),
    meta: { etat: data?.meta_etat ?? 'deconnecte', pageNom: data?.meta_page_nom ?? null, instagram: !!data?.meta_instagram_id, connecteLe: data?.meta_connecte_le ?? null },
    import: { actif: !!data?.webhook_token_hash, creeLe: data?.webhook_token_cree_le ?? null },
  })
}
