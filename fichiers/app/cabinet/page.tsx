'use client'

import Link from 'next/link'
import { useState } from 'react'
import { BookOpen, CalendarDays, CheckCircle2, Inbox, Target, Trophy } from 'lucide-react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Card, CardTitle, Empty, Hot, Kpi, PageHead } from '@/lib/cabinet-os/ui'
import { SERVICE_TYPES } from '@/lib/cabinet-os/types'
import { chaleur, dayKey, fm, hhmm, origine, totalNonLus } from '@/lib/cabinet-os/helpers'
import Fiche from './fiche'

export default function Page() {
  const { data, etapes, tr, lang } = useCab()
  const [open, setOpen] = useState<string | null>(null)
  const today = dayKey(new Date())
  const total = data.prospects.length
  const won = data.prospects.filter((p) => p.etape_pipeline === 'gagne').length
  const unread = totalNonLus(data.stats)
  const upcoming = data.events.filter((e) => e.date_evenement >= today).slice(0, 5)
  const hot = [...data.prospects].filter((p) => !['gagne', 'perdu'].includes(p.etape_pipeline)).sort((a, b) => chaleur(b) - chaleur(a)).slice(0, 5)
  const recent = data.prospects.slice(0, 5)
  const byStage = etapes.map((e) => ({ ...e, n: data.prospects.filter((p) => p.etape_pipeline === e.etape).length })).filter((e) => e.n > 0)
  const maxN = Math.max(1, ...byStage.map((e) => e.n))
  const loc = lang === 'en' ? 'en-GB' : 'fr-FR'
  return (
    <>
      <PageHead title={tr('Tableau de bord', 'Dashboard')} sub={tr('Voici la performance de votre cabinet de formation, conseil et coaching.', 'Here is the performance of your training, consulting and coaching firm.')} right={<div className="cab-card cab-card-pad text-[13px] font-medium">{new Date().toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })}</div>} />
      <div className="cab-grid cab-g-kpi mb-4">
        <Kpi icon={<Target size={22} />} color="#2563EB" label={tr('Prospects', 'Prospects')} value={fm(total)} />
        <Kpi icon={<CheckCircle2 size={22} />} color="#16A34A" label={tr('Diagnostics à valider', 'Diagnostics to validate')} value={fm(data.diagEnAttente)} sub={`${fm(data.diagValides)} ${tr('validés', 'validated')}`} />
        <Kpi icon={<Trophy size={22} />} color="#E11D48" label={tr('Contrats gagnés', 'Contracts won')} value={fm(won)} />
        <Kpi icon={<Inbox size={22} />} color="#7C3AED" label={tr('Messages non lus', 'Unread messages')} value={fm(unread)} />
        <Kpi icon={<BookOpen size={22} />} color="#0891B2" label={tr('Services au catalogue', 'Catalogue services')} value={fm(data.offres.length)} />
        <Kpi icon={<CalendarDays size={22} />} color="#F97316" label={tr('Événements à venir', 'Upcoming events')} value={fm(upcoming.length)} />
      </div>
      <div className="cab-grid cab-g-4 mb-4">
        <Card>
          <CardTitle title={tr('Répartition du pipeline', 'Pipeline breakdown')} />
          {byStage.length === 0 ? <div className="t-muted text-[13px]">—</div> : byStage.map((e) => (
            <div key={e.etape} className="mb-3">
              <div className="flex justify-between text-[13px] mb-1"><span>{e.label}</span><b>{e.n}</b></div>
              <div className="cab-bar"><i style={{ width: `${(e.n / maxN) * 100}%` }} /></div>
            </div>
          ))}
        </Card>
        <Card>
          <CardTitle title={tr('Services par type', 'Services by type')} right={<Link href="/cabinet/catalogue" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} />
          {SERVICE_TYPES.map((s) => {
            const n = data.offres.filter((o) => o.type_service === s.v).length
            return (
              <div key={s.v} className="flex justify-between py-2 text-[13px]">
                <span className="flex items-center gap-2"><i style={{ width: 9, height: 9, borderRadius: 99, background: s.color, display: 'inline-block' }} />{tr(s.fr, s.en)}</span><b>{n}</b>
              </div>
            )
          })}
        </Card>
        <Card>
          <CardTitle title={tr('Prospects les plus chauds', 'Hottest prospects')} right={<Link href="/cabinet/pipeline" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>Pipeline</Link>} />
          {hot.length === 0 ? <div className="t-muted text-[13px]">—</div> : hot.map((p) => (
            <button key={p.id} className="flex items-center gap-2 w-full text-left py-1.5" onClick={() => setOpen(p.id)}>
              <Avatar name={p.nom} size={28} /><span className="flex-1 text-[13px] truncate">{p.nom}</span><Hot p={p} />
            </button>
          ))}
        </Card>
        <Card>
          <CardTitle title={tr('Prochains événements', 'Upcoming events')} right={<Link href="/cabinet/calendrier" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Calendrier', 'Calendar')}</Link>} />
          {upcoming.length === 0 ? <div className="t-muted text-[13px]">{tr('Aucun événement à venir.', 'No upcoming events.')}</div> : upcoming.map((e) => (
            <div key={e.id} className="py-1.5 text-[13px]"><b>{new Date(e.date_evenement + 'T12:00').toLocaleDateString(loc, { day: 'numeric', month: 'short' })} {hhmm(e.heure_debut)}</b> · {e.titre}</div>
          ))}
        </Card>
      </div>
      <div className="cab-grid cab-g-3">
        <Card pad={false}>
          <div className="p-4 pb-0"><CardTitle title={tr('Prospects récents', 'Recent prospects')} right={<Link href="/cabinet/prospects" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} /></div>
          {recent.length === 0 ? <Empty title={tr('Aucun prospect', 'No prospects')} /> : (
            <table className="cab-table">
              <thead><tr><th>{tr('Nom', 'Name')}</th><th>{tr('Profil', 'Profile')}</th><th>{tr('Chaleur', 'Heat')}</th><th>{tr('Origine', 'Origin')}</th></tr></thead>
              <tbody>
                {recent.map((p) => (
                  <tr key={p.id}>
                    <td><button className="flex items-center gap-2 text-left font-semibold" onClick={() => setOpen(p.id)}><Avatar name={p.nom} size={28} />{p.nom}</button></td>
                    <td>{p.entreprise_ou_objectif ?? '—'}</td><td><Hot p={p} /></td>
                    <td><Badge color={origine(p).type === 'outbound' ? '#2563EB' : '#16A34A'}>{origine(p).type === 'outbound' ? 'Outbound' : 'Inbound'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card>
          <CardTitle title={tr('Dernières conversations', 'Latest conversations')} right={<Link href="/cabinet/inbox" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} />
          {data.messages.length === 0 ? <div className="t-muted text-[13px]">—</div> : data.messages.slice(0, 4).map((m) => {
            const nom = Array.isArray(m.targets) ? m.targets[0]?.nom : m.targets?.nom
            return (
              <div key={m.id} className="flex gap-2 py-2 text-[12.5px]" style={{ borderBottom: '1px solid var(--border)' }}>
                <Avatar name={nom ?? '?'} size={30} />
                <div className="min-w-0"><b>{nom ?? '—'}</b> {!m.lu && <span className="cab-nb" style={{ marginInlineStart: 4 }}>•</span>}<div className="t-muted truncate">{m.contenu}</div></div>
              </div>
            )
          })}
        </Card>
        <div className="cab-ai p-4 flex flex-col gap-2" style={{ minHeight: 240 }}>
          <div className="font-semibold text-white">{tr('Assistant IA', 'AI Assistant')}</div>
          <div className="text-[13px]" style={{ background: 'rgba(255,255,255,.1)', borderRadius: 12, padding: 10 }}>{tr('Je peux vous aider sur toutes les parties de la plateforme : prospects, pipeline, diagnostics, catalogue, calendrier…', 'I can help across the whole platform: prospects, pipeline, diagnostics, catalogue, calendar…')}</div>
          <Link href="/cabinet/assistant" className="cab-btn cab-btn-gold mt-auto self-start">{tr('Ouvrir l’assistant', 'Open the assistant')}</Link>
        </div>
      </div>
      {open && <Fiche id={open} onClose={() => setOpen(null)} />}
    </>
  )
}
