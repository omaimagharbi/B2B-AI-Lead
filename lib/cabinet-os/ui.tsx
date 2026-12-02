'use client'

import { useEffect, type ReactNode, type CSSProperties } from 'react'
import { X } from 'lucide-react'
import { chaleur, chaleurColor, hue, initials } from './helpers'
import type { Prospect } from './types'

export function Card({ children, className = '', style, pad = true }: { children: ReactNode; className?: string; style?: CSSProperties; pad?: boolean }) {
  return <div className={`cab-card ${pad ? 'cab-card-pad' : ''} ${className}`} style={style}>{children}</div>
}
export function CardTitle({ title, right, icon, color = '#2563EB' }: { title: string; right?: ReactNode; icon?: ReactNode; color?: string }) {
  return (
    <div className="flex items-center justify-between mb-3 gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: color, color: '#fff' }}>{icon}</div>}
        <div className="font-semibold text-[15px]" style={{ color: 'var(--text)' }}>{title}</div>
      </div>
      {right}
    </div>
  )
}
export function Btn({ children, kind = 'default', ...p }: { kind?: 'default' | 'primary' | 'gold' | 'danger' } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const k = kind === 'primary' ? 'cab-btn-primary' : kind === 'gold' ? 'cab-btn-gold' : kind === 'danger' ? 'cab-btn-danger' : ''
  return <button {...p} className={`cab-btn ${k} ${p.className ?? ''}`}>{children}</button>
}
export function Badge({ children, color = '#2563EB' }: { children: ReactNode; color?: string }) {
  return <span className="cab-badge" style={{ background: `${color}22`, color }}>{children}</span>
}
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: `hsl(${hue(name)} 55% 42%)`, color: '#fff', fontSize: size * 0.38, fontWeight: 700, flex: 'none' }} className="flex items-center justify-center">
      {initials(name)}
    </div>
  )
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="cab-label">{label}</label>
      {children}
    </div>
  )
}
export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div>
        <h1 className="text-[24px] font-bold leading-tight">{title}</h1>
        {sub && <div className="text-[13px] t-muted">{sub}</div>}
      </div>
      {right}
    </div>
  )
}
export function Kpi({ icon, color, label, value, sub }: { icon: ReactNode; color: string; label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: color, color: '#fff' }}>{icon}</div>
        <div className="min-w-0">
          <div className="text-[12.5px] t-muted">{label}</div>
          <div className="text-[24px] font-bold leading-tight">{value}</div>
          {sub && <div className="text-[12px] t-muted">{sub}</div>}
        </div>
      </div>
    </Card>
  )
}
// Evolution « ↑ 14 % vs mois dernier » (vert si hausse, rouge si baisse)
export function Trend({ pct, label }: { pct: number; label: string }) {
  return <span className="text-[12px] font-semibold" style={{ color: pct >= 0 ? '#16A34A' : '#DC2626' }}>{pct >= 0 ? '↑' : '↓'} {Math.abs(pct)} % {label}</span>
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="cab-modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cab-card w-full" style={{ maxWidth: wide ? 820 : 560, background: 'var(--card)' }}>
        <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="font-bold text-[16px]">{title}</div>
          <button onClick={onClose} aria-label="Fermer" className="t-muted"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
export function Empty({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-10">
      <div className="font-semibold">{title}</div>
      {sub && <div className="text-[13px] t-muted mt-1">{sub}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
// Pastille "client chaud" : 🔥 x/100 (vert >= 70, orange >= 40, rouge en dessous), memes seuils que le dashboard actuel
export function Hot({ p }: { p: Prospect }) {
  const s = chaleur(p)
  const [bg, fg] = chaleurColor(s)
  return <span className="cab-hot" style={{ background: bg, color: fg }}>🔥 {s}/100</span>
}
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="22" stroke="#E3C275" strokeWidth="3" strokeDasharray="100 38" strokeLinecap="round" />
      <circle cx="24" cy="24" r="14" stroke="#2DA6AE" strokeWidth="3" strokeDasharray="62 26" strokeLinecap="round" />
      <circle cx="24" cy="24" r="6" fill="#fff" />
    </svg>
  )
}
