'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Building2, GraduationCap } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { LogoMark } from '@/lib/cabinet-os/ui'
import { espacesDuClient } from '@/lib/espaces'

type Lang = 'fr' | 'en' | 'ar'

const TXT: Record<Lang, { hello: string; choose: string; open: string; signout: string; cabinet: string; immo: string }> = {
  fr: {
    hello: 'Bonjour',
    choose: 'Choisissez votre espace de travail',
    open: 'Ouvrir',
    signout: 'Se déconnecter',
    cabinet: 'Prospection, diagnostic, catalogue et sessions de votre cabinet de formation et de conseil.',
    immo: 'CRM immobilier : biens, leads, WhatsApp, visites et transactions de votre agence.',
  },
  en: {
    hello: 'Hello',
    choose: 'Choose your workspace',
    open: 'Open',
    signout: 'Log out',
    cabinet: 'Prospecting, diagnostics, catalogue and sessions for your training and consulting firm.',
    immo: 'Real estate CRM: properties, leads, WhatsApp, visits and deals for your agency.',
  },
  ar: {
    hello: 'مرحبًا',
    choose: 'اختر مساحة العمل',
    open: 'فتح',
    signout: 'تسجيل الخروج',
    cabinet: 'الاستقطاب والتشخيص والكتالوج والجلسات الخاصة بمكتب التدريب والاستشارات.',
    immo: 'نظام إدارة عقارية: العقارات والعملاء المحتملون والواتساب والزيارات والصفقات.',
  },
}

export default function EspacesPage() {
  const router = useRouter()
  const [pret, setPret] = useState(false)
  const [nom, setNom] = useState('')
  const [lang, setLang] = useState<Lang>('fr')

  useEffect(() => {
    const charger = async () => {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) { router.replace('/auth'); return }
      const { data: cu } = await supabase.from('client_users').select('client_id').eq('auth_user_id', userData.user.id).single()
      if (!cu) { router.replace('/dashboard'); return }
      const { data: c } = await supabase
        .from('clients')
        .select('nom_entreprise, langue_preferee, verticals_autorises, verticals(slug)')
        .eq('id', cu.client_id)
        .single()
      if (!c) { router.replace('/dashboard'); return }
      const v = (c as unknown as { verticals?: { slug?: string } | { slug?: string }[] | null }).verticals
      const slug = (Array.isArray(v) ? v[0]?.slug : v?.slug) ?? null
      const e = espacesDuClient((c as { verticals_autorises?: string[] | null }).verticals_autorises, slug)
      // un seul espace : pas de page de choix, on entre directement
      if (e.immo && !e.cabinet) { router.replace('/immo'); return }
      if (e.cabinet && !e.immo) { router.replace('/cabinet'); return }
      if (!e.cabinet && !e.immo) { router.replace('/dashboard'); return }
      const l = (c as { langue_preferee?: string | null }).langue_preferee
      if (l === 'fr' || l === 'en' || l === 'ar') setLang(l)
      setNom((c as { nom_entreprise?: string | null }).nom_entreprise ?? '')
      setPret(true)
    }
    charger()
  }, [router])

  const tx = TXT[lang]
  const cartes = [
    { href: '/cabinet', titre: 'PiloBrain Cabinet', texte: tx.cabinet, Icon: GraduationCap, couleur: '#7C3AED' },
    { href: '/immo', titre: 'PiloBrain Real Estate', texte: tx.immo, Icon: Building2, couleur: '#0891B2' },
  ]

  if (!pret) return <div style={{ minHeight: '100vh', background: '#0B2447' }} />

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', background: 'linear-gradient(160deg,#0B2447 0%,#0F2D5C 60%,#14407F 100%)', color: '#fff', display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '20px 28px' }}>
        <LogoMark size={40} />
        <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: '.02em' }}>PiloBrain</div>
        <div style={{ flex: 1 }} />
        {(['fr', 'en', 'ar'] as Lang[]).map((l) => (
          <button key={l} onClick={() => setLang(l)} style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', padding: '4px 10px', borderRadius: 99, border: '1px solid rgba(255,255,255,.25)', background: lang === l ? '#E3C275' : 'transparent', color: lang === l ? '#0B2447' : '#fff', cursor: 'pointer' }}>{l}</button>
        ))}
        <button onClick={async () => { await supabase.auth.signOut(); router.replace('/auth') }} style={{ fontSize: 13, color: '#C9D6EA', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>{tx.signout}</button>
      </header>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 20px 56px' }}>
        <div style={{ color: '#E3C275', fontSize: 14, fontWeight: 600, marginBottom: 6 }}>{tx.hello}{nom ? `, ${nom}` : ''}</div>
        <h1 style={{ fontSize: 30, fontWeight: 800, margin: '0 0 32px', textAlign: 'center' }}>{tx.choose}</h1>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 24, width: '100%', maxWidth: 820 }}>
          {cartes.map(({ href, titre, texte, Icon, couleur }) => (
            <a key={href} href={href} style={{ display: 'flex', flexDirection: 'column', gap: 14, background: '#fff', color: '#0F2540', borderRadius: 20, padding: 28, textDecoration: 'none', boxShadow: '0 12px 32px rgba(0,0,0,.28)', borderTop: `6px solid ${couleur}` }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: couleur, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><Icon size={30} /></div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{titre}</div>
              <div style={{ fontSize: 14.5, lineHeight: 1.5, color: '#475A73', flex: 1 }}>{texte}</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: couleur }}>{tx.open} <ArrowRight size={18} style={lang === 'ar' ? { transform: 'scaleX(-1)' } : undefined} /></div>
            </a>
          ))}
        </div>
      </main>
    </div>
  )
}
