'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useCab } from '@/lib/cabinet-os/store'
import { Btn, Card, Field, PageHead } from '@/lib/cabinet-os/ui'

// Equipe & Parametres (lot 4) : coordonnees publiques du cabinet. Elles activent « Analyser mon site » et
// « Analyser mes réseaux » dans Marketing / Sales / Stratégie. Equipe, e-mail (IMAP), WhatsApp restent dans le dashboard classique.
const CHAMPS = [
  ['site_web', 'Site web', 'Website', 'https://www.votre-site.com'],
  ['linkedin_url', 'Page LinkedIn entreprise', 'Company LinkedIn page', 'https://linkedin.com/company/…'],
  ['facebook_url', 'Page Facebook', 'Facebook page', 'https://facebook.com/…'],
  ['instagram_url', 'Page Instagram', 'Instagram page', 'https://instagram.com/…'],
] as const

export default function Page() {
  const { mode, clientId, tr, notify, clientName } = useCab()
  const [v, setV] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const live = mode === 'live' && !!clientId

  useEffect(() => {
    if (!live) return
    ;(async () => {
      const { data } = await supabase.from('clients').select('site_web, linkedin_url, facebook_url, instagram_url').eq('id', clientId).single()
      if (data) setV(Object.fromEntries(Object.entries(data).map(([k, x]) => [k, (x as string | null) ?? ''])))
    })()
  }, [live, clientId])

  const enregistrer = async () => {
    if (!live) return notify(tr('Mode démo : rien n’est enregistré.', 'Demo mode: nothing is saved.'))
    setBusy(true)
    const maj = Object.fromEntries(CHAMPS.map(([k]) => [k, v[k]?.trim() || null]))
    const { error } = await supabase.from('clients').update(maj).eq('id', clientId)
    setBusy(false)
    if (error) notify(error.message, 'err')
    else notify(tr('Paramètres enregistrés', 'Settings saved'))
  }

  return (
    <>
      <PageHead title={tr('Équipe & Paramètres', 'Team & Settings')} sub={tr('Coordonnées du cabinet, utilisées par l’analyse du positionnement.', 'Cabinet details, used by the positioning analysis.')} />
      <div className="cab-grid cab-g-2">
        <Card>
          <div className="font-semibold mb-3">{tr('Informations du cabinet', 'Cabinet information')} · {clientName}</div>
          <div className="grid gap-3">
            {CHAMPS.map(([k, fr, en, ph]) => (
              <Field key={k} label={tr(fr, en)}><input className="cab-input" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={ph} /></Field>
            ))}
            <div><Btn kind="primary" disabled={busy} onClick={enregistrer}>{tr('Enregistrer', 'Save')}</Btn></div>
            <div className="text-[12px] t-muted">{tr('Ces champs activent « Analyser mon site » et « Analyser mes réseaux » dans Marketing / Sales / Stratégie.', 'These fields enable “Analyze my website” and “Analyze my social media” in Marketing / Sales / Strategy.')}</div>
          </div>
        </Card>
        <Card>
          <div className="font-semibold mb-2">{tr('Équipe, e-mail, WhatsApp, agenda', 'Team, email, WhatsApp, calendar')}</div>
          <div className="text-[13px] t-muted mb-3">{tr('Les membres de l’équipe, la connexion e-mail (IMAP), WhatsApp et Google Agenda se gèrent pour l’instant dans le dashboard classique.', 'Team members, email (IMAP), WhatsApp and Google Calendar are managed in the classic dashboard for now.')}</div>
          <Link href="/dashboard" className="cab-btn cab-btn-gold">{tr('Ouvrir dans le dashboard classique', 'Open in the classic dashboard')}</Link>
        </Card>
      </div>
    </>
  )
}
