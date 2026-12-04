'use client'

import { useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Btn, Card, Empty, Field, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { SERVICE_TYPES, type Offre, type ServiceType } from '@/lib/cabinet-os/types'
import { fm, lib } from '@/lib/cabinet-os/helpers'
import { UNITES_TARIF, cleUnite, tauxOccupation, uniteTarif } from '@/lib/cabinet-os/metrics'

// Catalogue de services : formation, coaching, accompagnement, conseil, autre.
// Chaque fiche : visuel, description, duree et format, taux d'occupation (calcule sur les sessions), prix avec son unite, modification.
const vide = { nom: '', type_service: 'formation' as ServiceType, duree: '', format: '', prix: '', unite: '', description: '' }

export default function Page() {
  const { data, tr, addOffre, updateOffre, lang, hasOrigin, mode } = useCab()
  const [cat, setCat] = useState<'tous' | ServiceType>('tous')
  const [modal, setModal] = useState<{ id: string | null } | null>(null)
  const [f, setF] = useState(vide)
  const [busy, setBusy] = useState(false)
  const label = (v: ServiceType) => lib(SERVICE_TYPES.find((x) => x.v === v)!, lang)

  const ouvrir = (o?: Offre) => {
    setF(o ? { nom: o.nom, type_service: o.type_service, duree: o.duree ?? '', format: o.format ?? '', prix: o.prix != null ? String(o.prix) : '', unite: cleUnite(o.mode_facturation), description: o.description ?? '' } : vide)
    setModal({ id: o?.id ?? null })
  }
  const enregistrer = async () => {
    if (!f.nom.trim() || !modal) return
    const champs = { nom: f.nom.trim(), description: f.description.trim() || null, prix: f.prix ? Number(f.prix) : null, duree: f.duree.trim() || null, format: f.format.trim() || null, mode_facturation: f.unite || null, type_service: f.type_service }
    setBusy(true)
    const ok = modal.id ? await updateOffre(modal.id, champs) : await addOffre({ ...champs, devise: 'TND', public_cible: null, thematique: null, mode_delivrance: null, usp: null })
    setBusy(false)
    if (ok) setModal(null)
  }

  return (
    <>
      <PageHead
        title={tr('Catalogue', 'Catalogue', 'الكتالوج')}
        sub={tr('Formation, coaching, accompagnement, conseil : tous vos services, organisés par type. L’IA les propose en priorité dans les diagnostics et les propositions.', 'Training, coaching, support, consulting: all your services, organized by type. The AI proposes them first in diagnostics and proposals.')}
        right={<Btn kind="gold" onClick={() => ouvrir()}>{tr('Ajouter un service', 'Add a service')}</Btn>}
      />
      {!hasOrigin && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('Le type de service n’est pas enregistré tant que la migration 84_cabinet_os.sql n’est pas exécutée : tout est classé en Formation.', 'Service type is not stored until migration 84_cabinet_os.sql is run: everything is classified as Training.')}</div>}
      <div className="flex flex-wrap gap-2 mb-4">
        <button className={`cab-chip ${cat === 'tous' ? 'on' : ''}`} onClick={() => setCat('tous')}>{tr('Tous', 'All')} · {data.offres.length}</button>
        {SERVICE_TYPES.map((s) => <button key={s.v} className={`cab-chip ${cat === s.v ? 'on' : ''}`} onClick={() => setCat(s.v)}>{label(s.v)} · {data.offres.filter((o) => o.type_service === s.v).length}</button>)}
      </div>
      {data.offres.length === 0 && <Card><Empty title={tr('Catalogue vide', 'Empty catalogue')} sub={tr('Ajoutez un service ou importez un PDF avec le bouton « Ajouter un service ».', 'Add a service or import a PDF with the “Add a service” button.')} /></Card>}
      {cat !== 'tous' && data.offres.filter((o) => o.type_service === cat).length === 0 && data.offres.length > 0 && (
        <Card><Empty title={tr('Aucun service de ce type', 'No service of this type', 'لا توجد خدمة من هذا النوع')} sub={tr('Ajoutez-en un avec le bouton « Ajouter un service ».', 'Add one with the “Add a service” button.', 'أضيفوا واحدة بزر «إضافة خدمة».')} /></Card>
      )}
      {SERVICE_TYPES.filter((s) => cat === 'tous' || cat === s.v).map((s) => {
        const list = data.offres.filter((o) => o.type_service === s.v)
        if (!list.length) return null
        return (
          <div key={s.v} className="mb-6">
            <h2 className="text-[17px] font-bold mb-3">{s.v === 'autre' ? '✨ ' : ''}{label(s.v)}</h2>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(270px,1fr))' }}>
              {list.map((o) => {
                const taux = tauxOccupation(o, data.sessions)
                return (
                  <Card key={o.id}>
                    <div className="cab-svc-cover" style={{ background: s.grad }}>{o.nom}</div>
                    <div className="text-[12.5px] t-muted mb-2">{o.description}</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {[o.duree, o.format].filter(Boolean).map((x) => <span key={x} className="cab-badge" style={{ background: 'var(--soft)', border: '1px solid var(--border)', color: 'var(--muted)' }}>{x}</span>)}
                    </div>
                    <div className="mb-3">
                      <div className="flex justify-between text-[12.5px] mb-1"><span>{s.v === 'formation' ? tr('Remplissage des sessions', 'Session fill rate', 'امتلاء الجلسات') : tr('Taux d’occupation', 'Occupancy rate', 'نسبة الإشغال')}</span><b>{taux != null ? `${taux} %` : '—'}</b></div>
                      <div className="cab-bar"><i style={{ width: `${taux ?? 0}%`, background: 'var(--teal, #1F6F78)' }} /></div>
                      {taux == null && <div className="text-[11px] t-muted mt-1">{tr('Aucune session enregistrée pour ce service.', 'No session recorded for this service.', 'لا توجد جلسة مسجَّلة لهذه الخدمة.')}</div>}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-[16px]">{o.prix != null ? `${fm(o.prix)} ${o.devise ?? 'TND'}${uniteTarif(o.mode_facturation, lang)}` : tr('Sur devis', 'On quote')}</div>
                      <Btn onClick={() => ouvrir(o)}>{tr('Modifier', 'Edit', 'تعديل')}</Btn>
                    </div>
                  </Card>
                )
              })}
            </div>
          </div>
        )
      })}
      {modal && (
        <Modal title={modal.id ? tr('Modifier le service', 'Edit the service', 'تعديل الخدمة') : tr('Ajouter un service', 'Add a service')} onClose={() => setModal(null)}>
          <div className="grid gap-3">
            <Field label={tr('Type de service', 'Service type')}>
              <select className="cab-select" value={f.type_service} onChange={(e) => setF({ ...f, type_service: e.target.value as ServiceType })}>{SERVICE_TYPES.map((s) => <option key={s.v} value={s.v}>{label(s.v)}</option>)}</select>
            </Field>
            <Field label={tr('Nom du service', 'Service name')}><input className="cab-input" value={f.nom} maxLength={120} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr('Durée', 'Duration')}><input className="cab-input" value={f.duree} maxLength={60} onChange={(e) => setF({ ...f, duree: e.target.value })} placeholder={tr('Ex : 35 h, 5 jours, Mensuel', 'E.g. 35 h, 5 days, Monthly', 'مثال: 35 ساعة، 5 أيام، شهري')} /></Field>
              <Field label={tr('Format', 'Format')}><input className="cab-input" value={f.format} maxLength={60} onChange={(e) => setF({ ...f, format: e.target.value })} placeholder={tr('Ex : Hybride, En ligne, Sur site', 'E.g. Hybrid, Online, On site', 'مثال: مختلط، عن بعد، في الموقع')} /></Field>
              <Field label={tr('Tarif (TND)', 'Price (TND)')}><input className="cab-input" type="number" min="0" value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></Field>
              <Field label={tr('Unité du tarif', 'Price unit', 'وحدة السعر')}>
                <select className="cab-select" value={f.unite} onChange={(e) => setF({ ...f, unite: e.target.value })}>{UNITES_TARIF.map((u) => <option key={u.v} value={u.v}>{lib(u, lang)}</option>)}</select>
              </Field>
            </div>
            <Field label="Description"><textarea className="cab-textarea" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Btn onClick={() => setModal(null)}>{tr('Annuler', 'Cancel')}</Btn>
              <Btn kind="primary" disabled={busy || !f.nom.trim()} onClick={enregistrer}>{tr('Enregistrer', 'Save')}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
