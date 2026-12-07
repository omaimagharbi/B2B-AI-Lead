'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CreditCard } from 'lucide-react'
import { supabase } from '@/lib/supabase'

type Lang = 'fr' | 'en' | 'ar'
type Plan = { id: string; name: string; price: number; currency: string }
type Abo = { statut: string | null; plan: string | null; echeance: string | null; acces: boolean; paiement: string | null }

const TXT: Record<Lang, Record<string, string>> = {
  fr: { titre: 'Mon abonnement PiloBrain', sub: 'Choisissez votre offre. Le paiement est sécurisé (carte bancaire, e-DINAR ou wallet).', payer: 'Payer', mois: 'par période', aucune: 'Aucune offre n’est disponible pour le moment.', bientot: 'Le paiement en ligne sera bientôt disponible. Contactez-nous pour activer votre abonnement.', erreur: 'Paiement impossible pour le moment. Réessayez dans un instant.', retour: '← Retour', actuel: 'Situation actuelle', payant: 'Abonnement actif', essai: 'Période d’essai', echeance: 'Prochaine échéance', coupe: 'Accès suspendu' },
  en: { titre: 'My PiloBrain subscription', sub: 'Choose your plan. Payment is secure (bank card, e-DINAR or wallet).', payer: 'Pay', mois: 'per period', aucune: 'No plan is available right now.', bientot: 'Online payment will be available soon. Contact us to activate your subscription.', erreur: 'Payment is not possible right now. Please try again shortly.', retour: '← Back', actuel: 'Current status', payant: 'Active subscription', essai: 'Trial period', echeance: 'Next due date', coupe: 'Access suspended' },
  ar: { titre: 'اشتراكي في PiloBrain', sub: 'اختر عرضك. الدفع آمن (بطاقة بنكية أو e-DINAR أو محفظة).', payer: 'ادفع', mois: 'للفترة', aucune: 'لا يوجد عرض متاح حالياً.', bientot: 'سيتوفر الدفع عبر الإنترنت قريباً. تواصل معنا لتفعيل اشتراكك.', erreur: 'تعذر الدفع حالياً. حاول مرة أخرى بعد قليل.', retour: '→ رجوع', actuel: 'الوضع الحالي', payant: 'اشتراك نشط', essai: 'فترة تجريبية', echeance: 'الاستحقاق القادم', coupe: 'الوصول معلّق' },
}

export default function AbonnementPage() {
  const router = useRouter()
  const [lang, setLang] = useState<Lang>('fr')
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [configure, setConfigure] = useState(true)
  const [abo, setAbo] = useState<Abo | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [erreur, setErreur] = useState('')
  const t = TXT[lang]

  useEffect(() => {
    try { const l = localStorage.getItem('cab_lang'); if (l === 'fr' || l === 'en' || l === 'ar') setLang(l) } catch {}
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      if (!data.session) { router.replace('/auth'); return }
      const r = await fetch('/api/pay/plans', { headers: { Authorization: `Bearer ${data.session.access_token}` } })
      const j = await r.json().catch(() => ({ plans: [], configure: false }))
      setPlans(j.plans ?? []); setConfigure(!!j.configure); setAbo(j.abonnement ?? null)
    })()
  }, [router])

  const payer = async (planId: string) => {
    setBusy(planId); setErreur('')
    try {
      const { data } = await supabase.auth.getSession()
      const r = await fetch('/api/pay/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
        body: JSON.stringify({ planId }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.url) throw new Error(r.status === 503 ? t.bientot : j.error || t.erreur)
      window.location.href = j.url
    } catch (e) {
      setErreur(e instanceof Error ? e.message : t.erreur)
      setBusy(null)
    }
  }

  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', background: '#F3F6FB', padding: '32px 20px', fontFamily: 'Poppins, system-ui, sans-serif', color: '#0F2540' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: '#475A73', cursor: 'pointer', marginBottom: 12 }}>{t.retour}</button>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 6px' }}>{t.titre}</h1>
        <p style={{ color: '#66768C', margin: '0 0 24px' }}>{t.sub}</p>
        {abo && (
          <div style={{ background: '#fff', border: '1px solid #E3E9F2', borderRadius: 14, padding: '14px 18px', marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <b>{t.actuel}</b>
            <span style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 99, padding: '3px 12px', background: abo.acces === false ? 'rgba(239,68,68,.12)' : abo.statut === 'payant' ? 'rgba(22,163,74,.12)' : 'rgba(245,158,11,.14)', color: abo.acces === false ? '#DC2626' : abo.statut === 'payant' ? '#16A34A' : '#B45309' }}>
              {abo.acces === false ? t.coupe : abo.statut === 'payant' ? t.payant : t.essai}
            </span>
            {abo.echeance && <span style={{ color: '#66768C', fontSize: 13 }}>{t.echeance} : {new Date(abo.echeance).toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'ar' ? 'ar-TN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
          </div>
        )}
        {(!configure || (plans && plans.length === 0)) && plans && <div style={{ background: '#fff', border: '1px solid #E3E9F2', borderRadius: 14, padding: 20 }}>{configure ? t.aucune : t.bientot}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
          {configure && (plans ?? []).map((p) => (
            <div key={p.id} style={{ background: '#fff', border: '1px solid #E3E9F2', borderTop: '6px solid #C9A24B', borderRadius: 16, padding: 24, boxShadow: '0 6px 20px rgba(15,37,64,.08)' }}>
              <div style={{ fontWeight: 700, fontSize: 17 }}>{p.name}</div>
              <div style={{ fontSize: 30, fontWeight: 800, margin: '10px 0 2px' }}>{p.price.toLocaleString('fr-FR')} {p.currency}</div>
              <div style={{ color: '#66768C', fontSize: 13, marginBottom: 16 }}>{t.mois}</div>
              <button onClick={() => payer(p.id)} disabled={busy !== null} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '11px 14px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#F0CC7A,#C9A24B)', color: '#0B2447', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
                <CreditCard size={17} /> {busy === p.id ? '…' : t.payer}
              </button>
            </div>
          ))}
        </div>
        {erreur && <div style={{ marginTop: 16, color: '#DC2626', fontSize: 14 }}>{erreur}</div>}
      </div>
    </main>
  )
}
