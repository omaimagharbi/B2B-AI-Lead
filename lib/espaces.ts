// Espaces (produits) auxquels un client a acces : PiloBrain Cabinet et PiloBrain Real Estate.
// verticals_autorises = liste des secteurs actives pour le client ; vide = uniquement son secteur principal.
export function espacesDuClient(autorises: string[] | null | undefined, verticalSlug?: string | null) {
  const liste = autorises && autorises.length > 0 ? autorises : verticalSlug ? [verticalSlug] : []
  return { cabinet: liste.includes('cabinet-formation'), immo: liste.includes('immobilier') }
}
