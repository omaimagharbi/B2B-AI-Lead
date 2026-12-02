import type { DiagReponses } from './helpers'

// Rapport structure de diagnostic (modeles "Plan strategique d'accompagnement" et "Plan global formation + coaching")
export type Rapport = {
  template: 'acc' | 'dual'
  urgence: number
  axe: string
  analyse: string
  risque90: string
  piliers: { nom: string; description: string }[]
  format: string
  pourquoi: string
  risqueEquipe: string
  risqueDirigeant: string
  optionFormation: string
  optionCoaching: string
  recommandation: string
}

export const urgenceScore = (u: string) => (/urgent/i.test(u) ? 85 : /mod/i.test(u) ? 60 : u ? 35 : 0)
export const AXES: Record<string, string> = {
  'Performance & Efficacité': 'Performance & Efficacité Opérationnelle',
  'Organisation & Temps': 'Organisation & Gestion du Temps d’Équipe',
  'Management & Cohésion': 'Management & Cohésion d’Équipe',
  'Outils & Digitalisation': 'Outils & Digitalisation des Processus',
}
export function axeFromDefi(d: string): string {
  const base = d.split('|')[0].trim()
  const autre = d.includes('Autre :') ? d.split('Autre :')[1].trim() : ''
  return AXES[base] ?? (autre || base || '—')
}

export const PILIERS_ACC = [
  { nom: 'Pilier 1 : Réalignement des Postures (Le Savoir)', description: 'Identifier les voleurs de temps et réapprendre à filtrer les urgences des tâches de fond de manière collaborative.' },
  { nom: 'Pilier 2 : Méthodologie & Rituels (Le Savoir-Faire)', description: 'Mettre en place des livrables de suivi visuels (tableaux Kanban) et instaurer des réunions d’équipe agiles de 10 minutes maximum par jour.' },
  { nom: 'Pilier 3 : Ancrage Performance (L’Accompagnement)', description: 'Mettre en place un suivi individuel pour garantir que les processus de gestion du temps s’adaptent à la réalité du terrain.' },
]
export const PILIERS_DUAL = [
  { nom: 'Pilier 1 (Alignement initial)', description: 'Apports méthodologiques pour les équipes (Formation) ET Clarté sur la vision long terme & Alignement des prix (Coaching).' },
  { nom: 'Pilier 2 (Mise en mouvement)', description: 'Ateliers de pratique sur le terrain (Formation) ET Plan d’exécution commercial immédiat (Coaching).' },
  { nom: 'Pilier 3 (Pérennisation)', description: 'Évaluation continue des livrables (Formation) ET Sessions d’imputabilité (Accountability) pour briser la solitude du dirigeant (Coaching).' },
]

export function defaultRapport(r: DiagReponses, synthese: string, serviceRecommande: string): Rapport {
  const dual = r.besoins.includes('Formation') && r.besoins.includes('Coaching')
  return {
    template: dual ? 'dual' : 'acc',
    urgence: urgenceScore(r.urgence),
    axe: axeFromDefi(r.defiMajeur),
    analyse: `D’après les indicateurs récoltés, la tension identifiée n’est pas un problème isolé de volonté collective. ${r.defi || synthese}`.trim(),
    risque90: 'Si cette surcharge persiste au cours de ce trimestre, le risque d’épuisement professionnel, combiné à une baisse de qualité des livrables clients, présente un impact organisationnel lourd évalué à +25 % d’inefficacité globale.',
    piliers: (dual ? PILIERS_DUAL : PILIERS_ACC).map((p) => ({ ...p })),
    format: serviceRecommande || 'Accompagnement Sur-Mesure (Format Hybride)',
    pourquoi: 'Votre situation nécessite des changements structurels de comportements au sein des équipes. Une formation catalogue standard et uniquement théorique n’offrirait pas l’ancrage requis. L’accompagnement sur-mesure combine sessions collectives de formation et coaching opérationnel de vos managers pour un résultat immédiat.',
    risqueEquipe: 'Surcharge opérationnelle, déperdition du savoir-faire technique et perte d’efficacité sur les outils de production. L’impact se traduit par une baisse directe de la qualité des livrables.',
    risqueDirigeant: 'Solitude décisionnelle, perte de lucidité sur la trajectoire de rentabilité et blocage psychologique face à la délégation. Le dirigeant devient lui-même le goulot d’étranglement de son business.',
    optionFormation: 'Formation-Action sur-mesure. Idéal si : vous devez uniformiser les compétences de 3 salariés ou plus sur un processus standardisé.',
    optionCoaching: 'Mentoring Individuel (1-to-1). Idéal si : le problème vient d’une prise de décision du chef d’entreprise ou d’une refonte complète du modèle économique.',
    recommandation: '',
  }
}

export const titreRapport = (t: Rapport['template']) => (t === 'acc' ? 'Plan Stratégique d’Accompagnement' : 'Plan Global d’Accompagnement & Performance')

// Informations manquantes pour une proposition precise
export function manquants(r: DiagReponses, budgetConnu: boolean): string[] {
  const m: string[] = []
  if (!r.dejaEssaye || /rien de particulier/i.test(r.dejaEssaye)) m.push('Solutions déjà essayées')
  if (r.besoins.length === 0) m.push('Type d’accompagnement souhaité (formation, coaching, accompagnement…)')
  if (!/\d/.test(r.defi)) m.push('Nombre de personnes ou d’équipes concernées')
  if (!/urgent/i.test(r.urgence)) m.push('Date de démarrage souhaitée')
  if (!budgetConnu) m.push('Budget envisagé')
  if (r.defi.length < 60) m.push('Détails sur la situation actuelle')
  return m
}

// Rapport riche -> structure historique attendue par /api/diagnostic/validate, /rapport et /packs (rien ne casse)
export function versLegacy(r: Rapport, methodologie: string) {
  const synthese =
    r.template === 'acc'
      ? `${r.analyse}\n\nRisque financier et humain à 90 jours : ${r.risque90}`
      : `${r.analyse}\n\nPerspective équipe & formation : ${r.risqueEquipe}\n\nPerspective dirigeant & coaching : ${r.risqueDirigeant}`
  return { titre: titreRapport(r.template), synthese, methodologie, etapes: r.piliers }
}
