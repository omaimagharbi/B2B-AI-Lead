import { NextResponse, type NextRequest } from 'next/server'
import { publicSpaceEnv, routeDecision } from '@/lib/space'

// Un lien par interface : voir lib/space.ts. Les fichiers (images, icones...), les API et les fichiers internes ne sont pas concernes.
export function middleware(req: NextRequest) {
  const d = routeDecision({ host: req.headers.get('host'), pathname: req.nextUrl.pathname, search: req.nextUrl.search }, publicSpaceEnv())
  if (d.type === 'rewrite') {
    const url = req.nextUrl.clone()
    url.pathname = d.pathname
    return NextResponse.rewrite(url)
  }
  if (d.type === 'redirect') return NextResponse.redirect(d.url, 307)
  return NextResponse.next()
}

export const config = { matcher: ['/((?!api/|_next/|.*\\..*).*)'] }
