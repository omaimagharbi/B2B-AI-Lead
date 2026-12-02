'use client'

import { useMemo, useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Btn, Card, Empty, Hot, PageHead } from '@/lib/cabinet-os/ui'
import { dayKey, fm, freeSlots, parseDiag, slotLabel } from '@/lib/cabinet-os/helpers'
import { defaultRapport, manquants, titreRapport, versLegacy, type Rapport } from '@/lib/cabinet-os/rapport'
import type { Diag } from '@/lib/cabinet-os/types'
import RapportView from '../rapport-view'

type Pack = { nom: string; prix_indicatif: number; description: string }

function Carte({ diag }: { diag: Diag }) {
  const { data, mode, tr, lang, api, notify, reload, addEvent, patchDiag, clientName } = useCab()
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
  const loc = lang === 'en' ? 'en-GB' : 'fr-FR'

  const demande = () => {
    const l = [...coches]
    const txt = `Bonjour ${nom.split(' ')[0]},\n\nMerci pour votre diagnostic. Pour vous proposer une solution précise, pouvez-vous me préciser :\n${l.map((x) => `• ${x}`).join('\n')}\n\nMerci d’avance.`
    navigator.clipboard?.writeText(txt).catch(() => {})
    notify(tr('Demande copiée : collez-la dans la conversation.', 'Request copied: paste it into the conversation.'))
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
      notify(tr(`Rapport validé et envoyé à ${nom}`, `Report validated and sent to ${nom}`))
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
          {manque.map((m) => <label key={m} className="flex items-center gap-2 text-[13px] py-0.5"><input type="checkbox" checked={coches.has(m)} onChange={() => setCoches((c) => { const n = new Set(c); n.has(m) ? n.delete(m) : n.add(m); return n })} />{m}</label>)}
          <Btn className="mt-2" onClick={demande}>{tr('Copier la demande au prospect', 'Copy the request to the prospect')}</Btn>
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
      </div>
      <div className="text-[11.5px] t-muted mt-2">{tr(`Le lien du rapport part automatiquement par le canal adapté au pays du prospect (WhatsApp ou e-mail). Titre du rapport : « ${titreRapport(r.template)} ». Le créneau choisi est ajouté au calendrier et mentionné dans le rapport (${dayKey(new Date())}).`, `The report link is sent automatically via the channel suited to the prospect's country (WhatsApp or email). Report title: “${titreRapport(r.template)}”. The chosen slot is added to the calendar and mentioned in the report.`)}</div>
    </Card>
  )
}

export default function Page() {
  const { data, tr } = useCab()
  const attente = data.diagnostics.filter((d) => d.statut_validation === 'en_attente_validation')
  const envoyes = data.diagnostics.filter((d) => d.statut_validation === 'valide_par_expert').slice(0, 8)
  return (
    <>
      <PageHead title="Validation" sub={tr('Diagnostics reçus : relisez le rapport rédigé par l’IA, complétez si besoin, puis validez et envoyez.', 'Received diagnostics: review the AI-drafted report, complete if needed, then validate and send.')} />
      {attente.length === 0 ? <Card><Empty title={tr('Aucun diagnostic à valider', 'No diagnostic to validate')} sub={tr('Ils arrivent ici dès que le prospect répond.', 'They appear here as soon as the prospect replies.')} /></Card> : attente.map((d) => <Carte key={d.id} diag={d} />)}
      {envoyes.length > 0 && (
        <Card>
          <div className="font-semibold mb-2">{tr('Rapports envoyés', 'Reports sent')}</div>
          {envoyes.map((d) => <div key={d.id} className="flex justify-between py-1.5 text-[13px]" style={{ borderBottom: '1px solid var(--border)' }}><span>{Array.isArray(d.targets) ? d.targets[0]?.nom : d.targets?.nom}</span><Badge color="#16A34A">{tr('Envoyé', 'Sent')}</Badge></div>)}
        </Card>
      )}
    </>
  )
}
