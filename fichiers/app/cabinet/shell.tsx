'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, Bot, BookOpen, CalendarDays, CheckCircle2, GraduationCap, Inbox, LayoutDashboard, Megaphone, Menu, Moon, Search, Send, Settings, Sun, Target, Users, UsersRound, BarChart3, Columns3, Contact } from 'lucide-react'
import { CabinetProvider, useCab } from '@/lib/cabinet-os/store'
import { LogoMark } from '@/lib/cabinet-os/ui'
import { totalNonLus } from '@/lib/cabinet-os/helpers'

const NAV = [
  { href: '/cabinet', fr: 'Tableau de bord', en: 'Dashboard', ar: 'لوحة القيادة', icon: LayoutDashboard },
  { href: '/cabinet/ciblage', fr: 'Ciblage', en: 'Targeting', ar: 'الاستهداف', icon: Target },
  { href: '/cabinet/prospects', fr: 'Prospects', en: 'Prospects', ar: 'العملاء المحتملون', icon: Users },
  { href: '/cabinet/pipeline', fr: 'Pipeline', en: 'Pipeline', ar: 'مسار المبيعات', icon: Columns3 },
  { href: '/cabinet/diagnostic', fr: 'Diagnostic', en: 'Diagnostic', ar: 'التشخيص', icon: Send },
  { href: '/cabinet/validation', fr: 'Validation', en: 'Validation', ar: 'الاعتماد', icon: CheckCircle2 },
  { href: '/cabinet/catalogue', fr: 'Catalogue', en: 'Catalogue', ar: 'الكتالوج', icon: BookOpen },
  { href: '/cabinet/sessions', fr: 'Sessions', en: 'Sessions', ar: 'الجلسات', icon: GraduationCap },
  { href: '/cabinet/calendrier', fr: 'Calendrier', en: 'Calendar', ar: 'التقويم', icon: CalendarDays },
  { href: '/cabinet/clients', fr: 'Clients & apprenants', en: 'Clients & learners', ar: 'العملاء والمتدرّبون', icon: Contact },
  { href: '/cabinet/inbox', fr: 'Boîte de réception', en: 'Inbox', ar: 'صندوق الوارد', icon: Inbox },
  { href: '/cabinet/assistant', fr: 'Assistant IA', en: 'AI Assistant', ar: 'المساعد الذكي', icon: Bot },
  { href: '/cabinet/marketing', fr: 'Marketing / Sales / Stratégie', en: 'Marketing / Sales / Strategy', ar: 'التسويق / المبيعات / الاستراتيجية', icon: Megaphone },
  { href: '/cabinet/rapports', fr: 'Rapports', en: 'Reports', ar: 'التقارير', icon: BarChart3 },
  { href: '/cabinet/equipe', fr: 'Équipe & Paramètres', en: 'Team & Settings', ar: 'الفريق والإعدادات', icon: UsersRound },
]

export default function Shell({ children }: { children: ReactNode }) {
  return (
    <CabinetProvider>
      <Frame>{children}</Frame>
    </CabinetProvider>
  )
}

function Frame({ children }: { children: ReactNode }) {
  const { mode, dark, toggleDark, me, data, toasts, lang, setLang, tr, clientName, logo, enterDemo } = useCab()
  const path = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const unread = totalNonLus(data.stats)
  const results = q.trim().length < 2 ? [] : data.prospects.filter((p) => `${p.nom} ${p.entreprise_ou_objectif ?? ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6)
  const active = (href: string) => (href === '/cabinet' ? path === '/cabinet' : path.startsWith(href))

  return (
    <div className={`cab ${dark ? 'cab-dark' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <div className="flex min-h-screen">
        <aside className={`cab-sidebar ${open ? 'open' : ''} w-[236px] shrink-0 flex flex-col`} style={{ background: 'linear-gradient(180deg,#0B2447,#0A1C38)' }}>
          <div className="flex items-center gap-3 px-4 pt-5 pb-4">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" width={40} height={40} style={{ borderRadius: 8, objectFit: 'contain', background: '#fff' }} />
            ) : (
              <LogoMark />
            )}
            <div>
              <div className="text-white font-bold text-[14px] leading-tight uppercase">PiloBrain<br />Cabinet</div>
              <div style={{ color: '#E3C275', fontSize: 10.5, letterSpacing: '.14em' }}>AI CONSULTING SYSTEM</div>
            </div>
          </div>
          <nav className="px-3 flex flex-col gap-0.5 flex-1">
            {NAV.map((n) => {
              const Icon = n.icon
              return (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`cab-nav ${active(n.href) ? 'active' : ''}`}>
                  <Icon size={18} />
                  <span>{tr(n.fr, n.en, n.ar)}</span>
                  {n.href === '/cabinet/inbox' && unread > 0 && <span className="cab-nb">{unread}</span>}
                </Link>
              )
            })}
          </nav>
          <div className="p-4 text-center" style={{ color: '#C9D6EA', fontSize: 9.5, letterSpacing: '.16em' }}>
            <div style={{ color: '#E3C275', fontSize: 13 }}>{tr('TUNISIE · MAGHREB', 'TUNISIA · MAGHREB', 'تونس · المغرب العربي')}</div>
            {tr('FORMATION · CONSEIL · COACHING', 'TRAINING · CONSULTING · COACHING')}
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <header className="flex items-center gap-3 px-6 sticky top-0 z-40" style={{ height: 84, background: 'linear-gradient(90deg,#0B2447,#0F2D5C 55%,#14407F)', borderBottom: '2px solid rgba(201,162,75,.55)' }}>
            <button className="lg:hidden text-white" onClick={() => setOpen(!open)} aria-label="Menu"><Menu size={22} /></button>
            <div className="hidden md:block text-white font-bold leading-tight text-[18px]">
              {tr('De l’épreuve à l’élan.', 'From trial to momentum.')}
              <div style={{ color: '#E3C275' }}>{tr('Mieux former. Plus de contrats.', 'Train better. Win more contracts.')}</div>
            </div>
            <div className="flex-1" />
            <div className="relative w-full" style={{ maxWidth: 340 }}>
              <Search size={16} className="absolute" style={{ left: 12, top: 12, color: '#66768C' }} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Rechercher prospects, services…', 'Search prospects, services…')} className="w-full" style={{ height: 40, borderRadius: 99, border: 0, padding: '0 14px 0 38px', fontSize: 13, color: '#0F2540', background: '#fff', outline: 'none' }} />
              {results.length > 0 && (
                <div className="cab-card absolute w-full mt-1 z-50" style={{ top: 42 }}>
                  {results.map((p) => (
                    <button key={p.id} className="block w-full text-left px-3 py-2 text-[13px]" onClick={() => { setQ(''); router.push(`/cabinet/prospects?id=${p.id}`) }}>
                      {p.nom} <span className="t-muted">· {p.entreprise_ou_objectif}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button className="relative text-white" aria-label="Notifications" onClick={() => router.push('/cabinet/inbox')}>
              <Bell size={20} />
              {unread > 0 && <span className="absolute flex items-center justify-center text-white" style={{ top: -6, right: -6, width: 16, height: 16, borderRadius: 99, background: '#EF4444', fontSize: 10 }}>{unread}</span>}
            </button>
            <button className="text-white" onClick={toggleDark} aria-label="Thème">{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
            <select value={lang} onChange={(e) => setLang(e.target.value as 'fr' | 'en' | 'ar')} className="bg-transparent text-white text-sm" aria-label="Langue">
              <option value="fr" style={{ color: '#000' }}>FR</option>
              <option value="en" style={{ color: '#000' }}>EN</option>
              <option value="ar" style={{ color: '#000' }}>AR</option>
            </select>
            <Link href="/dashboard" className="hidden md:inline text-sm text-white" style={{ opacity: 0.8 }}>{tr('Dashboard classique', 'Classic dashboard')}</Link>
            <div className="flex items-center gap-2 text-white">
              <div className="w-[34px] h-[34px] rounded-full flex items-center justify-center font-bold text-[12px]" style={{ background: '#C9A24B' }}>{(me?.name ?? clientName).slice(0, 2).toUpperCase()}</div>
              <div className="hidden md:block leading-tight">
                <div className="text-[13px] font-semibold">{me?.name ?? clientName}</div>
                <div className="text-[11px]" style={{ color: '#A9BAD3' }}>{me?.role === 'proprietaire' ? tr('Directeur du cabinet', 'Cabinet director', 'مدير المكتب') : me?.role === 'directeur_commercial' ? tr('Directeur commercial', 'Sales director', 'المدير التجاري') : me?.role === 'admin' ? 'Admin' : me ? tr('Commercial', 'Sales rep', 'مندوب مبيعات') : ''}</div>
              </div>
            </div>
          </header>
          {mode === 'demo' && (
            <div className="px-6 py-2 text-[12.5px]" style={{ background: '#FEF3C7', color: '#92400E' }}>
              {tr('Mode démo : données d’exemple locales, rien n’est enregistré dans la base.', 'Demo mode: local sample data, nothing is saved to the database.')}
            </div>
          )}
          <main className="p-6">
            {mode === 'loading' ? <div className="t-muted">…</div> : children}
            {mode === 'live' && data.prospects.length === 0 && path === '/cabinet' && (
              <div className="mt-4 text-[13px] t-muted">
                {tr('Aucune donnée pour l’instant. ', 'No data yet. ')}
                <button className="underline" onClick={enterDemo}>{tr('Voir un exemple en mode démo', 'See an example in demo mode')}</button>
              </div>
            )}
          </main>
        </div>
      </div>
      <div className="fixed z-[90] flex flex-col gap-2" style={{ right: 16, bottom: 16 }}>
        {toasts.map((t) => (
          <div key={t.id} className="px-4 py-2.5 rounded-xl text-[13px] text-white shadow-lg" style={{ background: t.kind === 'err' ? '#B91C1C' : '#0B2447' }}>{t.msg}</div>
        ))}
      </div>
    </div>
  )
}
