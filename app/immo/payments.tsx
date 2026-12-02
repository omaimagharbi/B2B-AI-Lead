'use client'

import { useEffect, useMemo, useState } from 'react'
import { CreditCard, Copy, MessageCircle, RefreshCw, ShieldCheck, FlaskConical, Ban, Undo2, Printer, CalendarClock, Link2 } from 'lucide-react'
import { useImmo } from '@/lib/immo-os/store'
import { Modal, Btn, Badge, Field } from '@/lib/immo-os/ui'
import { qar } from '@/lib/immo-os/helpers'
import { PAYMENT_KINDS, type Deal, type Payment, type PaymentKind, type PaymentStatus, type Refund } from '@/lib/immo-os/types'
import { parseAmount, paidForDeal, refundable } from '@/lib/immo-os/payments'
import { receiptHtml } from '@/lib/immo-os/receipt'
import { isManager } from '@/lib/immo-os/permissions'

const COLOR: Record<PaymentStatus, string> = { pending: '#B45309', paid: '#16A34A', failed: '#DC2626', cancelled: '#64748B', expired: '#64748B', scheduled: '#2563EB' }
const norm = (s?: string | null) => (s ?? '').trim().toLowerCase()

// Montant propose selon le type : acompte 5 % de la valeur, commission = valeur x taux, loyer = valeur du deal
export const suggestAmount = (kind: PaymentKind, d: Pick<Deal, 'value' | 'commission_pct'>): string => {
  const v = Number(d.value) || 0
  const n = kind === 'deposit' ? v * 0.05 : kind === 'commission' ? (v * (Number(d.commission_pct) || 0)) / 100 : kind === 'rent' ? v : 0
  return n > 0 ? String(Math.round(n)) : ''
}

// Pastille « Paye QAR x » pour la liste des deals
export function PaidBadge({ dealId }: { dealId: string }) {
  const { data, t, tf } = useImmo()
  const paid = paidForDeal(data.payments ?? [], dealId)
  return paid > 0 ? <span className="ms-2"><Badge color="#16A34A">{tf('pay.badge_paid', { amount: qar(paid) })}</Badge></span> : null
}

export default function PaymentsModal({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const { t, tf, data, mode, lang, notify, createPayment, refreshPayment, simulatePaid, sendWhatsapp, payAction, callApi, agency, me } = useImmo()
  const manager = isManager(me?.role)
  const [refunds, setRefunds] = useState<Refund[]>([])
  const [refundFor, setRefundFor] = useState<string | null>(null)
  const [rAmount, setRAmount] = useState(''), [rComment, setRComment] = useState('')
  const [plan, setPlan] = useState(false), [count, setCount] = useState('3'), [firstDue, setFirstDue] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10))
  const loadRefunds = () => { if (mode === 'live') callApi('/api/immo?r=payments&refunds=1').then((r) => { if (r.ok) setRefunds(r.json.rows ?? []) }) }
  useEffect(() => { loadRefunds(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [mode])
  const [kind, setKind] = useState<PaymentKind>('deposit')
  const [amount, setAmount] = useState(() => suggestAmount('deposit', deal))
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  const rows = useMemo(() => (data.payments ?? []).filter((p) => p.deal_id === deal.id).sort((a, b) => b.created_at.localeCompare(a.created_at)), [data.payments, deal.id])
  const phone = useMemo(() => {
    const n = norm(deal.party_name)
    return data.leads.find((l) => norm(l.name) === n && l.phone)?.phone ?? data.clients.find((c) => norm(c.name) === n && c.phone)?.phone ?? null
  }, [data.leads, data.clients, deal.party_name])
  const collected = paidForDeal(data.payments ?? [], deal.id)
  const locale = lang === 'ar' ? 'ar-QA' : lang === 'fr' ? 'fr-FR' : 'en-GB'

  const create = async () => {
    const a = parseAmount(amount)
    if (a === null) return notify(t('pay.amount_invalid'), 'err')
    setBusy(true)
    const r = await createPayment({ deal_id: deal.id, kind, amount: a, description: desc.trim() || undefined, contact_name: deal.party_name ?? undefined, contact_phone: phone })
    setBusy(false)
    if (r) { notify(t('pay.created')); setDesc('') }
  }
  const createPlan = async () => {
    const a = parseAmount(amount)
    if (a === null) return notify(t('pay.amount_invalid'), 'err')
    setBusy(true)
    const r = await payAction({ action: 'plan', deal_id: deal.id, kind, total: a, count: Number(count), first_due: firstDue, description: desc.trim() || undefined, contact_name: deal.party_name ?? undefined, contact_phone: phone })
    setBusy(false)
    if (r) { notify(t('pay.plan.created')); setDesc(''); setPlan(false) }
  }
  const cancel = async (p: Payment) => { if (window.confirm(t('pay.cancel.confirm'))) { const r = await payAction({ action: 'cancel', id: p.id }); if (r) notify(t('pay.cancelled')) } }
  const activate = async (p: Payment) => { const r = await payAction({ action: 'activate', id: p.id }); if (r) notify(t('pay.created')) }
  const doRefund = async (p: Payment) => {
    const r = await payAction({ action: 'refund', id: p.id, amount: rAmount.trim() || undefined, comment: rComment.trim() || undefined })
    if (r) { notify(t('pay.refund.sent')); setRefundFor(null); setRAmount(''); setRComment(''); loadRefunds() }
  }
  const markRefund = async (id: string, status: 'done' | 'failed') => { const r = await payAction({ action: 'refund_mark', refund_id: id, status }); if (r) loadRefunds() }
  const receipt = (p: Payment) => {
    const w = window.open('', '_blank')
    if (!w) return notify(t('pay.receipt.blocked'), 'err')
    w.document.write(receiptHtml(p, agency, { title: t('pay.receipt.title'), no: t('pay.receipt.no'), agency: t('pay.receipt.agency'), client: t('pay.receipt.client'), for_: t('pay.receipt.for'), date: t('pay.receipt.date'), amount: t('pay.receipt.amount'), method: t('pay.receipt.method'), note: t('pay.receipt.note'), kind: t('pay.kind.' + p.kind), installment: p.installment_no ? tf('pay.installment', { n: p.installment_no, total: p.installments_total ?? '' }) : undefined }, lang === 'ar', locale))
    w.document.close()
  }
  const copy = async (p: Payment) => { try { await navigator.clipboard.writeText(p.pay_url ?? ''); notify(t('pay.copied')) } catch { notify(t('x38.copy_failed'), 'err') } }
  const sendWa = (p: Payment) => sendWhatsapp(p.contact_name, phone ?? p.contact_phone, tf('pay.wa_text', { name: p.contact_name, amount: Number(p.amount).toLocaleString('en-US'), what: t('pay.kind.' + p.kind), url: p.pay_url ?? '' }), { lang })

  return (
    <Modal title={t('pay.modal.title')} onClose={onClose} wide>
      <div className="text-[13px] t-muted mb-1">{tf('pay.for', { title: deal.title })}{collected > 0 ? ` · ${tf('pay.collected', { amount: qar(collected) })}` : ''}</div>
      <div className="flex items-start gap-2 text-[12.5px] mb-3" style={{ color: mode === 'demo' ? '#92400E' : 'var(--muted)' }}>
        {mode === 'demo' ? <FlaskConical size={14} className="mt-0.5 shrink-0" /> : <ShieldCheck size={14} className="mt-0.5 shrink-0" />}
        <span>{mode === 'demo' ? t('pay.demo_note') : t('pay.secure')}</span>
      </div>

      <div className="flex flex-col gap-2 mb-4">
        {rows.length === 0 && <div className="text-[13px] t-muted">{t('pay.none')}</div>}
        {rows.map((p) => (
          <div key={p.id} className="rounded-xl p-3" style={{ border: '1px solid var(--border)', background: 'var(--soft)' }}>
            <div className="flex items-center gap-2 flex-wrap">
              <b className="text-[13.5px]">{t('pay.kind.' + p.kind)}</b><span className="text-[13.5px]">{qar(p.amount)}</span>
              <Badge color={COLOR[p.status]}>{t('pay.status.' + p.status)}</Badge>
              {p.installment_no ? <span className="t-muted text-[12px]">{tf('pay.installment', { n: p.installment_no, total: p.installments_total ?? '' })}</span> : null}
              <span className="t-muted text-[12px] ms-auto">{p.due_date && (p.status === 'scheduled' || p.status === 'pending') ? tf('pay.due', { date: new Date(p.due_date + 'T00:00:00').toLocaleDateString(locale) }) : new Date(p.created_at).toLocaleDateString(locale)}</span>
            </div>
            {p.description && <div className="t-muted text-[12px] mt-1">{p.description}</div>}
            {p.status === 'scheduled' && mode === 'live' && (
              <div className="flex gap-2 flex-wrap mt-2">
                <Btn kind="primary" style={{ padding: '4px 9px' }} onClick={() => activate(p)}><Link2 size={13} /> {t('pay.activate')}</Btn>
                <Btn kind="danger" style={{ padding: '4px 9px' }} onClick={() => cancel(p)}><Ban size={13} /> {t('pay.cancel')}</Btn>
              </div>
            )}
            {p.status === 'pending' && (
              <div className="flex gap-2 flex-wrap mt-2">
                {mode === 'live' && <Btn kind="danger" style={{ padding: '4px 9px' }} onClick={() => cancel(p)}><Ban size={13} /> {t('pay.cancel')}</Btn>}
                <Btn style={{ padding: '4px 9px' }} onClick={() => copy(p)}><Copy size={13} /> {t('pay.copy')}</Btn>
                <Btn style={{ padding: '4px 9px' }} onClick={() => sendWa(p)}><MessageCircle size={13} /> {t('pay.send_wa')}</Btn>
                {mode === 'live' && <Btn style={{ padding: '4px 9px' }} onClick={() => refreshPayment(p.id)}><RefreshCw size={13} /> {t('pay.refresh')}</Btn>}
                {mode === 'demo' && <Btn kind="gold" style={{ padding: '4px 9px' }} onClick={() => simulatePaid(p.id)}>{t('pay.simulate')}</Btn>}
              </div>
            )}
            {p.status === 'paid' && p.paid_at && <div className="t-muted text-[12px] mt-1">{t('pay.status.paid')} · {new Date(p.paid_at).toLocaleString(locale)}</div>}
            {p.status === 'paid' && (
              <div className="flex gap-2 flex-wrap mt-2">
                <Btn style={{ padding: '4px 9px' }} onClick={() => receipt(p)}><Printer size={13} /> {t('pay.receipt')}</Btn>
                {manager && mode === 'live' && refundable(Number(p.amount), refunds.filter((r) => r.payment_id === p.id)) > 0 && <Btn style={{ padding: '4px 9px' }} onClick={() => { setRefundFor(refundFor === p.id ? null : p.id); setRAmount('') }}><Undo2 size={13} /> {t('pay.refund')}</Btn>}
              </div>
            )}
            {refundFor === p.id && (
              <div className="grid gap-2 mt-2 sm:grid-cols-2">
                <Field label={`${t('pay.refund.amount')} (${tf('pay.refund.left', { amount: qar(refundable(Number(p.amount), refunds.filter((r) => r.payment_id === p.id))) })})`}><input className="imo-input" inputMode="decimal" value={rAmount} placeholder={String(refundable(Number(p.amount), refunds.filter((r) => r.payment_id === p.id)))} onChange={(e) => setRAmount(e.target.value)} /></Field>
                <Field label={t('pay.refund.comment')}><input className="imo-input" maxLength={200} value={rComment} onChange={(e) => setRComment(e.target.value)} /></Field>
                <div className="sm:col-span-2 text-[12px] t-muted">{t('pay.refund.note')}</div>
                <div className="sm:col-span-2"><Btn kind="danger" onClick={() => doRefund(p)}><Undo2 size={14} /> {t('pay.refund.send')}</Btn></div>
              </div>
            )}
            {refunds.filter((r) => r.payment_id === p.id).map((r) => (
              <div key={r.id} className="flex items-center gap-2 flex-wrap text-[12px] mt-1">
                <Badge color={r.status === 'done' ? '#16A34A' : r.status === 'failed' ? '#DC2626' : '#B45309'}>{t('pay.refund.' + r.status)}</Badge>
                <span>{qar(r.amount)}</span>{r.provider_reference && <span className="t-muted">#{r.provider_reference}</span>}{r.comment && <span className="t-muted">{r.comment}</span>}
                {manager && r.status === 'requested' && <><Btn style={{ padding: '2px 7px', fontSize: 11.5 }} onClick={() => markRefund(r.id, 'done')}>{t('pay.refund.mark_done')}</Btn><Btn style={{ padding: '2px 7px', fontSize: 11.5 }} onClick={() => markRefund(r.id, 'failed')}>{t('pay.refund.mark_failed')}</Btn></>}
              </div>
            ))}
            {p.status === 'cancelled' && <div className="t-muted text-[12px] mt-1">{t('pay.cancel.note')}</div>}
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
        <Field label={t('pay.kind')}><select className="imo-select" value={kind} onChange={(e) => { const k = e.target.value as PaymentKind; setKind(k); setAmount(suggestAmount(k, deal)) }}>{PAYMENT_KINDS.map((k) => <option key={k} value={k}>{t('pay.kind.' + k)}</option>)}</select></Field>
        <Field label={t('pay.amount')}><input className="imo-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label={t('pay.desc')}><input className="imo-input" maxLength={300} value={desc} onChange={(e) => setDesc(e.target.value)} /></Field></div>
      </div>
      {mode === 'live' && (
        <div className="mt-3">
          <label className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={plan} onChange={(e) => setPlan(e.target.checked)} /> <CalendarClock size={14} /> {t('pay.plan')}</label>
          {plan && (
            <div className="grid gap-3 sm:grid-cols-2 mt-2">
              <Field label={t('pay.plan.count')}><input className="imo-input" type="number" min={2} max={12} value={count} onChange={(e) => setCount(e.target.value)} /></Field>
              <Field label={t('pay.plan.first')}><input className="imo-input" type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} /></Field>
              <div className="sm:col-span-2 text-[12px] t-muted">{t('pay.plan.help')}</div>
            </div>
          )}
        </div>
      )}
      <div className="flex justify-end gap-2 mt-4">
        <Btn onClick={onClose}>{t('f.close')}</Btn>
        <Btn kind="primary" disabled={busy} onClick={plan ? createPlan : create}><CreditCard size={14} /> {busy ? t('pay.creating') : plan ? t('pay.plan.create') : t('pay.create')}</Btn>
      </div>
    </Modal>
  )
}
