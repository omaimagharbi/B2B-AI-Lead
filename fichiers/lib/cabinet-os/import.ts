// Import de prospects depuis un fichier CSV (export d'Excel ou de Google Sheets) : analyse, reconnaissance des colonnes, nettoyage, doublons.
export type LigneImport = { nom: string; entreprise: string | null; poste: string | null; email: string | null; telephone: string | null; pays: string | null; secteur: string | null; budget: number | null; service: string | null }
export type ResultatAnalyse = { lignes: LigneImport[]; ignorees: number; colonnes: string[]; manquantes: string[]; erreur?: string }

const MAX_LIGNES = 2000
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const ALIAS: Record<keyof LigneImport, string[]> = {
  nom: ['nom', 'name', 'nom complet', 'full name', 'contact', 'prenom nom'],
  entreprise: ['entreprise', 'societe', 'company', 'organisation', 'organisme', 'structure'],
  poste: ['poste', 'fonction', 'titre', 'job', 'title', 'role', 'profil'],
  email: ['email', 'e mail', 'mail', 'courriel'],
  telephone: ['telephone', 'tel', 'phone', 'mobile', 'whatsapp', 'gsm'],
  pays: ['pays', 'country', 'code pays'],
  secteur: ['secteur', 'secteur d activite', 'sector', 'industrie', 'industry'],
  budget: ['budget', 'budget tnd', 'montant'],
  service: ['service', 'service vise', 'besoin', 'formation', 'offre'],
}

/** Decoupe un CSV (separateur , ; ou tabulation, guillemets) en lignes de cellules. */
export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const premiere = t.split('\n', 1)[0] ?? ''
  const sep = [';', '\t', ','].map((c) => [c, premiere.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const lignes: string[][] = []
  let cell = '', ligne: string[] = [], q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === sep) { ligne.push(cell); cell = '' }
    else if (c === '\n') { ligne.push(cell); lignes.push(ligne); ligne = []; cell = '' }
    else cell += c
  }
  if (cell !== '' || ligne.length) { ligne.push(cell); lignes.push(ligne) }
  return lignes.filter((l) => l.some((x) => x.trim()))
}

const num = (v: string) => { const n = parseFloat(v.replace(/[^\d,.\-]/g, '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
// Neutralise les formules de tableur (=, +, -, @) en debut de cellule : ces textes pourraient etre reexportes
const propre = (v: string | undefined, max = 200) => { const x = (v ?? '').replace(/\s+/g, ' ').trim().slice(0, max); return x ? x : null }

export function analyserCsv(texte: string, codesPays: Record<string, string> = {}): ResultatAnalyse {
  const l = lireCsv(texte)
  if (l.length < 2) return { lignes: [], ignorees: 0, colonnes: [], manquantes: [], erreur: 'vide' }
  const entetes = l[0].map(norm)
  const idx: Partial<Record<keyof LigneImport, number>> = {}
  for (const k of Object.keys(ALIAS) as (keyof LigneImport)[]) { const i = entetes.findIndex((h) => ALIAS[k].includes(h)); if (i >= 0) idx[k] = i }
  if (idx.nom == null) return { lignes: [], ignorees: 0, colonnes: Object.keys(idx), manquantes: ['nom'], erreur: 'nom' }
  const cell = (r: string[], k: keyof LigneImport) => (idx[k] == null ? undefined : r[idx[k] as number])
  const out: LigneImport[] = []
  let ignorees = 0
  for (const r of l.slice(1, MAX_LIGNES + 1)) {
    const nom = propre(cell(r, 'nom'), 120)
    if (!nom) { ignorees++; continue }
    const emailBrut = propre(cell(r, 'email'), 160)?.toLowerCase() ?? null
    const email = emailBrut && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailBrut) ? emailBrut : null
    const tel = propre(cell(r, 'telephone'), 30)?.replace(/[^\d+]/g, '') ?? null
    const paysBrut = propre(cell(r, 'pays'), 40)
    const pays = paysBrut ? (/^[A-Za-z]{2}$/.test(paysBrut) ? paysBrut.toUpperCase() : codesPays[norm(paysBrut)] ?? null) : null
    out.push({ nom, entreprise: propre(cell(r, 'entreprise')), poste: propre(cell(r, 'poste')), email, telephone: tel && tel.replace(/\D/g, '').length >= 6 ? tel : null, pays, secteur: propre(cell(r, 'secteur'), 80), budget: cell(r, 'budget') ? num(cell(r, 'budget')!) : null, service: propre(cell(r, 'service'), 120) })
  }
  return { lignes: out, ignorees: ignorees + Math.max(0, l.length - 1 - MAX_LIGNES), colonnes: Object.keys(idx), manquantes: (['email', 'telephone'] as const).filter((k) => idx[k] == null) }
}

/** Retire les doublons (meme e-mail, meme telephone, ou meme nom + entreprise) dans le fichier et par rapport aux prospects existants. */
export function sansDoublons(lignes: LigneImport[], existants: { nom: string; entreprise_ou_objectif: string | null; email: string | null; telephone: string | null }[]) {
  const emails = new Set<string>(), tels = new Set<string>(), noms = new Set<string>()
  const chiffres = (t: string | null) => (t ?? '').replace(/\D/g, '')
  for (const e of existants) { if (e.email) emails.add(e.email.toLowerCase()); if (chiffres(e.telephone)) tels.add(chiffres(e.telephone)); noms.add(norm(e.nom + ' ' + (e.entreprise_ou_objectif ?? ''))) }
  const gardees: LigneImport[] = []
  let doublons = 0
  for (const l of lignes) {
    const cn = norm(l.nom + ' ' + (l.entreprise ?? ''))
    if ((l.email && emails.has(l.email)) || (chiffres(l.telephone) && tels.has(chiffres(l.telephone))) || noms.has(cn)) { doublons++; continue }
    if (l.email) emails.add(l.email); if (chiffres(l.telephone)) tels.add(chiffres(l.telephone)); noms.add(cn)
    gardees.push(l)
  }
  return { gardees, doublons }
}
