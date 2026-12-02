export type Lang = 'fr' | 'en' | 'ar'
export type ServiceType = 'formation' | 'coaching' | 'accompagnement' | 'conseil' | 'autre'
export type EvType = 'rdv' | 'appel' | 'rapport' | 'session' | 'publication' | 'evenement' | 'appel_offre' | 'autre'

export type Prospect = {
  id: string
  nom: string
  entreprise_ou_objectif: string | null
  poste_ou_budget: string | null
  telephone: string | null
  email: string | null
  country: string | null
  statut: string
  etape_pipeline: string
  segment_categorie?: string | null
  segment_urgence?: string | null
  score_chaleur?: number | null
  nb_relances?: number | null
  derniere_relance_at?: string | null
  created_at?: string
  assigne_a?: string | null
  signal_ia?: string | null
  dernier_canal_contact?: string | null
  linkedin_url?: string | null
  source_scraping?: string | null
  origine_type?: 'outbound' | 'inbound' | null
  origine_source?: string | null
}

export type Offre = {
  id: string
  nom: string
  description: string | null
  prix: number | null
  devise: string | null
  duree: string | null
  public_cible: string | null
  mode_facturation: string | null
  thematique: string | null
  format: string | null
  mode_delivrance: string | null
  usp: string | null
  type_service: ServiceType
}

export type Evt = {
  id: string
  titre: string
  description: string | null
  date_evenement: string
  type: EvType
  lien: string | null
  heure_debut: string | null
  duree_minutes: number | null
  lieu: string | null
  target_id?: string | null
}

export type Msg = {
  id: string
  target_id: string | null
  canal: string | null
  contenu: string | null
  expediteur: string | null
  lu: boolean
  created_at: string
  targets?: { nom: string } | { nom: string }[] | null
}

export type Diag = {
  id: string
  target_id: string | null
  token_acces: string
  phrase_brute_prospect: string | null
  json_ia_brouillon: any
  recommandations_json: any
  lien_ouvert_at: string | null
  commentaire_expert: string | null
  statut_validation: 'brouillon_ia' | 'en_attente_validation' | 'valide_par_expert' | 'rejete' | string
  created_at: string
  targets?: { nom: string } | { nom: string }[] | null
}

export type Session = {
  id: string
  offre_id: string | null
  titre: string
  type_service: ServiceType
  date_session: string
  heure_debut: string | null
  duree_minutes: number | null
  lieu: string | null
  places: number
  inscrits: number
  statut: 'programmee' | 'terminee' | 'annulee'
  satisfaction: number | null
  chiffre_affaires: number | null
  resultat: string | null
}

export type Canal = 'whatsapp' | 'email' | 'linkedin' | 'facebook' | 'sms'
export const CANAUX: { v: Canal; l: string; color: string; auto: boolean }[] = [
  { v: 'whatsapp', l: 'WhatsApp', color: '#22C55E', auto: true },
  { v: 'email', l: 'E-mail', color: '#2563EB', auto: true },
  { v: 'linkedin', l: 'LinkedIn', color: '#0A66C2', auto: false },
  { v: 'facebook', l: 'Facebook Messenger', color: '#A334FA', auto: false },
  { v: 'sms', l: 'SMS / Téléphone', color: '#F59E0B', auto: false },
]
// Message normalise de la boite unifiee : messages_recus (entrants e-mail / WhatsApp) + conversation_messages (sortants et saisies manuelles)
export type ConvMsg = {
  key: string
  source: 'recu' | 'conv'
  id: string
  target_id: string | null
  canal: Canal
  direction: 'entrant' | 'sortant'
  contenu: string
  lu: boolean
  created_at: string
  expediteur?: string | null
  manuel?: boolean
}
export type CanalStat = { recus: number; nonLus: number }

export type Note = { id: string; target_id: string; contenu: string; created_at: string }

export type Data = {
  prospects: Prospect[]
  offres: Offre[]
  events: Evt[]
  messages: Msg[]
  notes: Record<string, Note[]>
  diagnostics: Diag[]
  sessions: Session[]
  sessionsOk: boolean // false tant que la migration 85 n'est pas executee
  inbox: ConvMsg[]
  stats: Record<Canal, CanalStat>
  inboxOk: boolean // false tant que la migration 86 n'est pas executee
  diagEnAttente: number
  diagValides: number
}

export const EMPTY_DATA: Data = { prospects: [], offres: [], events: [], messages: [], notes: {}, diagnostics: [], sessions: [], sessionsOk: true, inbox: [], stats: { whatsapp: { recus: 0, nonLus: 0 }, email: { recus: 0, nonLus: 0 }, linkedin: { recus: 0, nonLus: 0 }, facebook: { recus: 0, nonLus: 0 }, sms: { recus: 0, nonLus: 0 } }, inboxOk: true, diagEnAttente: 0, diagValides: 0 }

export const SERVICE_TYPES: { v: ServiceType; fr: string; en: string; color: string; grad: string }[] = [
  { v: 'formation', fr: 'Formation', en: 'Training', color: '#1F6F78', grad: 'linear-gradient(135deg,#1F6F78,#0B2447)' },
  { v: 'coaching', fr: 'Coaching', en: 'Coaching', color: '#0891B2', grad: 'linear-gradient(135deg,#0891B2,#1F6F78)' },
  { v: 'accompagnement', fr: 'Accompagnement', en: 'Support', color: '#C9A24B', grad: 'linear-gradient(135deg,#C9A24B,#8A6A1F)' },
  { v: 'conseil', fr: 'Conseil / Consulting', en: 'Consulting', color: '#7C3AED', grad: 'linear-gradient(135deg,#7C3AED,#0B2447)' },
  { v: 'autre', fr: 'Autre', en: 'Other', color: '#64748B', grad: 'linear-gradient(135deg,#64748B,#0B2447)' },
]

export const EV_TYPES: { v: EvType; fr: string; en: string; color: string }[] = [
  { v: 'rdv', fr: 'Rendez-vous', en: 'Meeting', color: '#16A34A' },
  { v: 'appel', fr: 'Appel', en: 'Call', color: '#0891B2' },
  { v: 'rapport', fr: 'Réunion rapport', en: 'Report meeting', color: '#C9A24B' },
  { v: 'session', fr: 'Session', en: 'Session', color: '#2563EB' },
  { v: 'publication', fr: 'Publication', en: 'Post', color: '#7C3AED' },
  { v: 'evenement', fr: 'Événement', en: 'Event', color: '#64748B' },
  { v: 'appel_offre', fr: 'Appel d’offres', en: 'Tender', color: '#EA580C' },
  { v: 'autre', fr: 'Autre', en: 'Other', color: '#94A3B8' },
]
