'use client'

// Blocs de la console admin (meme design que Cabinet / Real Estate) :
// performance des ventes, analyse du secteur, activite recente, charges IA par client, assistant IA admin,
// et pages Cabinet reutilisees telles quelles (boite support, calendrier, WhatsApp / e-mail / reseaux / agenda).
import { useEffect, useRef, useState } from 'react'
import { Bot, DollarSign, Send, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { CabinetProvider } from '@/lib/cabinet-os/store'
import { Card, Kpi } from '@/lib/cabinet-os/ui'
import InboxPage from '../cabinet/inbox/page'
import CalendrierPage from '../cabinet/calendrier/page'
import EquipePage from '../cabinet/equipe/page'

export type Lang = 'fr' | 'en' | 'ar'
export type TrFn = (fr: string, en: string, ar?: string) => string

export type AdminClient = {
  id: string
  nom_entreprise: string
  email: string
  statut_abonnement: string
  acces_active: boolean
  montant_abonnement: number | null
  devise_abonnement: string | null
  statut_paiement: string | null
  date_echeance_paiement: string | null
  plan_tarifaire: string | null
  vertical_slug: string | null
  secteur_activite?: string | null
  verticals_autorises?: string[] | null
  quota_cibles_mensuel: number | null
  nb_cibles_mois_en_cours?: number
  nb_cibles: number
  created_at: string
}
export type BetaDemande = { id: string; email: string; nom_entreprise: string | null; carte_slug: string; traite: boolean; created_at: string }
export type CoutClient = { client_id: string; nom: string; cout_usd: number; appels: number; tokens?: number; abonnement: number | null; devise: string | null }

export const SLUG_CABINET = 'cabinet-formation'
export const SLUG_IMMO = 'immobilier'
export const localeDe = (l: Lang) => (l === 'fr' ? 'fr-FR' : l === 'ar' ? 'ar-TN' : 'en-GB')

// Cartes (espaces) d'un client : secteurs autorises, sinon son secteur principal
export function cartesDuClient(c: AdminClient): string[] {
  const l = c.verticals_autorises && c.verticals_autorises.length > 0 ? c.verticals_autorises : c.vertical_slug ? [c.vertical_slug] : []
  return l.filter((s) => s === SLUG_CABINET || s === SLUG_IMMO)
}
const dansCarte = (c: AdminClient, carte: string) => carte === 'tous' || cartesDuClient(c).includes(carte)
const nomCarte = (s: string) => (s === SLUG_IMMO ? 'Real Estate' : 'Cabinet')
const couleurCarte = (s: string) => (s === SLUG_IMMO ? '#0891B2' : '#7C3AED')

function Barre({ label, pct, color, suffixe }: { label: string; pct: number; color: string; suffixe?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div className="flex items-center gap-2 text-[13px]" style={{ marginBottom: 4 }}>
        <span>{label}</span>
        <b style={{ marginInlineStart: 'auto' }}>{suffixe ?? `${Math.round(pct)} %`}</b>
      </div>
      <div style={{ height: 9, borderRadius: 99, background: 'var(--soft)', border: '1px solid var(--border)', overflow: 'hidden' }}>
        <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color, borderRadius: 99 }} />
      </div>
    </div>
  )
}

export function CarteDate({ lang }: { lang: Lang }) {
  return (
    <div className="cab-card" style={{ padding: '12px 18px', fontWeight: 600, whiteSpace: 'nowrap' }}>
      {new Date().toLocaleDateString(localeDe(lang), { day: 'numeric', month: 'long', year: 'numeric' })}
    </div>
  )
}

/* ---------- Performance des ventes ---------- */
export function PerformanceVentes({ clients, carte, tr, lang }: { clients: AdminClient[]; carte: string; tr: TrFn; lang: Lang }) {
  const devises = new Map<string, number>()
  clients.forEach((c) => { if (c.montant_abonnement) devises.set(c.devise_abonnement ?? 'TND', (devises.get(c.devise_abonnement ?? 'TND') ?? 0) + 1) })
  const devise = Array.from(devises.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'TND'
  const maintenant = new Date()
  const mois = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth() - (5 - i), 1)
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59)
    const part = (slug: string) =>
      clients
        .filter((c) => c.acces_active && (c.devise_abonnement ?? 'TND') === devise && cartesDuClient(c).includes(slug) && new Date(c.created_at) <= fin)
        .reduce((s, c) => s + (c.montant_abonnement ?? 0) / Math.max(1, cartesDuClient(c).length), 0)
    return { label: d.toLocaleDateString(localeDe(lang), { month: 'short' }), cab: carte === SLUG_IMMO ? 0 : part(SLUG_CABINET), immo: carte === SLUG_CABINET ? 0 : part(SLUG_IMMO) }
  })
  const max = Math.max(1000, ...mois.map((m) => m.cab + m.immo))
  const W = 560, H = 230, pl = 46, pb = 28, bw = 38
  const gap = (W - pl - 10 - bw * 6) / 5
  const hh = (v: number) => (v / max) * (H - pb - 14)
  const f = clients.filter((c) => dansCarte(c, carte))
  const debutMois = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1)
  const nouveaux = f.filter((c) => new Date(c.created_at) >= debutMois).length
  const payants = f.filter((c) => c.statut_abonnement === 'payant').length
  const actuel = mois[5].cab + mois[5].immo, prec = mois[4].cab + mois[4].immo
  const evol = prec > 0 ? Math.round(((actuel - prec) / prec) * 100) : null
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))' }}>
      <Card>
        <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 8 }}>
          <b>{tr('Revenu mensuel par carte', 'Monthly revenue by card', 'الإيراد الشهري لكل بطاقة')} ({devise})</b>
          <span className="t-muted text-[12px]" style={{ marginInlineStart: 'auto' }}>
            <span style={{ color: '#7C3AED' }}>■</span> Cabinet &nbsp;<span style={{ color: '#0891B2' }}>■</span> Real Estate
          </span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img">
          {[0, 0.25, 0.5, 0.75, 1].map((p) => {
            const y = H - pb - p * (H - pb - 14)
            return (
              <g key={p}>
                <line x1={pl} x2={W - 6} y1={y} y2={y} stroke="var(--border)" />
                <text x={pl - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--muted)">{Math.round(max * p).toLocaleString(localeDe(lang))}</text>
              </g>
            )
          })}
          {mois.map((m, i) => {
            const x = pl + 8 + i * (bw + gap), y0 = H - pb
            return (
              <g key={i}>
                <rect x={x} y={y0 - hh(m.cab)} width={bw} height={hh(m.cab)} rx={4} fill="#7C3AED"><title>{`Cabinet ${Math.round(m.cab)} ${devise}`}</title></rect>
                <rect x={x} y={y0 - hh(m.cab) - hh(m.immo)} width={bw} height={hh(m.immo)} rx={4} fill="#0891B2"><title>{`Real Estate ${Math.round(m.immo)} ${devise}`}</title></rect>
                <text x={x + bw / 2} y={H - 9} textAnchor="middle" fontSize="10.5" fill="var(--muted)">{m.label}</text>
              </g>
            )
          })}
        </svg>
        <div className="t-muted text-[11.5px]">{tr('Abonnements actifs cumulés par mois de création du client (estimation).', 'Active subscriptions accumulated by client creation month (estimate).', 'الاشتراكات النشطة المتراكمة حسب شهر إنشاء العميل (تقدير).')}</div>
      </Card>
      <div className="grid gap-3" style={{ alignContent: 'start' }}>
        <Kpi icon={<Wallet size={22} />} color="#F59E0B" label={tr('Revenu mensuel estimé', 'Estimated monthly revenue', 'الإيراد الشهري المقدّر')} value={`${Math.round(actuel).toLocaleString(localeDe(lang))} ${devise}`} sub={evol == null ? '—' : `${evol >= 0 ? '+' : ''}${evol} % ${tr('vs mois dernier', 'vs last month', 'مقارنة بالشهر الماضي')}`} />
        <Kpi icon={<UserPlus size={22} />} color="#7C3AED" label={tr('Nouveaux clients ce mois', 'New clients this month', 'عملاء جدد هذا الشهر')} value={nouveaux} sub={`${f.length} ${tr('clients au total', 'clients in total', 'عميل إجمالاً')}`} />
        <Kpi icon={<TrendingUp size={22} />} color="#0891B2" label={tr('Clients payants', 'Paying clients', 'عملاء مدفوعون')} value={`${payants} / ${f.length}`} sub={f.length ? `${Math.round((payants / f.length) * 100)} % ${tr('de conversion', 'conversion', 'تحويل')}` : '—'} />
      </div>
    </div>
  )
}

/* ---------- Analyse du secteur ---------- */
export function AnalyseSecteur({ clients, carte, tr }: { clients: AdminClient[]; carte: string; tr: TrFn }) {
  const cartes = carte === 'tous' ? [SLUG_CABINET, SLUG_IMMO] : [carte]
  const repartition = (liste: string[]) => {
    const m = new Map<string, number>()
    liste.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1))
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5)
  }
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: cartes.length > 1 ? 'repeat(auto-fit,minmax(340px,1fr))' : '1fr' }}>
      {cartes.map((slug) => {
        const cl = clients.filter((c) => cartesDuClient(c).includes(slug))
        const col = couleurCarte(slug)
        const sect = repartition(cl.map((c) => c.secteur_activite?.trim() || tr('Non renseigné', 'Not specified', 'غير محدد')))
        const plans = repartition(cl.map((c) => c.plan_tarifaire?.trim() || tr('Sans plan', 'No plan', 'بدون خطة')))
        const actifs = cl.filter((c) => c.acces_active).length
        const essais = cl.filter((c) => c.statut_abonnement !== 'payant').length
        const quota = cl.reduce((s, c) => s + (c.quota_cibles_mensuel ?? 0), 0)
        const usage = cl.reduce((s, c) => s + (c.nb_cibles_mois_en_cours ?? 0), 0)
        return (
          <Card key={slug}>
            <div className="flex items-center gap-2.5" style={{ marginBottom: 14 }}>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: col, color: '#fff' }}><Users size={16} /></span>
              <b>{tr('Analyse du secteur', 'Sector analysis', 'تحليل القطاع')} – {nomCarte(slug)}</b>
              <span className="text-[11.5px] font-semibold rounded-full px-2.5 py-1" style={{ marginInlineStart: 'auto', background: `${col}1f`, color: col }}>{cl.length} {tr('clients', 'clients', 'عملاء')}</span>
            </div>
            {cl.length === 0 ? (
              <div className="t-muted text-[13px]">{tr('Aucun client sur cette carte pour le moment.', 'No client on this card yet.', 'لا يوجد عملاء على هذه البطاقة بعد.')}</div>
            ) : (
              <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
                <div>
                  <div className="text-[12px] font-semibold t-muted" style={{ marginBottom: 8 }}>{tr('Secteur d’activité', 'Business sector', 'قطاع النشاط')}</div>
                  {sect.map(([k, n]) => <Barre key={k} label={k} pct={(n / cl.length) * 100} color={col} />)}
                </div>
                <div>
                  <div className="text-[12px] font-semibold t-muted" style={{ marginBottom: 8 }}>{tr('Plans tarifaires', 'Pricing plans', 'خطط الأسعار')}</div>
                  {plans.map(([k, n]) => <Barre key={k} label={k} pct={(n / cl.length) * 100} color={col} />)}
                  <div className="text-[12px] font-semibold t-muted" style={{ margin: '12px 0 8px' }}>{tr('Activation', 'Activation', 'التفعيل')}</div>
                  <Barre label={tr('Accès actif', 'Active access', 'وصول نشط')} pct={(actifs / cl.length) * 100} color="#16A34A" />
                  {quota > 0 && <Barre label={tr('Quota de ciblage utilisé', 'Targeting quota used', 'حصة الاستهداف المستعملة')} pct={(usage / quota) * 100} color="#F59E0B" />}
                </div>
              </div>
            )}
            {cl.length > 0 && (
              <div className="text-[13px]" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: 'rgba(201,162,75,.12)', border: '1px solid rgba(201,162,75,.45)' }}>
                💡 {tr(`${essais} client(s) sur ${cl.length} ne sont pas encore payants et ${cl.length - actifs} ont l’accès coupé : ce sont vos priorités de relance.`, `${essais} of ${cl.length} client(s) are not paying yet and ${cl.length - actifs} have access cut: these are your follow-up priorities.`, `${essais} من أصل ${cl.length} عملاء غير مدفوعين و${cl.length - actifs} لديهم وصول مقطوع: هذه أولويات المتابعة.`)}
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
}

/* ---------- Activite recente ---------- */
export function ActiviteRecente({ clients, beta, carte, tr, lang }: { clients: AdminClient[]; beta: BetaDemande[]; carte: string; tr: TrFn; lang: Lang }) {
  type Ev = { date: Date; couleur: string; titre: string; qui: string; carte: string | null }
  const ev: Ev[] = []
  clients.filter((c) => dansCarte(c, carte)).forEach((c) => {
    const cs = cartesDuClient(c)
    ev.push({ date: new Date(c.created_at), couleur: '#2563EB', titre: tr('Nouveau client', 'New client', 'عميل جديد'), qui: c.nom_entreprise, carte: cs[0] ?? null })
    if (c.date_echeance_paiement && new Date(c.date_echeance_paiement) < new Date() && c.statut_paiement && !/pay[ée]|paid/i.test(c.statut_paiement)) {
      ev.push({ date: new Date(c.date_echeance_paiement), couleur: '#F59E0B', titre: tr('Échéance de paiement dépassée', 'Payment overdue', 'تجاوز موعد الدفع'), qui: c.nom_entreprise, carte: cs[0] ?? null })
    }
  })
  beta.filter((b) => carte === 'tous' || b.carte_slug === carte).forEach((b) => {
    ev.push({ date: new Date(b.created_at), couleur: '#7C3AED', titre: b.traite ? tr('Demande bêta traitée', 'Beta request handled', 'طلب تجريبي معالج') : tr('Demande bêta à traiter', 'Beta request to handle', 'طلب تجريبي للمعالجة'), qui: b.nom_entreprise || b.email, carte: b.carte_slug })
  })
  const liste = ev.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 8)
  const ago = (d: Date) => {
    const m = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000))
    if (m < 60) return tr(`il y a ${m} min`, `${m} min ago`, `قبل ${m} د`)
    if (m < 1440) return tr(`il y a ${Math.round(m / 60)} h`, `${Math.round(m / 60)} h ago`, `قبل ${Math.round(m / 60)} س`)
    return d.toLocaleDateString(localeDe(lang), { day: 'numeric', month: 'short' })
  }
  return (
    <Card>
      {liste.length === 0 && <div className="t-muted text-[13px]">{tr('Aucune activité récente.', 'No recent activity.', 'لا يوجد نشاط حديث.')}</div>}
      {liste.map((e, i) => (
        <div key={i} className="flex items-center gap-3" style={{ padding: '10px 0', borderBottom: i < liste.length - 1 ? '1px solid var(--border)' : 'none' }}>
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: e.couleur }} />
          <div className="min-w-0">
            <div className="text-[13.5px] font-semibold">{e.titre}</div>
            <div className="text-[12.5px] t-muted truncate">{e.qui}</div>
          </div>
          <div style={{ marginInlineStart: 'auto', textAlign: 'end' }}>
            {e.carte && <span className="text-[11.5px] font-semibold rounded-full px-2.5 py-1" style={{ background: `${couleurCarte(e.carte)}1f`, color: couleurCarte(e.carte) }}>{nomCarte(e.carte)}</span>}
            <div className="text-[12px] t-muted" style={{ marginTop: 3 }}>{ago(e.date)}</div>
          </div>
        </div>
      ))}
    </Card>
  )
}

/* ---------- Charges IA par client ---------- */
export function CoutsIAParClient({ clients, carte, tr, lang }: { clients: AdminClient[]; carte: string; tr: TrFn; lang: Lang }) {
  const [periode, setPeriode] = useState<'mois' | 'prec'>('mois')
  const [tri, setTri] = useState<'cout' | 'appels'>('cout')
  const [lignes, setLignes] = useState<CoutClient[] | null>(null)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    let annule = false
    setLignes(null); setErreur(false)
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      const res = await fetch(`/api/admin/monitoring${periode === 'prec' ? '?mois=prec' : ''}`, { headers: { Authorization: `Bearer ${token}` } })
      if (annule) return
      if (!res.ok) { setErreur(true); return }
      const j = await res.json()
      setLignes(j.cout_ia_mois_en_cours ?? [])
    })().catch(() => { if (!annule) setErreur(true) })
    return () => { annule = true }
  }, [periode])

  const par = new Map(clients.map((c) => [c.id, c]))
  const rows = (lignes ?? [])
    .filter((l) => { const c = par.get(l.client_id); return !c || dansCarte(c, carte) })
    .sort((a, b) => (tri === 'cout' ? b.cout_usd - a.cout_usd : b.appels - a.appels))
  const total = rows.reduce((s, r) => s + r.cout_usd, 0)
  const appels = rows.reduce((s, r) => s + r.appels, 0)
  const tokens = rows.reduce((s, r) => s + (r.tokens ?? 0), 0)
  const nb = (n: number) => n.toLocaleString(localeDe(lang))
  const usd = (n: number) => `${n.toFixed(2)} $`
  return (
    <>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', marginBottom: 14 }}>
        <Kpi icon={<DollarSign size={22} />} color="#F59E0B" label={tr('Coût IA', 'AI cost', 'تكلفة الذكاء الاصطناعي')} value={usd(total)} sub={periode === 'mois' ? tr('mois en cours', 'current month', 'الشهر الحالي') : tr('mois dernier', 'last month', 'الشهر الماضي')} />
        <Kpi icon={<Bot size={22} />} color="#7C3AED" label={tr('Appels IA', 'AI calls', 'استدعاءات الذكاء الاصطناعي')} value={nb(appels)} sub={`${nb(Math.round(tokens / 1000))} k tokens`} />
        <Kpi icon={<Users size={22} />} color="#2563EB" label={tr('Clients consommateurs', 'Consuming clients', 'عملاء مستهلكون')} value={rows.length} sub={tr('avec au moins un appel', 'with at least one call', 'بنداء واحد على الأقل')} />
      </div>
      <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 12 }}>
        <button className={`cab-chip ${periode === 'mois' ? 'on' : ''}`} onClick={() => setPeriode('mois')}>{tr('Mois en cours', 'Current month', 'الشهر الحالي')}</button>
        <button className={`cab-chip ${periode === 'prec' ? 'on' : ''}`} onClick={() => setPeriode('prec')}>{tr('Mois dernier', 'Last month', 'الشهر الماضي')}</button>
        <span className="flex items-center gap-2" style={{ marginInlineStart: 'auto' }}>
          <span className="t-muted text-[12.5px]">{tr('Trier par', 'Sort by', 'ترتيب حسب')}</span>
          <button className={`cab-chip ${tri === 'cout' ? 'on' : ''}`} onClick={() => setTri('cout')}>{tr('Coût', 'Cost', 'التكلفة')}</button>
          <button className={`cab-chip ${tri === 'appels' ? 'on' : ''}`} onClick={() => setTri('appels')}>{tr('Appels', 'Calls', 'الاستدعاءات')}</button>
        </span>
      </div>
      <Card pad={false}>
        <div className="overflow-x-auto">
          <table className="cab-table">
            <thead>
              <tr>
                <th>{tr('Client', 'Client', 'العميل')}</th><th>{tr('Cartes', 'Cards', 'البطاقات')}</th><th>{tr('Appels IA', 'AI calls', 'الاستدعاءات')}</th><th>Tokens</th><th>{tr('Coût', 'Cost', 'التكلفة')}</th><th>{tr('Part du total', 'Share of total', 'الحصة')}</th><th>{tr('Abonnement', 'Subscription', 'الاشتراك')}</th><th>{tr('Statut', 'Status', 'الحالة')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes === null && !erreur && <tr><td colSpan={8} className="t-muted">{tr('Chargement…', 'Loading…', 'جارٍ التحميل…')}</td></tr>}
              {erreur && <tr><td colSpan={8} style={{ color: '#DC2626' }}>{tr('Impossible de charger les coûts IA.', 'Unable to load AI costs.', 'تعذر تحميل التكاليف.')}</td></tr>}
              {lignes !== null && rows.length === 0 && <tr><td colSpan={8} className="t-muted">{tr('Aucune consommation IA enregistrée sur cette période.', 'No AI usage recorded for this period.', 'لا يوجد استهلاك مسجل في هذه الفترة.')}</td></tr>}
              {rows.map((r) => {
                const c = par.get(r.client_id), part = total > 0 ? (r.cout_usd / total) * 100 : 0, haut = r.cout_usd > 8
                return (
                  <tr key={r.client_id}>
                    <td><b>{r.nom}</b></td>
                    <td>{c ? cartesDuClient(c).map((s) => <span key={s} className="text-[11.5px] font-semibold rounded-full px-2.5 py-1" style={{ marginInlineEnd: 4, background: `${couleurCarte(s)}1f`, color: couleurCarte(s) }}>{nomCarte(s)}</span>) : '—'}</td>
                    <td>{nb(r.appels)}</td>
                    <td>{nb(Math.round((r.tokens ?? 0) / 1000))} k</td>
                    <td><b>{usd(r.cout_usd)}</b></td>
                    <td style={{ minWidth: 140 }}>
                      <div className="flex items-center gap-2">
                        <div style={{ flex: 1, height: 9, borderRadius: 99, background: 'var(--soft)', border: '1px solid var(--border)', overflow: 'hidden' }}><div style={{ width: `${Math.round(part)}%`, height: '100%', background: haut ? '#F59E0B' : '#2563EB' }} /></div>
                        <span className="t-muted text-[12px]">{Math.round(part)} %</span>
                      </div>
                    </td>
                    <td>{r.abonnement != null ? `${r.abonnement} ${r.devise ?? ''}` : '—'}</td>
                    <td><span className="text-[11.5px] font-semibold rounded-full px-2.5 py-1" style={{ background: haut ? 'rgba(245,158,11,.14)' : 'rgba(22,163,74,.12)', color: haut ? '#B45309' : '#16A34A' }}>{haut ? tr('Élevé', 'High', 'مرتفع') : tr('Normal', 'Normal', 'عادي')}</span></td>
                  </tr>
                )
              })}
            </tbody>
            {rows.length > 0 && <tfoot><tr><td><b>Total</b></td><td /><td><b>{nb(appels)}</b></td><td><b>{nb(Math.round(tokens / 1000))} k</b></td><td><b>{usd(total)}</b></td><td /><td /><td /></tr></tfoot>}
          </table>
        </div>
      </Card>
      <div className="t-muted text-[12px]" style={{ margin: '8px 2px' }}>{tr('Estimation basée sur les tarifs publics des fournisseurs — à titre indicatif, pas une facture exacte. « Élevé » = plus de 8 $ par mois.', 'Estimate based on public provider rates — indicative only, not an exact invoice. “High” = more than $8 per month.', 'تقدير مبني على الأسعار العامة — للاسترشاد فقط. «مرتفع» = أكثر من 8 دولارات شهرياً.')}</div>
    </>
  )
}

/* ---------- Assistant IA admin ---------- */
type Tour = { role: 'user' | 'bot'; texte: string; note?: string }
export function AssistantAdmin({ clients, beta, tr, lang }: { clients: AdminClient[]; beta: BetaDemande[]; tr: TrFn; lang: Lang }) {
  const [tours, setTours] = useState<Tour[]>([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [tours, busy])

  const contexte = () => {
    const l = clients.map((c) => `- ${c.nom_entreprise} | cartes: ${cartesDuClient(c).map(nomCarte).join('+') || '—'} | ${c.statut_abonnement} | acces ${c.acces_active ? 'actif' : 'coupe'} | abonnement ${c.montant_abonnement ?? 0} ${c.devise_abonnement ?? ''} | paiement ${c.statut_paiement ?? '—'} | cibles ${c.nb_cibles}`)
    const nbPay = clients.filter((c) => c.statut_abonnement === 'payant').length
    return [`Clients: ${clients.length} (payants ${nbPay}, acces coupes ${clients.filter((c) => !c.acces_active).length})`, `Demandes beta a traiter: ${beta.filter((b) => !b.traite).length}`, ...l].join('\n')
  }
  const local = (question: string) => {
    const s = question.toLowerCase()
    if (/acc[eè]s|coup|access/.test(s)) {
      const l = clients.filter((c) => !c.acces_active)
      return l.length ? tr(`Accès coupés : ${l.map((c) => `${c.nom_entreprise} (${c.statut_abonnement})`).join(', ')}.`, `Access cut: ${l.map((c) => `${c.nom_entreprise} (${c.statut_abonnement})`).join(', ')}.`) : tr('Aucun accès coupé.', 'No access cut.')
    }
    if (/b[eê]ta/.test(s)) return tr(`${beta.filter((b) => !b.traite).length} demande(s) bêta à traiter.`, `${beta.filter((b) => !b.traite).length} beta request(s) to handle.`)
    if (/carte|cabinet et|deux|both/.test(s)) {
      const d = clients.filter((c) => cartesDuClient(c).length === 2)
      return tr(`${d.length} client(s) ont Cabinet + Real Estate : ${d.map((c) => c.nom_entreprise).join(', ') || '—'}.`, `${d.length} client(s) have Cabinet + Real Estate: ${d.map((c) => c.nom_entreprise).join(', ') || '—'}.`)
    }
    return tr('L’IA est indisponible pour le moment. Je peux répondre localement sur : accès coupés, demandes bêta, clients Cabinet + Real Estate.', 'The AI is unavailable right now. I can answer locally about: cut access, beta requests, Cabinet + Real Estate clients.')
  }
  const envoyer = async (question: string) => {
    const t = question.trim()
    if (!t || busy) return
    setQ(''); setTours((x) => [...x, { role: 'user', texte: t }]); setBusy(true)
    try {
      const { data } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
        body: JSON.stringify({ question: t, contexte: contexte(), langue: lang, historique: tours.map((x) => ({ role: x.role, texte: x.texte })) }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.reponse) throw new Error('ia')
      setTours((x) => [...x, { role: 'bot', texte: j.reponse }])
    } catch {
      setTours((x) => [...x, { role: 'bot', texte: local(t), note: tr('Connexion à l’IA impossible : réponse calculée localement.', 'Could not reach the AI: answer computed locally.') }])
    } finally { setBusy(false) }
  }
  const rapides = [
    tr('Quels clients ont un accès coupé ?', 'Which clients have access cut?', 'أي العملاء لديهم وصول مقطوع؟'),
    tr('Qui a Cabinet + Real Estate ?', 'Who has Cabinet + Real Estate?', 'من لديه Cabinet + Real Estate؟'),
    tr('Quels clients sont en essai et à relancer ?', 'Which trial clients should I follow up?', 'أي عملاء التجربة يجب متابعتهم؟'),
    tr('Résume les demandes bêta en attente', 'Summarize pending beta requests', 'لخّص الطلبات التجريبية المعلقة'),
    tr('Rédige un message de relance pour un client en essai', 'Draft a follow-up message for a trial client', 'اكتب رسالة متابعة لعميل تجريبي'),
  ]
  return (
    <Card pad={false}>
      <div className="flex flex-col" style={{ minHeight: 460 }}>
        <div className="flex-1 overflow-y-auto flex flex-col gap-3 p-4" style={{ maxHeight: 'calc(100vh - 330px)', minHeight: 300 }}>
          <div className="flex justify-start">
            <div className="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] flex gap-2" style={{ background: 'var(--soft)', border: '1px solid var(--border)' }}>
              <Bot size={16} style={{ color: '#C9A24B', flexShrink: 0, marginTop: 2 }} />
              <span>{tr('Bonjour ! Je suis votre assistant d’administration PiloBrain. Je connais vos clients, leurs accès, leurs abonnements et vos demandes bêta. Je suis en lecture seule.', 'Hello! I am your PiloBrain admin assistant. I know your clients, their access, subscriptions and beta requests. I am read-only.', 'مرحباً! أنا مساعد إدارة PiloBrain. أعرف عملاءك ووصولهم واشتراكاتهم وطلباتك التجريبية. أعمل للقراءة فقط.')}</span>
            </div>
          </div>
          {tours.map((t, i) => (
            <div key={i} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[88%]">
                <div className="rounded-2xl px-3.5 py-2.5 text-[13px] whitespace-pre-wrap" style={t.role === 'user' ? { background: '#1F6F78', color: '#fff' } : { background: 'var(--soft)', border: '1px solid var(--border)' }}>{t.texte}</div>
                {t.note && <div className="text-[11px] mt-1 t-muted">{t.note}</div>}
              </div>
            </div>
          ))}
          {busy && <div className="t-muted text-[13px]">…</div>}
          <div ref={fin} />
        </div>
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {rapides.map((r) => <button key={r} className="cab-chip" onClick={() => envoyer(r)}>{r}</button>)}
        </div>
        <div className="flex gap-2 p-3" style={{ borderTop: '1px solid var(--border)' }}>
          <input className="cab-input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') envoyer(q) }} placeholder={tr('Posez une question…', 'Ask a question…', 'اطرح سؤالاً…')} />
          <button className="cab-btn cab-btn-primary" onClick={() => envoyer(q)} disabled={busy} aria-label="Envoyer"><Send size={15} /></button>
        </div>
      </div>
    </Card>
  )
}

/* ---------- Pages Cabinet reutilisees (support, calendrier, WhatsApp / e-mail / reseaux / agenda) ---------- */
// L'admin utilise les memes pages et les memes routes que le Cabinet, sur son propre compte :
// les canaux connectes ici (WhatsApp, e-mail, reseaux sociaux, Google Agenda) recoivent le support de ses clients.
export function BoiteSupportAdmin({ lang }: { lang: Lang }) {
  return <CabinetProvider key={lang}><InboxPage /></CabinetProvider>
}
export function CalendrierAdmin({ lang }: { lang: Lang }) {
  return <CabinetProvider key={lang}><CalendrierPage /></CabinetProvider>
}
export function ReglagesAdmin({ lang }: { lang: Lang }) {
  return <CabinetProvider key={lang}><EquipePage /></CabinetProvider>
}
