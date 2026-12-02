import { CANAUX, SERVICE_TYPES, type Data } from './types'
import { chaleur, dayKey, fm, origine } from './helpers'
import { bornesMois, creneauxLibres, tauxOccupation } from './metrics'
import { reponseLocale } from './reponse'

type Etape = { etape: string; label: string }

// Resume compact des donnees du cabinet envoye a l'IA (jamais d'e-mail, de telephone ni de contenu de message : seulement des chiffres et des noms)
export function construireContexte(data: Data, etapes: Etape[], cabinet: string, equipe: Membre[] = []): string {
  const L: string[] = []
  const today = dayKey(new Date())
  const lab = (e: string) => etapes.find((x) => x.etape === e)?.label ?? e
  L.push(`Cabinet : ${cabinet}. Date du jour : ${today}.`)

  const P = data.prospects
  const parEtape = etapes.map((e) => `${e.label} ${P.filter((p) => p.etape_pipeline === e.etape).length}`).join(' ; ')
  const out = P.filter((p) => origine(p).type === 'outbound').length
  L.push(`PROSPECTS : ${P.length} au total (outbound ${out}, inbound ${P.length - out}). Par étape : ${parEtape || '—'}.`)
  const chauds = [...P].map((p) => ({ p, s: chaleur(p) })).sort((a, b) => b.s - a.s).slice(0, 8)
  if (chauds.length) L.push('Prospects les plus chauds (score /100) : ' + chauds.map(({ p, s }) => `${p.nom}${p.entreprise_ou_objectif ? ` (${p.entreprise_ou_objectif})` : ''}, ${lab(p.etape_pipeline)}, ${s}`).join(' ; ') + '.')

  const O = data.offres
  L.push(`CATALOGUE : ${O.length} service(s)` + (O.length ? ' — ' + SERVICE_TYPES.map((t) => `${t.fr} ${O.filter((o) => o.type_service === t.v).length}`).join(', ') + '. ' + O.slice(0, 12).map((o) => `${o.nom} [${o.type_service}${o.prix != null ? `, ${fm(o.prix)} ${o.devise ?? 'TND'}` : ''}]`).join(' ; ') : '') + '.')

  const S = data.sessions
  const prog = S.filter((s) => s.statut === 'programmee').sort((a, b) => a.date_session.localeCompare(b.date_session))
  const fin = S.filter((s) => s.statut === 'terminee')
  const notes = fin.filter((s) => s.satisfaction != null)
  L.push(`SESSIONS : ${prog.length} programmée(s), ${fin.length} terminée(s)` + (notes.length ? `, satisfaction moyenne ${(notes.reduce((a, s) => a + (s.satisfaction ?? 0), 0) / notes.length).toFixed(1)}/5` : '') + (fin.length ? `, chiffre d'affaires réalisé ${fm(fin.reduce((a, s) => a + (s.chiffre_affaires ?? 0), 0))} TND` : '') + '.')
  if (prog.length) L.push('Prochaines sessions : ' + prog.slice(0, 6).map((s) => `${s.titre} le ${s.date_session} (${s.inscrits}/${s.places} inscrits)`).join(' ; ') + '.')

  const A = data.apprenants
  const clos = A.filter((a) => a.resultat !== 'en_cours')
  L.push(`APPRENANTS : ${A.length} au total ; en cours ${A.filter((a) => a.resultat === 'en_cours').length}, réussis ${A.filter((a) => a.resultat === 'reussi').length}, à repasser ${A.filter((a) => a.resultat === 'a_repasser').length}, abandons ${A.filter((a) => a.resultat === 'abandon').length}` + (clos.length ? `, taux de réussite ${Math.round((A.filter((a) => a.resultat === 'reussi').length / clos.length) * 100)} %` : '') + `. Paiements : payés ${A.filter((a) => a.paiement === 'paye').length}, partiels ${A.filter((a) => a.paiement === 'partiel').length}, en attente ${A.filter((a) => a.paiement === 'en_attente').length}. Attestations délivrées ${A.filter((a) => a.attestation_date).length}, à délivrer ${A.filter((a) => a.resultat === 'reussi' && !a.attestation_date).length}.`)

  const E = data.events.filter((e) => e.date_evenement >= today).sort((a, b) => (a.date_evenement + (a.heure_debut ?? '')).localeCompare(b.date_evenement + (b.heure_debut ?? ''))).slice(0, 8)
  L.push('CALENDRIER, prochains événements : ' + (E.length ? E.map((e) => `${e.date_evenement}${e.heure_debut ? ' ' + e.heure_debut.slice(0, 5) : ''} ${e.titre} [${e.type}]`).join(' ; ') : 'aucun') + '.')

  const SG = data.signaux
  L.push(`SIGNAUX SOCIAUX (saisis à la main) : ${SG.filter((x) => x.statut === 'nouveau').length} nouveau(x), ${SG.filter((x) => x.statut === 'converti').length} converti(s) en prospect, ${SG.filter((x) => x.statut === 'nouveau' && (x.compatibilite ?? 0) >= 70).length} nouveau(x) très compatible(s) avec le catalogue.`)
  L.push(`DIAGNOSTICS : ${data.diagEnAttente} en attente de validation, ${data.diagValides} validé(s).`)
  const nonLus = CANAUX.map((c) => `${c.l} ${data.stats[c.v].nonLus}`).join(', ')
  L.push(`BOÎTE DE RÉCEPTION : messages non lus par canal : ${nonLus}. Reçus au total : ${CANAUX.reduce((a, c) => a + data.stats[c.v].recus, 0)}.`)
  if (equipe.length) L.push('ÉQUIPE : ' + equipe.slice(0, 12).map((m) => `${m.nom} (${m.role})`).join(' ; ') + '.')
  return L.join('\n')
}


export type Membre = { nom: string; role: string }
type L3 = { fr: string; en: string; ar: string }
const t3 = (fr: string, en: string, ar: string): L3 => ({ fr, en, ar })
// Panneau « Ce que je peux faire » : une rubrique par module, deux questions types cliquables
export const PANNEAU: { cat: L3; items: L3[] }[] = [
  { cat: t3('Ciblage', 'Targeting', 'الاستهداف'), items: [t3('Trouve des DRH de PME industrielles en Tunisie', 'Find HR directors of industrial SMEs in Tunisia', 'ابحث عن مديري الموارد البشرية في المؤسسات الصناعية الصغيرة والمتوسطة في تونس'), t3('Détecte les signaux sociaux', 'Detect social signals', 'اكتشف الإشارات الاجتماعية')] },
  { cat: t3('Prospects & chaleur', 'Prospects & heat', 'العملاء المحتملون والحرارة'), items: [t3('Quels sont mes prospects les plus chauds ?', 'Who are my hottest prospects?', 'من هم أكثر عملائي المحتملين حرارة؟'), t3('Relancer les prospects', 'Follow up with prospects', 'متابعة العملاء المحتملين')] },
  { cat: t3('Pipeline', 'Pipeline', 'مسار المبيعات'), items: [t3('Résume mon pipeline', 'Summarize my pipeline', 'لخّص مسار مبيعاتي'), t3('Que dois-je faire aujourd’hui ?', 'What should I do today?', 'ماذا عليّ أن أفعل اليوم؟')] },
  { cat: t3('Diagnostic', 'Diagnostic', 'التشخيص'), items: [t3('Qui doit recevoir un diagnostic ?', 'Who should receive a diagnostic?', 'من يجب أن يتلقى تشخيصاً؟'), t3('Prépare le message de diagnostic', 'Prepare the diagnostic message', 'جهّز رسالة التشخيص')] },
  { cat: t3('Validation', 'Validation', 'الاعتماد'), items: [t3('Quels rapports sont à valider ?', 'Which reports need validating?', 'ما التقارير التي تنتظر الاعتماد؟'), t3('Quelles informations manquent ?', 'What information is missing?', 'ما المعلومات الناقصة؟')] },
  { cat: t3('Catalogue', 'Catalogue', 'الكتالوج'), items: [t3('Quels services ai-je au catalogue ?', 'Which services are in my catalogue?', 'ما الخدمات الموجودة في كتالوجي؟'), t3('Quel service proposer à un DRH ?', 'Which service should I offer an HR director?', 'ما الخدمة التي أقترحها على مدير الموارد البشرية؟')] },
  { cat: t3('Sessions', 'Sessions', 'الجلسات'), items: [t3('Quelles sessions sont presque pleines ?', 'Which sessions are almost full?', 'ما الجلسات التي أوشكت على الامتلاء؟'), t3('Quel est mon taux de remplissage moyen ?', 'What is my average fill rate?', 'ما متوسط نسبة الامتلاء لديّ؟')] },
  { cat: t3('Calendrier', 'Calendar', 'التقويم'), items: [t3('Quels sont mes prochains rendez-vous ?', 'What are my next appointments?', 'ما مواعيدي القادمة؟'), t3('Quels créneaux sont libres ?', 'Which slots are free?', 'ما الأوقات المتاحة؟')] },
  { cat: t3('Boîte de réception', 'Inbox', 'صندوق الوارد'), items: [t3('Combien de messages ai-je reçus ?', 'How many messages have I received?', 'كم رسالة تلقيت؟'), t3('Rédige une réponse WhatsApp', 'Write a WhatsApp reply', 'اكتب رداً عبر واتساب')] },
  { cat: t3('Marketing / Sales / Stratégie', 'Marketing / Sales / Strategy', 'التسويق / المبيعات / الاستراتيجية'), items: [t3('Rédige un post LinkedIn', 'Write a LinkedIn post', 'اكتب منشوراً على لينكدإن'), t3('Génère ma stratégie', 'Generate my strategy', 'ولّد استراتيجيتي')] },
  { cat: t3('Clients & apprenants', 'Clients & learners', 'العملاء والمتدرّبون'), items: [t3('Combien d’attestations à délivrer ?', 'How many certificates to issue?', 'كم شهادة يجب إصدارها؟'), t3('Résultats des apprenants', 'Learner results', 'نتائج المتدرّبين')] },
  { cat: t3('Rapports & équipe', 'Reports & team', 'التقارير والفريق'), items: [t3('Montre mes indicateurs du mois', 'Show my indicators for the month', 'اعرض مؤشرات هذا الشهر'), t3('Qui fait quoi dans l’équipe ?', 'Who does what in the team?', 'من يقوم بماذا في الفريق؟')] },
]
export const lib3 = (o: L3, lang: string) => (lang === 'en' ? o.en : lang === 'ar' ? o.ar : o.fr)

export const SUGGESTIONS: { fr: string; en: string; ar: string }[] = [
  { fr: 'Fais-moi le point sur mon activité', en: 'Give me an overview of my activity', ar: 'أعطني نظرة عامة عن نشاطي' },
  { fr: 'Quels prospects relancer en priorité ?', en: 'Which prospects should I follow up first?', ar: 'أي العملاء المحتملين يجب متابعتهم أولاً؟' },
  { fr: 'Où en sont mes sessions ?', en: 'How are my sessions going?', ar: 'كيف حال جلساتي؟' },
  { fr: 'Combien d’attestations reste-t-il à délivrer ?', en: 'How many certificates are left to issue?', ar: 'كم شهادة بقيت لإصدارها؟' },
  { fr: 'Que dois-je faire cette semaine ?', en: 'What should I do this week?', ar: 'ماذا عليّ أن أفعل هذا الأسبوع؟' },
]

// Reponses calculees sans IA (mode demo, ou IA indisponible) : memes chiffres que le contexte, aucune invention
export function repondreLocal(q: string, data: Data, etapes: Etape[], lang: 'fr' | 'en' | 'ar', equipe: Membre[] = []): string {
  const L = (fr: string, en: string, ar: string) => (lang === 'en' ? en : lang === 'ar' ? ar : fr)
  const s = q.toLowerCase()
  const has = (re: RegExp) => re.test(s)
  const lab = (e: string) => etapes.find((x) => x.etape === e)?.label ?? e
  const today = dayKey(new Date())
  const P = data.prospects
  const A = data.apprenants
  const tiret = (lignes: string[]) => lignes.map((l) => `- ${l}`).join('\n')

  const maintenant = new Date()
  const nomDe = (id: string | null) => data.prospects.find((x) => x.id === id)?.nom ?? '—'

  // --- Ciblage : l'assistant n'execute pas la recherche, il indique le chemin
  if (has(/trouve|cherche|recherche|ciblage|find|search|ابحث|استهداف/) && has(/drh|rh\b|pme|prospect|hr\b|موارد/)) {
    return L('Pour trouver des prospects : ouvrez Ciblage, choisissez le pays (par exemple la Tunisie), le secteur, la taille et le poste (par exemple DRH), puis cliquez sur « Lancer la recherche maintenant ». Je ne lance pas la recherche moi-même : les résultats arrivent dans Prospects.', 'To find prospects: open Targeting, choose the country (for example Tunisia), the sector, size and role (for example HR director), then click “Launch the search now”. I do not run the search myself: results arrive in Prospects.', 'للعثور على عملاء محتملين: افتحوا قسم الاستهداف، واختاروا البلد (مثلاً تونس) والقطاع والحجم والوظيفة (مثلاً مدير الموارد البشرية)، ثم انقروا «إطلاق البحث الآن». لا أُطلق البحث بنفسي: تصل النتائج إلى قسم العملاء المحتملين.')
  }
  // --- Actions du jour
  if (has(/faire aujourd|à faire|a faire|cette semaine|today|this week|اليوم|هذا الأسبوع/)) {
    const lignes: string[] = []
    if (data.diagEnAttente) lignes.push(L(`Valider ${data.diagEnAttente} diagnostic(s) (page Validation)`, `Validate ${data.diagEnAttente} diagnostic(s) (Validation page)`, `اعتماد ${data.diagEnAttente} تشخيص (صفحة الاعتماد)`))
    const nl = CANAUX.reduce((a, c) => a + data.stats[c.v].nonLus, 0)
    if (nl) lignes.push(L(`Répondre à ${nl} message(s) non lu(s)`, `Reply to ${nl} unread message(s)`, `الرد على ${nl} رسالة غير مقروءة`))
    const chauds = [...P].filter((p) => !['gagne', 'perdu'].includes(p.etape_pipeline)).sort((a, b) => chaleur(b) - chaleur(a)).slice(0, 3)
    if (chauds.length) lignes.push(L(`Relancer : ${chauds.map((p) => p.nom).join(', ')}`, `Follow up: ${chauds.map((p) => p.nom).join(', ')}`, `المتابعة مع: ${chauds.map((p) => p.nom).join('، ')}`))
    const auj = data.events.filter((e) => e.date_evenement === today)
    if (auj.length) lignes.push(L(`Aujourd’hui au calendrier : ${auj.map((e) => `${(e.heure_debut ?? '').slice(0, 5)} ${e.titre}`.trim()).join(' ; ')}`, `On today’s calendar: ${auj.map((e) => `${(e.heure_debut ?? '').slice(0, 5)} ${e.titre}`.trim()).join('; ')}`, `في تقويم اليوم: ${auj.map((e) => `${(e.heure_debut ?? '').slice(0, 5)} ${e.titre}`.trim()).join('؛ ')}`))
    const sg = data.signaux.filter((x) => x.statut === 'nouveau').length
    if (sg) lignes.push(L(`Traiter ${sg} signal(aux) social(aux) (page Ciblage)`, `Process ${sg} social signal(s) (Targeting page)`, `معالجة ${sg} إشارة اجتماعية (صفحة الاستهداف)`))
    const att = A.filter((a) => a.resultat === 'reussi' && !a.attestation_date).length
    if (att) lignes.push(L(`Délivrer ${att} attestation(s)`, `Issue ${att} certificate(s)`, `إصدار ${att} شهادة`))
    if (!lignes.length) return L('Rien d’urgent : tout est à jour.', 'Nothing urgent: everything is up to date.', 'لا شيء عاجل: كل شيء محدّث.')
    return L('À faire en priorité :\n', 'Priorities:\n', 'الأولويات:\n') + tiret(lignes)
  }
  // --- Diagnostic : qui doit en recevoir un, et le message
  if (has(/qui doit recevoir|recevoir un diagnostic|who should receive|من يجب أن يتلقى/)) {
    const dejaEnvoye = new Set(data.diagnostics.map((d) => d.target_id))
    const l = P.filter((p) => ['discussion_engagee', 'qualifie', 'rdv_planifie'].includes(p.etape_pipeline) && !dejaEnvoye.has(p.id))
    if (!l.length) return L('Tous les prospects en discussion ont déjà reçu un diagnostic.', 'All prospects in discussion have already received a diagnostic.', 'جميع العملاء المحتملين في النقاش تلقّوا تشخيصاً بالفعل.')
    return L(`${l.length} prospect(s) en discussion sans diagnostic envoyé :\n`, `${l.length} prospect(s) in discussion without a diagnostic sent:\n`, `${l.length} عميل محتمل في النقاش دون تشخيص مُرسَل:\n`) + tiret(l.slice(0, 6).map((p) => `${p.nom} · ${lab(p.etape_pipeline)}`)) + '\n' + L('Ouvrez Diagnostic pour vérifier le contenu puis l’envoyer.', 'Open Diagnostic to check the content, then send it.', 'افتحوا قسم التشخيص لمراجعة المحتوى ثم إرساله.')
  }
  if (has(/message de diagnostic|diagnostic message|رسالة التشخيص/)) {
    const dejaEnvoye = new Set(data.diagnostics.map((d) => d.target_id))
    const p1 = P.find((p) => ['discussion_engagee', 'qualifie', 'rdv_planifie'].includes(p.etape_pipeline) && !dejaEnvoye.has(p.id))
    const pre = (p1?.nom ?? '').split(' ')[0]
    return L(
      `Bonjour ${pre},\n\nMerci pour notre échange. Pour vous proposer une solution précise, je vous invite à remplir un court diagnostic (environ 5 minutes) : [lien du diagnostic]. Je reviens vers vous ensuite avec un rapport personnalisé.\n\nCordialement\n\n(Brouillon : la page Diagnostic génère le vrai lien et vous laisse vérifier le contenu avant l’envoi.)`,
      `Hello ${pre},\n\nThank you for our conversation. To offer you a precise solution, I invite you to fill in a short diagnostic (about 5 minutes): [diagnostic link]. I will then come back to you with a personalized report.\n\nKind regards\n\n(Draft: the Diagnostic page generates the real link and lets you check the content before sending.)`,
      `مرحباً ${pre}،\n\nشكراً على حديثنا. لأقترح عليكم حلاً دقيقاً، أدعوكم إلى ملء تشخيص قصير (نحو 5 دقائق): [رابط التشخيص]. ثم أعود إليكم بتقرير مخصّص.\n\nمع أطيب التحيات\n\n(مسودة: تولّد صفحة التشخيص الرابط الحقيقي وتتيح لكم مراجعة المحتوى قبل الإرسال.)`,
    )
  }
  // --- Validation
  if (has(/rapports?.*valider|à valider|a valider|reports?.*validat|تقارير.*اعتماد/)) {
    const l = data.diagnostics.filter((d) => d.statut_validation === 'en_attente_validation')
    if (!l.length) return L('Aucun rapport en attente de validation.', 'No report waiting for validation.', 'لا توجد تقارير بانتظار الاعتماد.')
    return L(`${l.length} rapport(s) à valider :\n`, `${l.length} report(s) to validate:\n`, `${l.length} تقرير بانتظار الاعتماد:\n`) + tiret(l.map((d) => nomDe(d.target_id)))
  }
  if (has(/informations? manqu|missing information|what information|معلومات.*ناقص/)) {
    return L('Pour chaque diagnostic à valider, la page Validation liste ce qui manque pour une proposition précise (en général : solutions déjà essayées, nombre de personnes ou d’équipes concernées, date de démarrage souhaitée, budget envisagé) et vous permet de les demander au prospect.', 'For each diagnostic to validate, the Validation page lists what is missing for a precise proposal (usually: solutions already tried, number of people or teams concerned, desired start date, planned budget) and lets you ask the prospect for it.', 'لكل تشخيص بانتظار الاعتماد، تعرض صفحة الاعتماد ما ينقص لتقديم عرض دقيق (عادةً: الحلول التي جُرّبت سابقاً، عدد الأشخاص أو الفرق المعنية، تاريخ البدء المرغوب، الميزانية المتوقعة) وتتيح لكم طلبها من العميل المحتمل.')
  }
  // --- Catalogue : quel service pour un DRH
  if (has(/proposer|offrir|offer.*(hr|drh)|propose.*(drh|rh)|اقترح/) && has(/drh|rh\b|hr\b|موارد/)) {
    const l = data.offres.filter((o) => o.type_service === 'formation' || o.type_service === 'conseil').slice(0, 4)
    if (!l.length) return L('Le catalogue ne contient pas encore de formation ou de conseil à proposer.', 'The catalogue has no training or consulting service to offer yet.', 'لا يحتوي الكتالوج بعد على تكوين أو استشارة لاقتراحها.')
    return L('Pour un DRH, les services les plus naturels de votre catalogue (formation et conseil) :\n', 'For an HR director, the most natural services in your catalogue (training and consulting):\n', 'بالنسبة إلى مدير الموارد البشرية، أنسب خدمات كتالوجكم (التكوين والاستشارة):\n') + tiret(l.map((o) => `${o.nom}${o.prix != null ? ` · ${fm(o.prix)} ${o.devise ?? 'TND'}` : ''}`))
  }
  // --- Sessions
  if (has(/presque pleine|almost full|أوشك|شبه ممتل/)) {
    const l = data.sessions.filter((x) => x.statut === 'programmee' && x.places > 0 && x.inscrits / x.places >= 0.8)
    if (!l.length) return L('Aucune session programmée n’est presque pleine (seuil : 80 %).', 'No scheduled session is almost full (threshold: 80%).', 'لا توجد جلسة مجدولة أوشكت على الامتلاء (الحد: 80%).')
    return L('Sessions presque pleines :\n', 'Almost full sessions:\n', 'الجلسات التي أوشكت على الامتلاء:\n') + tiret(l.map((x) => `${x.titre} · ${x.inscrits}/${x.places}`))
  }
  if (has(/taux de remplissage|fill rate|نسبة الامتلاء/)) {
    const actives = data.sessions.filter((x) => x.statut !== 'annulee')
    const places = actives.reduce((a, x) => a + x.places, 0)
    if (!places) return L('Aucune session enregistrée : pas de taux de remplissage.', 'No session recorded: no fill rate.', 'لا توجد جلسات مسجَّلة: لا توجد نسبة امتلاء.')
    return L(`Taux de remplissage moyen : ${Math.round((actives.reduce((a, x) => a + x.inscrits, 0) / places) * 100)} % (${actives.length} sessions, hors annulées).`, `Average fill rate: ${Math.round((actives.reduce((a, x) => a + x.inscrits, 0) / places) * 100)}% (${actives.length} sessions, excluding cancelled).`, `متوسط نسبة الامتلاء: ${Math.round((actives.reduce((a, x) => a + x.inscrits, 0) / places) * 100)}% (${actives.length} جلسة، باستثناء الملغاة).`)
  }
  // --- Calendrier : creneaux libres
  if (has(/créneaux?|creneaux?|libres?|free slot|slots?|free|available|متاح|الأوقات/)) {
    const c = creneauxLibres(data.events, maintenant, 4)
    if (!c.length) return L('Aucun créneau libre dans les 14 prochains jours.', 'No free slot in the next 14 days.', 'لا توجد أوقات متاحة خلال الأيام الـ14 القادمة.')
    return L('Prochains créneaux libres (1 h, du lundi au vendredi, 9 h à 17 h) :\n', 'Next free slots (1 h, Monday to Friday, 9 am to 5 pm):\n', 'الأوقات المتاحة القادمة (ساعة واحدة، من الاثنين إلى الجمعة، من 9 صباحاً إلى 5 مساءً):\n') + tiret(c.map((x) => `${x.date} · ${x.heure}`))
  }
  // --- Boite de reception : brouillon de reponse
  if (has(/rédige.*réponse|redige.*reponse|write.*reply|اكتب.*رد/)) {
    const dernier = [...data.inbox].filter((m) => m.direction === 'entrant' && m.target_id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
    const p1 = dernier ? P.find((x) => x.id === dernier.target_id) : undefined
    return reponseLocale(p1, data.offres, lang) + '\n\n' + L('(Brouillon type : dans la Boîte de réception, le bouton « Réponse IA » l’adapte à la conversation.)', '(Template draft: in the Inbox, the “AI reply” button adapts it to the conversation.)', '(مسودة نموذجية: في صندوق الوارد، يكيّفها زر «رد بالذكاء الاصطناعي» مع المحادثة.)')
  }
  // --- Marketing
  if (has(/post\b|linkedin post|منشور/)) {
    const top = data.offres[0]
    return L(`Brouillon de post LinkedIn :\n\n« Vos équipes avancent, mais les résultats ne suivent pas toujours ? ${top ? `Notre programme « ${top.nom} »` : 'Notre accompagnement'} aide les organisations à passer de l’intention à l’action. Écrivez-nous « INFO » pour recevoir le programme. »\n\n(Brouillon type, à adapter. Avec l’IA connectée, je rédige à partir de votre catalogue et de votre stratégie.)`, `LinkedIn post draft:\n\n“Your teams are moving, but results do not always follow? ${top ? `Our “${top.nom}” programme` : 'Our support'} helps organizations go from intention to action. Message us “INFO” to receive the programme.”\n\n(Template draft, to adapt. With AI connected, I write from your catalogue and strategy.)`, `مسودة منشور على لينكدإن:\n\n«فرقكم تتقدم لكن النتائج لا تواكبها دائماً؟ ${top ? `برنامجنا «${top.nom}»` : 'مرافقتنا'} يساعد المؤسسات على الانتقال من النية إلى التنفيذ. راسلونا بكلمة «INFO» لتصلكم تفاصيل البرنامج.»\n\n(مسودة نموذجية قابلة للتعديل. عند ربط الذكاء الاصطناعي، أكتب انطلاقاً من كتالوجكم واستراتيجيتكم.)`)
  }
  if (has(/stratégie|strategie|strategy|استراتيجي/) && has(/génère|genere|generate|ولّد|ولد/)) {
    return L('Pour générer votre stratégie : ouvrez Marketing / Sales / Stratégie, complétez « Remplir les données » (catalogue, cibles, sessions), puis cliquez sur « Générer ma stratégie ». Je ne la génère pas depuis le chat.', 'To generate your strategy: open Marketing / Sales / Strategy, complete “Fill in the data” (catalogue, targets, sessions), then click “Generate my strategy”. I do not generate it from the chat.', 'لتوليد استراتيجيتكم: افتحوا التسويق / المبيعات / الاستراتيجية، أكملوا «ملء البيانات» (الكتالوج والأهداف والجلسات)، ثم انقروا «توليد استراتيجيتي». لا أولّدها من المحادثة.')
  }
  // --- Proposition commerciale : l'assistant designe les candidats, la proposition se prepare dans Validation
  if (has(/proposition|proposal|عرض/) && has(/prépar|prepar|rédig|redig|prepare|write|جهّز|جهز|حضّر|حضر/)) {
    const l = P.filter((p) => ['qualifie', 'rdv_planifie', 'proposition', 'negociation'].includes(p.etape_pipeline)).sort((a, b) => chaleur(b) - chaleur(a)).slice(0, 4)
    const liste = l.length ? '\n' + tiret(l.map((p) => `${p.nom}${p.offre_visee ? ` · ${p.offre_visee}` : ''} · ${lab(p.etape_pipeline)}`)) : ''
    return L('Prospects prêts pour une proposition :', 'Prospects ready for a proposal:', 'عملاء محتملون جاهزون لتلقي عرض:') + (liste || '\n—') + '\n' + L('Dans Validation, ajoutez les services du catalogue comme packs au rapport du prospect, réservez un créneau, puis envoyez-le.', 'In Validation, add catalogue services as packs to the prospect’s report, book a slot, then send it.', 'في صفحة الاعتماد، أضيفوا خدمات الكتالوج كباقات إلى تقرير العميل المحتمل، واحجزوا موعداً، ثم أرسلوه.')
  }
  // --- Rapports & equipe
  if (has(/indicateurs?|indicators?|مؤشرات/)) {
    const { debut } = bornesMois(maintenant)
    const sm = data.sessions.filter((x) => x.statut === 'terminee' && new Date(x.date_session + 'T12:00') >= debut)
    const ca = sm.reduce((a, x) => a + (x.chiffre_affaires ?? 0), 0)
    const pm = P.filter((x) => x.created_at && new Date(x.created_at) >= debut).length
    const dm = data.diagnostics.filter((x) => new Date(x.created_at) >= debut).length
    return L(`Ce mois-ci : chiffre d’affaires ${fm(ca)} TND (${sm.length} session(s) terminée(s)), ${pm} nouveau(x) prospect(s), ${dm} diagnostic(s) reçu(s). Le détail est dans Rapports.`, `This month: revenue ${fm(ca)} TND (${sm.length} completed session(s)), ${pm} new prospect(s), ${dm} diagnostic(s) received. Details are in Reports.`, `هذا الشهر: رقم المعاملات ${fm(ca)} دينار تونسي (${sm.length} جلسة منتهية)، ${pm} عميل محتمل جديد، ${dm} تشخيص مستلم. التفاصيل في قسم التقارير.`)
  }
  if (has(/équipe|equipe|team|الفريق/)) {
    if (!equipe.length) return L('La liste de l’équipe n’est pas disponible ici : ouvrez Équipe & Paramètres.', 'The team list is not available here: open Team & Settings.', 'قائمة الفريق غير متاحة هنا: افتحوا الفريق والإعدادات.')
    return L('Équipe :\n', 'Team:\n', 'الفريق:\n') + tiret(equipe.map((m) => `${m.nom} · ${m.role}`))
  }

  if (has(/chaud|relanc|priorit|hot|follow|ساخن|حار|حرار|متابع|أولوي/)) {
    const top = [...P].filter((p) => p.etape_pipeline !== 'gagne' && p.etape_pipeline !== 'perdu').map((p) => ({ p, s: chaleur(p) })).sort((a, b) => b.s - a.s).slice(0, 5)
    if (!top.length) return L('Aucun prospect actif pour l’instant.', 'No active prospect yet.', 'لا يوجد عملاء محتملون نشطون حالياً.')
    return L('Prospects actifs les plus chauds :\n', 'Hottest active prospects:\n', 'أكثر العملاء المحتملين النشطين حرارة:\n') + tiret(top.map(({ p, s: sc }) => `${p.nom}${p.entreprise_ou_objectif ? ` (${p.entreprise_ou_objectif})` : ''} · ${lab(p.etape_pipeline)} · ${sc}/100`))
  }
  if (has(/session|جلس/)) {
    const prog = data.sessions.filter((x) => x.statut === 'programmee').sort((a, b) => a.date_session.localeCompare(b.date_session))
    if (!prog.length) return L('Aucune session programmée.', 'No scheduled session.', 'لا توجد جلسات مجدولة.')
    return L(`${prog.length} session(s) programmée(s) :\n`, `${prog.length} scheduled session(s):\n`, `${prog.length} جلسة مجدولة:\n`) + tiret(prog.slice(0, 6).map((x) => `${x.titre} · ${x.date_session} · ${x.inscrits}/${x.places}`))
  }
  if (has(/apprenant|learner|réussite|reussite|pass|attestation|certificat|paiement|payment|متدرّ|متدر|نجاح|شهادة|شهادات|دفع/)) {
    const clos = A.filter((a) => a.resultat !== 'en_cours')
    const ok = A.filter((a) => a.resultat === 'reussi').length
    const att = A.filter((a) => a.resultat === 'reussi' && !a.attestation_date).length
    const imp = A.filter((a) => a.paiement !== 'paye').length
    const enCours = A.filter((a) => a.resultat === 'en_cours').length
    const taux = clos.length ? Math.round((ok / clos.length) * 100) + ' %' : '—'
    return L(
      `${A.length} apprenants, dont ${enCours} en cours. Taux de réussite : ${taux}. Attestations à délivrer : ${att}. Apprenants dont le paiement n’est pas complet : ${imp}.`,
      `${A.length} learners, ${enCours} in progress. Pass rate: ${taux}. Certificates to issue: ${att}. Learners with a payment not complete: ${imp}.`,
      `${A.length} متدرّباً، منهم ${enCours} قيد المتابعة. نسبة النجاح: ${taux}. شهادات بانتظار الإصدار: ${att}. متدرّبون لم يكتمل دفعهم: ${imp}.`,
    )
  }
  if (has(/calendrier|agenda|rdv|rendez|événement|evenement|event|meeting|appointment|semaine|week|تقويم|موعد|مواعيد|حدث|أحداث|أسبوع/)) {
    const E = data.events.filter((e) => e.date_evenement >= today).sort((a, b) => (a.date_evenement + (a.heure_debut ?? '')).localeCompare(b.date_evenement + (b.heure_debut ?? ''))).slice(0, 6)
    if (!E.length) return L('Aucun événement à venir.', 'No upcoming event.', 'لا توجد أحداث قادمة.')
    return L('Prochains événements :\n', 'Upcoming events:\n', 'الأحداث القادمة:\n') + tiret(E.map((e) => `${e.date_evenement}${e.heure_debut ? ' ' + e.heure_debut.slice(0, 5) : ''} · ${e.titre}`))
  }
  if (has(/message|boîte|boite|inbox|lu\b|unread|رسال|رسائل|وارد|مقروء/)) {
    const tot = CANAUX.reduce((a, c) => a + data.stats[c.v].nonLus, 0)
    return L(`${tot} message(s) non lu(s).\n`, `${tot} unread message(s).\n`, `${tot} رسالة غير مقروءة.\n`) + tiret(CANAUX.filter((c) => data.stats[c.v].nonLus).map((c) => `${c.l} : ${data.stats[c.v].nonLus}`))
  }
  if (has(/signa(l|ux)|réseaux|reseaux|social|إشار|إشارات/)) {
    const nv = data.signaux.filter((x) => x.statut === 'nouveau').sort((a, b) => (b.compatibilite ?? 0) - (a.compatibilite ?? 0))
    if (!nv.length) return L('Aucun nouveau signal social.', 'No new social signal.', 'لا توجد إشارات اجتماعية جديدة.')
    return L(`${nv.length} nouveau(x) signal(aux) :\n`, `${nv.length} new signal(s):\n`, `${nv.length} إشارة جديدة:\n`) + tiret(nv.slice(0, 5).map((x) => `${x.auteur_nom} · ${x.reseau}${x.compatibilite != null ? ` · ${x.compatibilite} %` : ''}${x.service ? ` · ${x.service}` : ''}`))
  }
  if (has(/diagnostic|تشخيص/)) return L(`${data.diagEnAttente} diagnostic(s) en attente de validation, ${data.diagValides} validé(s).`, `${data.diagEnAttente} diagnostic(s) waiting for validation, ${data.diagValides} validated.`, `${data.diagEnAttente} تشخيص بانتظار الاعتماد، و${data.diagValides} معتمد.`)
  if (has(/catalogue|service|offre|offer|prix|price|كتالوج|خدمة|خدمات|سعر|أسعار/)) {
    if (!data.offres.length) return L('Le catalogue est vide.', 'The catalogue is empty.', 'الكتالوج فارغ.')
    return L(`${data.offres.length} service(s) au catalogue :\n`, `${data.offres.length} service(s) in the catalogue:\n`, `${data.offres.length} خدمة في الكتالوج:\n`) + tiret(data.offres.slice(0, 8).map((o) => `${o.nom}${o.prix != null ? ` · ${fm(o.prix)} ${o.devise ?? 'TND'}` : ''}`))
  }
  if (has(/pipeline|étape|etape|stage|مسار|مرحلة|مراحل/)) return L('Pipeline :\n', 'Pipeline:\n', 'مسار المبيعات:\n') + tiret(etapes.map((e) => `${e.label} : ${P.filter((p) => p.etape_pipeline === e.etape).length}`))

  const nonLus = CANAUX.reduce((a, c) => a + data.stats[c.v].nonLus, 0)
  const prog = data.sessions.filter((x) => x.statut === 'programmee').length
  return L(
    `Point d’ensemble : ${P.length} prospects, ${data.diagEnAttente} diagnostic(s) à valider, ${nonLus} message(s) non lu(s), ${prog} session(s) programmée(s), ${A.length} apprenants. Demande-moi le pipeline, les prospects chauds, les sessions, les apprenants, le calendrier, la boîte de réception ou le catalogue.`,
    `Overview: ${P.length} prospects, ${data.diagEnAttente} diagnostic(s) to validate, ${nonLus} unread message(s), ${prog} scheduled session(s), ${A.length} learners. Ask me about the pipeline, hot prospects, sessions, learners, calendar, inbox or catalogue.`,
    `نظرة عامة: ${P.length} عميلاً محتملاً، ${data.diagEnAttente} تشخيص بانتظار الاعتماد، ${nonLus} رسالة غير مقروءة، ${prog} جلسة مجدولة، ${A.length} متدرّباً. اسألوني عن مسار المبيعات أو العملاء المحتملين الأكثر حرارة أو الجلسات أو المتدرّبين أو التقويم أو صندوق الوارد أو الكتالوج.`,
  )
}
