import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { contexteImmo } from '@/lib/immo-os/ctx'
import { isUuid, tableAbsente } from '@/lib/immo-os/server'
import { logActivity } from '@/lib/immo-os/activity'
import { cleanPortal, cleanPortalStatus } from '@/lib/immo-os/portals'

// Lot 10 (n°76 / O31) : suivi de publication par portail. /api/immo?r=portals
// GET : liste ; POST : { property_id, portal, status, listing_ref, listing_url, published_at, notes } ou { action:'delete', property_id, portal }.
const COLS = 'id, property_id, portal, status, listing_ref, listing_url, published_at, notes, updated_by'
export async function GET(req: NextRequest) {
  const auth = await contexteImmo(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  const { data, error } = await supabaseAdmin.from('re_portal_listings').select(COLS).eq('client_id', auth.clientId).limit(5000)
  if (error) return NextResponse.json({ rows: [], missing: tableAbsente(error) })
  return NextResponse.json({ rows: data ?? [] })
}
export async function POST(req: NextRequest) {
  const auth = await contexteImmo(req)
  if (auth.erreur) return NextResponse.json({ error: auth.erreur }, { status: auth.statut })
  const b = await req.json().catch(() => ({}))
  const who = { clientId: auth.clientId, id: auth.clientUserId, name: auth.name, role: auth.role }
  const portal = cleanPortal(b.portal)
  if (!isUuid(b.property_id) || !portal) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const { data: prop } = await supabaseAdmin.from('re_properties').select('id, title').eq('id', b.property_id).eq('client_id', auth.clientId).maybeSingle()
  if (!prop) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (b.action === 'delete') {
    await supabaseAdmin.from('re_portal_listings').delete().eq('client_id', auth.clientId).eq('property_id', b.property_id).eq('portal', portal)
    return NextResponse.json({ ok: true })
  }
  const status = cleanPortalStatus(b.status) ?? 'ready'
  const txt = (v: unknown, n: number) => { const s = typeof v === 'string' ? v.trim().slice(0, n) : ''; return s || null }
  const url = typeof b.listing_url === 'string' && /^https?:\/\//i.test(b.listing_url.trim()) ? b.listing_url.trim().slice(0, 500) : null
  const day = typeof b.published_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.published_at) ? b.published_at : status === 'published' ? new Date().toISOString().slice(0, 10) : null
  const { data, error } = await supabaseAdmin.from('re_portal_listings').upsert({
    client_id: auth.clientId, property_id: b.property_id, portal, status, listing_ref: txt(b.listing_ref, 80), listing_url: url, published_at: day, notes: txt(b.notes, 300), updated_by: auth.name || null, updated_at: new Date().toISOString(),
  }, { onConflict: 'client_id,property_id,portal' }).select(COLS).single()
  if (error) return NextResponse.json({ error: tableAbsente(error) ? 'Run migration 91 first' : error.message }, { status: tableAbsente(error) ? 503 : 400 })
  await logActivity(who, { action: 'update', entity: 'portals', recordId: data.id, label: `${prop.title} · ${portal}`, details: { status } })
  return NextResponse.json({ ok: true, row: data })
}
