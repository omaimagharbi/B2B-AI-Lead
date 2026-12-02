import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { authentifierClientUser } from '@/lib/auth-api'
import { envoyerWhatsapp, envoyerEmail } from '@/lib/notifications'

// Cabinet OS : repond a un prospect (WhatsApp ou e-mail, envoi reel) et journalise le message sortant
// dans conversation_messages pour que la boite de reception unifiee affiche toute la conversation.
// Meme controle d'acces que /api/inbox/repondre (utilisateur connecte, cible du meme cabinet).
export async function POST(req: NextRequest) {
  try {
    const auth = await authentifierClientUser(req)
    if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })

    const { target_id, canal, message } = await req.json()
    if (!target_id || !canal || !message?.trim()) {
      return NextResponse.json({ error: 'Donnees manquantes' }, { status: 400 })
    }
    if (canal !== 'whatsapp' && canal !== 'email') {
      return NextResponse.json({ error: 'Canal non automatise : copiez le texte et enregistrez-le a la main' }, { status: 400 })
    }

    const { data: cible } = await supabaseAdmin
      .from('targets')
      .select('id, client_id, telephone, email, ne_plus_contacter')
      .eq('id', target_id)
      .single()
    if (!cible || cible.client_id !== auth.clientId) {
      return NextResponse.json({ error: 'Cible introuvable dans ce cabinet' }, { status: 404 })
    }

    if (cible.ne_plus_contacter) {
      return NextResponse.json({ error: "Ce prospect s'est desinscrit : aucun message ne peut lui etre envoye" }, { status: 400 })
    }

    if (canal === 'whatsapp') {
      if (!cible.telephone) return NextResponse.json({ error: 'Pas de numero pour cette cible' }, { status: 400 })
      await envoyerWhatsapp(cible.telephone, message)
    } else {
      if (!cible.email) return NextResponse.json({ error: "Pas d'email pour cette cible" }, { status: 400 })
      await envoyerEmail(cible.email, message)
    }

    // Journalisation : sans effet bloquant si la migration 86 n'est pas encore executee
    const { error: errJournal } = await supabaseAdmin.from('conversation_messages').insert({
      client_id: auth.clientId,
      target_id,
      canal,
      direction: 'sortant',
      contenu: message,
      lu: true,
      auteur_id: auth.clientUserId,
    })
    return NextResponse.json({ succes: true, journal: !errJournal })
  } catch (err) {
    console.error('Erreur /api/cabinet/repondre:', err)
    return NextResponse.json({ error: "Echec de l'envoi" }, { status: 500 })
  }
}
