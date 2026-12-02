import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'
import { empreinte, nouveauJeton } from '@/lib/meta'

// Option B : jeton de l'import externe de signaux. Reserve a la direction. Le jeton n'est montre qu'UNE fois (on ne garde que son empreinte).
const DIRECTION = ['proprietaire', 'admin', 'directeur_commercial']

export async function POST(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!DIRECTION.includes(auth.role)) return NextResponse.json({ error: 'Non autorise' }, { status: 403 })

  const jeton = nouveauJeton()
  const { error } = await supabaseAdmin
    .from('connexions_sociales')
    .upsert({ client_id: auth.clientId, webhook_token_hash: empreinte(jeton), webhook_token_cree_le: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'client_id' })
  if (error) return NextResponse.json({ error: 'Erreur lors de la creation du jeton' }, { status: 500 })
  return NextResponse.json({ jeton })
}

export async function DELETE(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!DIRECTION.includes(auth.role)) return NextResponse.json({ error: 'Non autorise' }, { status: 403 })

  const { error } = await supabaseAdmin
    .from('connexions_sociales')
    .update({ webhook_token_hash: null, webhook_token_cree_le: null, updated_at: new Date().toISOString() })
    .eq('client_id', auth.clientId)
  if (error) return NextResponse.json({ error: 'Erreur' }, { status: 500 })
  return NextResponse.json({ succes: true })
}
