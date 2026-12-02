'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import { lib } from '@/lib/cabinet-os/helpers'
import Link from 'next/link'
import { useState } from 'react'
import { CalendarDays, Star, Trophy } from 'lucide-react'
import { useCab } from '@/lib/cabinet-os/store'
import { Badge, Btn, Card, CardTitle, Empty, Field, Kpi, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { SERVICE_TYPES, type ServiceType, type Session } from '@/lib/cabinet-os/types'
import { dayKey, fm, hhmm } from '@/lib/cabinet-os/helpers'

// Sessions : programmees et historique. Cette categorie alimente Marketing / Sales / Strategie.
export default function Page() {
  const { data, tr, lang, addSession, updateSession, removeSession, addEvent, mode } = useCab()
  const [tab, setTab] = useState<'prog' | 'hist'>('prog')
  const [add, setAdd] = useState(false)
  const [close, setClose] = useState<Session | null>(null)
  const [f, setF] = useState({ offre: '', titre: '', type: 'formation' as ServiceType, date: dayKey(new Date()), heure: '09:00', duree: '420', lieu: '', places: '12', calendrier: true })
  const [c, setC] = useState({ inscrits: '', satisfaction: '', ca: '', resultat: '' })
  const loc = locale(lang)
  const label = (v: ServiceType) => { const s = SERVICE_TYPES.find((x) => x.v === v)!; return lib(s, lang) }
  const prog = data.sessions.filter((s) => s.statut === 'programmee').sort((a, b) => a.date_session.localeCompare(b.date_session))
  const hist = data.sessions.filter((s) => s.statut === 'terminee').sort((a, b) => b.date_session.localeCompare(a.date_session))
  const pct = (s: Session) => (s.places ? Math.round((s.inscrits / s.places) * 100) : 0)
  const fill = hist.length ? Math.round((hist.reduce((a, s) => a + s.inscrits, 0) / Math.max(1, hist.reduce((a, s) => a + s.places, 0))) * 100) : 0
  const notes = hist.filter((s) => s.satisfaction != null)
  const sat = notes.length ? notes.reduce((a, s) => a + (s.satisfaction ?? 0), 0) / notes.length : 0
  const ca = hist.reduce((a, s) => a + (s.chiffre_affaires ?? 0), 0)
  const pleines = hist.filter((s) => pct(s) >= 95).map((s) => s.titre)
  const faibles = hist.filter((s) => pct(s) < 50).map((s) => s.titre)
  const dateFmt = (d: string) => new Date(d + 'T12:00').toLocaleDateString(loc, { day: 'numeric', month: 'short' })

  const save = async () => {
    const titre = f.titre.trim() || f.offre
    if (!titre) return
    const offre = data.offres.find((o) => o.nom === f.offre)
    const ok = await addSession({ offre_id: offre?.id ?? null, titre, type_service: offre?.type_service ?? f.type, date_session: f.date, heure_debut: f.heure, duree_minutes: Number(f.duree) || null, lieu: f.lieu || null, places: Number(f.places) || 12, inscrits: 0, statut: 'programmee', satisfaction: null, chiffre_affaires: null, resultat: null })
    if (ok) {
      if (f.calendrier) await addEvent({ titre, description: null, date_evenement: f.date, type: 'session', lien: null, heure_debut: f.heure, duree_minutes: Number(f.duree) || null, lieu: f.lieu || null, target_id: null })
      setAdd(false)
    }
  }
  const cloturer = async () => {
    if (!close) return
    await updateSession(close.id, { statut: 'terminee', inscrits: Number(c.inscrits) || close.inscrits, satisfaction: c.satisfaction ? Number(c.satisfaction) : null, chiffre_affaires: c.ca ? Number(c.ca) : null, resultat: c.resultat || null })
    setClose(null)
  }

  return (
    <>
      <PageHead title={tr('Sessions', 'Sessions', 'الجلسات')} sub={tr('Vos sessions de formation, coaching et accompagnement : programmées et historique. Cette catégorie alimente Marketing / Sales / Stratégie.', 'Your training, coaching and support sessions: scheduled and history. This category feeds Marketing / Sales / Strategy.')} right={<Btn kind="gold" onClick={() => setAdd(true)}>{tr('Ajouter une session', 'Add a session')}</Btn>} />
      {!data.sessionsOk && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('La table des sessions n’existe pas encore : exécutez 85_cabinet_os_lot2.sql dans Supabase.', 'The sessions table does not exist yet: run 85_cabinet_os_lot2.sql in Supabase.')}</div>}
      <div className="flex gap-2 mb-4">
        <button className={`cab-chip ${tab === 'prog' ? 'on' : ''}`} onClick={() => setTab('prog')}>🗓️ {tr('Programmées', 'Scheduled')} · {prog.length}</button>
        <button className={`cab-chip ${tab === 'hist' ? 'on' : ''}`} onClick={() => setTab('hist')}>🕓 {tr('Historique', 'History')} · {hist.length}</button>
      </div>

      {tab === 'prog' && (
        <Card pad={false}>
          {prog.length === 0 ? <Empty title={tr('Aucune session programmée', 'No scheduled session')} /> : prog.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-4 px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
              <div className="w-[64px] text-center font-bold text-[13px]" style={{ color: 'var(--blue)' }}>{dateFmt(s.date_session)}<div className="t-muted font-medium text-[11.5px]">{hhmm(s.heure_debut)}</div></div>
              <div className="flex-1 min-w-[200px]"><b>{s.titre}</b><div className="text-[12px] t-muted">{label(s.type_service)}{s.lieu ? ` · ${s.lieu}` : ''}</div></div>
              <div className="w-[170px]">
                <div className="flex justify-between text-[12px] mb-1"><span>{s.inscrits} / {s.places}</span><b>{pct(s)} %</b></div>
                <div className="cab-bar"><i style={{ width: `${pct(s)}%`, background: pct(s) > 80 ? '#16A34A' : '#2563EB' }} /></div>
              </div>
              <div className="flex items-center gap-1.5">
                <button className="cab-chip" onClick={() => updateSession(s.id, { inscrits: Math.min(s.places, s.inscrits + 1) })} aria-label="+1">+1 {tr('inscrit', 'enrolled')}</button>
                <button className="cab-chip" onClick={() => { setClose(s); setC({ inscrits: String(s.inscrits), satisfaction: '', ca: '', resultat: '' }) }}>{tr('Clôturer', 'Close')}</button>
                <button className="t-muted text-[12px]" onClick={() => removeSession(s.id)}>{tr('Supprimer', 'Delete')}</button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'hist' && (
        <>
          <div className="cab-grid cab-g-kpi mb-4">
            <Kpi icon={<CalendarDays size={22} />} color="#2563EB" label={tr('Remplissage moyen', 'Average fill rate')} value={`${fill} %`} />
            <Kpi icon={<Star size={22} />} color="#F97316" label={tr('Satisfaction moyenne', 'Average satisfaction')} value={notes.length ? `${sat.toFixed(1).replace('.', ',')}/5` : '—'} />
            <Kpi icon={<Trophy size={22} />} color="#16A34A" label={tr('Chiffre d’affaires des sessions', 'Session revenue')} value={`${fm(ca)} TND`} />
          </div>
          <Card pad={false} className="mb-4">
            {hist.length === 0 ? <Empty title={tr('Aucune session terminée', 'No completed session')} sub={tr('Clôturez une session programmée pour alimenter l’historique.', 'Close a scheduled session to feed the history.')} /> : (
              <div className="overflow-x-auto">
                <table className="cab-table">
                  <thead><tr><th>Date</th><th>{tr('Session', 'Session')}</th><th>{tr('Service', 'Service')}</th><th>{tr('Inscrits', 'Enrolled')}</th><th>{tr('Satisfaction', 'Satisfaction')}</th><th>{tr('CA', 'Revenue')}</th><th>{tr('Résultat', 'Result')}</th></tr></thead>
                  <tbody>{hist.map((s) => (
                    <tr key={s.id}><td>{dateFmt(s.date_session)}</td><td><b>{s.titre}</b></td><td><Badge color="#1F6F78">{label(s.type_service)}</Badge></td><td>{s.inscrits} / {s.places}</td><td>{s.satisfaction != null ? `${String(s.satisfaction).replace('.', ',')}/5` : '—'}</td><td>{s.chiffre_affaires != null ? `${fm(s.chiffre_affaires)} TND` : '—'}</td><td>{s.resultat ?? '—'}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <CardTitle title={tr('Ce que l’historique des sessions apprend à l’IA', 'What the session history teaches the AI')} />
            <ul className="text-[13px]" style={{ paddingInlineStart: 18, lineHeight: 1.8 }}>
              {pleines.length > 0 && <li>{tr(`Sessions presque pleines : ${[...new Set(pleines)].join(', ')}. Ouvrir un groupe de plus ?`, `Nearly full sessions: ${[...new Set(pleines)].join(', ')}. Open one more group?`, `جلسات شبه ممتلئة: ${[...new Set(pleines)].join('، ')}. هل نفتح مجموعة إضافية؟`)}</li>}
              {faibles.length > 0 && <li>{tr(`Remplissage sous 50 % : ${[...new Set(faibles)].join(', ')}. À retravailler ou à promouvoir.`, `Fill rate under 50%: ${[...new Set(faibles)].join(', ')}. Rework or promote.`, `نسبة الامتلاء دون 50%: ${[...new Set(faibles)].join('، ')}. تحتاج إلى مراجعة أو ترويج.`)}</li>}
              {hist.length === 0 && <li>{tr('Pas encore de données.', 'No data yet.')}</li>}
            </ul>
            <div className="text-[12px] t-muted mt-2">{tr('Ces données seront utilisées par la page Marketing / Sales / Stratégie.', 'This data will be used by the Marketing / Sales / Strategy page.')} <Link href="/cabinet/marketing" style={{ color: 'var(--blue)' }}>→</Link></div>
          </Card>
        </>
      )}

      {add && (
        <Modal title={tr('Ajouter une session', 'Add a session')} onClose={() => setAdd(false)}>
          <div className="grid gap-3">
            <Field label={tr('Service du catalogue', 'Catalogue service')}><select className="cab-select" value={f.offre} onChange={(e) => setF({ ...f, offre: e.target.value })}><option value="">{tr('— Saisie libre —', '— Free entry —')}</option>{data.offres.map((o) => <option key={o.id} value={o.nom}>{o.nom}</option>)}</select></Field>
            {!f.offre && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={tr('Titre', 'Title')}><input className="cab-input" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></Field>
                <Field label={tr('Type', 'Type')}><select className="cab-select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as ServiceType })}>{SERVICE_TYPES.map((s) => <option key={s.v} value={s.v}>{label(s.v)}</option>)}</select></Field>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Date"><input className="cab-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label={tr('Heure', 'Time')}><input className="cab-input" type="time" value={f.heure} onChange={(e) => setF({ ...f, heure: e.target.value })} /></Field>
              <Field label={tr('Durée (min)', 'Duration (min)')}><input className="cab-input" type="number" value={f.duree} onChange={(e) => setF({ ...f, duree: e.target.value })} /></Field>
              <Field label={tr('Places', 'Seats')}><input className="cab-input" type="number" value={f.places} onChange={(e) => setF({ ...f, places: e.target.value })} /></Field>
            </div>
            <Field label={tr('Lieu et format', 'Place and format')}><input className="cab-input" value={f.lieu} onChange={(e) => setF({ ...f, lieu: e.target.value })} placeholder="Tunis, Lac 2 · Présentiel" /></Field>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.calendrier} onChange={(e) => setF({ ...f, calendrier: e.target.checked })} />{tr('Ajouter aussi au calendrier', 'Also add to the calendar')}</label>
            <div className="flex justify-end gap-2"><Btn onClick={() => setAdd(false)}>{tr('Annuler', 'Cancel')}</Btn><Btn kind="primary" onClick={save}>{tr('Enregistrer', 'Save')}</Btn></div>
          </div>
        </Modal>
      )}
      {close && (
        <Modal title={`${tr('Clôturer', 'Close')} · ${close.titre}`} onClose={() => setClose(null)}>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tr('Inscrits', 'Enrolled')}><input className="cab-input" type="number" value={c.inscrits} onChange={(e) => setC({ ...c, inscrits: e.target.value })} /></Field>
              <Field label={tr('Satisfaction /5', 'Satisfaction /5')}><input className="cab-input" type="number" step="0.1" min="0" max="5" value={c.satisfaction} onChange={(e) => setC({ ...c, satisfaction: e.target.value })} /></Field>
              <Field label={tr('Chiffre d’affaires (TND)', 'Revenue (TND)')}><input className="cab-input" type="number" value={c.ca} onChange={(e) => setC({ ...c, ca: e.target.value })} /></Field>
            </div>
            <Field label={tr('Résultat', 'Result')}><input className="cab-input" value={c.resultat} onChange={(e) => setC({ ...c, resultat: e.target.value })} placeholder={tr('Ex : 11 certifiés PMP®', 'E.g. 11 PMP® certified')} /></Field>
            <div className="flex justify-end gap-2"><Btn onClick={() => setClose(null)}>{tr('Annuler', 'Cancel')}</Btn><Btn kind="primary" onClick={cloturer}>{tr('Clôturer la session', 'Close the session')}</Btn></div>
          </div>
        </Modal>
      )}
    </>
  )
}
