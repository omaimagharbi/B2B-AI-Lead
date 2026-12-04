'use client'

import Link from 'next/link'
import { useImmo } from '@/lib/immo-os/store'
import { isManager } from '@/lib/immo-os/permissions'

export type AdminTab = 'members' | 'chart' | 'log' | 'settings'

// Barre d'onglets "Equipe & Parametres" : meme rendu (puces) que l'espace Cabinet.
// Depuis la page Equipe, les onglets Membres / Organigramme / Journal changent sur place (onSelect) ;
// l'onglet Parametres ouvre la page Parametres, et inversement.
export default function AdminTabs({ active, onSelect }: { active: AdminTab; onSelect?: (k: 'members' | 'chart' | 'log') => void }) {
  const { t, me } = useImmo()
  const manager = isManager(me?.role)
  const tabs: { k: AdminTab; label: string }[] = [
    { k: 'members', label: t('team.tab.members') },
    { k: 'chart', label: t('team.tab.chart') },
    ...(manager ? [{ k: 'log' as AdminTab, label: t('team.tab.log') }] : []),
    { k: 'settings', label: t('ts.tab.settings') },
  ]
  return (
    <div className="flex flex-wrap gap-2 mb-4" role="tablist">
      {tabs.map((x) => {
        const cls = `imo-chip ${active === x.k ? 'on' : ''}`
        if (x.k === 'settings') return <Link key={x.k} href="/immo/settings" role="tab" aria-selected={active === x.k} className={cls}>{x.label}</Link>
        if (onSelect) return <button key={x.k} role="tab" aria-selected={active === x.k} onClick={() => onSelect(x.k as 'members' | 'chart' | 'log')} className={cls}>{x.label}</button>
        return <Link key={x.k} href={`/immo/team?tab=${x.k}`} role="tab" aria-selected={active === x.k} className={cls}>{x.label}</Link>
      })}
    </div>
  )
}
