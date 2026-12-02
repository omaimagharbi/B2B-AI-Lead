// Lot 10 (O92) : recu de paiement imprimable / enregistrable en PDF (impression du navigateur). Logique PURE : tout texte est echappe.
import type { Payment } from './types'
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
export type ReceiptLabels = { title: string; no: string; agency: string; client: string; for_: string; date: string; amount: string; method: string; note: string; kind: string; installment?: string }
export function receiptHtml(p: Payment, agency: string, L: ReceiptLabels, rtl: boolean, locale: string): string {
  const no = p.id.replace(/-/g, '').slice(0, 10).toUpperCase()
  const when = p.paid_at ? new Date(p.paid_at).toLocaleString(locale) : ''
  const rows: [string, string][] = [[L.no, no], [L.agency, agency], [L.client, p.contact_name], [L.for_, L.kind + (p.description ? ` · ${p.description}` : '') + (L.installment ? ` · ${L.installment}` : '')], [L.date, when], [L.method, 'MyFatoorah']]
  return `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(L.title)} ${esc(no)}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0;padding:40px}.box{max-width:640px;margin:auto;border:1px solid #cbd5e1;border-radius:12px;padding:32px}
h1{font-size:22px;margin:0 0 4px}.sub{color:#64748b;font-size:13px;margin-bottom:24px}table{width:100%;border-collapse:collapse}td{padding:9px 4px;border-bottom:1px solid #e2e8f0;font-size:14px;vertical-align:top}td:first-child{color:#64748b;width:34%}
.amt{font-size:26px;font-weight:700;margin:22px 0 4px}.note{color:#64748b;font-size:11.5px;margin-top:22px}@media print{body{padding:0}.box{border:0}}</style></head>
<body><div class="box"><h1>${esc(L.title)}</h1><div class="sub">${esc(agency)}</div>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
<div class="amt">${esc(L.amount)}: QAR ${esc(Number(p.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</div>
<div class="note">${esc(L.note)}</div></div><script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>`
}
