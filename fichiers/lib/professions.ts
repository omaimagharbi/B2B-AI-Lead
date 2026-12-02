// Professions ciblees en mode "Entreprise", selon le vertical
export const PROFESSIONS_PAR_VERTICAL: Record<string, string[]> = {
  'cabinet-formation': [
    'DRH',
    'Responsable Formation',
    'Directeur des Ressources Humaines',
    'Responsable RH',
    'Directeur Général',
    'PDG / CEO',
    'Directeur général adjoint',
    'Président',
    'Gérant',
    'Propriétaire / Fondateur',
    'Co-fondateur',
    'Directeur des opérations (COO)',
    'Directeur financier (CFO / DAF)',
    'Directeur technique (CTO)',
    'Directeur marketing (CMO)',
    'Directeur commercial',
    'Directeur des systèmes d\'information (DSI)',
    'Responsable développement RH',
    'Responsable recrutement',
    'Talent manager',
    'Responsable paie et administration RH',
    'Directeur de projets',
    'Chef de projet senior',
    'PMO Manager',
    'Responsable qualité',
    'Responsable innovation',
    'Directeur de la transformation digitale',
    'Directeur d\'usine / de site',
    'Responsable production',
    'Responsable logistique',
    'Responsable achats',
    'Responsable administratif et financier',
    'Responsable communication',
    'Directeur de département',
    'Chef d\'équipe / Manager',
    'Consultant indépendant',
    'Entrepreneur / Freelance',
    'Enseignant / Formateur',
  ],
  'startup-saas': [
    'CTO',
    'VP Engineering',
    'Lead Developer',
    'Directeur Technique',
    'Product Manager',
  ],
  'pme-services': [
    'Gérant',
    'Directeur Général',
    'Fondateur',
    'Responsable Administratif et Financier',
  ],
  'investisseur-incubateur': [
    'Fondateur',
    'Co-fondateur',
    'CEO de startup',
    'Directeur Général de startup',
  ],
  immobilier: [
    'Propriétaire vendeur',
    'Investisseur locatif',
    'Promoteur immobilier',
    'Syndic de copropriété',
    'Particulier acheteur',
  ],
}

// Profils cibles en mode "Particulier" (vertical Cabinet de Formation uniquement)
export const PROFILS_PARTICULIER = [
  'Personne en reconversion professionnelle',
  'Jeune diplômé en recherche d\'emploi',
  'Demandeur d\'emploi',
  'Cadre en évolution de carrière',
  'Entrepreneur individuel / Freelance',
  'Autre',
]

export function professionsDisponibles(verticalSlug: string, modeCiblage: string): string[] {
  if (modeCiblage === 'particulier') return PROFILS_PARTICULIER
  return PROFESSIONS_PAR_VERTICAL[verticalSlug] ?? []
}
