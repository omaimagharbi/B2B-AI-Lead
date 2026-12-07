'use client'

// Section « Finance » de la console admin : journal des recettes / dépenses (module pilobrain-finance).
// Les ventes en ligne (Konnect / Stripe) y arrivent toutes seules ; les dépenses se saisissent ici.
import { useCallback, useEffect, useState } from 'react'
import { Download, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Card, Kpi } from '@/lib/cabinet-os/ui'
import { localeDe, type Lang, type TrFn } from './blocs'

type Meta = { platforms: string[]; currencies: string[]; categories: { income: string[]; expense: string[] }; workspaces: string[]; role: string }
type Resume = { income: number; expense: number; net: number; byCategory: Record<string, { income: number; expense: number }>; byMonth: Record<string, { income: number; expense: number }> }
type Ecriture = { id: string; date: string; workspace: string; platform: string; category: string; label: string; type: 'income' | 'expense'; amount: number; currency: string; source: string; voided: boolean }

const joli = (s: string) => s.replace(/-/g, ' ')

export default function FinanceAdmin({ tr, lang }: { tr: TrFn; lang: Lang }) {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [f, setF] = useState({ from: '', to: '', platform: '', currency: 'TND', workspace: '' })
  const [resume, setResume] = useState<Resume | null>(null)
  const [lignes, setLignes] = useState<Ecriture[]>([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ type: 'expense', date: new Date().toISOString().slice(0, 10), platform: '', category: '', amount: '', currency: 'TND', label: '' })

  const appel = useCallback(async (chemin: string, init?: RequestInit) => {
    const { data } = await supabase.auth.getSession()
    return fetch('/api/finance' + chemin, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}`, ...(init?.headers ?? {}) } })
  }, [])
  const qs = useCallback(() => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ from: f.from, to: f.to, platform: f.platform, workspace: f.workspace })) if (v) p.set(k, v)
    return p.toString()
  }, [f])

  const charger = useCallback(async () => {
    try {
      setMsg('')
      const [s, e] = await Promise.all([appel('/summary?' + qs()), appel('/entries?' + qs())])
      const js = await s.json(), je = await e.json()
      if (!s.ok) throw new Error(js.error || 'Erreur')
      if (!e.ok) throw new Error(je.error || 'Erreur')
      setResume(js.currencies?.[f.currency] ?? { income: 0, expense: 0, net: 0, byCategory: {}, byMonth: {} })
      setLignes((je.entries as Ecriture[]).filter((x) => x.currency === f.currency))
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Erreur') }
  }, [appel, qs, f.currency])

  useEffect(() => {
    ;(async () => {
      const r = await appel('/meta')
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setMsg(j.error || (r.status === 401 ? tr('Accès réservé aux administrateurs.', 'Restricted to administrators.', 'مخصص للمسؤولين فقط.') : 'Erreur')); return }
      setMeta(j)
      setF((x) => ({ ...x, workspace: 'all' }))
      setForm((x) => ({ ...x, platform: j.platforms[0] ?? '', category: j.categories.expense[0] ?? '' }))
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (meta) charger() }, [meta, charger])

  const fmt = (n: number, c: string) => new Intl.NumberFormat(localeDe(lang), { minimumFractionDigits: c === 'TND' ? 3 : 2, maximumFractionDigits: c === 'TND' ? 3 : 2 }).format(n) + ' ' + c
  const ajouter = async () => {
    try {
      const r = await appel('/entries', { method: 'POST', body: JSON.stringify({ ...form, workspace: f.workspace === 'all' ? undefined : f.workspace || undefined }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Erreur')
      setForm((x) => ({ ...x, amount: '', label: '' }))
      await charger()
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Erreur') }
  }
  const annuler = async (e: Ecriture) => {
    const motif = window.prompt(tr('Motif de l’annulation ?', 'Reason for cancelling?', 'سبب الإلغاء؟'))
    if (motif === null) return
    try {
      const r = await appel(`/entries/${encodeURIComponent(e.id)}/void`, { method: 'POST', body: JSON.stringify({ reason: motif, workspace: e.workspace }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Erreur')
      await charger()
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Erreur') }
  }
  const exporter = async () => {
    const r = await appel('/export?' + qs())
    if (!r.ok) { setMsg(tr('Export impossible', 'Export failed', 'تعذر التصدير')); return }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(await r.blob()); a.download = 'journal-financier.csv'; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  if (!meta) return <Card>{msg ? <span style={{ color: '#DC2626' }}>{msg}</span> : tr('Chargement…', 'Loading…', 'جارٍ التحميل…')}</Card>
  const mois = Object.entries(resume?.byMonth ?? {})
  const max = Math.max(1, ...mois.flatMap(([, v]) => [v.income, v.expense]))
  const peutEcrire = meta.role !== 'viewer'
  const champ = (label: string, el: React.ReactNode) => <label className="flex flex-col gap-1 text-[12px] t-muted">{label}{el}</label>

  return (
    <>
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3">
          {champ(tr('Du', 'From', 'من'), <input type="date" className="cab-input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />)}
          {champ(tr('Au', 'To', 'إلى'), <input type="date" className="cab-input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />)}
          {champ(tr('Espace', 'Workspace', 'المساحة'), <select className="cab-input" value={f.workspace} onChange={(e) => setF({ ...f, workspace: e.target.value })}>{meta.workspaces.map((w) => <option key={w} value={w}>{w === 'all' ? tr('Tous (consolidé)', 'All (consolidated)', 'الكل (مجمّع)') : w}</option>)}</select>)}
          {champ(tr('Plateforme', 'Platform', 'المنصة'), <select className="cab-input" value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}><option value="">{tr('Toutes', 'All', 'الكل')}</option>{meta.platforms.map((p) => <option key={p}>{p}</option>)}</select>)}
          {champ(tr('Devise', 'Currency', 'العملة'), <select className="cab-input" value={f.currency} onChange={(e) => { setF({ ...f, currency: e.target.value }); setForm({ ...form, currency: e.target.value }) }}>{meta.currencies.map((c) => <option key={c}>{c}</option>)}</select>)}
          <button className="cab-btn cab-btn-primary" onClick={charger}>{tr('Appliquer', 'Apply', 'تطبيق')}</button>
          <button className="cab-btn" onClick={exporter}><Download size={15} /> CSV</button>
        </div>
        {msg && <div style={{ color: '#DC2626', marginTop: 10, fontSize: 13 }}>{msg}</div>}
      </Card>

      <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
        <Kpi icon={<TrendingUp size={22} />} color="#16A34A" label={tr('Recettes', 'Income', 'الإيرادات')} value={fmt(resume?.income ?? 0, f.currency)} />
        <Kpi icon={<TrendingDown size={22} />} color="#EF4444" label={tr('Dépenses', 'Expenses', 'المصاريف')} value={fmt(resume?.expense ?? 0, f.currency)} />
        <Kpi icon={<Wallet size={22} />} color="#2563EB" label={tr('Résultat net', 'Net result', 'صافي النتيجة')} value={fmt(resume?.net ?? 0, f.currency)} />
      </div>

      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
        <Card>
          <b>{tr('Par mois', 'By month', 'حسب الشهر')}</b>
          <div className="flex items-end gap-2" style={{ height: 150, marginTop: 10 }}>
            {mois.length === 0 && <span className="t-muted text-[13px]">—</span>}
            {mois.map(([m, v]) => (
              <div key={m} className="flex-1 flex flex-col items-center justify-end gap-1" style={{ height: '100%' }}>
                <div className="flex items-end gap-1 w-full justify-center" style={{ flex: 1 }}>
                  <i title={fmt(v.income, f.currency)} style={{ display: 'block', width: '40%', height: `${(v.income / max) * 100}%`, minHeight: 2, background: '#16A34A', borderRadius: '3px 3px 0 0' }} />
                  <i title={fmt(v.expense, f.currency)} style={{ display: 'block', width: '40%', height: `${(v.expense / max) * 100}%`, minHeight: 2, background: '#EF4444', borderRadius: '3px 3px 0 0' }} />
                </div>
                <span className="t-muted" style={{ fontSize: 10.5 }}>{m.slice(2)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="cab-table">
              <thead><tr><th>{tr('Catégorie', 'Category', 'الفئة')}</th><th>{tr('Recettes', 'Income', 'الإيرادات')}</th><th>{tr('Dépenses', 'Expenses', 'المصاريف')}</th></tr></thead>
              <tbody>
                {Object.entries(resume?.byCategory ?? {}).map(([k, v]) => <tr key={k}><td>{joli(k)}</td><td>{v.income ? fmt(v.income, f.currency) : ''}</td><td>{v.expense ? fmt(v.expense, f.currency) : ''}</td></tr>)}
                {Object.keys(resume?.byCategory ?? {}).length === 0 && <tr><td colSpan={3} className="t-muted">—</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {peutEcrire && (
        <Card className="mb-4">
          <b>{tr('Ajouter une écriture', 'Add an entry', 'إضافة قيد')}</b>
          <div className="flex flex-wrap items-end gap-3" style={{ marginTop: 10 }}>
            {champ(tr('Type', 'Type', 'النوع'), <select className="cab-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, category: meta.categories[e.target.value as 'income' | 'expense'][0] })}><option value="expense">{tr('Dépense', 'Expense', 'مصروف')}</option><option value="income">{tr('Recette', 'Income', 'إيراد')}</option></select>)}
            {champ('Date', <input type="date" className="cab-input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />)}
            {champ(tr('Plateforme', 'Platform', 'المنصة'), <select className="cab-input" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>{meta.platforms.map((p) => <option key={p}>{p}</option>)}</select>)}
            {champ(tr('Catégorie', 'Category', 'الفئة'), <select className="cab-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{meta.categories[form.type as 'income' | 'expense'].map((c) => <option key={c} value={c}>{joli(c)}</option>)}</select>)}
            {champ(tr('Montant', 'Amount', 'المبلغ'), <input type="number" step="0.001" min="0" className="cab-input" style={{ width: 120 }} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />)}
            {champ(tr('Devise', 'Currency', 'العملة'), <select className="cab-input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>{meta.currencies.map((c) => <option key={c}>{c}</option>)}</select>)}
            <label className="flex flex-col gap-1 text-[12px] t-muted flex-1" style={{ minWidth: 200 }}>{tr('Libellé', 'Label', 'البيان')}<input className="cab-input" maxLength={200} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></label>
            <button className="cab-btn cab-btn-primary" onClick={ajouter}>{tr('Ajouter', 'Add', 'إضافة')}</button>
          </div>
        </Card>
      )}

      <Card pad={false}>
        <div className="px-4 pt-3"><b>{tr('Journal', 'Journal', 'السجل')}</b></div>
        <div className="overflow-x-auto">
          <table className="cab-table">
            <thead><tr><th>Date</th><th>{tr('Espace', 'Workspace', 'المساحة')}</th><th>{tr('Plateforme', 'Platform', 'المنصة')}</th><th>{tr('Catégorie', 'Category', 'الفئة')}</th><th>{tr('Libellé', 'Label', 'البيان')}</th><th>{tr('Montant', 'Amount', 'المبلغ')}</th><th /></tr></thead>
            <tbody>
              {lignes.length === 0 && <tr><td colSpan={7} className="t-muted">{tr('Aucune écriture sur cette période.', 'No entry for this period.', 'لا توجد قيود في هذه الفترة.')}</td></tr>}
              {lignes.map((x) => (
                <tr key={x.id}>
                  <td>{x.date}</td><td>{x.workspace}</td><td>{x.platform}</td><td>{joli(x.category)}</td>
                  <td>{x.label}{x.source === 'payment' && <span className="t-muted text-[11px]"> · {tr('vente en ligne', 'online sale', 'بيع إلكتروني')}</span>}</td>
                  <td style={{ whiteSpace: 'nowrap', color: x.type === 'income' ? '#16A34A' : '#DC2626', fontWeight: 600 }}>{x.type === 'income' ? '+' : '−'} {fmt(x.amount, x.currency)}</td>
                  <td>{peutEcrire && <button className="cab-btn" style={{ padding: '3px 9px', fontSize: 12 }} onClick={() => annuler(x)}>{tr('Annuler', 'Cancel', 'إلغاء')}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="t-muted text-[12px]" style={{ margin: '8px 2px' }}>{tr('Journal simple (recettes / dépenses), pas une comptabilité légale : TVA, bilan et facturation sont à valider avec votre comptable. Aucune écriture n’est supprimée : elle est annulée avec son motif.', 'Simple journal (income / expenses), not legal accounting: VAT, balance sheet and invoicing should be validated with your accountant. Nothing is deleted: entries are cancelled with a reason.', 'سجل بسيط (إيرادات / مصاريف) وليس محاسبة قانونية. لا يتم حذف أي قيد، بل يُلغى مع ذكر السبب.')}</div>
    </>
  )
}
