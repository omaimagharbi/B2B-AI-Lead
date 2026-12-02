// Lot 10 (n°76 / O31) : portails immobiliers. Logique PURE. Aucune publication automatique ni scraping :
// la plateforme prepare une fiche d'export (CSV) et suit l'etat de publication de chaque bien sur chaque portail.
import type { Property } from './types'

export const PORTALS = ['property_finder', 'bayut', 'dubizzle', 'other'] as const
export type Portal = (typeof PORTALS)[number]
export const PORTAL_STATUSES = ['ready', 'published', 'removed'] as const
export type PortalStatus = (typeof PORTAL_STATUSES)[number]
export type PortalListing = { id: string; property_id: string; portal: Portal; status: PortalStatus; listing_ref?: string | null; listing_url?: string | null; published_at?: string | null; notes?: string | null; updated_by?: string | null }
export const PORTAL_LABEL: Record<Portal, string> = { property_finder: 'Property Finder', bayut: 'Bayut', dubizzle: 'Dubizzle', other: 'Other' }

const cell = (v: unknown) => { const s = String(v ?? '').replace(/\r?\n/g, ' '); return /[",;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
// Champs courants demandes par les portails (reference, objet, prix, surface, chambres, zone, description, photos, coordonnees)
export function portalCsv(props: Property[], siteUrl = ''): string {
  const head = ['reference', 'title', 'purpose', 'property_type', 'status', 'price_qar', 'size_m2', 'bedrooms', 'bathrooms', 'area', 'unit_no', 'tenure', 'usufruct_years', 'latitude', 'longitude', 'description', 'photo_urls', 'video_url', 'listing_page']
  const lines = [head.join(',')]
  for (const p of props) {
    const photos = [p.image_url, ...(p.photos ?? [])].filter((x, i, a): x is string => !!x && a.indexOf(x) === i)
    lines.push([p.id.slice(0, 8).toUpperCase(), p.title, p.listing === 'rent' ? 'rent' : 'sale', p.type, p.status, p.price, p.size_m2, p.beds, p.baths, p.area, p.unit_no, p.tenure, p.usufruct_years, p.lat, p.lng, p.description, photos.join(' | '), p.video_url, siteUrl ? `${siteUrl.replace(/\/+$/, '')}/p/${p.id}` : ''].map(cell).join(','))
  }
  return '\uFEFF' + lines.join('\n')
}
// Controles avant export : ce qu'un portail refuse en general (prix, surface, zone, photo)
export function portalIssues(p: Property): string[] {
  const out: string[] = []
  if (!(p.price > 0)) out.push('price')
  if (!(p.size_m2 > 0)) out.push('size')
  if (!p.area) out.push('area')
  if (!p.image_url && !(p.photos ?? []).length) out.push('photo')
  if (!p.description || p.description.trim().length < 30) out.push('description')
  return out
}
export const cleanPortal = (v: unknown): Portal | null => (PORTALS as readonly string[]).includes(String(v)) ? (v as Portal) : null
export const cleanPortalStatus = (v: unknown): PortalStatus | null => (PORTAL_STATUSES as readonly string[]).includes(String(v)) ? (v as PortalStatus) : null
