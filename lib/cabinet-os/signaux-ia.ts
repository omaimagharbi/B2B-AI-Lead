// Lecture defensive de la reponse de l'IA pour l'analyse d'un signal : on ne retient que des valeurs bornees
// et un service qui existe vraiment au catalogue du cabinet (jamais une valeur inventee ou injectee).
export type AnalyseSignal = { compatible: boolean; score: number; service: string | null; resume: string }

export function lireReponseIA(texte: string, nomsCatalogue: string[], seuil = 40): AnalyseSignal | null {
  const m = texte.match(/\{[\s\S]*\}/)
  if (!m) return null
  let j: any
  try { j = JSON.parse(m[0]) } catch { return null }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null
  const score = Math.max(0, Math.min(100, Math.round(Number(j.score) || 0)))
  const demande = typeof j.service === 'string' ? j.service.trim().toLowerCase() : ''
  const service = demande ? nomsCatalogue.find((n) => n.trim().toLowerCase() === demande) ?? null : null
  const resume = typeof j.resume === 'string' ? j.resume.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
  return { compatible: j.compatible === true && score >= seuil, score, service, resume }
}
