import { supabaseAdmin } from '@/lib/supabase-admin'
import { MAX_MARKET_ROWS, feedDue, isSafeFeedUrl, parseMarketCsv } from './market-import'

// Lot 10 (n°74, O29) : flux de marche AUTOMATIQUE. L'agence indique l'adresse https d'un fichier CSV ouvert qu'elle a le droit d'utiliser
// (ex. donnees ouvertes officielles) et sa SOURCE. Le cron relit le fichier ; aucun scraping de portail (voir policy.ts).
const MAX_BYTES = 5 * 1024 * 1024
export type Feed = { id: string; client_id: string; source: string; url: string; frequency: string; last_run: string | null }

async function fetchCsv(url: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  let cur = url
  for (let hop = 0; hop < 4; hop++) {
    if (!isSafeFeedUrl(cur)) return { ok: false, error: 'unsafe_url' }
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000)
    try {
      const r = await fetch(cur, { redirect: 'manual', signal: ctl.signal, cache: 'no-store', headers: { Accept: 'text/csv,text/plain,*/*' } })
      if (r.status >= 300 && r.status < 400) { const loc = r.headers.get('location'); if (!loc) return { ok: false, error: 'bad_redirect' }; cur = new URL(loc, cur).toString(); continue }
      if (!r.ok) return { ok: false, error: `http_${r.status}` }
      const len = Number(r.headers.get('content-length') ?? 0)
      if (len > MAX_BYTES) return { ok: false, error: 'too_large' }
      const buf = await r.arrayBuffer()
      if (buf.byteLength > MAX_BYTES) return { ok: false, error: 'too_large' }
      return { ok: true, text: new TextDecoder('utf-8').decode(buf) }
    } catch { return { ok: false, error: 'unreachable' } } finally { clearTimeout(to) }
  }
  return { ok: false, error: 'too_many_redirects' }
}

// Relit un flux : remplace les lignes de la synchronisation precedente de CE flux (jamais les imports manuels).
export async function runFeed(feed: Feed): Promise<{ ok: boolean; rows: number; status: string }> {
  const res = await fetchCsv(feed.url)
  const done = async (ok: boolean, rows: number, status: string) => {
    await supabaseAdmin.from('re_market_feeds').update({ last_run: new Date().toISOString(), last_status: status, last_rows: rows }).eq('id', feed.id).eq('client_id', feed.client_id)
    return { ok, rows, status }
  }
  if (!res.ok) return done(false, 0, res.error)
  const parsed = parseMarketCsv(res.text)
  if (!parsed.rows.length) return done(false, 0, 'no_valid_rows')
  const importId = crypto.randomUUID(), today = new Date().toISOString().slice(0, 10)
  const clean = parsed.rows.slice(0, MAX_MARKET_ROWS).map((r) => ({ client_id: feed.client_id, import_id: importId, feed_id: feed.id, source: feed.source, source_url: feed.url, as_of: today, area: r.area, type: r.type, listing: r.listing, price: r.price, size_m2: r.size_m2, beds: r.beds, txn_date: r.txn_date, imported_by: 'feed' }))
  for (let i = 0; i < clean.length; i += 500) {
    const { error } = await supabaseAdmin.from('re_market_data').insert(clean.slice(i, i + 500))
    if (error) { await supabaseAdmin.from('re_market_data').delete().eq('import_id', importId); return done(false, 0, 'db_error') }
  }
  await supabaseAdmin.from('re_market_data').delete().eq('client_id', feed.client_id).eq('feed_id', feed.id).neq('import_id', importId)
  return done(true, clean.length, 'ok')
}

// Appele par le cron quotidien : ne relit que les flux arrives a echeance (quotidien / hebdomadaire / mensuel).
export async function syncDueFeeds(max = 5): Promise<{ run: number; ok: number }> {
  const { data, error } = await supabaseAdmin.from('re_market_feeds').select('id, client_id, source, url, frequency, last_run').order('last_run', { ascending: true, nullsFirst: true }).limit(50)
  if (error || !data) return { run: 0, ok: 0 }
  let run = 0, ok = 0
  for (const f of data as Feed[]) {
    if (run >= max) break
    if (!feedDue(f.frequency, f.last_run)) continue
    run++; if ((await runFeed(f)).ok) ok++
  }
  return { run, ok }
}
