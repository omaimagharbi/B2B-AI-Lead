'use client'

import { SERVICE_TYPES } from '@/lib/cabinet-os/types'
import { lib } from '@/lib/cabinet-os/helpers'
import { canalNom } from '@/lib/cabinet-os/helpers'

import { useMemo, useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Btn, Card, Empty, Hot, Modal, PageHead } from '@/lib/cabinet-os/ui'
import type { Prospect } from '@/lib/cabinet-os/types'

const ETAPES_ELIGIBLES = ['discussion_engagee', 'qualifie', 'rdv_planifie']
type Canal = 'whatsapp' | 'email' | 'linkedin' | 'facebook'
const CANAUX: { v: Canal; l: string }[] = [
  { v: 'whatsapp', l: 'WhatsApp' }, { v: 'email', l: 'E-mail' }, { v: 'linkedin', l: 'LinkedIn' }, { v: 'facebook', l: 'Facebook Messenger' },
]
type Prepare = { message: string; diagnosticId: string; canal: Canal; verifie: boolean }

const DEFIS = ['📊 Performance & Efficacité', '⏳ Organisation & Temps', '🤝 Management & Cohésion', '💻 Outils & Digitalisation']
const BESOINS = ['Formation', 'Coaching', 'Accompagnement', 'Conseil / Audit', 'Autre', 'Je ne sais pas encore']

// Apercu du formulaire tel que le prospect le verra (memes questions, meme ordre que la page publique)
function FormPreview({ particulier }: { particulier: boolean }) {
  const { tr } = useCab()
  const ph = (t: string) => <div className="cab-input" style={{ opacity: 0.6 }}>{t}</div>
  return (
    <div className="cab-card cab-card-pad" style={{ background: 'var(--soft)' }}>
      <div className="text-center font-bold text-[17px]">{tr('Décrivez votre situation', 'Describe your situation')}</div>
      <div className="text-center text-[12.5px] t-muted mb-3">{tr('Un expert étudiera votre dossier personnellement et vous recontactera avec une solution sur-mesure.', 'An expert will personally review your case and get back to you with a tailored solution.')}</div>
      <div className="text-[13px] font-semibold mb-1.5">1. {tr('Quel est votre défi majeur actuel ?', 'What is your biggest current challenge?')}</div>
      <div className="grid gap-2 sm:grid-cols-2 mb-2">{DEFIS.map((d) => <div key={d} className="cab-card cab-card-pad text-[13px]">{d}</div>)}</div>
      {ph(tr('Autre (précisez votre défi)…', 'Other (please specify)…'))}
      <div className="text-[13px] font-semibold mt-3 mb-1">2. {particulier ? tr('Quel est l’objectif ou le blocage que vous cherchez à résoudre ?', 'What goal or obstacle are you trying to solve?') : tr('Quel est le principal défi de votre entreprise ou équipe ?', 'What is the main challenge your company or team is facing?')}</div>
      {ph(tr('Décrivez la situation avec le plus de détails possible…', 'Describe the situation in as much detail as possible…'))}
      <div className="text-[13px] font-semibold mt-3 mb-1">3. {tr('Depuis combien de temps rencontrez-vous cette situation ?', 'How long have you been facing this situation?')}</div>
      {ph(tr('Moins d’1 mois · 1 à 6 mois · Plus de 6 mois', 'Under 1 month · 1 to 6 months · Over 6 months'))}
      <div className="text-[13px] font-semibold mt-3 mb-1">4. {tr('Qu’avez-vous déjà essayé pour y remédier ? (optionnel)', 'What have you already tried? (optional)')}</div>
      {ph(tr('Ex : formation en interne, prestataire externe, rien pour l’instant…', 'E.g. in-house training, external provider, nothing yet…'))}
      <div className="text-[13px] font-semibold mt-3 mb-1">5. {tr('Quel est votre niveau d’urgence pour agir ?', 'How urgent is it for you to act?')}</div>
      {ph(tr('Pas pressé · Modéré · Urgent', 'Not in a hurry · Moderate · Urgent'))}
      <div className="text-[13px] font-semibold mt-3 mb-1">6. {tr('À votre avis, de quoi avez-vous besoin ?', 'In your opinion, what do you need?')}</div>
      <div className="flex flex-wrap gap-2">{BESOINS.map((b) => <span key={b} className="cab-badge" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)' }}>☐ {b}</span>)}</div>
    </div>
  )
}

export default function Page() {
  const { data, mode, tr, lang, api, notify, reload, etapes } = useCab()
  const [canaux, setCanaux] = useState<Record<string, Canal>>({})
  const [prep, setPrep] = useState<Record<string, Prepare>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const diagDe = (id: string) => data.diagnostics.find((d) => d.target_id === id)
  const lignes = useMemo(
    () => data.prospects.filter((p) => ETAPES_ELIGIBLES.includes(p.etape_pipeline)).filter((p) => { const d = diagDe(p.id); return !d || d.statut_validation === 'brouillon_ia' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.prospects, data.diagnostics]
  )
  const canalDe = (p: Prospect): Canal => canaux[p.id] ?? (p.telephone ? 'whatsapp' : 'email')

  // Etape 1 : prepare le texte exact (cree le diagnostic et son lien) sans rien envoyer
  const preparer = async (p: Prospect) => {
    const canal = canalDe(p)
    setBusy(p.id)
    try {
      if (mode === 'demo') {
        setPrep((x) => ({ ...x, [p.id]: { message: `Bonjour ${p.nom},\n\nPiloBrain vous invite à décrire votre situation (15 secondes), un expert étudiera votre dossier personnellement :\nhttps://exemple.pilobrain.app/diagnostic/demo`, diagnosticId: 'demo', canal, verifie: false } }))
        setOpen(p.id)
        return
      }
      const r = await api('/api/outreach/send', { target_id: p.id, type_envoi: 'diagnostic', previsualiser: true, canal_force: canal, relance_diagnostic: true, diagnostic_id_existant: prep[p.id]?.diagnosticId ?? diagDe(p.id)?.id })
      if (!r.ok) return notify(r.json.error ?? tr('Préparation impossible', 'Could not prepare'), 'err')
      setPrep((x) => ({ ...x, [p.id]: { message: r.json.message, diagnosticId: r.json.diagnostic_id, canal, verifie: false } }))
      setOpen(p.id)
    } finally {
      setBusy(null)
    }
  }

  // Etape 2 : envoi reel (WhatsApp / e-mail automatiques ; LinkedIn / Facebook = texte a copier-coller)
  const envoyer = async (p: Prospect) => {
    const pr = prep[p.id]
    if (!pr) return
    setBusy(p.id)
    try {
      if (mode === 'demo') {
        notify(tr('Mode démo : rien n’est envoyé.', 'Demo mode: nothing is sent.'))
        setOpen(null)
        return
      }
      if (pr.canal === 'linkedin' || pr.canal === 'facebook') {
        try { await navigator.clipboard.writeText(pr.message) } catch {}
      }
      const r = await api('/api/outreach/send', { target_id: p.id, type_envoi: 'diagnostic', canal_force: pr.canal, relance_diagnostic: true, diagnostic_id_existant: pr.diagnosticId, message_final: pr.message })
      if (!r.ok) return notify(r.json.error ?? tr('Envoi impossible', 'Could not send'), 'err')
      notify(pr.canal === 'linkedin' || pr.canal === 'facebook' ? tr('Texte copié : collez-le dans la conversation.', 'Text copied: paste it into the conversation.') : tr(`Diagnostic envoyé à ${p.nom}`, `Diagnostic sent to ${p.nom}`, `تم إرسال التشخيص إلى ${p.nom}`))
      setPrep((x) => { const n = { ...x }; delete n[p.id]; return n })
      setOpen(null)
      await reload()
    } finally {
      setBusy(null)
    }
  }

  const cur = open ? data.prospects.find((p) => p.id === open) : null
  return (
    <>
      <PageHead title={tr('Diagnostic', 'Diagnostic', 'التشخيص')} sub={tr('Prospects engagés dans une discussion : vérifiez le contenu, puis envoyez-leur le diagnostic sur le canal de votre choix.', 'Prospects in a discussion: check the content, then send them the diagnostic on the channel of your choice.')} />
      <Card pad={false}>
        {lignes.length === 0 ? (
          <Empty title={tr('Aucun prospect à qui envoyer un diagnostic', 'No prospect to send a diagnostic to')} sub={tr('Faites avancer des prospects à l’étape « Discussion engagée », « Qualifié » ou « Rendez-vous planifié » dans le pipeline.', 'Move prospects to “Discussion”, “Qualified” or “Meeting scheduled” in the pipeline.')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="cab-table">
              <thead><tr><th>{tr('Prospect', 'Prospect')}</th><th>{tr('Service visé', 'Target service', 'الخدمة المستهدفة')}</th><th>{tr('Étape', 'Stage')}</th><th>{tr('Chaleur', 'Heat')}</th><th>{tr('Contenu à envoyer', 'Content to send')}</th><th>{tr('Diagnostic', 'Diagnostic')}</th><th>{tr('Envoyer via', 'Send via')}</th><th /></tr></thead>
              <tbody>
                {lignes.map((p) => {
                  const d = diagDe(p.id)
                  const pr = prep[p.id]
                  return (
                    <tr key={p.id}>
                      <td><div className="flex items-center gap-2"><Avatar name={p.nom} size={30} /><div><b>{p.nom}</b><div className="text-[11.5px] t-muted">{[/^budget/i.test(p.poste_ou_budget ?? '') ? null : p.poste_ou_budget, p.entreprise_ou_objectif].filter(Boolean).join(' · ')}</div></div></div></td>
                      <td className="text-[13px]">{(() => { const o = data.offres.find((x) => x.nom === p.offre_visee); const t = o ? SERVICE_TYPES.find((x) => x.v === o.type_service) : null; return p.offre_visee ? (t ? `${lib(t, lang)} · ${p.offre_visee}` : p.offre_visee) : '—' })()}</td>
                      <td><Badge color="#2563EB">{etapes.find((e) => e.etape === p.etape_pipeline)?.label ?? p.etape_pipeline}</Badge></td>
                      <td><Hot p={p} /></td>
                      <td>
                        {pr?.verifie ? <Badge color="#16A34A">✓ {tr('Vérifié', 'Checked')}</Badge> : <Badge color="#B45309">{tr('À vérifier', 'To check')}</Badge>}
                        <div><button className="text-[12px] underline" style={{ color: 'var(--blue)' }} disabled={busy === p.id} onClick={() => (pr ? setOpen(p.id) : preparer(p))}>{tr('Vérifier le contenu', 'Check the content')}</button></div>
                      </td>
                      <td>{d ? <Badge color="#7C3AED">{tr('Envoyé, en attente de réponse', 'Sent, awaiting reply')}</Badge> : <Badge color="#B45309">{tr('À envoyer', 'To send')}</Badge>}</td>
                      <td>
                        <select className="cab-select" style={{ minWidth: 150, padding: '5px 8px' }} value={canalDe(p)} onChange={(e) => { setCanaux({ ...canaux, [p.id]: e.target.value as Canal }); setPrep((x) => { const n = { ...x }; delete n[p.id]; return n }) }}>
                          {CANAUX.map((c) => <option key={c.v} value={c.v}>{canalNom(c, lang)}</option>)}
                        </select>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <Btn kind="primary" disabled={busy === p.id} onClick={() => (pr?.verifie ? envoyer(p) : preparer(p))}>{d ? tr('Renvoyer', 'Resend') : tr('Envoyer le diagnostic', 'Send the diagnostic')}</Btn>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="text-[12px] t-muted mt-3">{tr('WhatsApp et e-mail partent automatiquement. LinkedIn et Facebook ne peuvent pas être automatisés : le texte est copié pour que vous le colliez vous-même.', 'WhatsApp and email are sent automatically. LinkedIn and Facebook cannot be automated: the text is copied for you to paste yourself.')}</div>
      {cur && prep[cur.id] && (
        <Modal title={tr('📋 Vérifier avant envoi', '📋 Check before sending')} onClose={() => setOpen(null)} wide>
          <div className="text-[13px] t-muted mb-2">{tr(`Ce texte sera envoyé par ${prep[cur.id].canal} à ${cur.nom}. Relisez-le (et modifiez-le si besoin) avant de confirmer.`, `This text will be sent via ${prep[cur.id].canal} to ${cur.nom}. Read it (and edit if needed) before confirming.`, `سيُرسَل هذا النص عبر ${prep[cur.id].canal} إلى ${cur.nom}. راجعوه (وعدّلوه عند الحاجة) قبل التأكيد.`)}</div>
          <textarea className="cab-textarea" style={{ minHeight: 150 }} value={prep[cur.id].message} onChange={(e) => setPrep((x) => ({ ...x, [cur.id]: { ...x[cur.id], message: e.target.value, verifie: false } }))} />
          {(prep[cur.id].canal === 'linkedin' || prep[cur.id].canal === 'facebook') && <div className="text-[12px] t-muted mt-1.5">{tr('Ce canal n’est pas automatisé : le texte sera copié, collez-le dans la conversation.', 'This channel is not automated: the text will be copied, paste it into the conversation.')}</div>}
          <div className="font-semibold text-[13.5px] mt-4 mb-2">{tr('Ce que verra le prospect', 'What the prospect will see')}</div>
          <FormPreview particulier={false} />
          <div className="flex flex-wrap justify-end gap-2 mt-4">
            <Btn onClick={() => setOpen(null)}>{tr('Annuler', 'Cancel')}</Btn>
            <Btn onClick={() => { setPrep((x) => ({ ...x, [cur.id]: { ...x[cur.id], verifie: true } })); setOpen(null) }}>{tr('Marquer comme vérifié', 'Mark as checked')}</Btn>
            <Btn kind="primary" disabled={busy === cur.id} onClick={() => envoyer(cur)}>✅ {prep[cur.id].canal === 'linkedin' || prep[cur.id].canal === 'facebook' ? tr('Copier et marquer envoyé', 'Copy and mark as sent') : tr('Envoyer maintenant', 'Send now')}</Btn>
          </div>
        </Modal>
      )}
    </>
  )
}
