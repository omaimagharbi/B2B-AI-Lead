'use client'

import { useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Btn, Card, Empty, Field, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { SERVICE_TYPES, type ServiceType } from '@/lib/cabinet-os/types'
import { fm } from '@/lib/cabinet-os/helpers'

// Catalogue de services : formation, coaching, accompagnement, conseil, autre
export default function Page() {
  const { data, tr, addOffre, lang, hasOrigin, mode } = useCab()
  const [cat, setCat] = useState<'tous' | ServiceType>('tous')
  const [add, setAdd] = useState(false)
  const [f, setF] = useState({ nom: '', type_service: 'formation' as ServiceType, duree: '', prix: '', description: '', format: '' })
  const label = (v: ServiceType) => { const s = SERVICE_TYPES.find((x) => x.v === v)!; return lang === 'en' ? s.en : s.fr }
  return (
    <>
      <PageHead
        title="Catalogue"
        sub={tr('Formation, coaching, accompagnement, conseil : tous vos services, organisés par type. L’IA les propose en priorité dans les diagnostics et les propositions.', 'Training, coaching, support, consulting: all your services, organised by type. The AI proposes them first in diagnostics and proposals.')}
        right={<Btn kind="gold" onClick={() => setAdd(true)}>{tr('Ajouter un service', 'Add a service')}</Btn>}
      />
      {!hasOrigin && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('Le type de service n’est pas enregistré tant que la migration 84_cabinet_os.sql n’est pas exécutée : tout est classé en Formation.', 'Service type is not stored until migration 84_cabinet_os.sql is run: everything is listed as Training.')}</div>}
      <div className="flex flex-wrap gap-2 mb-4">
        <button className={`cab-chip ${cat === 'tous' ? 'on' : ''}`} onClick={() => setCat('tous')}>{tr('Tous', 'All')} · {data.offres.length}</button>
        {SERVICE_TYPES.map((s) => <button key={s.v} className={`cab-chip ${cat === s.v ? 'on' : ''}`} onClick={() => setCat(s.v)}>{label(s.v)} · {data.offres.filter((o) => o.type_service === s.v).length}</button>)}
      </div>
      {data.offres.length === 0 && <Card><Empty title={tr('Catalogue vide', 'Empty catalogue')} sub={tr('Ajoutez un service ou importez un PDF depuis le dashboard classique.', 'Add a service or import a PDF from the classic dashboard.')} /></Card>}
      {SERVICE_TYPES.filter((s) => cat === 'tous' || cat === s.v).map((s) => {
        const list = data.offres.filter((o) => o.type_service === s.v)
        if (!list.length) return null
        return (
          <div key={s.v} className="mb-6">
            <h2 className="text-[17px] font-bold mb-3">{label(s.v)}</h2>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(270px,1fr))' }}>
              {list.map((o) => (
                <Card key={o.id}>
                  <div className="cab-svc-cover" style={{ background: s.grad }}>{o.nom}</div>
                  <div className="text-[12.5px] t-muted mb-2">{o.description}</div>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {[o.duree, o.format, o.mode_delivrance].filter(Boolean).map((x) => <span key={x} className="cab-badge" style={{ background: 'var(--soft)', border: '1px solid var(--border)', color: 'var(--muted)' }}>{x}</span>)}
                  </div>
                  <div className="font-bold text-[16px]">{o.prix != null ? `${fm(o.prix)} ${o.devise ?? 'TND'}` : tr('Sur devis', 'On quote')}</div>
                </Card>
              ))}
            </div>
          </div>
        )
      })}
      {add && (
        <Modal title={tr('Ajouter un service', 'Add a service')} onClose={() => setAdd(false)}>
          <div className="grid gap-3">
            <Field label={tr('Type de service', 'Service type')}>
              <select className="cab-select" value={f.type_service} onChange={(e) => setF({ ...f, type_service: e.target.value as ServiceType })}>{SERVICE_TYPES.map((s) => <option key={s.v} value={s.v}>{label(s.v)}</option>)}</select>
            </Field>
            <Field label={tr('Nom du service', 'Service name')}><input className="cab-input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tr('Durée', 'Duration')}><input className="cab-input" value={f.duree} onChange={(e) => setF({ ...f, duree: e.target.value })} /></Field>
              <Field label={tr('Format', 'Format')}><input className="cab-input" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })} /></Field>
              <Field label={tr('Tarif (TND)', 'Price (TND)')}><input className="cab-input" type="number" value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></Field>
            </div>
            <Field label="Description"><textarea className="cab-textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Btn onClick={() => setAdd(false)}>{tr('Annuler', 'Cancel')}</Btn>
              <Btn kind="primary" onClick={async () => {
                if (!f.nom.trim()) return
                const ok = await addOffre({ nom: f.nom.trim(), description: f.description || null, prix: f.prix ? Number(f.prix) : null, devise: 'TND', duree: f.duree || null, public_cible: null, mode_facturation: null, thematique: null, format: f.format || null, mode_delivrance: null, usp: null, type_service: f.type_service })
                if (ok) { setAdd(false); setF({ ...f, nom: '', description: '' }) }
              }}>{tr('Enregistrer', 'Save')}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
