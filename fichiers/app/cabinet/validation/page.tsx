'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import { lib } from '@/lib/cabinet-os/helpers'
import { useMemo, useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Btn, Card, Empty, Hot, PageHead } from '@/lib/cabinet-os/ui'
import { dayKey, fm, freeSlots, parseDiag, slotLabel } from '@/lib/cabinet-os/helpers'
import { defaultRapport, manquants, titreRapport, versLegacy, type Rapport } from '@/lib/cabinet-os/rapport'
import type { Diag, Prospect } from '@/lib/cabinet-os/types'
import { canalParPays } from '@/lib/pays'
import RapportView from '../rapport-view'

type Pack = { nom: string; prix_indicatif: number; description: string }

const PREFIXE_REJET = '[Rejeté] '
const MANQUE_EN: Record<string, string> = {
  'Solutions déjà essayées': 'Solutions already tried',
  'Nombre de personnes ou d’équipes concernées': 'Number of people or teams concerned',
  'Date de démarrage souhaitée': 'Desired start date',
  'Budget envisagé': 'Planned budget',
}
const MOTIFS = [
  { fr: 'Hors cible', en: 'Out of target', ar: 'خارج الفئة المستهدفة' },
  { fr: 'Besoin non couvert par le catalogue', en: 'Need not covered by the catalogue', ar: 'حاجة غير مغطاة بالكتالوج' },
  { fr: 'Budget insuffisant', en: 'Insufficient budget', ar: 'ميزانية غير كافية' },
  { fr: 'Doublon ou spam', en: 'Duplicate or spam', ar: 'تكرار أو بريد مزعج' },
  { fr: 'Autre', en: 'Other', ar: 'أخرى' },
]
// Canal automatique pour ecrire au prospect : le dernier canal utilise, sinon celui du pays, selon les coordonnees disponibles
function canalContact(p?: Prospect): 'whatsapp' | 'email' | null {
  if (!p) return null
  if (p.dernier_canal_contact === 'whatsapp' && p.telephone) return 'whatsapp'
  if (p.dernier_canal_contact === 'email' && p.email) return 'email'
  if (canalParPays(p.country ?? 'FR') === 'whatsapp' && p.telephone) return 'whatsapp'
  if (p.email) return 'email'
  if (p.telephone) return 'whatsapp'
  return null
}

function Carte({ diag }: { diag: Diag }) {
  const { data, mode, tr, lang, api, notify, reload, addEvent, patchDiag, moveStage, clientName } = useCab()
  const p = data.prospects.find((x) => x.id === diag.target_id)
  const nom = p?.nom ?? (Array.isArray(diag.targets) ? diag.targets[0]?.nom : diag.targets?.nom) ?? '—'
  const rep = useMemo(() => parseDiag(diag.phrase_brute_prospect), [diag.phrase_brute_prospect])
  const brouillon = diag.json_ia_brouillon ?? {}
  const budgetConnu = Boolean(diag.recommandations_json?.segment?.budget_mentionne) || /\d/.test(p?.poste_ou_budget ?? '')
  const manque = manquants(rep, budgetConnu)
  const [r, setR] = useState<Rapport>(() => defaultRapport(rep, brouillon.synthese ?? '', ''))
  const [packs, setPacks] = useState<Pack[]>(() => (brouillon.packs_proposes ?? []) as Pack[])
  const [comm, setComm] = useState(diag.commentaire_expert ?? '')
  const [langue, setLangue] = useState<'fr' | 'en' | 'ar'>(lang)
  const [slot, setSlot] = useState('')
  const [coches, setCoches] = useState<Set<string>>(new Set(manque))
  const [envoi, setEnvoi] = useState(false)
  const slots = useMemo(() => freeSlots(data.events), [data.events])
  const set = <K extends keyof Rapport>(k: K, v: Rapport[K]) => setR((x) => ({ ...x, [k]: v }))
  const loc = locale(lang)

  const [demandeOuverte, setDemandeOuverte] = useState(false)
  const [texteDemande, setTexteDemande] = useState('')
  const [envoiDemande, setEnvoiDemande] = useState(false)
  const [demandeEnvoyee, setDemandeEnvoyee] = useState<string | null>(null)
  const [rejetOuvert, setRejetOuvert] = useState(false)
  const [motif, setMotif] = useState(0)
  const [motifTexte, setMotifTexte] = useState('')
  const [perdu, setPerdu] = useState(false)
  const [rejetEnCours, setRejetEnCours] = useState(false)
  const canal = canalContact(p)
  const libManque = (x: string) => tr(x, MANQUE_EN[x] ?? x)
  const canalLabel = canal === 'whatsapp' ? 'WhatsApp' : canal === 'email' ? tr('e-mail', 'email', 'البريد الإلكتروني') : null

  const textePrepare = () => {
    const l = [...coches]
    const prenom = nom.split(' ')[0]
    const puces = l.map((x) => `• ${libManque(x)}`).join('\n')
    return lang === 'en'
      ? `Hello ${prenom},\n\nThank you for your diagnostic. To offer you a precise solution, could you tell me more about:\n${puces}\n\nThank you in advance.`
      : lang === 'ar'
        ? `مرحباً ${prenom}،\n\nشكراً على تشخيصكم. لأقترح عليكم حلاً دقيقاً، هل يمكنكم توضيح ما يلي:\n${puces}\n\nشكراً مسبقاً.`
        : `Bonjour ${prenom},\n\nMerci pour votre diagnostic. Pour vous proposer une solution précise, pouvez-vous me préciser :\n${puces}\n\nMerci d’avance.`
  }
  const demande = () => { setTexteDemande(textePrepare()); setDemandeOuverte(true) }
  const copierDemande = () => {
    navigator.clipboard?.writeText(texteDemande).catch(() => {})
    notify(tr('Demande copiée : collez-la dans la conversation.', 'Request copied: paste it into the conversation.'))
  }
  const envoyerDemande = async () => {
    if (!texteDemande.trim() || !canal) return
    if (mode === 'demo') return notify(tr('Mode démo : demande non envoyée.', 'Demo mode: request not sent.'))
    setEnvoiDemande(true)
    try {
      const res = await api('/api/cabinet/repondre', { target_id: diag.target_id, canal, message: texteDemande.trim() })
      if (!res.ok) return notify(res.json?.error ?? tr('Envoi impossible', 'Could not send'), 'err')
      setDemandeEnvoyee(`${canalLabel} · ${new Date().toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`)
      setDemandeOuverte(false)
      notify(tr(`Demande envoyée à ${nom} par ${canalLabel}`, `Request sent to ${nom} via ${canalLabel}`, `تم إرسال الطلب إلى ${nom} عبر ${canalLabel}`))
    } finally {
      setEnvoiDemande(false)
    }
  }

  const rejeter = async () => {
    const libelle = MOTIFS[motif].fr + (motifTexte.trim() ? ` — ${motifTexte.trim()}` : '')
    setRejetEnCours(true)
    try {
      if (mode === 'demo') {
        patchDiag(diag.id, { statut_validation: 'rejete', commentaire_expert: PREFIXE_REJET + libelle })
        if (perdu && p) await moveStage(p.id, 'perdu')
        return notify(tr('Mode démo : diagnostic rejeté.', 'Demo mode: diagnostic rejected.'))
      }
      const res = await api('/api/cabinet/diagnostic-statut', { diagnostic_id: diag.id, action: 'rejeter', motif: libelle })
      if (!res.ok) return notify(res.json?.error ?? tr('Rejet impossible', 'Could not reject'), 'err')
      if (perdu && p) await moveStage(p.id, 'perdu')
      notify(tr(`Diagnostic de ${nom} rejeté. Aucun message n’a été envoyé.`, `${nom}’s diagnostic rejected. No message was sent.`, `تم رفض تشخيص ${nom}. لم تُرسل أي رسالة.`))
      await reload()
    } finally {
      setRejetEnCours(false)
    }
  }

  const valider = async () => {
    setEnvoi(true)
    try {
      const legacy = versLegacy(r, brouillon.methodologie ?? 'ADDIE')
      const reunion = slot ? `\n\n${tr('Proposition de réunion', 'Meeting proposal')} : ${slotLabel(slot, loc)}` : ''
      if (mode === 'demo') {
        patchDiag(diag.id, { statut_validation: 'valide_par_expert' })
        notify(tr('Mode démo : rapport non envoyé.', 'Demo mode: report not sent.'))
        return
      }
      const res = await api('/api/diagnostic/validate', {
        diagnostic_id: diag.id,
        json_expert_valide: { ...legacy, rapport: r },
        packs,
        commentaire_expert: `${comm.trim()}${reunion}`.trim(),
        langue_rapport: langue,
      })
      if (!res.ok) return notify(res.json.error ?? tr('Validation impossible', 'Could not validate'), 'err')
      if (slot) {
        const [d, h] = slot.split(' ')
        await addEvent({ titre: `${tr('Réunion rapport', 'Report meeting')} · ${nom}`, description: null, date_evenement: d, type: 'rapport', lien: null, heure_debut: h, duree_minutes: 30, lieu: null, target_id: diag.target_id })
      }
      notify(tr(`Rapport validé et envoyé à ${nom}`, `Report validated and sent to ${nom}`, `تم اعتماد التقرير وإرساله إلى ${nom}`))
      await reload()
    } finally {
      setEnvoi(false)
    }
  }

  const champ = (label: string, node: React.ReactNode) => <div><label className="cab-label">{label}</label>{node}</div>
  return (
    <Card className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2"><Avatar name={nom} size={40} /><div><b>{nom}</b><div className="text-[12px] t-muted">{p?.entreprise_ou_objectif ?? ''} · {new Date(diag.created_at).toLocaleDateString(loc)}</div></div></div>
        <div className="flex items-center gap-2">{p && <Hot p={p} />}<Badge color="#B45309">{tr('À valider', 'To validate')}</Badge></div>
      </div>

      <div className="cab-card cab-card-pad mb-3 text-[13px]">
        <div className="font-semibold mb-1.5">{tr('Diagnostic reçu', 'Diagnostic received')}</div>
        {([
          [tr('Quel est votre défi majeur actuel ?', 'What is your biggest current challenge?'), rep.defiMajeur],
          [tr('Défi / objectif', 'Challenge / goal'), rep.defi],
          [tr('Depuis combien de temps ?', 'For how long?'), rep.depuis],
          [tr('Déjà essayé', 'Already tried'), rep.dejaEssaye],
          [tr('Niveau d’urgence', 'Urgency'), rep.urgence],
          [tr('À votre avis, de quoi avez-vous besoin ?', 'What do you need?'), rep.besoins.join(', ')],
        ] as [string, string][]).map(([l, v]) => (<div key={l} className="mb-1"><span className="t-muted">{l}</span><div>{v || '—'}</div></div>))}
      </div>

      <div className="cab-card cab-card-pad mb-3 text-[13px]">
        <div className="font-semibold mb-1">{tr('Résumé', 'Summary')}</div>
        {brouillon.synthese || diag.recommandations_json?.besoinSousJacent || '—'}
      </div>

      <div className="mb-3">
        <div className="flex items-center justify-between mb-2"><div className="font-semibold">📝 {tr('Rapport structuré rédigé par l’IA', 'Structured report drafted by the AI')}</div>
          <select className="cab-select" style={{ width: 'auto' }} value={r.template} onChange={(e) => setR(defaultRapport({ ...rep, besoins: e.target.value === 'dual' ? ['Formation', 'Coaching'] : [] }, brouillon.synthese ?? '', r.format))}>
            <option value="acc">{tr('Modèle : Plan stratégique d’accompagnement', 'Template: Strategic support plan')}</option>
            <option value="dual">{tr('Modèle : Plan global formation + coaching', 'Template: Global training + coaching plan')}</option>
          </select>
        </div>
        <RapportView r={r} prospect={nom} cabinet={clientName} />
        <details className="mt-2">
          <summary className="cursor-pointer text-[13px] t-muted">{tr('Modifier le texte du rapport', 'Edit the report text')}</summary>
          <div className="grid gap-3 mt-2">
            {champ(tr('Analyse de la situation', 'Situation analysis'), <textarea className="cab-textarea" value={r.analyse} onChange={(e) => set('analyse', e.target.value)} />)}
            {r.template === 'acc' ? champ(tr('Risque à 90 jours', '90-day risk'), <textarea className="cab-textarea" value={r.risque90} onChange={(e) => set('risque90', e.target.value)} />) : (<>
              {champ(tr('Risque côté équipe & formation', 'Team & training risk'), <textarea className="cab-textarea" value={r.risqueEquipe} onChange={(e) => set('risqueEquipe', e.target.value)} />)}
              {champ(tr('Risque côté dirigeant & coaching', 'Leader & coaching risk'), <textarea className="cab-textarea" value={r.risqueDirigeant} onChange={(e) => set('risqueDirigeant', e.target.value)} />)}
              {champ(tr('Recommandation de l’expert', 'Expert recommendation'), <textarea className="cab-textarea" value={r.recommandation} onChange={(e) => set('recommandation', e.target.value)} />)}
            </>)}
            {r.piliers.map((pl, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr]">
                <input className="cab-input" value={pl.nom} onChange={(e) => set('piliers', r.piliers.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)))} />
                <input className="cab-input" value={pl.description} onChange={(e) => set('piliers', r.piliers.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
              </div>
            ))}
            {champ(tr('Format préconisé (service du catalogue)', 'Recommended format (catalogue service)'), (
              <select className="cab-select" value={r.format} onChange={(e) => set('format', e.target.value)}>
                <option value={r.format}>{r.format}</option>
                {data.offres.filter((o) => o.nom !== r.format).map((o) => <option key={o.id} value={o.nom}>{o.nom}</option>)}
              </select>
            ))}
            {r.template === 'acc' && champ(tr('Pourquoi cette recommandation ?', 'Why this recommendation?'), <textarea className="cab-textarea" value={r.pourquoi} onChange={(e) => set('pourquoi', e.target.value)} />)}
          </div>
        </details>
      </div>

      <div className="cab-card cab-card-pad mb-3" style={{ borderColor: manque.length ? '#F59E0B' : '#16A34A' }}>
        <div className="font-semibold mb-1">{manque.length ? `⚠️ ${tr('Informations complémentaires à demander', 'Additional information to request')}` : `✅ ${tr('Dossier complet', 'Complete file')}`}</div>
        {manque.length > 0 && (<>
          <div className="text-[12.5px] t-muted mb-1.5">{tr('L’IA a repéré ce qui manque pour une proposition précise :', 'The AI spotted what is missing for a precise proposal:')}</div>
          {manque.map((m) => <label key={m} className="flex items-center gap-2 text-[13px] py-0.5"><input type="checkbox" checked={coches.has(m)} onChange={() => setCoches((c) => { const n = new Set(c); n.has(m) ? n.delete(m) : n.add(m); return n })} />{libManque(m)}</label>)}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Btn onClick={demande} disabled={coches.size === 0}>{tr('Préparer la demande au prospect', 'Prepare the request to the prospect')}</Btn>
            {demandeEnvoyee && <span className="text-[12px]" style={{ color: '#16A34A' }}>✓ {tr('Demande envoyée', 'Request sent')} · {demandeEnvoyee}</span>}
          </div>
          {demandeOuverte && (
            <div className="mt-2 grid gap-2">
              <textarea className="cab-textarea" rows={7} value={texteDemande} onChange={(e) => setTexteDemande(e.target.value)} />
              <div className="flex flex-wrap items-center gap-2">
                <Btn kind="primary" disabled={envoiDemande || !canal || !texteDemande.trim()} onClick={envoyerDemande}>{canalLabel ? tr(`Envoyer par ${canalLabel}`, `Send via ${canalLabel}`, `الإرسال عبر ${canalLabel}`) : tr('Envoyer', 'Send')}</Btn>
                <Btn onClick={copierDemande}>{tr('Copier le texte', 'Copy the text')}</Btn>
                <Btn onClick={() => setDemandeOuverte(false)}>{tr('Annuler', 'Cancel')}</Btn>
              </div>
              <div className="text-[11.5px] t-muted">{canal ? tr(`Le message part réellement par ${canalLabel} et apparaît dans la boîte de réception. Relisez-le avant l’envoi.`, `The message is really sent via ${canalLabel} and appears in the inbox. Review it before sending.`, `تُرسَل الرسالة فعلياً عبر ${canalLabel} وتظهر في صندوق الوارد. راجعوها قبل الإرسال.`) : tr('Ce prospect n’a ni téléphone ni e-mail : copiez le texte et envoyez-le par un autre canal.', 'This prospect has no phone or email: copy the text and send it another way.')}</div>
            </div>
          )}
        </>)}
      </div>

      <div className="grid gap-3 mb-3">
        <div className="cab-card cab-card-pad">
          <div className="font-semibold mb-2">{tr('Packs proposés', 'Proposed packs')}</div>
          {packs.map((pk, i) => (
            <div key={i} className="grid gap-2 mb-2 sm:grid-cols-[2fr_1fr_3fr_auto]">
              <input className="cab-input" value={pk.nom} onChange={(e) => setPacks(packs.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)))} />
              <input className="cab-input" type="number" value={pk.prix_indicatif} onChange={(e) => setPacks(packs.map((x, j) => (j === i ? { ...x, prix_indicatif: Number(e.target.value) } : x)))} />
              <input className="cab-input" value={pk.description} onChange={(e) => setPacks(packs.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
              <button className="t-muted text-[12px]" onClick={() => setPacks(packs.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
          <select className="cab-select" value="" onChange={(e) => { const o = data.offres.find((x) => x.id === e.target.value); if (o) setPacks([...packs, { nom: o.nom, prix_indicatif: o.prix ?? 0, description: o.description ?? '' }]) }}>
            <option value="">{tr('+ Ajouter un service du catalogue', '+ Add a catalogue service')}</option>
            {data.offres.map((o) => <option key={o.id} value={o.id}>{o.nom}{o.prix != null ? ` · ${fm(o.prix)} TND` : ''}</option>)}
          </select>
        </div>
        {champ(tr('Commentaire d’expert (ajouté au rapport)', 'Expert comment (added to the report)'), <textarea className="cab-textarea" value={comm} onChange={(e) => setComm(e.target.value)} placeholder={tr('Votre analyse personnelle…', 'Your personal analysis…')} />)}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {champ(tr('Langue du rapport', 'Report language'), <select className="cab-select" value={langue} onChange={(e) => setLangue(e.target.value as 'fr' | 'en' | 'ar')}><option value="fr">Français</option><option value="en">English</option><option value="ar">العربية</option></select>)}
        {champ(tr('Réserver un créneau de réunion', 'Book a meeting slot'), (
          <select className="cab-select" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="">{tr('Sans réunion', 'No meeting')}</option>
            {slots.map((s) => <option key={s} value={s}>📅 {slotLabel(s, loc)}</option>)}
          </select>
        ))}
        <Btn kind="primary" disabled={envoi} onClick={valider}>{tr('Valider et envoyer le rapport', 'Validate and send the report')}</Btn>
        <Btn kind="danger" disabled={envoi} onClick={() => setRejetOuvert(!rejetOuvert)}>{tr('Rejeter ce diagnostic', 'Reject this diagnostic')}</Btn>
      </div>
      {rejetOuvert && (
        <div className="cab-card cab-card-pad mt-3" style={{ borderColor: '#DC2626' }}>
          <div className="font-semibold mb-2">{tr('Rejeter ce diagnostic', 'Reject this diagnostic')}</div>
          <div className="grid gap-2 sm:grid-cols-2">
            <select className="cab-select" value={motif} onChange={(e) => setMotif(Number(e.target.value))}>{MOTIFS.map((m, i) => <option key={m.fr} value={i}>{lib(m, lang)}</option>)}</select>
            <input className="cab-input" value={motifTexte} maxLength={200} onChange={(e) => setMotifTexte(e.target.value)} placeholder={tr('Précision (facultatif)', 'Details (optional)')} />
          </div>
          <label className="flex items-center gap-2 text-[13px] mt-2"><input type="checkbox" checked={perdu} onChange={(e) => setPerdu(e.target.checked)} />{tr('Passer aussi le prospect à l’étape « Perdu »', 'Also move the prospect to the “Lost” stage')}</label>
          <div className="flex gap-2 mt-3"><Btn kind="danger" disabled={rejetEnCours} onClick={rejeter}>{tr('Confirmer le rejet', 'Confirm rejection')}</Btn><Btn onClick={() => setRejetOuvert(false)}>{tr('Annuler', 'Cancel')}</Btn></div>
          <div className="text-[11.5px] t-muted mt-2">{tr('Aucun message n’est envoyé au prospect. Vous pourrez rouvrir le diagnostic depuis la liste des rejetés.', 'No message is sent to the prospect. You can reopen the diagnostic from the rejected list.')}</div>
        </div>
      )}
      <div className="text-[11.5px] t-muted mt-2">{tr(`Le lien du rapport part automatiquement par le canal adapté au pays du prospect (WhatsApp ou e-mail). Titre du rapport : « ${titreRapport(r.template)} ». Le créneau choisi est ajouté au calendrier et mentionné dans le rapport (${dayKey(new Date())}).`, `The report link is sent automatically via the channel suited to the prospect's country (WhatsApp or email). Report title: “${titreRapport(r.template)}”. The chosen slot is added to the calendar and mentioned in the report.`, `يُرسَل رابط التقرير تلقائياً عبر القناة المناسبة لبلد العميل المحتمل (واتساب أو بريد إلكتروني). عنوان التقرير: «${titreRapport(r.template)}». يُضاف الموعد المختار إلى التقويم ويُذكر في التقرير (${dayKey(new Date())}).`)}</div>
    </Card>
  )
}

export default function Page() {
  const { data, tr, mode, api, notify, reload, patchDiag } = useCab()
  const attente = data.diagnostics.filter((d) => d.statut_validation === 'en_attente_validation')
  const envoyes = data.diagnostics.filter((d) => d.statut_validation === 'valide_par_expert').slice(0, 8)
  const rejetes = data.diagnostics.filter((d) => d.statut_validation === 'rejete').slice(0, 8)
  const rouvrir = async (id: string) => {
    if (mode === 'demo') { patchDiag(id, { statut_validation: 'en_attente_validation', commentaire_expert: null }); return notify(tr('Mode démo : diagnostic rouvert.', 'Demo mode: diagnostic reopened.')) }
    const res = await api('/api/cabinet/diagnostic-statut', { diagnostic_id: id, action: 'rouvrir' })
    if (!res.ok) return notify(res.json?.error ?? tr('Réouverture impossible', 'Could not reopen'), 'err')
    notify(tr('Diagnostic rouvert', 'Diagnostic reopened'))
    await reload()
  }
  return (
    <>
      <PageHead title={tr('Validation', 'Validation', 'الاعتماد')} sub={tr('Diagnostics reçus : relisez le rapport rédigé par l’IA, complétez si besoin, puis validez et envoyez.', 'Received diagnostics: review the AI-drafted report, complete if needed, then validate and send.')} />
      {attente.length === 0 ? <Card><Empty title={tr('Aucun diagnostic à valider', 'No diagnostic to validate')} sub={tr('Ils arrivent ici dès que le prospect répond.', 'They appear here as soon as the prospect replies.')} /></Card> : attente.map((d) => <Carte key={d.id} diag={d} />)}
      {envoyes.length > 0 && (
        <Card>
          <div className="font-semibold mb-2">{tr('Rapports envoyés', 'Reports sent')}</div>
          {envoyes.map((d) => <div key={d.id} className="flex justify-between py-1.5 text-[13px]" style={{ borderBottom: '1px solid var(--border)' }}><span>{Array.isArray(d.targets) ? d.targets[0]?.nom : d.targets?.nom}</span><Badge color="#16A34A">{tr('Envoyé', 'Sent')}</Badge></div>)}
        </Card>
      )}
      {rejetes.length > 0 && (
        <Card className="mt-4">
          <div className="font-semibold mb-2">{tr('Diagnostics rejetés', 'Rejected diagnostics')}</div>
          {rejetes.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 py-1.5 text-[13px]" style={{ borderBottom: '1px solid var(--border)' }}>
              <span><b>{Array.isArray(d.targets) ? d.targets[0]?.nom : d.targets?.nom}</b><span className="t-muted"> · {(d.commentaire_expert ?? '').replace(PREFIXE_REJET, '') || '—'}</span></span>
              <button className="cab-chip" onClick={() => rouvrir(d.id)}>{tr('Rouvrir', 'Reopen')}</button>
            </div>
          ))}
        </Card>
      )}
    </>
  )
}
