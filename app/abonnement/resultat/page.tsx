'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Clock, XCircle } from 'lucide-react'

type Lang = 'fr' | 'en' | 'ar'
const TXT: Record<Lang, Record<string, string>> = {
  fr: { attente: 'Confirmation du paiement…', attenteSub: 'Cela prend quelques secondes. Ne fermez pas cette page.', ok: 'Paiement confirmé ✅', okSub: 'Votre abonnement est actif. Merci de votre confiance !', lent: 'Paiement en cours de traitement', lentSub: 'Nous n’avons pas encore reçu la confirmation. Votre accès sera activé automatiquement dès qu’elle arrive.', inconnu: 'Paiement introuvable', inconnuSub: 'Aucune référence de paiement n’a été reçue.', acces: 'Accéder à mon espace' },
  en: { attente: 'Confirming your payment…', attenteSub: 'This takes a few seconds. Please keep this page open.', ok: 'Payment confirmed ✅', okSub: 'Your subscription is active. Thank you!', lent: 'Payment is being processed', lentSub: 'We have not received the confirmation yet. Your access will be activated automatically as soon as it arrives.', inconnu: 'Payment not found', inconnuSub: 'No payment reference was received.', acces: 'Go to my space' },
  ar: { attente: 'جارٍ تأكيد الدفع…', attenteSub: 'يستغرق ذلك بضع ثوانٍ. لا تغلق هذه الصفحة.', ok: 'تم تأكيد الدفع ✅', okSub: 'اشتراكك نشط. شكراً لثقتك!', lent: 'الدفع قيد المعالجة', lentSub: 'لم نتلقَّ التأكيد بعد. سيتم تفعيل وصولك تلقائياً فور وصوله.', inconnu: 'لم يتم العثور على الدفع', inconnuSub: 'لم يتم استلام أي مرجع للدفع.', acces: 'الذهاب إلى مساحتي' },
}

function Inner() {
  const q = useSearchParams()
  const [lang, setLang] = useState<Lang>('fr')
  const [etat, setEtat] = useState<'attente' | 'paye' | 'lent' | 'inconnu'>('attente')
  const t = TXT[lang]

  useEffect(() => {
    try { const l = localStorage.getItem('cab_lang'); if (l === 'fr' || l === 'en' || l === 'ar') setLang(l) } catch {}
    // Konnect renvoie payment_ref, Stripe session_id. La confirmation vient du serveur (relue chez le prestataire), jamais de l'adresse.
    const id = q.get('payment_ref') || q.get('session_id') || q.get('order')
    if (!id) { setEtat('inconnu'); return }
    let annule = false
    ;(async () => {
      for (let i = 0; i < 30 && !annule; i++) {
        const r = await fetch('/api/pay/status/' + encodeURIComponent(id)).catch(() => null)
        const j = r && r.ok ? await r.json().catch(() => null) : null
        if (j?.status === 'paid') { setEtat('paye'); return }
        await new Promise((ok) => setTimeout(ok, 2000))
      }
      if (!annule) setEtat('lent')
    })()
    return () => { annule = true }
  }, [q])

  const v = { attente: { I: Clock, c: '#B45309', a: t.attente, b: t.attenteSub }, paye: { I: CheckCircle2, c: '#16A34A', a: t.ok, b: t.okSub }, lent: { I: Clock, c: '#B45309', a: t.lent, b: t.lentSub }, inconnu: { I: XCircle, c: '#DC2626', a: t.inconnu, b: t.inconnuSub } }[etat]
  const Icon = v.I
  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#F3F6FB', fontFamily: 'Poppins, system-ui, sans-serif' }}>
      <div style={{ background: '#fff', borderRadius: 18, padding: '36px 28px', maxWidth: 460, width: '100%', textAlign: 'center', boxShadow: '0 8px 30px rgba(11,36,71,.12)' }}>
        <Icon size={56} style={{ color: v.c, margin: '0 auto 14px' }} />
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0B2447', margin: '0 0 8px' }}>{v.a}</h1>
        <p style={{ fontSize: 14, color: '#475569', margin: 0 }}>{v.b}</p>
        {etat !== 'attente' && <a href="/dashboard" style={{ display: 'inline-block', marginTop: 22, padding: '10px 18px', borderRadius: 10, background: 'linear-gradient(135deg,#F0CC7A,#C9A24B)', color: '#0B2447', fontWeight: 700, textDecoration: 'none' }}>{t.acces}</a>}
      </div>
    </main>
  )
}
export default function Page() { return <Suspense fallback={null}><Inner /></Suspense> }
