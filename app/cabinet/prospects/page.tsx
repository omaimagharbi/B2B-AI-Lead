'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Btn, Card, Empty, Field, Hot, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { SOURCES_INBOUND, SOURCES_OUTBOUND, srcLabel, fm, origine } from '@/lib/cabinet-os/helpers'
import Fiche from '../fiche'
import ImportProspects from './import'
import { dateRelative, dernierContactISO } from '@/lib/cabinet-os/metrics'
import { SERVICE_TYPES } from '@/lib/cabinet-os/types'
import { lib } from '@/lib/cabinet-os/helpers'

function Inner() {
  const { data, etapes, moveStage, addProspect, tr, lang, hasOrigin, hasVise, mode } = useCab()
  const [imp, setImp] = useState(false)
  const params = useSearchParams()
  const [filter, setFilter] = useState<'all' | 'outbound' | 'inbound'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [add, setAdd] = useState(false)
  const [f, setF] = useState({ nom: '', entreprise_ou_objectif: '', poste_ou_budget: '', telephone: '', email: '', country: 'TN', offre_visee: '', secteur: '', budget_tnd: '', origine_type: 'outbound' as 'outbound' | 'inbound', origine_source: 'import' })
  useEffect(() => {
    const id = params.get('id')
    if (id) setOpen(id)
  }, [params])
  const serviceVise = (nom: string | null | undefined) => {
    if (!nom) return '—'
    const o = data.offres.find((x) => x.nom === nom)
    const t = o ? SERVICE_TYPES.find((x) => x.v === o.type_service) : null
    return t ? `${lib(t, lang)} · ${nom}` : nom
  }
  const budgetDe = (p: { budget_tnd?: number | null; poste_ou_budget: string | null }) => {
    if (p.budget_tnd != null) return `${fm(p.budget_tnd)} TND`
    const m = (p.poste_ou_budget ?? '').match(/^budget\s+([\d\s]+)\s*TND/i)
    return m ? `${fm(Number(m[1].replace(/\s/g, '')))} TND` : '—'
  }
  const count = (k: 'all' | 'outbound' | 'inbound') => data.prospects.filter((p) => k === 'all' || origine(p).type === k).length
  const rows = data.prospects.filter((p) => filter === 'all' || origine(p).type === filter)
  return (
    <>
      <PageHead
        title={tr('Prospects', 'Prospects')}
        sub={tr('Cliquez sur un nom pour ouvrir la fiche complète. L’étape se change directement dans le tableau.', 'Click a name to open the full file. The stage can be changed right in the table.')}
        right={<div className="flex gap-2 flex-wrap"><Btn onClick={() => setAdd(true)}>{tr('Ajouter un prospect', 'Add a prospect')}</Btn><Btn kind="gold" onClick={() => setImp(true)}>{tr('Importer des prospects', 'Import prospects', 'استيراد العملاء المحتملين')}</Btn></div>}
      />
      <div className="flex flex-wrap gap-2 mb-3">
        {([['all', tr('Tous', 'All')], ['outbound', tr('Outbound (on les contacte)', 'Outbound (we contact them)')], ['inbound', tr('Inbound (ils nous contactent)', 'Inbound (they contact us)')]] as const).map(([k, l]) => (
          <button key={k} className={`cab-chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l} · {count(k)}</button>
        ))}
      </div>
      {!hasOrigin && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('L’origine n’est pas enregistrée tant que la migration 84_cabinet_os.sql n’est pas exécutée : elle est affichée par défaut comme Outbound.', 'Origin is not stored until migration 84_cabinet_os.sql is run: it defaults to Outbound.')}</div>}
      <Card pad={false}>
        {rows.length === 0 ? (
          <Empty title={tr('Aucun prospect', 'No prospects')} sub={tr('Ajoutez-en un ou lancez une recherche depuis le dashboard classique.', 'Add one or run a search from the classic dashboard.')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="cab-table">
              <thead>
                <tr>
                  <th>{tr('Nom', 'Name')}</th><th>{tr('Profil', 'Profile')}</th><th>{tr('Service visé', 'Target service', 'الخدمة المستهدفة')}</th><th>{tr('Budget', 'Budget', 'الميزانية')}</th><th>{tr('Chaleur', 'Heat')}</th><th>{tr('Origine', 'Origin')}</th><th>{tr('Étape', 'Stage')}</th><th>{tr('Dernier contact', 'Last contact', 'آخر تواصل')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const o = origine(p)
                  return (
                    <tr key={p.id}>
                      <td><button className="flex items-center gap-2 font-semibold text-left" onClick={() => setOpen(p.id)}><Avatar name={p.nom} size={30} />{p.nom}</button></td>
                      <td>
                        {[/^budget/i.test(p.poste_ou_budget ?? '') ? null : p.poste_ou_budget, p.entreprise_ou_objectif].filter(Boolean).join(' · ') || '—'}
                        <div className="text-[11.5px] t-muted">{/^budget/i.test(p.poste_ou_budget ?? '') ? tr('Particulier', 'Individual', 'فرد') : tr('Entreprise', 'Company', 'شركة')}</div>
                      </td>
                      <td>{serviceVise(p.offre_visee)}</td>
                      <td>{budgetDe(p)}</td>
                      <td><Hot p={p} /></td>
                      <td>
                        <Badge color={o.type === 'outbound' ? '#2563EB' : '#16A34A'}>{o.type === 'outbound' ? tr('↗ Outbound', '↗ Outbound', '↗ صادر') : tr('↙ Inbound', '↙ Inbound', '↙ وارد')}</Badge>
                        {o.source && <div className="text-[11.5px] t-muted">{srcLabel(o.source, lang)}</div>}
                      </td>
                      <td>
                        <select className="cab-select" style={{ minWidth: 170, padding: '5px 8px' }} value={p.etape_pipeline} onChange={(e) => moveStage(p.id, e.target.value)} aria-label={tr('Étape', 'Stage')}>
                          {!etapes.some((e) => e.etape === p.etape_pipeline) && <option value={p.etape_pipeline}>{p.etape_pipeline}</option>}
                          {etapes.map((e) => <option key={e.etape} value={e.etape}>{e.label}</option>)}
                        </select>
                      </td>
                      <td className="text-[12.5px]">{dateRelative(dernierContactISO(p, data.messages.filter((m) => m.target_id === p.id).map((m) => m.created_at).concat(data.inbox.filter((m) => m.target_id === p.id).map((m) => m.created_at))), new Date(), lang)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {open && <Fiche id={open} onClose={() => setOpen(null)} />}
      {imp && <ImportProspects onClose={() => setImp(false)} />}
      {add && (
        <Modal title={tr('Ajouter un prospect', 'Add a prospect')} onClose={() => setAdd(false)}>
          <div className="grid gap-3">
            <Field label={tr('Nom', 'Name')}><input className="cab-input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr('Entreprise ou objectif', 'Company or goal')}><input className="cab-input" value={f.entreprise_ou_objectif} onChange={(e) => setF({ ...f, entreprise_ou_objectif: e.target.value })} /></Field>
              <Field label={tr('Poste ou budget', 'Role or budget')}><input className="cab-input" value={f.poste_ou_budget} onChange={(e) => setF({ ...f, poste_ou_budget: e.target.value })} /></Field>
              <Field label={tr('Téléphone', 'Phone')}><input className="cab-input" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></Field>
              <Field label="E-mail"><input className="cab-input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            </div>
            {hasVise && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={tr('Service visé', 'Target service', 'الخدمة المستهدفة')}>
                  <select className="cab-select" value={f.offre_visee} onChange={(e) => setF({ ...f, offre_visee: e.target.value })}>
                    <option value="">—</option>
                    {data.offres.map((o) => <option key={o.id} value={o.nom}>{o.nom}</option>)}
                  </select>
                </Field>
                <Field label={tr('Budget (TND)', 'Budget (TND)', 'الميزانية (دينار تونسي)')}><input className="cab-input" type="number" min="0" value={f.budget_tnd} onChange={(e) => setF({ ...f, budget_tnd: e.target.value })} /></Field>
                <Field label={tr('Secteur', 'Sector', 'القطاع')}><input className="cab-input" value={f.secteur} maxLength={80} onChange={(e) => setF({ ...f, secteur: e.target.value })} /></Field>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr('Origine', 'Origin')}>
                <select className="cab-select" value={f.origine_type} onChange={(e) => setF({ ...f, origine_type: e.target.value as 'outbound' | 'inbound', origine_source: (e.target.value === 'outbound' ? SOURCES_OUTBOUND : SOURCES_INBOUND)[0] })}>
                  <option value="outbound">{tr('Outbound', 'Outbound', 'صادر')}</option><option value="inbound">{tr('Inbound', 'Inbound', 'وارد')}</option>
                </select>
              </Field>
              <Field label={tr('Source', 'Source')}>
                <select className="cab-select" value={f.origine_source} onChange={(e) => setF({ ...f, origine_source: e.target.value })}>
                  {(f.origine_type === 'outbound' ? SOURCES_OUTBOUND : SOURCES_INBOUND).map((s) => <option key={s} value={s}>{srcLabel(s, lang)}</option>)}
                </select>
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Btn onClick={() => setAdd(false)}>{tr('Annuler', 'Cancel')}</Btn>
              <Btn kind="primary" onClick={async () => { if (await addProspect({ ...f, budget_tnd: f.budget_tnd ? Number(f.budget_tnd) : undefined })) { setAdd(false); setF({ ...f, nom: '', offre_visee: '', secteur: '', budget_tnd: '' }) } }}>{tr('Enregistrer', 'Save')}</Btn>
            </div>
            <div className="text-[11.5px] t-muted">{fm(data.prospects.length)} {tr('prospects au total', 'prospects in total')}</div>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  )
}
