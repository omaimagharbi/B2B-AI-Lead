import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { contexteImmo } from '@/lib/immo-os/ctx'
import { isManager } from '@/lib/immo-os/permissions'
import { isUuid, tableAbsente } from '@/lib/immo-os/server'
import { FEED_FREQ, MAX_MARKET_ROWS, benchmarks, isSafeFeedUrl, marketTrend, summarizeMarket, type MarketRow } from '@/lib/immo-os/market-import'
import { runFeed, type Feed } from '@/lib/immo-os/market-feed'
import { logActivity } from '@/lib/immo-os/activity'

// Lot 8 (n°74) : donnees de marche importees par fichier. /api/immo?r=market-import
// GET : liste des imports (source, date, nombre de lignes) + statistiques par zone ; POST (gestionnaires) : { source (obligatoire), source_url, as_of, rows } ou { action: 'delete_import', import_id }.
export async function GET(req: NextRequest) {
  const auth = await contexteImmo(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  const { data, error } = await supabaseAdmin.from('re_market_data').select('import_id, source, source_url, as_of, area, type, listing, price, size_m2, txn_date, imported_by, created_at').eq('client_id', auth.clientId).limit(20000)
  if (error) return NextResponse.json({ imports: [], stats: [], missing: tableAbsente(error) })
  const by = new Map<string, any>()
  for (const r of data ?? []) { const e = by.get(r.import_id) ?? { import_id: r.import_id, source: r.source, source_url: r.source_url, as_of: r.as_of, imported_by: r.imported_by, created_at: r.created_at, rows: 0 }; e.rows++; by.set(r.import_id, e) }
  const { data: feeds } = await supabaseAdmin.from('re_market_feeds').select('id, source, url, frequency, last_run, last_status, last_rows').eq('client_id', auth.clientId).order('created_at', { ascending: false })
  return NextResponse.json({ imports: Array.from(by.values()).sort((a, b) => b.created_at.localeCompare(a.created_at)), stats: summarizeMarket(data ?? []).slice(0, 40), bench: benchmarks(data ?? []).slice(0, 120), trend: marketTrend(data ?? []), feeds: feeds ?? [] })
}

export async function POST(req: NextRequest) {
  const auth = await contexteImmo(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  if (!isManager(auth.role)) return NextResponse.json({ error: 'You do not have permission to do this' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const who = { clientId: auth.clientId, id: auth.clientUserId, name: auth.name, role: auth.role }
  if (b.action === 'delete_import') {
    if (!isUuid(b.import_id)) return NextResponse.json({ error: 'import_id required' }, { status: 400 })
    const { error } = await supabaseAdmin.from('re_market_data').delete().eq('client_id', auth.clientId).eq('import_id', b.import_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    await logActivity(who, { action: 'delete', entity: 'market', label: 'market import' })
    return NextResponse.json({ ok: true })
  }
  // --- lot 10 : flux automatique (gestionnaires) ---
  if (b.action === 'feed_save') {
    const src = typeof b.source === 'string' ? b.source.trim().slice(0, 120) : ''
    const url = typeof b.url === 'string' ? b.url.trim().slice(0, 500) : ''
    if (src.length < 2) return NextResponse.json({ error: 'The source of the data is required (who published these figures?)' }, { status: 400 })
    if (!isSafeFeedUrl(url)) return NextResponse.json({ error: 'The link must be a public https address of a CSV file' }, { status: 400 })
    const frequency = (FEED_FREQ as readonly string[]).includes(b.frequency) ? b.frequency : 'weekly'
    const { count } = await supabaseAdmin.from('re_market_feeds').select('id', { count: 'exact', head: true }).eq('client_id', auth.clientId)
    if ((count ?? 0) >= 5) return NextResponse.json({ error: 'Maximum 5 automatic feeds' }, { status: 400 })
    const { data: f, error } = await supabaseAdmin.from('re_market_feeds').insert({ client_id: auth.clientId, source: src, url, frequency, created_by: auth.name || null }).select('id, client_id, source, url, frequency, last_run').single()
    if (error) return NextResponse.json({ error: tableAbsente(error) ? 'Run migration 91 first' : error.message }, { status: tableAbsente(error) ? 503 : 400 })
    await logActivity(who, { action: 'create', entity: 'market', label: `feed · ${src}` })
    const out = await runFeed(f as Feed)
    return NextResponse.json({ ok: true, id: f.id, run: out })
  }
  if (b.action === 'feed_run' || b.action === 'feed_delete') {
    if (!isUuid(b.id)) return NextResponse.json({ error: 'id required' }, { status: 400 })
    const { data: f } = await supabaseAdmin.from('re_market_feeds').select('id, client_id, source, url, frequency, last_run').eq('id', b.id).eq('client_id', auth.clientId).maybeSingle()
    if (!f) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (b.action === 'feed_delete') {
      await supabaseAdmin.from('re_market_data').delete().eq('client_id', auth.clientId).eq('feed_id', f.id)
      await supabaseAdmin.from('re_market_feeds').delete().eq('id', f.id).eq('client_id', auth.clientId)
      await logActivity(who, { action: 'delete', entity: 'market', label: `feed · ${f.source}` })
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json({ ok: true, run: await runFeed(f as Feed) })
  }
  const source = typeof b.source === 'string' ? b.source.trim().slice(0, 120) : ''
  if (source.length < 2) return NextResponse.json({ error: 'The source of the data is required (who published these figures?)' }, { status: 400 })
  const url = typeof b.source_url === 'string' && /^https?:\/\//i.test(b.source_url.trim()) ? b.source_url.trim().slice(0, 500) : null
  const asOf = typeof b.as_of === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.as_of) ? b.as_of : null
  const rows: MarketRow[] = (Array.isArray(b.rows) ? b.rows : []).slice(0, MAX_MARKET_ROWS).filter((r: any) => Number(r?.price) > 0)
  if (!rows.length) return NextResponse.json({ error: 'No valid row to import' }, { status: 400 })
  const importId = crypto.randomUUID()
  const clean = rows.map((r) => ({ client_id: auth.clientId, import_id: importId, source, source_url: url, as_of: asOf, area: r.area ? String(r.area).slice(0, 80) : null, type: r.type ? String(r.type).slice(0, 30) : null, listing: r.listing === 'rent' || r.listing === 'sale' ? r.listing : null, price: Number(r.price), size_m2: Number(r.size_m2) > 0 ? Number(r.size_m2) : null, beds: Number.isFinite(Number(r.beds)) ? Math.round(Number(r.beds)) : null, txn_date: typeof r.txn_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.txn_date) ? r.txn_date : null, imported_by: auth.name }))
  for (let i = 0; i < clean.length; i += 500) {
    const { error } = await supabaseAdmin.from('re_market_data').insert(clean.slice(i, i + 500))
    if (error) { await supabaseAdmin.from('re_market_data').delete().eq('import_id', importId); return NextResponse.json({ error: tableAbsente(error) ? 'Run migration 82 first' : error.message }, { status: tableAbsente(error) ? 503 : 400 }) }
  }
  await logActivity(who, { action: 'create', entity: 'market', label: source, details: { rows: clean.length } })
  return NextResponse.json({ ok: true, import_id: importId, rows: clean.length })
}
