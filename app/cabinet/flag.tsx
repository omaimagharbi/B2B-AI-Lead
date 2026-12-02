'use client'

import { FLAGS } from '@/lib/cabinet-os/flags'

const cache: Record<string, string> = {}
// Drapeau en image SVG integree (les emoji drapeaux s'affichent en lettres sous Windows)
export default function Flag({ code }: { code: string }) {
  const svg = FLAGS[code]
  if (!svg) return <span style={{ width: 20 }} />
  cache[code] ||= `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={cache[code]} alt="" width={20} height={14} style={{ width: 20, height: 14, borderRadius: 2, objectFit: 'cover', boxShadow: '0 0 0 1px rgba(0,0,0,.12)', flex: 'none' }} />
}
