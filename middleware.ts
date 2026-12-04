import { NextResponse, type NextRequest } from 'next/server'

// Un seul projet Vercel, une seule base : deux adresses, une par interface.
//   HOTE_CABINET = adresse de l'interface Cabinet   (ex. pilobrain-cabinet.vercel.app)
//   HOTE_IMMO    = adresse de l'interface Real Estate (ex. pilobrain-immo.vercel.app)
// Sur l'adresse Cabinet, l'accueil ouvre /cabinet ; sur l'adresse Real Estate, il ouvre /immo.
// Si une variable manque, ce fichier ne change rien (comportement actuel conserve).
export function middleware(req: NextRequest) {
  const cabinet = (process.env.HOTE_CABINET ?? '').trim().toLowerCase()
  const immo = (process.env.HOTE_IMMO ?? '').trim().toLowerCase()
  if (!cabinet && !immo) return NextResponse.next()

  const host = (req.headers.get('host') ?? '').toLowerCase()
  const { pathname, search } = req.nextUrl
  const accueil = pathname === '/' || pathname === '/dashboard' || pathname === '/espaces'

  const espace = host === cabinet ? 'cabinet' : host === immo ? 'immo' : null
  if (!espace) return NextResponse.next()

  const autre = espace === 'cabinet' ? { prefixe: '/immo', hote: immo } : { prefixe: '/cabinet', hote: cabinet }
  const ici = espace === 'cabinet' ? '/cabinet' : '/immo'

  // Accueil de l'interface -> directement dans l'espace (sauf ?classic=1 : ancien tableau de bord)
  if (accueil && !(pathname === '/dashboard' && req.nextUrl.searchParams.has('classic'))) {
    const url = req.nextUrl.clone()
    url.pathname = ici
    return NextResponse.redirect(url)
  }

  // Lien vers l'autre interface -> on bascule sur son adresse
  if ((pathname === autre.prefixe || pathname.startsWith(autre.prefixe + '/')) && autre.hote) {
    return NextResponse.redirect(`https://${autre.hote}${pathname}${search}`)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/dashboard', '/espaces', '/cabinet/:path*', '/immo/:path*'],
}
