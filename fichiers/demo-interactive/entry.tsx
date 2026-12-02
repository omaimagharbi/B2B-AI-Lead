import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Shell from '@/app/cabinet/shell'
import Dashboard from '@/app/cabinet/page'
import Ciblage from '@/app/cabinet/ciblage/page'
import Prospects from '@/app/cabinet/prospects/page'
import Pipeline from '@/app/cabinet/pipeline/page'
import Diagnostic from '@/app/cabinet/diagnostic/page'
import Validation from '@/app/cabinet/validation/page'
import Catalogue from '@/app/cabinet/catalogue/page'
import Sessions from '@/app/cabinet/sessions/page'
import Calendrier from '@/app/cabinet/calendrier/page'
import Clients from '@/app/cabinet/clients/page'
import Inbox from '@/app/cabinet/inbox/page'
import Assistant from '@/app/cabinet/assistant/page'
import Marketing from '@/app/cabinet/marketing/page'
import Rapports from '@/app/cabinet/rapports/page'
import Equipe from '@/app/cabinet/equipe/page'

const ROUTES: Record<string, React.ComponentType> = {
  '/cabinet': Dashboard, '/cabinet/ciblage': Ciblage, '/cabinet/prospects': Prospects, '/cabinet/pipeline': Pipeline, '/cabinet/diagnostic': Diagnostic,
  '/cabinet/validation': Validation, '/cabinet/catalogue': Catalogue, '/cabinet/sessions': Sessions, '/cabinet/calendrier': Calendrier, '/cabinet/clients': Clients,
  '/cabinet/inbox': Inbox, '/cabinet/assistant': Assistant, '/cabinet/marketing': Marketing, '/cabinet/rapports': Rapports, '/cabinet/equipe': Equipe,
}
const chemin = () => (location.hash.replace(/^#/, '').split('?')[0] || '/cabinet').replace(/\/$/, '') || '/cabinet'
function App() {
  const [p, setP] = useState(chemin())
  useEffect(() => { const f = () => { setP(chemin()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const Page = ROUTES[p] ?? Dashboard
  return <Shell><Page /></Shell>
}
createRoot(document.getElementById('root')!).render(<App />)
