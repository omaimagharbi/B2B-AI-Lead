import { EMPTY_DATA, type Canal, type ConvMsg, type Data, type Diag, type Offre, type Prospect, type Evt, type Msg, type ServiceType, type Session, type Apprenant, type Signal } from './types'

const day = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()

// Donnees d'exemple (mode demo local, jamais envoyees a la base)
export function makeDemo(): Data {
  const p = (id: string, nom: string, ent: string, poste: string, etape: string, score: number, src: string, type: 'outbound' | 'inbound', canal: string, signal: string): Prospect => ({
    id, nom, entreprise_ou_objectif: ent, poste_ou_budget: poste, telephone: '+216 22 123 456', email: null, country: 'TN', statut: etape === 'nouveau' ? 'nouveau' : 'contacte',
    etape_pipeline: etape, score_chaleur: score, nb_relances: 1, created_at: ago(24 * 6), signal_ia: signal, dernier_canal_contact: canal, origine_type: type, origine_source: src,
  })
  const prospects: Prospect[] = [
    p('d1', 'Sonia Ben Amor', 'Groupe Délice', 'DRH', 'qualifie', 78, 'linkedin', 'outbound', 'whatsapp', 'A demandé le programme détaillé du PMP® : forte intention.'),
    p('d2', 'Walid Ayari', 'Carthage Énergie', 'Resp. RH', 'negociation', 86, 'webinaire', 'inbound', 'email', 'Budget validé, dates à confirmer.'),
    p('d3', 'Mehdi Jlassi', 'Sfax Industries', 'Directeur général', 'proposition', 70, 'import', 'outbound', 'email', 'Proposition envoyée : relancer sous 48 h.'),
    p('d4', 'Hatem Zouari', 'Medina Logistics', 'DRH', 'gagne', 100, 'recommandation', 'inbound', 'whatsapp', 'Contrat signé.'),
    p('d5', 'Yasmine Khelifi', 'Reconversion professionnelle', 'Budget 2 900 TND', 'discussion_engagee', 52, 'cv', 'inbound', 'whatsapp', 'Pose des questions sur le paiement en plusieurs fois.'),
    p('d6', 'Ines Mansouri', 'Lancement de mon activité', 'Budget 3 500 TND', 'rdv_planifie', 66, 'facebook', 'inbound', 'whatsapp', 'Rendez-vous planifié : préparer le diagnostic.'),
    p('d7', 'Nour Hamdi', 'Jeune diplômée', 'Budget 1 200 TND', 'contacte', 14, 'facebook', 'inbound', 'email', 'Peu d’engagement pour l’instant.'),
    p('d8', 'Amal Saïdi', 'Sahel Agro', 'Resp. Formation', 'a_recontacter', 28, 'import', 'outbound', 'email', 'Pas prêt maintenant : relancer plus tard.'),
    p('d9', 'Rim Bouzid', 'Atlas Textile', 'Resp. Formation', 'discussion_engagee', 48, 'cv', 'inbound', 'email', 'A envoyé son CV et le besoin de l’équipe.'),
  ]
  // Service vise, secteur et budget (TND) de chaque prospect ; les 6 premiers datent de plus d'un mois (pour les tendances)
  const VISE: Record<string, [string, string, number]> = {
    d1: ['Préparation PMP®', 'Industrie', 28000], d2: ['Gestion des risques projet', 'Énergie', 22000], d3: ['Agile & Scrum Master', 'Industrie', 18500],
    d4: ['Coaching de dirigeants', 'Logistique & transport', 15000], d5: ['Préparation PMP®', 'Autre', 2900], d6: ['De l’épreuve à l’élan', 'Autre', 3500],
    d7: ['IA pour chefs de projet', 'Autre', 1200], d8: ['Gestion des risques projet', 'Agroalimentaire', 9000], d9: ['Préparation PMP®', 'Services financiers', 12000],
  }
  prospects.forEach((x, i) => {
    const v = VISE[x.id]
    if (v) { x.offre_visee = v[0]; x.secteur = v[1]; x.budget_tnd = v[2] }
    if (i < 6) x.created_at = ago(24 * (40 + i))
  })
  const o = (id: string, nom: string, t: ServiceType, prix: number, duree: string, format: string, desc: string, unite: string | null = null): Offre => ({
    id, nom, description: desc, prix, devise: 'TND', duree, public_cible: null, mode_facturation: unite, thematique: null, format, mode_delivrance: null, usp: null, type_service: t,
  })
  const offres: Offre[] = [
    o('o1', 'Préparation PMP®', 'formation', 2900, '35 h', 'Hybride', 'Aligné PMBOK 8 et ECO 2026. Simulateur d’examen inclus.'),
    o('o2', 'Agile & Scrum Master', 'formation', 1800, '21 h', 'Présentiel', 'Rôles, cérémonies et mise en pratique sur un projet réel.'),
    o('o3', 'Gestion des risques projet', 'formation', 1500, '14 h', 'Intra-entreprise', 'Identifier, évaluer et suivre les risques avec des cas métier.'),
    o('o4', 'IA pour chefs de projet', 'formation', 1200, '14 h', 'En ligne', 'Planifier, suivre et reporter avec l’IA.'),
    o('o5', 'Coaching de dirigeants', 'coaching', 1200, '3 séances', 'Individuel', 'Clarifier sa posture, ses priorités et son plan d’action.'),
    o('o6', 'De l’épreuve à l’élan', 'accompagnement', 400, 'Sur mesure', 'Par jour', 'Accompagnement des entrepreneurs, du diagnostic au plan d’action.', 'jour'),
    o('o7', 'PMO externalisé', 'accompagnement', 4800, 'Mensuel', 'Abonnement', 'Un bureau de projets à temps partiel.', 'mois'),
    o('o8', 'Audit de maturité en gestion de projet', 'conseil', 3500, '5 jours', 'Sur site', 'Diagnostic des pratiques, risques et plan d’amélioration.'),
    o('o9', 'Mise en place d’un PMO', 'conseil', 400, 'Sur mesure', 'Par jour', 'Processus, outils et gouvernance de votre bureau de projets.', 'jour'),
    o('o10', 'Simulateur d’examen PMP®', 'autre', 120, 'Abonnement', 'En ligne', 'Questions d’examen, scores et suivi de progression.', 'mois'),
  ]
  const e = (id: string, titre: string, d: number, h: string, dur: number, type: Evt['type'], lieu: string | null = null): Evt => ({
    id, titre, description: null, date_evenement: day(d), type, lien: null, heure_debut: h, duree_minutes: dur, lieu, target_id: null,
  })
  const events: Evt[] = [
    e('e1', 'Appel de qualification · Rim Bouzid', 1, '15:00', 30, 'appel'),
    e('e2', 'Préparation PMP® · groupe 4', 2, '09:00', 420, 'session', 'Tunis, Lac 2'),
    e('e3', 'Rendez-vous · Ines Mansouri', 3, '10:00', 60, 'rdv'),
    e('e4', 'Agile & Scrum Master', 6, '09:00', 420, 'session', 'En ligne'),
    e('e5', 'Présentation de l’offre · Walid Ayari', 7, '14:00', 45, 'rdv'),
  ]
  const m = (id: string, t: string, canal: string, txt: string, lu: boolean, h: number): Msg => ({ id, target_id: t, canal, contenu: txt, expediteur: null, lu, created_at: ago(h), targets: { nom: prospects.find((x) => x.id === t)?.nom ?? '' } })
  const messages: Msg[] = [
    m('m1', 'd1', 'whatsapp', 'Pouvez-vous nous envoyer le programme détaillé du PMP® ?', false, 2),
    m('m2', 'd2', 'email', 'Le budget est validé, restent les dates à confirmer.', false, 5),
    m('m3', 'd5', 'whatsapp', 'Y a-t-il un paiement en plusieurs fois ?', true, 26),
    m('m4', 'd9', 'email', 'Je vous envoie mon CV et le besoin de notre équipe.', false, 1),
  ]
  const dg = (id: string, t: string, statut: string, phrase: string): Diag => ({
    id, target_id: t, token_acces: `demo${id}`, phrase_brute_prospect: phrase, lien_ouvert_at: ago(30), commentaire_expert: null, statut_validation: statut, created_at: ago(id === 'g1' ? 24 * 35 : 40),
    recommandations_json: { segment: { categorie: 'Entreprise', urgence: 'Haute', budget_mentionne: false }, score: 72 },
    json_ia_brouillon: {
      titre: 'Diagnostic préliminaire', synthese: 'Un accompagnement structuré semble pertinent.', methodologie: 'ADDIE',
      etapes: [{ nom: 'Analyse', description: 'Auditer la situation.' }, { nom: 'Design', description: 'Concevoir le parcours.' }],
      packs_proposes: [{ nom: 'Pack Standard', prix_indicatif: 2900, description: 'Préparation PMP®' }],
    },
    targets: { nom: prospects.find((x) => x.id === t)?.nom ?? '' },
  })
  const diagnostics: Diag[] = [
    dg('g1', 'd2', 'en_attente_validation', 'Défi majeur actuel : Performance & Efficacité\nDéfi / objectif : Nos projets industriels dépassent régulièrement les délais et nous découvrons les risques trop tard.\nDepuis quand : Plus de 6 mois\nDéjà essayé : Rien de particulier pour le moment\nUrgence à agir : Urgent, je veux avancer rapidement\nBesoin exprimé : Formation, Accompagnement'),
    dg('g2', 'd6', 'en_attente_validation', 'Défi majeur actuel : Organisation & Temps | Autre : Structurer mon offre\nDéfi / objectif : Je lance mon activité de conseil et je ne sais pas structurer mon offre ni trouver mes 10 premiers clients.\nDepuis quand : 1 à 6 mois\nDéjà essayé : Formation en ligne gratuite, rien de structuré.\nUrgence à agir : Modéré, dans les prochains mois\nBesoin exprimé : Coaching, Accompagnement'),
    dg('g3', 'd1', 'brouillon_ia', ''),
  ]
  const s = (id: string, titre: string, t: ServiceType, d: number, ins: number, pl: number, st: Session['statut'], extra: Partial<Session> = {}): Session => ({
    id, offre_id: null, titre, type_service: t, date_session: day(d), heure_debut: '09:00', duree_minutes: 420, lieu: 'Tunis, Lac 2', places: pl, inscrits: ins, statut: st, satisfaction: null, chiffre_affaires: null, resultat: null, ...extra,
  })
  const sessions: Session[] = [
    s('s1', 'Préparation PMP® · groupe 4', 'formation', 2, 9, 12, 'programmee'),
    s('s2', 'Agile & Scrum Master', 'formation', 6, 14, 16, 'programmee', { lieu: 'En ligne' }),
    s('s3', 'Atelier entrepreneurs', 'accompagnement', 10, 15, 25, 'programmee'),
    s('s4', 'Préparation PMP® · groupe 3', 'formation', -17, 12, 12, 'terminee', { satisfaction: 4.8, chiffre_affaires: 41400, resultat: '11 certifiés PMP®' }),
    s('s5', 'Agile & Scrum Master · groupe 2', 'formation', -30, 14, 16, 'terminee', { satisfaction: 4.6, chiffre_affaires: 25200, resultat: 'Attestations délivrées' }),
    s('s6', 'IA pour chefs de projet · groupe 1', 'formation', -50, 9, 20, 'terminee', { satisfaction: 4.4, chiffre_affaires: 10800, resultat: 'Remplissage faible' }),
    s('s7', 'Préparation PMP® · groupe 2', 'formation', -95, 11, 12, 'terminee', { satisfaction: 4.7, chiffre_affaires: 31900, resultat: '10 certifiés PMP®' }),
    s('s8', 'Gestion des risques projet', 'formation', -130, 12, 14, 'terminee', { satisfaction: 4.5, chiffre_affaires: 18000 }),
    s('s9', 'Agile & Scrum Master · groupe 1', 'formation', -165, 13, 16, 'terminee', { satisfaction: 4.6, chiffre_affaires: 23400 }),
    s('s10', 'Préparation PMP® · groupe 1', 'formation', -200, 12, 12, 'terminee', { satisfaction: 4.9, chiffre_affaires: 34800 }),
  ]
  const ap = (id: string, nom: string, org: string, service: string, groupe: string, prog: number, pres: number, res: Apprenant['resultat'], pay: Apprenant['paiement'], montant: number, att: boolean, target: string | null = null): Apprenant => ({
    id, nom, email: null, telephone: null, organisation: org, service, groupe, progression: prog, presence: pres, resultat: res, paiement: pay, montant, attestation_date: att ? day(id === 'a4' ? -45 : -10) : null, created_at: ago(24 * (id <= 'a5' ? 45 : 6)), target_id: target, session_id: null, offre_id: null,
  })
  const apprenants: Apprenant[] = [
    ap('a1', 'Sonia Ben Amor', 'Groupe Délice', 'Préparation PMP®', 'Groupe 3', 100, 96, 'reussi', 'paye', 2900, true, 'd1'),
    ap('a2', 'Mohamed Trabelsi', 'Groupe Délice', 'Préparation PMP®', 'Groupe 3', 100, 92, 'reussi', 'paye', 2900, false, 'd1'),
    ap('a3', 'Leïla Hassan', 'Carthage Énergie', 'Gestion des risques projet', 'Intra', 85, 90, 'en_cours', 'partiel', 1500, false, 'd2'),
    ap('a4', 'Yassine Ben Salah', 'Sfax Industries', 'Agile & Scrum Master', 'Groupe 2', 100, 100, 'reussi', 'paye', 1800, true, 'd3'),
    ap('a5', 'Ines Mansouri', 'Particulier', 'De l’épreuve à l’élan', 'Accompagnement', 40, 100, 'en_cours', 'paye', 3500, false, 'd6'),
    ap('a6', 'Walid Chaabane', 'Medina Logistics', 'Coaching de dirigeants', 'Séance 2/3', 66, 100, 'en_cours', 'partiel', 1200, false, 'd4'),
    ap('a7', 'Nour Hamdi', 'Particulier', 'IA pour chefs de projet', 'Groupe 1', 20, 70, 'en_cours', 'en_attente', 1200, false, 'd7'),
    ap('a8', 'Amine Zarrouk', 'Particulier', 'Préparation PMP®', 'Groupe 3', 100, 84, 'a_repasser', 'paye', 2900, false),
  ]
  const sg = (id: string, reseau: Signal['reseau'], type_signal: Signal['type_signal'], auteur_nom: string, extrait: string, service: string | null, compatibilite: number | null, analyse: string | null, statut: Signal['statut'] = 'nouveau', jours = 1): Signal => ({
    id, reseau, type_signal, auteur_nom, profil_url: null, extrait, service, compatibilite, analyse, statut, saisie: 'manuel', created_at: new Date(Date.now() - jours * 86400000).toISOString(),
  })
  const signaux: Signal[] = [
    sg('s1', 'linkedin', 'commentaire', 'Amel Ghribi', 'Super post ! Nous cherchons justement à former nos chefs de projet à la gestion des risques.', 'Gestion des risques projet', 88, 'Besoin de formation de chefs de projet en gestion des risques, directement couvert par le catalogue.', 'nouveau', 1),
    sg('s2', 'facebook', 'message', 'Hichem Bouaziz', 'Bonjour, pouvez-vous m’accompagner pour lancer mon activité de conseil ?', 'De l’épreuve à l’élan', 76, 'Demande d’accompagnement pour lancer une activité : correspond au programme d’accompagnement des entrepreneurs.', 'nouveau', 2),
    sg('s3', 'linkedin', 'reaction', 'Ons Mejri', 'A réagi à votre publication sur le PMP®.', null, null, null, 'nouveau', 3),
    sg('s4', 'linkedin', 'commentaire', 'Fares Kallel', 'Merci pour le partage.', null, 12, 'Aucun besoin exprimé.', 'ignore', 6),
  ]
  const cm = (id: string, t: string, canal: Canal, dir: 'entrant' | 'sortant', txt: string, h: number, lu = true): ConvMsg => ({ key: `x${id}`, source: 'conv', id, target_id: t, canal, direction: dir, contenu: txt, lu, created_at: ago(h), manuel: true })
  const inbox: ConvMsg[] = [
    ...messages.map((x): ConvMsg => ({ key: `r${x.id}`, source: 'recu', id: x.id, target_id: x.target_id, canal: x.canal as Canal, direction: 'entrant', contenu: x.contenu ?? '', lu: x.lu, created_at: x.created_at })),
    cm('c1', 'd1', 'linkedin', 'entrant', 'Merci pour la connexion, je regarde votre profil.', 72),
    cm('c2', 'd1', 'email', 'sortant', 'Bonjour Sonia, voici le programme PMP® en pièce jointe.', 30),
    cm('c3', 'd2', 'linkedin', 'sortant', 'Bonjour Walid, ravi d’échanger sur la gestion des risques.', 96),
    cm('c4', 'd5', 'facebook', 'entrant', 'Bonjour, avez-vous des sessions PMP® en soirée ?', 50),
    cm('c5', 'd5', 'facebook', 'sortant', 'Oui, le groupe 5 démarre bientôt.', 49),
    cm('c6', 'd7', 'sms', 'sortant', 'Bonjour Nour, je vous rappelle au sujet de la formation IA.', 48),
  ]
  const stats = { whatsapp: { recus: 126, nonLus: 1 }, email: { recus: 90, nonLus: 2 }, linkedin: { recus: 47, nonLus: 0 }, facebook: { recus: 32, nonLus: 0 }, sms: { recus: 9, nonLus: 0 } }
  return { ...EMPTY_DATA, prospects, offres, events, messages, notes: {}, diagnostics, sessions, sessionsOk: true, apprenants, apprenantsOk: true, signaux, signauxOk: true, inbox, stats, inboxOk: true, diagEnAttente: 2, diagValides: 5 }
}
