import { siteUrl } from '@/lib/site-url'
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'
import { urlAutorisationMeta } from '@/lib/meta'

const SITE_URL = siteUrl('cabinet')
const DIRECTION = ['proprietaire', 'admin', 'directeur_commercial']

// Demarre la connexion Meta : renvoie l'adresse d'autorisation (le cabinet autorise la plateforme sur sa page).
export async function POST(req: NextRequest) {
  const auth = await authentifierClientUser(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!DIRECTION.includes(auth.role)) return NextResponse.json({ error: 'Non autorise' }, { status: 403 })

  const appId = process.env.META_APP_ID
  if (!appId || !process.env.META_APP_SECRET || !process.env.META_VERIFY_TOKEN || !SITE_URL) {
    return NextResponse.json({ error: 'Connexion Meta non configuree sur le serveur (META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN, NEXT_PUBLIC_SITE_URL)' }, { status: 500 })
  }

  // Nonce anti-CSRF verifie au retour avant d'associer quoi que ce soit au cabinet
  const nonce = crypto.randomBytes(16).toString('hex')
  const { error } = await supabaseAdmin
    .from('connexions_sociales')
    .upsert({ client_id: auth.clientId, oauth_state: nonce, updated_at: new Date().toISOString() }, { onConflict: 'client_id' })
  if (error) return NextResponse.json({ error: 'Erreur serveur (migration 89 executee ?)' }, { status: 500 })

  const state = Buffer.from(JSON.stringify({ clientId: auth.clientId, nonce })).toString('base64url')
  return NextResponse.json({ url: urlAutorisationMeta(appId, `${SITE_URL}/api/cabinet/meta/callback`, state) })
}
