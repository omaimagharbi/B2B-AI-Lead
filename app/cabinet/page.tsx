'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { BarChart3, BookOpen, Briefcase, Columns3, Flame, Layers, MessageSquare, Users, Wallet, CalendarCheck, CalendarDays, FileText, GraduationCap, Inbox, Send, Target, Trophy } from 'lucide-react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Card, CardTitle, Empty, Hot, Kpi, PageHead, Trend } from '@/lib/cabinet-os/ui'
import { SERVICE_TYPES } from '@/lib/cabinet-os/types'
import { chaleur, dayKey, fm, hhmm, origine, totalNonLus } from '@/lib/cabinet-os/helpers'
import { abrege, caAnnee, kpisTableau, repartition, uniteTarif } from '@/lib/cabinet-os/metrics'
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
  const loc = locale(lang)
  const router = useRouter()
  const { me } = useCab()
  const maintenant = new Date()
  const kp = Object.fromEntries(kpisTableau(data, maintenant).map((k) => [k.cle, k]))
  const vsMois = tr('vs mois dernier', 'vs last month', 'مقارنة بالشهر الماضي')
  const trend = (k: { tendance: number | null }, repli?: string) => (k.tendance != null ? <Trend pct={k.tendance} label={vsMois} /> : repli)
  const ca = caAnnee(data.sessions, maintenant)
  const demandes = repartition(data.prospects.map((p) => p.offre_visee), 5)
  const secteurs = repartition(data.prospects.map((p) => p.secteur), 5)
  const demandeDe = (nom: string) => data.prospects.filter((p) => p.offre_visee === nom).length
  const phares = [...data.offres].sort((a, b) => demandeDe(b.nom) - demandeDe(a.nom) || (b.prix ?? 0) - (a.prix ?? 0)).slice(0, 4)
  const prenom = (me?.name ?? '').split(' ')[0]
  const [question, setQuestion] = useState('')
  const demander = (q: string) => { const t = q.trim(); if (t) router.push('/cabinet/assistant?q=' + encodeURIComponent(t.slice(0, 1000))) }
  return (
    <>
      <PageHead title={tr('Tableau de bord', 'Dashboard')} sub={tr('Voici la performance de votre cabinet de formation, conseil et coaching.', 'Here is the performance of your training, consulting and coaching firm.')} right={<div className="cab-card cab-card-pad text-[13px] font-medium">{new Date().toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })}</div>} />
      <div className="cab-grid cab-g-kpi mb-4">
        <Kpi icon={<Target size={22} />} color="#2563EB" label={tr('Prospects ciblés', 'Prospects targeted', 'العملاء المحتملون المستهدَفون')} value={fm(kp.prospects.valeur)} sub={trend(kp.prospects)} />
        <Kpi icon={<FileText size={22} />} color="#16A34A" label={tr('Diagnostics reçus', 'Diagnostics received', 'التشخيصات المستلمة')} value={fm(kp.diagnostics.valeur)} sub={trend(kp.diagnostics, tr(`${fm(data.diagEnAttente)} à valider`, `${fm(data.diagEnAttente)} to validate`, `${fm(data.diagEnAttente)} بانتظار الاعتماد`))} />
        <Kpi icon={<Briefcase size={22} />} color="#F97316" label={tr('Clients entreprises', 'Client companies', 'الشركات العميلة')} value={fm(kp.clients.valeur)} sub={tr('Étape Proposition ou plus', 'Proposal stage or beyond', 'مرحلة العرض أو ما بعدها')} />
        <Kpi icon={<GraduationCap size={22} />} color="#7C3AED" label={tr('Apprenants formés', 'Learners trained', 'المتدرّبون المكوَّنون')} value={fm(kp.apprenants.valeur)} sub={trend(kp.apprenants)} />
        <Kpi icon={<CalendarCheck size={22} />} color="#0891B2" label={tr('Prestations ce mois', 'Services this month', 'الخدمات هذا الشهر')} value={fm(kp.prestations.valeur)} sub={trend(kp.prestations, tr('Sessions du mois', 'Sessions this month', 'جلسات الشهر'))} />
        <Kpi icon={<Trophy size={22} />} color="#E11D48" label={tr('Contrats gagnés', 'Contracts won', 'العقود المكسوبة')} value={fm(kp.gagnes.valeur)} sub={tr('Étape Gagné', 'Won stage', 'مرحلة المكسوب')} />
      </div>
      <div className="cab-grid mb-4" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <Kpi icon={<Inbox size={22} />} color="#7C3AED" label={tr('Messages non lus', 'Unread messages')} value={fm(unread)} />
        <Kpi icon={<BookOpen size={22} />} color="#0891B2" label={tr('Services au catalogue', 'Catalogue services')} value={fm(data.offres.length)} />
        <Kpi icon={<CalendarDays size={22} />} color="#F97316" label={tr('Événements à venir', 'Upcoming events')} value={fm(upcoming.length)} />
      </div>
      <div className="cab-grid cab-g-4 mb-4">
        <Card>
          <div className="flex items-center justify-between mb-1"><div className="font-semibold flex items-center gap-2.5"><span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#16A34A', color: '#fff' }}><Wallet size={16} /></span>{tr('Chiffre d’affaires', 'Revenue', 'رقم المعاملات')} {maintenant.getFullYear()}</div><span className="text-[12px] t-muted">TND</span></div>
          <div className="text-end"><div className="text-[22px] font-bold" style={{ color: '#2563EB' }}>{fm(ca.total)} TND</div>{ca.variation != null && <Trend pct={ca.variation} label={tr('ce mois', 'this month', 'هذا الشهر')} />}</div>
          <CaChart mois={ca.mois} jusqua={ca.jusqua} lang={lang} vide={tr('Aucune session terminée cette année.', 'No completed session this year.', 'لا توجد جلسة منتهية هذه السنة.')} />
        </Card>
        <Card>
          <CardTitle icon={<BarChart3 size={16} />} color="#2563EB" title={tr('Services les plus demandés', 'Most requested services', 'الخدمات الأكثر طلباً')} />
          {demandes.length === 0 ? <div className="t-muted text-[13px]">{tr('Renseignez le service visé de vos prospects pour voir ce classement.', 'Fill in your prospects’ target service to see this ranking.', 'أدخلوا الخدمة المستهدفة لعملائكم المحتملين لعرض هذا الترتيب.')}</div> : demandes.map((d) => (
            <div key={d.label} className="mb-3">
              <div className="flex justify-between text-[13px] mb-1"><span className="truncate">{d.label}</span><b>{d.pct} %</b></div>
              <div className="cab-bar"><i style={{ width: `${d.pct}%`, background: '#2563EB' }} /></div>
            </div>
          ))}
        </Card>
        <Card>
          <CardTitle icon={<Target size={16} />} color="#F97316" title={tr('Secteurs ciblés', 'Targeted sectors', 'القطاعات المستهدَفة')} />
          {secteurs.length === 0 ? <div className="t-muted text-[13px]">{tr('Aucun secteur renseigné pour vos prospects.', 'No sector filled in for your prospects.', 'لم يُدخل أي قطاع لعملائكم المحتملين.')}</div> : secteurs.map((d) => (
            <div key={d.label} className="flex justify-between py-2 text-[13.5px]" style={{ borderBottom: '1px solid var(--border)' }}><span>{d.label}</span><b>{d.pct} %</b></div>
          ))}
        </Card>
        <Card>
          <CardTitle icon={<Trophy size={16} />} color="#E11D48" title={tr('Services phares', 'Flagship services', 'الخدمات الرائدة')} right={<Link href="/cabinet/catalogue" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} />
          {phares.length === 0 ? <div className="t-muted text-[13px]">—</div> : (
            <div className="grid grid-cols-2 gap-3">
              {phares.map((o) => {
                const t = SERVICE_TYPES.find((x) => x.v === o.type_service)
                return (
                  <div key={o.id}>
                    <div className="cab-svc-tile" style={{ background: t?.grad }}>{abrege(o.nom)}</div>
                    <div className="text-[12.5px] font-bold mt-1.5 leading-tight">{o.nom}</div>
                    <div className="text-[11.5px]">{o.prix != null ? `${fm(o.prix)} ${o.devise ?? 'TND'}${uniteTarif(o.mode_facturation, lang)}` : ''}{o.duree ? ` · ${o.duree}` : ''}</div>
                    {o.format && <div className="text-[11.5px] t-muted">{o.format}</div>}
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
      <div className="cab-grid cab-g-4 mb-4">
        <Card>
          <CardTitle icon={<Columns3 size={16} />} color="#7C3AED" title={tr('Répartition du pipeline', 'Pipeline breakdown')} />
          {byStage.length === 0 ? <div className="t-muted text-[13px]">—</div> : byStage.map((e) => (
            <div key={e.etape} className="mb-3">
              <div className="flex justify-between text-[13px] mb-1"><span>{e.label}</span><b>{e.n}</b></div>
              <div className="cab-bar"><i style={{ width: `${(e.n / maxN) * 100}%` }} /></div>
            </div>
          ))}
        </Card>
        <Card>
          <CardTitle icon={<Layers size={16} />} color="#0891B2" title={tr('Services par type', 'Services by type')} right={<Link href="/cabinet/catalogue" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} />
          {SERVICE_TYPES.map((s) => {
            const n = data.offres.filter((o) => o.type_service === s.v).length
            return (
              <div key={s.v} className="flex justify-between py-2 text-[13px]">
                <span className="flex items-center gap-2"><i style={{ width: 9, height: 9, borderRadius: 99, background: s.color, display: 'inline-block' }} />{tr(s.fr, s.en, s.ar)}</span><b>{n}</b>
              </div>
            )
          })}
        </Card>
        <Card>
          <CardTitle icon={<Flame size={16} />} color="#F97316" title={tr('Prospects les plus chauds', 'Hottest prospects')} right={<Link href="/cabinet/pipeline" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Pipeline', 'Pipeline', 'مسار المبيعات')}</Link>} />
          {hot.length === 0 ? <div className="t-muted text-[13px]">—</div> : hot.map((p) => (
            <button key={p.id} className="flex items-center gap-2 w-full text-left py-1.5" onClick={() => setOpen(p.id)}>
              <Avatar name={p.nom} size={28} /><span className="flex-1 text-[13px] truncate">{p.nom}</span><Hot p={p} />
            </button>
          ))}
        </Card>
        <Card>
          <CardTitle icon={<CalendarDays size={16} />} color="#16A34A" title={tr('Prochains événements', 'Upcoming events')} right={<Link href="/cabinet/calendrier" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Calendrier', 'Calendar')}</Link>} />
          {upcoming.length === 0 ? <div className="t-muted text-[13px]">{tr('Aucun événement à venir.', 'No upcoming events.')}</div> : upcoming.map((e) => (
            <div key={e.id} className="py-1.5 text-[13px]"><b>{new Date(e.date_evenement + 'T12:00').toLocaleDateString(loc, { day: 'numeric', month: 'short' })} {hhmm(e.heure_debut)}</b> · {e.titre}</div>
          ))}
        </Card>
      </div>
      <div className="cab-grid cab-g-3">
        <Card pad={false}>
          <div className="p-4 pb-0"><CardTitle icon={<Users size={16} />} color="#2563EB" title={tr('Prospects récents', 'Recent prospects')} right={<Link href="/cabinet/prospects" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} /></div>
          {recent.length === 0 ? <Empty title={tr('Aucun prospect', 'No prospects')} /> : (
            <table className="cab-table">
              <thead><tr><th>{tr('Nom', 'Name')}</th><th>{tr('Profil', 'Profile')}</th><th>{tr('Chaleur', 'Heat')}</th><th>{tr('Origine', 'Origin')}</th></tr></thead>
              <tbody>
                {recent.map((p) => (
                  <tr key={p.id}>
                    <td><button className="flex items-center gap-2 text-left font-semibold" onClick={() => setOpen(p.id)}><Avatar name={p.nom} size={28} />{p.nom}</button></td>
                    <td>{p.entreprise_ou_objectif ?? '—'}</td><td><Hot p={p} /></td>
                    <td><Badge color={origine(p).type === 'outbound' ? '#2563EB' : '#16A34A'}>{origine(p).type === 'outbound' ? tr('Outbound', 'Outbound', 'صادر') : tr('Inbound', 'Inbound', 'وارد')}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card>
          <CardTitle icon={<MessageSquare size={16} />} color="#7C3AED" title={tr('Dernières conversations', 'Latest conversations')} right={<Link href="/cabinet/inbox" className="text-[12px] font-semibold" style={{ color: 'var(--blue)' }}>{tr('Voir tout', 'See all')}</Link>} />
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
        <div className="cab-ai p-4 flex flex-col gap-2.5" style={{ minHeight: 300 }}>
          <div className="font-semibold text-white flex items-center gap-2">{tr('Assistant IA', 'AI Assistant', 'المساعد الذكي')}<i style={{ width: 8, height: 8, borderRadius: 99, background: '#22C55E', display: 'inline-block' }} /></div>
          <div className="text-[13px] text-white" style={{ background: 'rgba(255,255,255,.1)', borderRadius: 14, padding: 12 }}>{tr(`Bonjour${prenom ? ' ' + prenom : ''}, je suis votre assistant de formation. Je connais votre catalogue, vos sessions et votre pipeline. Que puis-je faire ?`, `Hello${prenom ? ' ' + prenom : ''}, I am your training assistant. I know your catalogue, your sessions and your pipeline. What can I do?`, `مرحباً${prenom ? ' ' + prenom : ''}، أنا مساعدكم في التكوين. أعرف كتالوجكم وجلساتكم ومسار مبيعاتكم. كيف يمكنني المساعدة؟`)}</div>
          <div className="flex flex-wrap gap-2 mt-auto">
            {[[tr('Relancer les prospects', 'Follow up with prospects', 'متابعة العملاء المحتملين')], [tr('Préparer une proposition', 'Prepare a proposal', 'تحضير عرض')], [tr('Rédiger un post', 'Write a post', 'كتابة منشور')], [tr('Résumer le pipeline', 'Summarize the pipeline', 'تلخيص مسار المبيعات')]].map(([t]) => (
              <button key={t} onClick={() => demander(t)} className="cab-ai-chip">{t}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); demander(question) }} className="flex gap-2">
            <input className="cab-input" value={question} maxLength={1000} onChange={(e) => setQuestion(e.target.value)} placeholder={tr('Écrivez votre message…', 'Write your message…', 'اكتبوا رسالتكم…')} />
            <button type="submit" className="cab-btn cab-btn-primary" aria-label={tr('Envoyer', 'Send')}><Send size={15} /></button>
          </form>
          <Link href="/cabinet/assistant" className="text-[12.5px] font-semibold" style={{ color: '#E3C275' }}>{tr('Ouvrir l’assistant IA', 'Open the AI assistant', 'فتح المساعد الذكي')} →</Link>
        </div>
      </div>
      {open && <Fiche id={open} onClose={() => setOpen(null)} />}
    </>
  )
}


// Courbe du chiffre d'affaires mensuel de l'annee (SVG, sans bibliotheque)
function CaChart({ mois, jusqua, lang, vide }: { mois: number[]; jusqua: number; lang: string; vide: string }) {
  const valeurs = mois.slice(0, jusqua + 1)
  const max = Math.max(...valeurs)
  if (!max) return <div className="t-muted text-[13px] mt-6">{vide}</div>
  const pas = max > 40000 ? 20000 : max > 20000 ? 10000 : max > 10000 ? 5000 : 2000
  const haut = Math.ceil(max / pas) * pas
  const W = 300, H = 130, gx = 30, gy = 8, bas = 20
  const x = (i: number) => gx + (valeurs.length === 1 ? (W - gx) / 2 : (i * (W - gx - 6)) / (valeurs.length - 1))
  const y = (v: number) => gy + (1 - v / haut) * (H - gy - bas)
  const pts = valeurs.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
  const ticks = [0, 1, 2, 3, 4].map((k) => (haut * k) / 4)
  const nom = (i: number) => new Date(2026, i, 1).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ar' ? 'ar-TN' : 'fr-FR', { month: 'short' }).replace('.', '')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full mt-2" role="img" style={{ direction: 'ltr' }}>
      {ticks.map((v) => (<g key={v}><line x1={gx} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="0.5" /><text x={gx - 4} y={y(v) + 3} fontSize="7" textAnchor="end" fill="#94A3B8">{v === 0 ? '0k' : `${Math.round(v / 1000)}k`}</text></g>))}
      {valeurs.length > 1 && <polygon points={`${x(0)},${y(0)} ${pts.join(' ')} ${x(valeurs.length - 1)},${y(0)}`} fill="rgba(37,99,235,.12)" />}
      <polyline points={pts.join(' ')} fill="none" stroke="#2563EB" strokeWidth="1.6" strokeLinejoin="round" />
      {valeurs.map((v, i) => (i % 2 === 0 || valeurs.length < 6) && <text key={i} x={x(i)} y={H - 6} fontSize="7" textAnchor="middle" fill="#94A3B8">{nom(i)}</text>)}
    </svg>
  )
}
