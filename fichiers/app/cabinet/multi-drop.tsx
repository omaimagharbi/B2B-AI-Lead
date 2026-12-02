'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

export type Opt = { value: string; label: string; icon?: ReactNode }

// Menu deroulant a choix multiples avec recherche (pays avec drapeau, postes...)
export default function MultiDrop({ options, selected, onToggle, placeholder, summary, disabled, search }: { options: Opt[]; selected: Set<string>; onToggle: (v: string) => void; placeholder: string; summary?: (n: number, sel: Opt[]) => ReactNode; disabled?: boolean; search: string }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  const sel = options.filter((o) => selected.has(o.value))
  const vus = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()))
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" disabled={disabled} onClick={() => setOpen(!open)} className="cab-select flex items-center gap-1.5 flex-wrap text-left" style={{ minHeight: 40 }}>
        {sel.length === 0 ? <span className="t-muted">{placeholder}</span> : summary ? summary(sel.length, sel) : <span>{sel.length}</span>}
        <span className="ms-auto t-muted">▾</span>
      </button>
      {open && (
        <div className="cab-card" style={{ position: 'absolute', zIndex: 30, insetInline: 0, top: 'calc(100% + 4px)', padding: 10, boxShadow: '0 10px 30px rgba(15,37,64,.2)' }}>
          <input className="cab-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={search} />
          <div style={{ maxHeight: 250, overflowY: 'auto', marginTop: 8 }}>
            {vus.map((o) => (
              <label key={o.value} className="flex items-center gap-2 px-1.5 py-1.5 rounded-lg text-[13px] cursor-pointer" style={{ background: selected.has(o.value) ? 'var(--soft)' : 'transparent' }}>
                <input type="checkbox" checked={selected.has(o.value)} onChange={() => onToggle(o.value)} />
                {o.icon}
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
