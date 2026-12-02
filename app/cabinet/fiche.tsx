'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import { useState } from 'react'
import Link from 'next/link'
import { useCab } from '@/lib/cabinet-os/store'
import { descriptionEtape } from '@/lib/vocabulaire'
import { Avatar, Badge, Btn, Hot, Modal } from '@/lib/cabinet-os/ui'
import { STAGE_WEIGHT, srcLabel, chaleur, origine } from '@/lib/cabinet-os/helpers'

// Fiche complete d'un prospect : coordonnees, etape (deplacement manuel), chaleur et ses facteurs, signal IA, parcours, notes
export default function Fiche({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, etapes, moveStage, updateProspect, hasVise, addNote, tr, lang } = useCab()
  const [note, setNote] = useState('')
  const p = data.prospects.find((x) => x.id === id)
  if (!p) return null
  const notes = data.notes[p.id] ?? []
  const msgs = data.messages.filter((m) => m.target_id === p.id)
  const o = origine(p)
  const score = chaleur(p)
  const facteurs: [string, number][] = [
    [tr('Avancement dans le pipeline', 'Pipeline progress'), STAGE_WEIGHT[p.etape_pipeline] ?? 0],
    [tr('Engagement (messages reçus)', 'Engagement (messages received)'), Math.min(100, msgs.length * 30)],
    [tr('Relances effectuées', 'Follow-ups made'), Math.min(100, (p.nb_relances ?? 0) * 25)],
  ]
  const signal =
    p.signal_ia ||
    (score >= 70
      ? tr('Forte intention : proposez un rendez-vous cette semaine.', 'Strong intent: propose a meeting this week.')
      : score >= 40
        ? tr('Intérêt réel mais pas encore décidé : envoyez le diagnostic puis relancez sous 48 h.', 'Real interest but undecided: send the diagnostic then follow up within 48 h.')
        : tr('Peu d’engagement pour l’instant : gardez en veille et relancez avec un contenu utile.', 'Low engagement so far: keep warm and follow up with useful content.'))
  const parcours: [string, string][] = [
    [tr('Cible ajoutée', 'Target added'), p.created_at ? new Date(p.created_at).toLocaleDateString(locale(lang)) : ''],
    ...(p.derniere_relance_at ? ([[tr('Dernière relance', 'Last follow-up'), new Date(p.derniere_relance_at).toLocaleDateString(locale(lang))]] as [string, string][]) : []),
    ...msgs.slice(0, 3).map((m) => [`${tr('Message reçu', 'Message received')} · ${m.canal ?? ''}`, new Date(m.created_at).toLocaleDateString(locale(lang))] as [string, string]),
  ]
  return (
    <Modal title={tr('Fiche du prospect', 'Prospect file')} onClose={onClose} wide>
      <div className="flex items-center gap-3 mb-3">
        <Avatar name={p.nom} size={48} />
        <div>
          <div className="font-bold text-[17px]">{p.nom}</div>
          <div className="text-[13px] t-muted">{[p.entreprise_ou_objectif, p.poste_ou_budget].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        <Hot p={p} />
        <Badge color={o.type === 'outbound' ? '#2563EB' : '#16A34A'}>{o.type === 'outbound' ? tr('↗ Outbound', '↗ Outbound', '↗ صادر') : tr('↙ Inbound', '↙ Inbound', '↙ وارد')}{o.source ? ` · ${srcLabel(o.source, lang)}` : ''}</Badge>
        {p.segment_urgence && <Badge color="#B45309">{p.segment_urgence}</Badge>}
        {p.segment_categorie && <Badge color="#64748B">{p.segment_categorie}</Badge>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 mb-4">
        <div className="cab-card cab-card-pad text-[13px]">
          <div className="font-semibold mb-1">{tr('Coordonnées', 'Contact')}</div>
          <div>📞 {p.telephone ?? '—'}</div>
          <div>✉️ {p.email ?? '—'}</div>
          <div>🌍 {p.country ?? '—'}</div>
        </div>
        <div className="mb-3" style={{ display: hasVise ? 'block' : 'none' }}>
          <div className="font-semibold mb-1">{tr('Service visé', 'Target service', 'الخدمة المستهدفة')}</div>
          <select className="cab-select" value={p.offre_visee ?? ''} onChange={(e) => updateProspect(p.id, { offre_visee: e.target.value || null })}>
            <option value="">—</option>
            {data.offres.map((o) => <option key={o.id} value={o.nom}>{o.nom}</option>)}
            {p.offre_visee && !data.offres.some((o) => o.nom === p.offre_visee) && <option value={p.offre_visee}>{p.offre_visee}</option>}
          </select>
        </div>
        <div className="cab-card cab-card-pad text-[13px]">
          <div className="font-semibold mb-1">{tr('Étape (déplacement manuel)', 'Stage (manual move)')}</div>
          <select className="cab-select" value={p.etape_pipeline} onChange={(e) => moveStage(p.id, e.target.value)}>
            {!etapes.some((e) => e.etape === p.etape_pipeline) && <option value={p.etape_pipeline}>{p.etape_pipeline}</option>}
            {etapes.map((e) => <option key={e.etape} value={e.etape}>{e.label}</option>)}
          </select>
          <div className="t-muted mt-2 text-[12px]">{descriptionEtape(p.etape_pipeline, lang)}</div>
        </div>
      </div>
      <div className="cab-card cab-card-pad mb-4">
        <div className="font-semibold mb-2">🔥 {tr(`Pourquoi ${score}/100 ?`, `Why ${score}/100?`, `لماذا ${score}/100؟`)}</div>
        {facteurs.map(([l, v]) => (
          <div key={l} className="mb-2">
            <div className="flex justify-between text-[12.5px]"><span>{l}</span><b>{Math.round(v)} %</b></div>
            <div className="cab-bar"><i style={{ width: `${v}%`, background: '#EF4444' }} /></div>
          </div>
        ))}
        <div className="text-[11.5px] t-muted">{tr('Le score affiché est celui calculé par la plateforme ; les barres montrent les facteurs observables.', 'The displayed score is the one computed by the platform; the bars show observable factors.')}</div>
      </div>
      <div className="cab-card cab-card-pad mb-4 text-[13px]"><div className="font-semibold mb-1">💡 {tr('Signal IA', 'AI signal')}</div>{signal}</div>
      <div className="cab-card cab-card-pad mb-4 text-[13px]">
        <div className="font-semibold mb-1">🧭 {tr('Parcours', 'Journey')}</div>
        {parcours.map(([a, b], i) => <div key={i} className="flex justify-between py-0.5"><span>{a}</span><span className="t-muted">{b}</span></div>)}
      </div>
      <div className="cab-card cab-card-pad mb-4 text-[13px]">
        <div className="font-semibold mb-2">{tr('Notes', 'Notes')}</div>
        {notes.map((n) => <div key={n.id} className="mb-1.5">• {n.contenu} <span className="t-muted text-[11.5px]">{new Date(n.created_at).toLocaleDateString()}</span></div>)}
        <div className="flex gap-2 mt-2">
          <input className="cab-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('Ajouter une note…', 'Add a note…')} />
          <Btn onClick={async () => { await addNote(p.id, note); setNote('') }}>{tr('Ajouter', 'Add')}</Btn>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/cabinet/diagnostic" className="cab-btn cab-btn-primary">{tr('Envoyer le diagnostic', 'Send the diagnostic')}</Link>
        <Link href="/cabinet/inbox" className="cab-btn">{tr('Ouvrir la conversation', 'Open conversation')}</Link>
        <Link href="/cabinet/calendrier" className="cab-btn">{tr('Planifier un rendez-vous', 'Schedule a meeting')}</Link>
      </div>
    </Modal>
  )
}
