import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { empreinte } from '@/lib/meta'
import { enregistrerSignaux, nettoyerSignal } from '@/lib/signaux-serveur'

// Option B : import de signaux par un outil externe (Zapier, n8n, PhantomBuster, Apify...).
// Acces par jeton propre a chaque cabinet (en-tete Authorization: Bearer <jeton>, genere dans Equipe & Parametres > Reseaux sociaux).
// Corps : { "signaux": [ { "reseau": "linkedin", "type_signal": "commentaire", "auteur_nom": "...", "profil_url": "https://...", "extrait": "..." } ] } (50 maximum par appel)
export const maxDuration = 30

export async function POST(req: NextRequest) {
  const entete = req.headers.get('authorization') ?? ''
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7).trim() : ''
  if (!/^[0-9a-f]{64}$/.test(jeton)) return NextResponse.json({ error: 'Non authentifie' }, { status: 401 })

  const brut = await req.text()
  if (brut.length > 200_000) return NextResponse.json({ error: 'Requete trop volumineuse' }, { status: 413 })

  const { data: c } = await supabaseAdmin.from('connexions_sociales').select('client_id').eq('webhook_token_hash', empreinte(jeton)).maybeSingle()
  if (!c) return NextResponse.json({ error: 'Non authentifie' }, { status: 401 })

  let corps: any
  try { corps = JSON.parse(brut) } catch { return NextResponse.json({ error: 'Requete invalide' }, { status: 400 }) }
  const liste = Array.isArray(corps?.signaux) ? corps.signaux : corps && typeof corps === 'object' && corps.auteur_nom ? [corps] : []
  if (liste.length === 0) return NextResponse.json({ error: 'Aucun signal' }, { status: 400 })
  if (liste.length > 50) return NextResponse.json({ error: '50 signaux maximum par appel' }, { status: 400 })

  const items = liste.map(nettoyerSignal).filter((x: any) => x !== null)
  const r = await enregistrerSignaux(c.client_id, items, 'externe')
  return NextResponse.json({ ajoutes: r.ajoutes, ignores: r.ignores + (liste.length - items.length) })
}
