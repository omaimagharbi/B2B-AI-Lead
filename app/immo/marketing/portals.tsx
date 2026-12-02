'use client'

import { useEffect, useMemo, useState } from 'react'
import { Download, Globe } from 'lucide-react'
import { useImmo } from '@/lib/immo-os/store'
import { Badge, Btn, Card, CardTitle, Field, Modal } from '@/lib/immo-os/ui'
import { PORTALS, PORTAL_LABEL, PORTAL_STATUSES, portalCsv, portalIssues, type Portal, type PortalListing, type PortalStatus } from '@/lib/immo-os/portals'

// Lot 10 (n°76 / O31) : portails immobiliers. Pas de publication automatique (necessite l'accord / l'API du portail) et pas de scraping :
// export CSV pret pour le portail + suivi de l'etat de publication de chaque bien.
const COLOR: Record<PortalStatus, string> = { ready: '#B45309', published: '#16A34A', removed: '#64748B' }

export default function PortalsCard() {
  const { data, t, mode, callApi, notify, lang } = useImmo()
  const [rows, setRows] = useState<PortalListing[]>([])
  const [edit, setEdit] = useState<{ pid: string; portal: Portal } | null>(null)
  const [st, setSt] = useState<PortalStatus>('published'), [ref, setRef] = useState(''), [url, setUrl] = useState(''), [notes, setNotes] = useState('')
  const live = useMemo(() => data.properties.filter((p) => p.status !== 'sold' && p.status !== 'rented'), [data.properties])
  const load = () => { if (mode === 'live') callApi('/api/immo?r=portals').then((r) => { if (r.ok) setRows(r.json.rows ?? []) }) }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [mode])
  const get = (pid: string, portal: Portal) => rows.find((r) => r.property_id === pid && r.portal === portal)

  const exportCsv = () => {
    const blob = new Blob([portalCsv(live, typeof window !== 'undefined' ? window.location.origin : '')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `portal-listings-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }
  const open = (pid: string, portal: Portal) => { const r = get(pid, portal); setEdit({ pid, portal }); setSt(r?.status ?? 'published'); setRef(r?.listing_ref ?? ''); setUrl(r?.listing_url ?? ''); setNotes(r?.notes ?? '') }
  const save = async () => {
    if (!edit) return
    const r = await callApi('/api/immo?r=portals', { method: 'POST', body: JSON.stringify({ property_id: edit.pid, portal: edit.portal, status: st, listing_ref: ref, listing_url: url, notes }) })
    if (!r.ok) return notify(r.json?.error ?? t('xm.could_not_save'), 'err')
    setEdit(null); load()
  }
  const remove = async () => { if (!edit) return; const r = await callApi('/api/immo?r=portals', { method: 'POST', body: JSON.stringify({ action: 'delete', property_id: edit.pid, portal: edit.portal }) }); if (r.ok) { setEdit(null); load() } }
  const prop = edit ? data.properties.find((p) => p.id === edit.pid) : null

  return (
    <Card className="mb-4">
      <CardTitle icon={<Globe size={17} />} title={t('prt.title')} right={<Btn onClick={exportCsv} disabled={!live.length}><Download size={14} /> {t('prt.export')}</Btn>} />
      <div className="text-[12.5px] t-muted mb-3">{t('prt.help')}</div>
      {live.length === 0 ? <div className="text-[13px] t-muted">{t('x38.add_a_property_first')}</div> : (
        <div style={{ overflowX: 'auto' }}>
          <table className="imo-table">
            <thead><tr><th>{t('prt.property')}</th><th>{t('prt.checks')}</th>{PORTALS.filter((p) => p !== 'other').map((p) => <th key={p}>{PORTAL_LABEL[p]}</th>)}</tr></thead>
            <tbody>{live.slice(0, 50).map((p) => {
              const issues = portalIssues(p)
              return (
                <tr key={p.id}>
                  <td className="font-medium">{p.title}</td>
                  <td>{issues.length === 0 ? <Badge color="#16A34A">{t('prt.ok')}</Badge> : <span className="text-[12px]" style={{ color: '#B45309' }}>{issues.map((i) => t('prt.issue.' + i)).join(', ')}</span>}</td>
                  {PORTALS.filter((x) => x !== 'other').map((portal) => {
                    const r = get(p.id, portal)
                    return <td key={portal}>{mode === 'live' ? <button onClick={() => open(p.id, portal)} className="text-start">{r ? <Badge color={COLOR[r.status]}>{t('prt.status.' + r.status)}{r.published_at ? ` · ${new Date(r.published_at).toLocaleDateString(lang)}` : ''}</Badge> : <span className="t-muted text-[12px] underline">{t('prt.set')}</span>}</button> : <span className="t-muted">-</span>}</td>
                  })}
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      {mode !== 'live' && <div className="text-[12px] mt-2" style={{ color: '#92400E' }}>{t('prt.demo')}</div>}
      {edit && prop && (
        <Modal title={`${prop.title} · ${PORTAL_LABEL[edit.portal]}`} onClose={() => setEdit(null)}>
          <div className="grid gap-3">
            <Field label={t('prt.status')}><select className="imo-select" value={st} onChange={(e) => setSt(e.target.value as PortalStatus)}>{PORTAL_STATUSES.map((s) => <option key={s} value={s}>{t('prt.status.' + s)}</option>)}</select></Field>
            <Field label={t('prt.ref')}><input className="imo-input" dir="ltr" maxLength={80} value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
            <Field label={t('prt.url')}><input className="imo-input" dir="ltr" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
            <Field label={t('prt.notes')}><input className="imo-input" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            <div className="flex justify-between gap-2"><Btn kind="danger" onClick={remove} disabled={!get(edit.pid, edit.portal)}>{t('mkx.delete')}</Btn><div className="flex gap-2"><Btn onClick={() => setEdit(null)}>{t('f.close')}</Btn><Btn kind="primary" onClick={save}>{t('prt.save')}</Btn></div></div>
          </div>
        </Modal>
      )}
    </Card>
  )
}
