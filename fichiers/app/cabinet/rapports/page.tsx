'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import { lib } from '@/lib/cabinet-os/helpers'
import { useMemo, useState } from 'react'
import { CheckCircle2, Percent, Star, TrendingUp } from 'lucide-react'
import { useCab } from '@/lib/cabinet-os/store'
import { Badge, Btn, Card, Kpi, PageHead } from '@/lib/cabinet-os/ui'
import { SERVICE_TYPES } from '@/lib/cabinet-os/types'
import { dayKey, fm, origine, srcLabel } from '@/lib/cabinet-os/helpers'

type Periode = '30' | '90' | '365' | 'all'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Rapports : chiffre d'affaires, remplissage, conversion du pipeline, satisfaction, apprenants + rapport imprimable (PDF depuis le navigateur)
export default function Page() {
  const { data, tr, lang, clientName, etapes } = useCab()
  const [periode, setPeriode] = useState<Periode>('90')
  const loc = locale(lang)

  const m = useMemo(() => {
    const now = new Date()
    const coupe = periode === 'all' ? '0000-00-00' : dayKey(new Date(now.getTime() - Number(periode) * 86400000))
    const S = data.sessions.filter((s) => s.date_session >= coupe)
    const fin = S.filter((s) => s.statut === 'terminee')
    const actives = S.filter((s) => s.statut !== 'annulee')
    const ca = fin.reduce((a, s) => a + (s.chiffre_affaires ?? 0), 0)
    const places = actives.reduce((a, s) => a + s.places, 0)
    const inscrits = actives.reduce((a, s) => a + s.inscrits, 0)
    const remplissage = places ? Math.round((inscrits / places) * 100) : null
    const notes = fin.filter((s) => s.satisfaction != null)
    const sat = notes.length ? notes.reduce((a, s) => a + (s.satisfaction ?? 0), 0) / notes.length : null
    // prospects : ceux crees dans la periode (si la date de creation est inconnue, on les garde)
    const P = data.prospects.filter((p) => !p.created_at || p.created_at.slice(0, 10) >= coupe)
    const gagnes = P.filter((p) => p.etape_pipeline === 'gagne').length
    const conversion = P.length ? Math.round((gagnes / P.length) * 100) : null
    // CA par mois (6 derniers mois, ou tous les mois de la periode si plus court)
    const mois: { k: string; ca: number }[] = []
    for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); mois.push({ k: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, ca: 0 }) }
    for (const s of data.sessions.filter((x) => x.statut === 'terminee')) { const e = mois.find((x) => x.k === s.date_session.slice(0, 7)); if (e) e.ca += s.chiffre_affaires ?? 0 }
    const parType = SERVICE_TYPES.map((t) => ({ t, ca: fin.filter((s) => s.type_service === t.v).reduce((a, s) => a + (s.chiffre_affaires ?? 0), 0), n: fin.filter((s) => s.type_service === t.v).length })).filter((x) => x.ca > 0 || x.n > 0)
    const entonnoir = etapes.map((e) => ({ label: e.label, n: P.filter((p) => p.etape_pipeline === e.etape).length }))
    const out = P.filter((p) => origine(p).type === 'outbound').length
    const sources: Record<string, number> = {}
    for (const p of P) { const o = origine(p); sources[o.source] = (sources[o.source] ?? 0) + 1 }
    const A = data.apprenants
    const clos = A.filter((a) => a.resultat !== 'en_cours')
    const reussite = clos.length ? Math.round((A.filter((a) => a.resultat === 'reussi').length / clos.length) * 100) : null
    const impayes = A.filter((a) => a.paiement !== 'paye')
    return { coupe, S, fin, ca, remplissage, places, inscrits, sat, notes: notes.length, P, gagnes, conversion, mois, parType, entonnoir, out, sources, A, reussite, impayes, montantImpayes: impayes.reduce((a, x) => a + (x.montant ?? 0), 0) }
  }, [data, etapes, periode])

  const libPeriode = { '30': tr('30 derniers jours', 'Last 30 days'), '90': tr('90 derniers jours', 'Last 90 days'), '365': tr('12 derniers mois', 'Last 12 months'), all: tr('Depuis le début', 'Since the beginning') }[periode]
  const moisLabel = (k: string) => new Date(k + '-01T12:00').toLocaleDateString(loc, { month: 'short', year: '2-digit' })
  const maxMois = Math.max(1, ...m.mois.map((x) => x.ca))
  const maxFunnel = Math.max(1, ...m.entonnoir.map((x) => x.n))
  const maxType = Math.max(1, ...m.parType.map((x) => x.ca))
  const srcLab = (s: string) => srcLabel(s, lang)

  // Rapport partageable : page imprimable (le cabinet l'imprime ou l'enregistre en PDF depuis le navigateur)
  const imprimer = () => {
    const w = window.open('', '_blank')
    if (!w) return
    const kpi = (l: string, v: string) => `<div class="k"><small>${esc(l)}</small><b>${esc(v)}</b></div>`
    const ligne = (a: string, b: string) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`
    const date = new Date().toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })
    w.document.write(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(tr('Rapport d’activité', 'Activity report'))} - ${esc(clientName)}</title><style>body{font-family:Arial,Helvetica,sans-serif;color:#0B2447;margin:0;padding:36px 44px}h1{margin:0;font-size:24px}h2{font-size:15px;margin:26px 0 8px;color:#1F6F78;border-bottom:2px solid #C9A24B;padding-bottom:4px}.s{color:#64748B;font-size:12.5px;margin-top:4px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:18px}.k{border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px}.k small{display:block;color:#64748B;font-size:11.5px}.k b{font-size:20px}table{width:100%;border-collapse:collapse;font-size:13px}td{padding:5px 8px;border-bottom:1px solid #E2E8F0}td:last-child{text-align:right;font-weight:bold}@media print{body{padding:0}}</style></head><body><h1>${esc(clientName)}</h1><div class="s">${esc(tr('Rapport d’activité', 'Activity report'))} · ${esc(libPeriode)} · ${esc(date)}</div>
<div class="g">${kpi(tr('Chiffre d’affaires', 'Revenue'), `${fm(m.ca)} TND`)}${kpi(tr('Taux de remplissage', 'Fill rate'), m.remplissage != null ? `${m.remplissage} %` : '—')}${kpi(tr('Conversion du pipeline', 'Pipeline conversion'), m.conversion != null ? `${m.conversion} %` : '—')}${kpi(tr('Satisfaction', 'Satisfaction'), m.sat != null ? `${m.sat.toFixed(1)}/5` : '—')}</div>
<h2>${esc(tr('Chiffre d’affaires par mois', 'Revenue by month'))}</h2><table>${m.mois.map((x) => ligne(moisLabel(x.k), `${fm(x.ca)} TND`)).join('')}</table>
<h2>${esc(tr('Pipeline commercial', 'Sales pipeline'))}</h2><table>${m.entonnoir.map((x) => ligne(x.label, String(x.n))).join('')}</table>
<h2>${esc(tr('Apprenants', 'Learners'))}</h2><table>${ligne(tr('Apprenants suivis', 'Learners'), String(m.A.length))}${ligne(tr('Taux de réussite', 'Pass rate'), m.reussite != null ? `${m.reussite} %` : '—')}${ligne(tr('Attestations délivrées', 'Certificates issued'), String(m.A.filter((a) => a.attestation_date).length))}</table>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`)
    w.document.close()
  }

  return (
    <>
      <PageHead
        title={tr('Rapports', 'Reports')}
        sub={tr('Chiffre d’affaires, remplissage des sessions, conversion du pipeline et résultats des apprenants.', 'Revenue, session fill rate, pipeline conversion and learner results.')}
        right={<div className="flex gap-2 items-center"><select className="cab-select" value={periode} onChange={(e) => setPeriode(e.target.value as Periode)}><option value="30">{tr('30 derniers jours', 'Last 30 days')}</option><option value="90">{tr('90 derniers jours', 'Last 90 days')}</option><option value="365">{tr('12 derniers mois', 'Last 12 months')}</option><option value="all">{tr('Depuis le début', 'Since the beginning')}</option></select><Btn kind="gold" onClick={imprimer}>{tr('Rapport imprimable', 'Printable report')}</Btn></div>}
      />
      <div className="cab-grid cab-g-kpi mb-4">
        <Kpi icon={<TrendingUp size={22} />} color="#16A34A" label={tr('Chiffre d’affaires', 'Revenue')} value={`${fm(m.ca)} TND`} sub={tr(`${m.fin.length} session(s) terminée(s)`, `${m.fin.length} completed session(s)`, `${m.fin.length} جلسة منتهية`)} />
        <Kpi icon={<Percent size={22} />} color="#2563EB" label={tr('Taux de remplissage', 'Fill rate')} value={m.remplissage != null ? `${m.remplissage} %` : '—'} sub={m.places ? tr(`${m.inscrits} inscrits / ${m.places} places`, `${m.inscrits} enrolled / ${m.places} seats`, `${m.inscrits} مسجَّلاً من أصل ${m.places} مقعداً`) : tr('Aucune session', 'No session')} />
        <Kpi icon={<CheckCircle2 size={22} />} color="#7C3AED" label={tr('Conversion du pipeline', 'Pipeline conversion')} value={m.conversion != null ? `${m.conversion} %` : '—'} sub={tr(`${m.gagnes} gagné(s) sur ${m.P.length} prospects`, `${m.gagnes} won out of ${m.P.length} prospects`, `${m.gagnes} مكسوب من أصل ${m.P.length} عميلاً محتملاً`)} />
        <Kpi icon={<Star size={22} />} color="#F97316" label={tr('Satisfaction moyenne', 'Average satisfaction')} value={m.sat != null ? `${m.sat.toFixed(1).replace('.', ',')}/5` : '—'} sub={tr(`${m.notes} session(s) notée(s)`, `${m.notes} rated session(s)`, `${m.notes} جلسة مُقيَّمة`)} />
      </div>

      <div className="cab-grid cab-g-2 mb-4">
        <Card>
          <div className="font-semibold mb-3">{tr('Chiffre d’affaires par mois', 'Revenue by month')}</div>
          <div className="flex items-end gap-3" style={{ height: 170 }}>
            {m.mois.map((x) => (
              <div key={x.k} className="flex-1 flex flex-col items-center justify-end h-full">
                <div className="text-[11px] t-muted mb-1">{x.ca ? fm(x.ca) : ''}</div>
                <div style={{ width: '100%', maxWidth: 46, height: `${Math.max(2, (x.ca / maxMois) * 100)}%`, background: x.ca ? 'linear-gradient(180deg,#C9A24B,#8A6A1F)' : 'var(--border)', borderRadius: 6 }} />
                <div className="text-[11.5px] t-muted mt-1.5">{moisLabel(x.k)}</div>
              </div>
            ))}
          </div>
          <div className="text-[11.5px] t-muted mt-2">{tr('Sessions terminées, six derniers mois (indépendamment du filtre).', 'Completed sessions, last six months (independent of the filter).')}</div>
        </Card>
        <Card>
          <div className="font-semibold mb-3">{tr('Chiffre d’affaires par type de service', 'Revenue by service type')}</div>
          {m.parType.length === 0 ? <div className="t-muted text-[13px]">{tr('Aucune session terminée sur la période.', 'No completed session in the period.')}</div> : m.parType.map(({ t, ca, n }) => (
            <div key={t.v} className="mb-3">
              <div className="flex justify-between text-[12.5px] mb-1"><span>{lib(t, lang)} · {n}</span><b>{fm(ca)} TND</b></div>
              <div className="cab-bar"><i style={{ width: `${(ca / maxType) * 100}%`, background: t.color }} /></div>
            </div>
          ))}
        </Card>
      </div>

      <div className="cab-grid cab-g-2 mb-4">
        <Card>
          <div className="font-semibold mb-3">{tr('Pipeline par étape', 'Pipeline by stage')} <span className="t-muted text-[12px] font-normal">· {libPeriode}</span></div>
          {m.entonnoir.map((e) => (
            <div key={e.label} className="mb-2.5">
              <div className="flex justify-between text-[12.5px] mb-1"><span>{e.label}</span><b>{e.n}</b></div>
              <div className="cab-bar"><i style={{ width: `${(e.n / maxFunnel) * 100}%`, background: '#1F6F78' }} /></div>
            </div>
          ))}
        </Card>
        <Card>
          <div className="font-semibold mb-3">{tr('Origine des prospects', 'Prospect origin')}</div>
          <div className="flex gap-2 mb-3"><Badge color="#2563EB">{tr('Outbound', 'Outbound', 'صادر')} · {m.out}</Badge><Badge color="#16A34A">{tr('Inbound', 'Inbound', 'وارد')} · {m.P.length - m.out}</Badge></div>
          {Object.entries(m.sources).sort((a, b) => b[1] - a[1]).map(([s, n]) => (
            <div key={s} className="flex justify-between text-[13px] py-1.5" style={{ borderBottom: '1px solid var(--border)' }}><span>{srcLab(s)}</span><b>{n}</b></div>
          ))}
          {m.P.length === 0 && <div className="t-muted text-[13px]">{tr('Aucun prospect sur la période.', 'No prospect in the period.')}</div>}
        </Card>
      </div>

      <Card>
        <div className="font-semibold mb-3">{tr('Apprenants', 'Learners')}</div>
        <div className="cab-grid cab-g-4">
          <div><div className="t-muted text-[12px]">{tr('Apprenants suivis', 'Learners')}</div><div className="text-[22px] font-bold">{m.A.length}</div></div>
          <div><div className="t-muted text-[12px]">{tr('Taux de réussite', 'Pass rate')}</div><div className="text-[22px] font-bold">{m.reussite != null ? `${m.reussite} %` : '—'}</div></div>
          <div><div className="t-muted text-[12px]">{tr('Attestations délivrées', 'Certificates issued')}</div><div className="text-[22px] font-bold">{m.A.filter((a) => a.attestation_date).length}</div></div>
          <div><div className="t-muted text-[12px]">{tr('Paiements incomplets', 'Incomplete payments')}</div><div className="text-[22px] font-bold">{m.impayes.length}</div><div className="text-[11.5px] t-muted">{m.montantImpayes ? tr(`${fm(m.montantImpayes)} TND dus au total par ces apprenants`, `${fm(m.montantImpayes)} TND due in total by these learners`, `${fm(m.montantImpayes)} دينار تونسي مستحقة إجمالاً على هؤلاء المتدرّبين`) : ''}</div></div>
        </div>
        <div className="text-[11.5px] t-muted mt-3">{tr('Les apprenants ne sont pas filtrés par période.', 'Learners are not filtered by period.')}</div>
      </Card>
    </>
  )
}
