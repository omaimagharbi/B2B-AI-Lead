'use client'

import Link from 'next/link'
import { useCab } from '@/lib/cabinet-os/store'
import { Card, PageHead } from '@/lib/cabinet-os/ui'

// Page d'attente des sections pas encore migrees : renvoie vers l'outil equivalent du dashboard classique
export default function Soon({ fr, en, subFr, subEn, tab }: { fr: string; en: string; subFr: string; subEn: string; tab?: string }) {
  const { tr } = useCab()
  return (
    <>
      <PageHead title={tr(fr, en)} sub={tr(subFr, subEn)} />
      <Card>
        <div className="font-semibold mb-1">{tr('Section en cours de développement', 'Section under development')}</div>
        <div className="text-[13px] t-muted mb-4">
          {tr('Cette page arrive dans un prochain lot. En attendant, la fonction existe dans le dashboard classique : rien n’est perdu.', 'This page arrives in an upcoming batch. Meanwhile the feature exists in the classic dashboard: nothing is lost.')}
        </div>
        <Link href={tab ? `/dashboard?tab=${tab}` : '/dashboard'} className="cab-btn cab-btn-gold">{tr('Ouvrir dans le dashboard classique', 'Open in the classic dashboard')}</Link>
      </Card>
    </>
  )
}
