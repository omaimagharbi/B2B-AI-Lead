import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'

// Cabinet OS : rejeter un diagnostic (motif conserve) ou le rouvrir. Aucun message n'est envoye au prospect.
// Acces : utilisateur connecte, diagnostic du meme cabinet. Un diagnostic deja valide et envoye ne peut plus etre rejete.
const PREFIXE = '[Rejeté] '

export async function POST(req: NextRequest) {
  try {
    const auth = await authentifierClientUser(req)
    if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })

    const { diagnostic_id, action, motif } = await req.json()
    if (!diagnostic_id || (action !== 'rejeter' && action !== 'rouvrir')) {
      return NextResponse.json({ error: 'Donnees manquantes' }, { status: 400 })
    }

    const { data: diag } = await supabaseAdmin
      .from('diagnostics')
      .select('id, client_id, statut_validation, commentaire_expert')
      .eq('id', diagnostic_id)
      .single()
    if (!diag || diag.client_id !== auth.clientId) {
      return NextResponse.json({ error: 'Diagnostic introuvable' }, { status: 404 })
    }

    if (action === 'rejeter') {
      if (diag.statut_validation !== 'en_attente_validation') {
        return NextResponse.json({ error: 'Seul un diagnostic en attente de validation peut etre rejete' }, { status: 400 })
      }
      const texte = typeof motif === 'string' ? motif.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
      const { error } = await supabaseAdmin
        .from('diagnostics')
        .update({ statut_validation: 'rejete', commentaire_expert: `${PREFIXE}${texte || 'Sans motif'}` })
        .eq('id', diagnostic_id)
        .eq('client_id', auth.clientId)
      if (error) return NextResponse.json({ error: 'Erreur lors du rejet' }, { status: 500 })
      return NextResponse.json({ succes: true })
    }

    // rouvrir
    if (diag.statut_validation !== 'rejete') {
      return NextResponse.json({ error: 'Ce diagnostic n\'est pas rejete' }, { status: 400 })
    }
    const commentaire = typeof diag.commentaire_expert === 'string' && diag.commentaire_expert.startsWith(PREFIXE) ? null : diag.commentaire_expert
    const { error } = await supabaseAdmin
      .from('diagnostics')
      .update({ statut_validation: 'en_attente_validation', commentaire_expert: commentaire })
      .eq('id', diagnostic_id)
      .eq('client_id', auth.clientId)
    if (error) return NextResponse.json({ error: 'Erreur lors de la reouverture' }, { status: 500 })
    return NextResponse.json({ succes: true })
  } catch (err) {
    console.error('Erreur /api/cabinet/diagnostic-statut:', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
