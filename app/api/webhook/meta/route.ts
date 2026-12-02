import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { dechiffrer, evenementsDepuisPayload, nomVisiteur, signatureValide, type EvenementSocial } from '@/lib/meta'
import { enregistrerSignaux } from '@/lib/signaux-serveur'

// Webhook Meta : commentaires et reactions sur la page, messages Messenger, commentaires et messages Instagram.
// GET = verification de l'adresse par Meta. POST = evenements, acceptes uniquement s'ils portent la signature de NOTRE application.
export const maxDuration = 30

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams
  const attendu = process.env.META_VERIFY_TOKEN
  if (attendu && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === attendu) {
    return new NextResponse(q.get('hub.challenge') ?? '', { status: 200 })
  }
  return new NextResponse('Forbidden', { status: 403 })
}

export async function POST(req: NextRequest) {
  const secret = process.env.META_APP_SECRET
  if (!secret) return NextResponse.json({ error: 'Non configure' }, { status: 500 })
  const brut = await req.text()
  if (!signatureValide(brut, req.headers.get('x-hub-signature-256'), secret)) {
    return NextResponse.json({ error: 'Signature invalide' }, { status: 403 })
  }

  let payload: any
  try { payload = JSON.parse(brut) } catch { return NextResponse.json({ error: 'Requete invalide' }, { status: 400 }) }

  try {
    const evenements = evenementsDepuisPayload(payload)
    const parEntree = new Map<string, EvenementSocial[]>()
    for (const e of evenements) {
      if (!/^\d{1,30}$/.test(e.entryId)) continue
      parEntree.set(e.entryId, [...(parEntree.get(e.entryId) ?? []), e])
    }

    for (const [entryId, liste] of parEntree) {
      const { data: c } = await supabaseAdmin
        .from('connexions_sociales')
        .select('client_id, meta_page_token')
        .or(`meta_page_id.eq.${entryId},meta_instagram_id.eq.${entryId}`)
        .eq('meta_etat', 'connecte')
        .maybeSingle()
      if (!c) continue

      let tokenPage: string | null = null
      try { tokenPage = c.meta_page_token ? dechiffrer(c.meta_page_token) : null } catch { tokenPage = null }

      const items = []
      for (const e of liste) {
        const nom = e.auteurNom ?? (tokenPage ? await nomVisiteur(e.auteurId, tokenPage, e.reseau) : null)
        items.push({
          reseau: e.reseau, type_signal: e.type, auteur_nom: nom ?? (e.reseau === 'instagram' ? 'Utilisateur Instagram' : 'Utilisateur Facebook'),
          profil_url: null, extrait: e.texte,
        })
      }
      await enregistrerSignaux(c.client_id, items, 'meta')
    }
  } catch (e) {
    // On repond quand meme 200 : Meta reessaie sinon, et l'erreur est deja journalisee
    console.error('Webhook Meta:', e)
  }
  return NextResponse.json({ ok: true })
}
