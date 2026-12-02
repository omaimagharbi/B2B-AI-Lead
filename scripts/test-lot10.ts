// Lot 10 : tests des fonctions pures (installments, remboursement, flux de marche, positionnement, portails, recu). Lancer : npx tsx scripts/test-lot10.ts
import { splitInstallments, refundable, buildRefundBody, buildInvoiceBody } from '../lib/immo-os/payments'
import { benchmarks, marketTrend, positioning, isSafeFeedUrl, feedDue } from '../lib/immo-os/market-import'
import { portalCsv, portalIssues } from '../lib/immo-os/portals'
import { receiptHtml } from '../lib/immo-os/receipt'
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.error('FAIL', m) } else console.log('ok  ', m) }

const p = splitInstallments(1000, 3, '2026-12-31')!
ok(p.length === 3 && Math.abs(p.reduce((s, x) => s + x.amount, 0) - 1000) < 0.001, 'installments sum to total')
ok(p[1].due === '2027-01-31' && p[2].due === '2027-02-28', 'installments keep month end (31 -> 28)')
ok(splitInstallments(1000, 1, '2026-12-01') === null && splitInstallments(1000, 13, '2026-12-01') === null && splitInstallments(0, 3, '2026-12-01') === null, 'installments rejected: n<2, n>12, total 0')
ok(splitInstallments(100, 3, '2026-12-01')!.map((x) => x.amount).join() === '33.33,33.33,33.34', 'rounding absorbed by last')

ok(refundable(500, []) === 500 && refundable(500, [{ amount: 200, status: 'requested' }, { amount: 100, status: 'failed' }]) === 300, 'refundable ignores failed refunds')
const rb = buildRefundBody({ paymentId: '12345678', invoiceId: '99', amount: 50, comment: 'x' })
ok(rb.KeyType === 'PaymentId' && rb.Key === '12345678' && rb.Amount === 50 && rb.CurrencyIso === 'QAR', 'refund body by PaymentId')
ok(buildRefundBody({ paymentId: null, invoiceId: '99', amount: 5 }).KeyType === 'InvoiceId', 'refund body falls back to InvoiceId')
const now = Date.UTC(2026, 10, 28)
ok(buildInvoiceBody({ name: 'A', amount: 10, ref: 'r', siteUrl: 'https://x.qa', lang: 'en', now }).ExpiryDate === '2026-12-05T00:00:00.000Z', 'invoice link expires after 7 days')

const rows = [
  ...Array.from({ length: 4 }, (_, i) => ({ area: 'The Pearl', type: 'apartment', listing: 'sale' as const, price: 1000000 + i * 10000, size_m2: 100, txn_date: '2026-09-10' })),
  ...Array.from({ length: 3 }, () => ({ area: 'The Pearl', type: 'apartment', listing: 'sale' as const, price: 1200000, size_m2: 100, txn_date: '2026-10-10' })),
  { area: 'The Pearl', type: 'apartment', listing: 'rent' as const, price: 9000, size_m2: 100, txn_date: '2026-10-10' },
]
const b = benchmarks(rows)
ok(b.find((x) => x.area === 'The Pearl' && x.type === null)?.count === 7, 'benchmarks ignore rent rows')
const tr = marketTrend(rows)
ok(tr.length === 2 && tr[0].month === '2026-09' && tr[1].value === 12000, 'trend per month (median per m2), rent excluded')
const pos = positioning([{ id: '1', title: 'A', area: 'The Pearl', type: 'apartment', listing: 'sale', status: 'available', price: 1500000, size_m2: 100 }, { id: '2', title: 'B', area: 'Nowhere', type: 'villa', listing: 'sale', status: 'available', price: 1, size_m2: 1 }], b)
ok(pos.length === 1 && pos[0].gapPct > 10, 'positioning flags +gap and skips zones without benchmark')

ok(isSafeFeedUrl('https://data.example.org/a.csv') && !isSafeFeedUrl('http://data.example.org/a.csv') && !isSafeFeedUrl('https://127.0.0.1/a') && !isSafeFeedUrl('https://192.168.1.5/a') && !isSafeFeedUrl('https://localhost/a') && !isSafeFeedUrl('https://x.internal/a') && !isSafeFeedUrl('https://u:p@data.example.org/a'), 'feed url safety (https only, no private hosts)')
ok(feedDue('weekly', null) && !feedDue('weekly', new Date(Date.now() - 86400000).toISOString()) && feedDue('daily', new Date(Date.now() - 23 * 3600000).toISOString()) , 'feed due logic')

const prop: any = { id: 'abcdef12-0000', title: 'Villa "X", Doha', type: 'villa', listing: 'sale', status: 'available', area: 'Pearl', price: 5, beds: 3, baths: 2, size_m2: 200, featured: false, created_at: '', description: 'short' }
ok(portalCsv([prop]).includes('"Villa ""X"", Doha"') && portalIssues(prop).includes('photo') && portalIssues(prop).includes('description'), 'portal csv escaping + checks')
const html = receiptHtml({ id: 'a-b', contact_name: '<script>alert(1)</script>', kind: 'deposit', amount: 12.5, paid_at: '2026-11-28T10:00:00Z', description: null } as any, 'Agency & Co', { title: 'R', no: 'n', agency: 'a', client: 'c', for_: 'f', date: 'd', amount: 'amt', method: 'm', note: 'x', kind: 'Deposit' }, false, 'en-GB')
ok(!html.includes('<script>alert') && html.includes('&lt;script&gt;') && html.includes('Agency &amp; Co'), 'receipt escapes HTML')
if (fails) { console.error(fails + ' failure(s)'); process.exit(1) } else console.log('ALL OK')
