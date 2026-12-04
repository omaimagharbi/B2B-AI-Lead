'use client'

import { useCab } from '@/lib/cabinet-os/store'
import { Card, PageHead } from '@/lib/cabinet-os/ui'

// Page d'attente des sections pas encore migrees
export default function Soon({ fr, en, subFr, subEn, tab }: { fr: string; en: string; subFr: string; subEn: string; tab?: string }) {
  const { tr } = useCab()
  return (
    <>
      <PageHead title={tr(fr, en)} sub={tr(subFr, subEn)} />
      <Card>
        <div className="font-semibold mb-1">{tr('Section en cours de développement', 'Section under development')}</div>
        <div className="text-[13px] t-muted mb-4">
          {tr('Cette page arrive dans un prochain lot.', 'This page arrives in an upcoming batch.')}
        </div>
      </Card>
    </>
  )
}
