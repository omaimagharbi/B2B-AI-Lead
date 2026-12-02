'use client'

import { useEffect, useMemo, useState } from 'react'
import { TrendingUp, Sparkles } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useImmo } from '@/lib/immo-os/store'
import { Badge, Btn, Card, CardTitle, Empty, PageHead } from '@/lib/immo-os/ui'
import { isManager } from '@/lib/immo-os/permissions'
import { lastMonths, qar } from '@/lib/immo-os/helpers'
import { positioning, externalContext, type Bench, type MarketPoint } from '@/lib/immo-os/market-import'
import { budgetGap, marketContext, momChange, priceTrend, typeMix, zoneStats } from '@/lib/immo-os/market'
import { fallbackMarket } from '@/lib/immo-os/fallbacks'
import ExternalMarket from './external'

const tip = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }
const ax = { fontSize: 11, fill: 'var(--muted)' }
const arrow = (v: number | null) => (v === null ? '-' : `${v > 0 ? '▲' : v < 0 ? '▼' : '='} ${Math.abs(v)}%`)

// Market Intelligence interne (n°37, 51, 73, 57). Donnees = biens et leads de l'agence uniquement.
export default function MarketPage() {
  const { data, me, ai, t, tf, mode, callApi } = useImmo()
  const [ext, setExt] = useState<{ bench: Bench[]; trend: MarketPoint[]; sources: string[] }>({ bench: [], trend: [], sources: [] })
  useEffect(() => {
    if (mode !== 'live') return
    callApi('/api/immo?r=market-import').then((r) => { if (r.ok) setExt({ bench: r.json.bench ?? [], trend: r.json.trend ?? [], sources: Array.from(new Set(((r.json.imports ?? []) as { source: string }[]).map((i) => i.source))) }) })
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const manager = isManager(me?.role)
  const [text, setText] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const zones = useMemo(() => zoneStats(data, manager), [data, manager])
  const trend = useMemo(() => priceTrend(data, lastMonths(12)), [data])
  const mom = momChange(trend)
  const gap = useMemo(() => budgetGap(data, manager), [data, manager])
  const mix = useMemo(() => typeMix(data), [data])
  const pos = useMemo(() => positioning(data.properties, ext.bench).slice(0, 8), [data.properties, ext.bench])
  const hot = manager ? [...zones].filter((z) => z.leads > 0).sort((a, b) => b.leads - a.leads).slice(0, 3) : []

  const run = async () => {
    setBusy(true)
    const r = await ai('market', '', { context: [marketContext(data, manager), externalContext(ext.bench, ext.trend, ext.sources)].filter(Boolean).join('\n') })
    setText(r ?? fallbackMarket(data))
    setBusy(false)
  }

  return (
    <div>
      <PageHead icon={<TrendingUp size={28} />} title={t('mk.title')} sub={t('mk.sub')} right={<Btn kind="primary" disabled={busy || !data.properties.length} onClick={run}><Sparkles size={15} /> {busy ? t('mk.ai.wait') : t('mk.ai.btn')}</Btn>} />
      {data.properties.length === 0 ? <Card><Empty title={t('mk.empty')} /></Card> : (
        <div className="grid gap-5">
          {text && <Card style={{ borderColor: 'var(--gold)' }}><CardTitle icon={<Sparkles size={17} />} title={t('mk.ai')} /><div className="text-[13.5px] whitespace-pre-line">{text}</div></Card>}

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle title={t('mk.trend')} right={mom !== null ? <Badge color={mom >= 0 ? '#16A34A' : '#DC2626'}>{tf('mk.mom', { p: mom })}</Badge> : undefined} />
              {trend.length < 2 ? <div className="text-[13px] t-muted">{t('mk.nodata')}</div> : (
                <div dir="ltr" style={{ height: 220 }}>
                  <ResponsiveContainer><LineChart data={trend}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="month" tick={ax} /><YAxis tick={ax} width={64} tickFormatter={(v) => `${Math.round(v / 1000)}k`} /><Tooltip contentStyle={tip} formatter={(v) => qar(Number(v))} /><Line type="monotone" dataKey="price" stroke="#C9A24B" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer>
                </div>
              )}
            </Card>
            <Card>
              <CardTitle title={t('mk.budget')} />
              <div className="grid gap-2 text-[13px]">
                <div className="flex justify-between"><span className="t-muted">{t('mk.price.med')}</span><b>{gap.medianPrice ? qar(gap.medianPrice) : '-'}</b></div>
                {manager ? <div className="flex justify-between"><span className="t-muted">{t('mk.budget.med')}</span><b>{gap.medianBudget ? qar(gap.medianBudget) : '-'}</b></div> : <div className="text-[12px] t-muted">{t('mk.demand.mgr')}</div>}
                {manager && gap.gapPct !== null && <div className="flex justify-between"><span className="t-muted">%</span><Badge color={gap.gapPct >= 0 ? '#16A34A' : '#B45309'}>{gap.gapPct > 0 ? '+' : ''}{gap.gapPct}%</Badge></div>}
              </div>
              <div className="mt-4 text-[12px] font-semibold t-muted">{t('mk.types')}</div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">{mix.map((x) => <Badge key={x.type} color="#475569">{t('pt.' + x.type)} · {x.n}</Badge>)}</div>
            </Card>
          </div>

          {ext.trend.length >= 2 && (
            <Card>
              <CardTitle title={t('mkt.title')} right={<Badge color="#475569">{ext.sources.join(', ')}</Badge>} />
              <div dir="ltr" style={{ height: 200 }}>
                <ResponsiveContainer><LineChart data={ext.trend}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="month" tick={ax} /><YAxis tick={ax} width={64} tickFormatter={(v) => qar(v)} /><Tooltip contentStyle={tip} formatter={(v) => [qar(Number(v)), t('mkx.ppm')]} /><Line type="monotone" dataKey="value" stroke="#0891B2" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer>
              </div>
              <div className="text-[11.5px] t-muted mt-1">{t('mkt.note')}</div>
            </Card>
          )}

          {pos.length > 0 && (
            <Card pad={false}>
              <div className="p-4 pb-1"><CardTitle title={t('mkp.title')} right={<Badge color="#475569">{ext.sources.join(', ')}</Badge>} /><div className="text-[12px] t-muted">{t('mkp.help')}</div></div>
              <div style={{ overflowX: 'auto' }}>
                <table className="imo-table">
                  <thead><tr><th>{t('mk.zone')}</th><th>{t('mkp.property')}</th><th>{t('mkp.yours')}</th><th>{t('mkp.market')}</th><th>{t('mkp.gap')}</th></tr></thead>
                  <tbody>{pos.map((r) => (
                    <tr key={r.id}><td>{r.area}</td><td className="font-medium">{r.title}</td><td>{qar(r.ppm2)}</td><td>{qar(r.market)} <span className="t-muted text-[11px]">({r.n})</span></td>
                      <td><Badge color={Math.abs(r.gapPct) <= 10 ? '#16A34A' : r.gapPct > 0 ? '#DC2626' : '#B45309'}>{r.gapPct > 0 ? '+' : ''}{r.gapPct}% · {Math.abs(r.gapPct) <= 10 ? t('mkp.ok') : r.gapPct > 0 ? t('mkp.above') : t('mkp.below')}</Badge></td></tr>
                  ))}</tbody>
                </table>
              </div>
            </Card>
          )}

          {manager && hot.length > 0 && (
            <Card><CardTitle title={t('mk.hot')} /><div className="flex flex-wrap gap-2">{hot.map((z) => <Badge key={z.zone} color="#B45309">{z.zone} · {z.leads} {t('mk.leads')}</Badge>)}</div></Card>
          )}

          <Card pad={false}>
            <div className="p-4 pb-1"><CardTitle title={`${t('mk.avgprice')} / ${t('mk.demand')}`} /></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="imo-table">
                <thead><tr><th>{t('mk.zone')}</th><th>{t('mk.listings')}</th><th>{t('mk.sale')}</th><th>{t('mk.rent')}</th><th>{t('mk.ppm2')}</th>{manager && <><th>{t('mk.leads')}</th><th>{t('mk.available')}</th><th>{t('mk.ratio')}</th></>}<th>{t('mk.zonetrend')}</th></tr></thead>
                <tbody>
                  {zones.map((z) => (
                    <tr key={z.zone}>
                      <td className="font-medium">{z.zone}</td><td>{z.listings}</td><td>{z.avgSale ? qar(z.avgSale) : '-'}</td><td>{z.avgRent ? qar(z.avgRent) : '-'}</td><td>{z.ppm2 ? qar(z.ppm2) : '-'}</td>
                      {manager && <><td>{z.leads}</td><td>{z.available}</td><td>{z.ratio ?? '-'}</td></>}
                      <td style={{ color: z.change90 === null ? undefined : z.change90 >= 0 ? '#16A34A' : '#DC2626' }}>{arrow(z.change90)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-3 pt-2 text-[11.5px] t-muted">{manager ? t('mk.demand.note') : t('mk.demand.mgr')}</div>
          </Card>
        </div>
      )}
      <ExternalMarket />
    </div>
  )
}
