'use client'

import { useEffect, useState } from 'react'
import { XCircle } from 'lucide-react'

type Lang = 'fr' | 'en' | 'ar'
const TXT: Record<Lang, { a: string; b: string; c: string }> = {
  fr: { a: 'Paiement non abouti', b: 'Aucun montant n’a été débité. Vous pouvez réessayer quand vous voulez.', c: 'Réessayer' },
  en: { a: 'Payment did not go through', b: 'No amount was charged. You can try again at any time.', c: 'Try again' },
  ar: { a: 'لم يكتمل الدفع', b: 'لم يتم خصم أي مبلغ. يمكنك المحاولة مرة أخرى في أي وقت.', c: 'إعادة المحاولة' },
}
export default function Echec() {
  const [lang, setLang] = useState<Lang>('fr')
  useEffect(() => { try { const l = localStorage.getItem('cab_lang'); if (l === 'fr' || l === 'en' || l === 'ar') setLang(l) } catch {} }, [])
  const t = TXT[lang]
  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#F3F6FB', fontFamily: 'Poppins, system-ui, sans-serif' }}>
      <div style={{ background: '#fff', borderRadius: 18, padding: '36px 28px', maxWidth: 460, width: '100%', textAlign: 'center', boxShadow: '0 8px 30px rgba(11,36,71,.12)' }}>
        <XCircle size={56} style={{ color: '#DC2626', margin: '0 auto 14px' }} />
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0B2447', margin: '0 0 8px' }}>{t.a}</h1>
        <p style={{ fontSize: 14, color: '#475569', margin: 0 }}>{t.b}</p>
        <a href="/abonnement" style={{ display: 'inline-block', marginTop: 22, padding: '10px 18px', borderRadius: 10, background: 'linear-gradient(135deg,#F0CC7A,#C9A24B)', color: '#0B2447', fontWeight: 700, textDecoration: 'none' }}>{t.c}</a>
      </div>
    </main>
  )
}
