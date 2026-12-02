'use client'

import { useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { descriptionEtape } from '@/lib/vocabulaire'
import { Hot, PageHead } from '@/lib/cabinet-os/ui'
import Fiche from '../fiche'

// Pipeline : glisser-deposer entre colonnes (deplacement manuel) + clic pour ouvrir la fiche complete
export default function Page() {
  const { data, etapes, moveStage, tr, lang } = useCab()
  const [open, setOpen] = useState<string | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const known = new Set(etapes.map((e) => e.etape))
  return (
    <>
      <PageHead title={tr('Pipeline', 'Pipeline', 'مسار المبيعات')} sub={tr('Cliquez sur un prospect pour ouvrir sa fiche. Glissez-déposez une carte pour la déplacer d’une étape à l’autre.', 'Click a prospect to open their file. Drag and drop a card to move it between stages.')} />
      <div className="flex gap-3 overflow-x-auto pb-3 cab-scroll">
        {etapes.map((col) => {
          // Les prospects a l'etape "nouveau" (ou inconnue) sont affiches dans la 1re colonne pour ne jamais disparaitre
          const cards = data.prospects.filter((p) => p.etape_pipeline === col.etape || (col === etapes[0] && !known.has(p.etape_pipeline)))
          return (
            <div
              key={col.etape}
              className={`cab-kcol ${over === col.etape ? 'drag-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(col.etape) }}
              onDragLeave={() => setOver((o) => (o === col.etape ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); if (drag) moveStage(drag, col.etape); setDrag(null) }}
            >
              <div className="flex items-center justify-between mb-2 text-[13px] font-semibold gap-1">
                <span title={descriptionEtape(col.etape, lang)}>{col.label} ⓘ</span>
                <span className="t-muted font-medium">{cards.length}</span>
              </div>
              {cards.map((p) => (
                <div key={p.id} draggable className={`cab-kcard ${drag === p.id ? 'dragging' : ''}`} onDragStart={() => setDrag(p.id)} onDragEnd={() => { setDrag(null); setOver(null) }} onClick={() => setOpen(p.id)}>
                  <div className="font-semibold text-[13px]">{p.nom}</div>
                  <div className="t-muted">{p.entreprise_ou_objectif ?? ''}</div>
                  {p.poste_ou_budget && <div className="t-muted">{p.poste_ou_budget}</div>}
                  <div className="mt-1.5"><Hot p={p} /></div>
                </div>
              ))}
              {cards.length === 0 && <div className="text-[12px] t-muted">{tr('Déposez une carte ici', 'Drop a card here')}</div>}
            </div>
          )
        })}
      </div>
      {open && <Fiche id={open} onClose={() => setOpen(null)} />}
    </>
  )
}
