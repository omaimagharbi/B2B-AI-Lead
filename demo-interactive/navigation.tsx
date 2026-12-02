import { useEffect, useMemo, useState } from 'react'
// Remplace next/navigation dans la demo : l'adresse est lue dans le fragment d'URL (#/cabinet/prospects?id=...)
const lire = () => {
  const h = (typeof location !== 'undefined' ? location.hash : '').replace(/^#/, '') || '/cabinet'
  const [chemin, ...q] = h.split('?')
  return { chemin: chemin || '/cabinet', recherche: q.join('?') }
}
function useHash() {
  const [v, setV] = useState(lire())
  useEffect(() => { const f = () => setV(lire()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  return v
}
export const usePathname = () => useHash().chemin
export const useSearchParams = () => { const r = useHash().recherche; return useMemo(() => new URLSearchParams(r), [r]) }
export const useRouter = () => useMemo(() => ({
  push: (p: string) => { location.hash = '#' + p },
  replace: (p: string) => { location.hash = '#' + p },
  back: () => history.back(), refresh: () => {}, prefetch: () => {},
}), [])
