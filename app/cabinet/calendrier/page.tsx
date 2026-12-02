'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import { lib } from '@/lib/cabinet-os/helpers'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCab } from '@/lib/cabinet-os/store'
import { Btn, Card, CardTitle, Field, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { EV_TYPES, type EvType, type Evt } from '@/lib/cabinet-os/types'
import { dayKey, hhmm } from '@/lib/cabinet-os/helpers'

const mins = (t: string | null) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0)

// Calendrier : memes vues que Real Estate (mois / semaine / liste), filtres par type, ajout avec detection de conflit, creneaux libres
export default function Page() {
  const { data, tr, lang, addEvent, removeEvent, notify } = useCab()
  const [view, setView] = useState<'month' | 'week' | 'list'>('month')
  const [ref, setRef] = useState(() => new Date())
  const [hidden, setHidden] = useState<Set<EvType>>(new Set())
  const [day, setDay] = useState<string | null>(null)
  const [add, setAdd] = useState<string | null>(null)
  const [f, setF] = useState({ titre: '', type: 'rdv' as EvType, date: '', heure: '10:00', duree: '45', lieu: '', target_id: '' })
  const loc = locale(lang)
  const todayK = dayKey(new Date())
  const evs = useMemo(() => data.events.filter((e) => !hidden.has(e.type)), [data.events, hidden])
  const on = (k: string) => evs.filter((e) => e.date_evenement === k)
  const color = (t: EvType) => EV_TYPES.find((x) => x.v === t)?.color ?? '#64748B'
  const tl = (t: EvType) => { const x = EV_TYPES.find((y) => y.v === t); return x ? (lib(x, lang)) : t }

  const shift = (n: number) => setRef((r) => (view === 'week' ? new Date(r.getFullYear(), r.getMonth(), r.getDate() + 7 * n) : new Date(r.getFullYear(), r.getMonth() + n, 1)))
  const first = new Date(ref.getFullYear(), ref.getMonth(), 1)
  const off = (first.getDay() + 6) % 7
  const cells: Date[] = Array.from({ length: 42 }, (_, i) => new Date(ref.getFullYear(), ref.getMonth(), 1 - off + i))
  const wkStart = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - ((ref.getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate() + i))
  const title = view === 'week' ? `${week[0].toLocaleDateString(loc, { day: 'numeric', month: 'short' })} – ${week[6].toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })}` : ref.toLocaleDateString(loc, { month: 'long', year: 'numeric' })

  // Creneaux libres reels : 1 h, jours ouvres (lun-ven) de 9 h a 17 h, 7 prochains jours, hors evenements existants
  const slots = useMemo(() => {
    const out: string[] = []
    for (let i = 0; i < 10 && out.length < 6; i++) {
      const d = new Date(); d.setDate(d.getDate() + i)
      if (d.getDay() === 0 || d.getDay() === 6) continue
      const k = dayKey(d)
      for (let h = 9; h < 17 && out.length < 6; h++) {
        const s = h * 60, e = s + 60
        const busy = data.events.some((x) => x.date_evenement === k && x.heure_debut && mins(x.heure_debut) < e && s < mins(x.heure_debut) + (x.duree_minutes ?? 60))
        const past = k === todayK && h * 60 <= new Date().getHours() * 60 + new Date().getMinutes()
        if (!busy && !past) out.push(`${k} ${String(h).padStart(2, '0')}:00`)
      }
    }
    return out
  }, [data.events, todayK])

  const evLine = (e: Evt) => (
    <div key={e.id} className="cab-card cab-card-pad mb-2 text-[13px]" style={{ borderInlineStart: `3px solid ${color(e.type)}` }}>
      <div className="flex justify-between gap-2">
        <div><b>{hhmm(e.heure_debut)} · {e.titre}</b><div className="t-muted text-[12px]">{tl(e.type)}{e.duree_minutes ? ` · ${e.duree_minutes} min` : ''}{e.lieu ? ` · ${e.lieu}` : ''}</div></div>
        <button className="t-muted text-[12px]" onClick={() => removeEvent(e.id)}>{tr('Supprimer', 'Delete')}</button>
      </div>
    </div>
  )

  const save = async () => {
    if (!f.titre.trim() || !add) return notify(tr('Donnez un titre.', 'Enter a title.'), 'err')
    const s = mins(f.heure), du = Number(f.duree) || 45
    const conflit = f.type !== 'publication' && data.events.find((x) => x.type !== 'publication' && x.date_evenement === f.date && x.heure_debut && s < mins(x.heure_debut) + (x.duree_minutes ?? 30) && mins(x.heure_debut) < s + du)
    if (conflit) return notify(tr(`Conflit d’horaire avec « ${conflit.titre} ».`, `Time conflict with “${conflit.titre}”.`, `تعارض في الوقت مع «${conflit.titre}».`), 'err')
    const ok = await addEvent({ titre: f.titre.trim(), description: null, date_evenement: f.date, type: f.type, lien: null, heure_debut: f.heure, duree_minutes: du, lieu: f.lieu || null, target_id: f.target_id || null })
    if (ok) { setAdd(null); notify(tr('Événement ajouté', 'Event added')) }
  }
  const openAdd = (k: string) => { setF({ titre: '', type: 'rdv', date: k, heure: '10:00', duree: '45', lieu: '', target_id: '' }); setAdd(k) }
  const dow = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i).toLocaleDateString(loc, { weekday: 'short' }))

  return (
    <>
      <PageHead title={tr('Calendrier', 'Calendar')} sub={tr('Vos rendez-vous, appels, réunions de rapport, sessions et publications au même endroit.', 'Your meetings, calls, report meetings, sessions and posts in one place.')} right={<Btn kind="gold" onClick={() => openAdd(todayK)}>{tr('Ajouter un événement', 'Add an event')}</Btn>} />
      <div className="cab-grid cab-g-2">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Btn onClick={() => shift(-1)} aria-label="Précédent"><ChevronLeft size={16} /></Btn>
              <Btn onClick={() => setRef(new Date())}>{tr('Aujourd’hui', 'Today')}</Btn>
              <Btn onClick={() => shift(1)} aria-label="Suivant"><ChevronRight size={16} /></Btn>
              <b className="ms-2 capitalize">{title}</b>
            </div>
            <div className="flex gap-1.5">{(['month', 'week', 'list'] as const).map((v) => <button key={v} className={`cab-chip ${view === v ? 'on' : ''}`} onClick={() => setView(v)}>{v === 'month' ? tr('Mois', 'Month') : v === 'week' ? tr('Semaine', 'Week') : tr('Liste', 'List')}</button>)}</div>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {EV_TYPES.slice(0, 5).map((t) => (
              <button key={t.v} className="cab-chip" style={hidden.has(t.v) ? {} : { background: t.color, borderColor: t.color, color: '#fff' }} onClick={() => setHidden((h) => { const n = new Set(h); n.has(t.v) ? n.delete(t.v) : n.add(t.v); return n })}>{lib(t, lang)}</button>
            ))}
          </div>
          {view === 'month' && (
            <div className="cab-cal">
              {dow.map((d) => <b key={d} className="text-center text-[12px] t-muted">{d}</b>)}
              {cells.map((d) => {
                const k = dayKey(d), e = on(k)
                return (
                  <div key={k} className={`cab-cell ${k === todayK ? 'today' : ''} ${d.getMonth() !== ref.getMonth() ? 'out' : ''}`} onClick={() => setDay(k)}>
                    <b>{d.getDate()}</b>
                    {e.slice(0, 2).map((x) => <i key={x.id} style={{ background: color(x.type) }}>{hhmm(x.heure_debut)} {x.titre}</i>)}
                    {e.length > 2 && <small className="t-muted">+{e.length - 2}</small>}
                  </div>
                )
              })}
            </div>
          )}
          {view === 'week' && (
            <div className="cab-cal">
              {week.map((d) => {
                const k = dayKey(d)
                return (
                  <div key={k} className={`cab-cell ${k === todayK ? 'today' : ''}`} style={{ minHeight: 220 }} onClick={() => setDay(k)}>
                    <b>{d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric' })}</b>
                    {on(k).map((x) => <i key={x.id} style={{ background: color(x.type) }}>{hhmm(x.heure_debut)} {x.titre}</i>)}
                  </div>
                )
              })}
            </div>
          )}
          {view === 'list' && (
            <div>
              {[...new Set(evs.map((e) => e.date_evenement))].sort().map((k) => (
                <div key={k}>
                  <div className="font-semibold text-[13.5px] mt-3 mb-1 capitalize">{new Date(k + 'T12:00').toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
                  {on(k).map(evLine)}
                </div>
              ))}
              {evs.length === 0 && <div className="t-muted text-[13px]">{tr('Aucun événement.', 'No events.')}</div>}
            </div>
          )}
        </Card>
        <Card>
          <CardTitle title={tr('Créneaux disponibles', 'Available slots')} />
          {slots.map((s) => (
            <button key={s} className="flex justify-between w-full py-2 text-[13px] text-left" style={{ borderBottom: '1px solid var(--border)' }} onClick={() => { openAdd(s.split(' ')[0]); setF((x) => ({ ...x, date: s.split(' ')[0], heure: s.split(' ')[1], duree: '60' })) }}>
              <span>📅 {new Date(s.split(' ')[0] + 'T12:00').toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' })} · {s.split(' ')[1]}</span>
              <span className="cab-badge" style={{ background: '#16A34A22', color: '#16A34A' }}>{tr('Libre', 'Free')}</span>
            </button>
          ))}
          <div className="text-[11.5px] t-muted mt-2">{tr('Calculés d’après vos événements : 1 h, lundi à vendredi, 9 h à 17 h.', 'Computed from your events: 1 h, Monday to Friday, 9 am to 5 pm.')}</div>
        </Card>
      </div>
      {day && (
        <Modal title={new Date(day + 'T12:00').toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })} onClose={() => setDay(null)}>
          {on(day).length === 0 ? <div className="t-muted text-[13px] mb-3">{tr('Aucun événement ce jour.', 'No events this day.')}</div> : on(day).map(evLine)}
          <Btn kind="primary" onClick={() => { const k = day; setDay(null); openAdd(k) }}>{tr('Ajouter un événement', 'Add an event')}</Btn>
        </Modal>
      )}
      {add && (
        <Modal title={tr('Ajouter un événement', 'Add an event')} onClose={() => setAdd(null)}>
          <div className="grid gap-3">
            <Field label={tr('Type', 'Type')}><select className="cab-select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as EvType })}>{EV_TYPES.map((t) => <option key={t.v} value={t.v}>{lib(t, lang)}</option>)}</select></Field>
            <Field label={tr('Prospect (optionnel)', 'Prospect (optional)')}><select className="cab-select" value={f.target_id} onChange={(e) => setF({ ...f, target_id: e.target.value })}><option value="">—</option>{data.prospects.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></Field>
            <Field label={tr('Titre', 'Title')}><input className="cab-input" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Date"><input className="cab-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label={tr('Heure', 'Time')}><input className="cab-input" type="time" value={f.heure} onChange={(e) => setF({ ...f, heure: e.target.value })} /></Field>
              <Field label={tr('Durée (min)', 'Duration (min)')}><input className="cab-input" type="number" value={f.duree} onChange={(e) => setF({ ...f, duree: e.target.value })} /></Field>
            </div>
            <Field label={tr('Lieu ou lien', 'Place or link')}><input className="cab-input" value={f.lieu} onChange={(e) => setF({ ...f, lieu: e.target.value })} /></Field>
            <div className="flex justify-end gap-2"><Btn onClick={() => setAdd(null)}>{tr('Annuler', 'Cancel')}</Btn><Btn kind="primary" onClick={save}>{tr('Enregistrer', 'Save')}</Btn></div>
          </div>
        </Modal>
      )}
    </>
  )
}
