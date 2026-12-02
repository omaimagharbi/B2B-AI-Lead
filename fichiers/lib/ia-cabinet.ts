// Appel IA partage par les routes cabinet : Gemini d'abord, Anthropic en secours (memes cles que le reste de la plateforme).
const TIMEOUT_IA_MS = 20_000

export type ResultatIA = { texte: string } | { erreur: 'non_configuree' | 'indisponible' }

async function viaGemini(system: string, utilisateur: string, apiKey: string): Promise<string> {
  const modele = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash'
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_IA_MS)
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: utilisateur }] }] }),
      signal: ctl.signal,
    })
    if (!res.ok) throw new Error(`Gemini ${res.status}`)
    const d = await res.json()
    return d.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
  } finally {
    clearTimeout(timer)
  }
}

async function viaAnthropic(system: string, utilisateur: string, apiKey: string): Promise<string> {
  const Anthropic = (await import('@anthropic-ai/sdk')).default
  const anthropic = new Anthropic({ apiKey, timeout: TIMEOUT_IA_MS })
  const msg = await anthropic.messages.create({ model: 'claude-sonnet-5', max_tokens: 600, system, messages: [{ role: 'user', content: utilisateur }] })
  const bloc = msg.content.find((b) => b.type === 'text')
  return bloc && 'text' in bloc ? bloc.text : ''
}

export async function appelerIA(system: string, utilisateur: string): Promise<ResultatIA> {
  const gemini = process.env.GEMINI_API_KEY
  const anthropic = process.env.ANTHROPIC_API_KEY
  if (!gemini && !anthropic) return { erreur: 'non_configuree' }
  if (gemini) {
    try {
      const t = await viaGemini(system, utilisateur, gemini)
      if (t.trim()) return { texte: t.trim() }
    } catch (e) {
      console.error('Gemini indisponible (cabinet):', e)
    }
  }
  if (anthropic) {
    try {
      const t = await viaAnthropic(system, utilisateur, anthropic)
      if (t.trim()) return { texte: t.trim() }
    } catch (e) {
      console.error('Anthropic indisponible (cabinet):', e)
    }
  }
  return { erreur: 'indisponible' }
}
