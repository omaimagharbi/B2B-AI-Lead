'use client'

import { lib } from '@/lib/cabinet-os/helpers'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Bot, Send } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useCab } from '@/lib/cabinet-os/store'
import { Card, PageHead } from '@/lib/cabinet-os/ui'
import { PANNEAU, SUGGESTIONS, construireContexte, lib3, repondreLocal, type Membre } from '@/lib/cabinet-os/assistant'

type Tour = { role: 'user' | 'bot'; texte: string; note?: string }

// Assistant IA du cabinet : repond a partir des donnees de tous les modules, en lecture seule (il n'envoie rien et ne modifie rien).
const ROLES: Record<string, [string, string, string]> = {
  proprietaire: ['Propriétaire', 'Owner', 'المالك'], admin: ['Admin', 'Admin', 'مشرف'], directeur_commercial: ['Directeur commercial', 'Sales director', 'المدير التجاري'], membre: ['Commercial', 'Sales rep', 'مندوب مبيعات'],
}

export default function Page() {
  return <Suspense fallback={null}><Inner /></Suspense>
}

function Inner() {
  const { data, tr, lang, mode, clientName, clientId, etapes } = useCab()
  const params = useSearchParams()
  const [equipe, setEquipe] = useState<Membre[]>([])
  const dejaEnvoye = useRef(false)
  const idx = lang === 'en' ? 1 : lang === 'ar' ? 2 : 0
  // Equipe : lue une fois (noms et roles seulement) pour repondre a « Qui fait quoi dans l'equipe ? »
  useEffect(() => {
    if (mode !== 'live' || !clientId) { setEquipe([{ nom: 'Omaima Gharbi', role: ROLES.proprietaire[idx] }, { nom: 'Assistante commerciale', role: ROLES.membre[idx] }]); return }
    supabase.from('client_users').select('nom_complet, role').eq('client_id', clientId).then(({ data: m }) => setEquipe(((m ?? []) as { nom_complet: string | null; role: string | null }[]).map((x) => ({ nom: x.nom_complet ?? '—', role: (ROLES[x.role ?? 'membre'] ?? ROLES.membre)[idx] }))))
  }, [mode, clientId, idx])
  const [tours, setTours] = useState<Tour[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }) }, [tours, busy])
  const contexte = useMemo(() => construireContexte(data, etapes, clientName, equipe), [data, etapes, clientName, equipe])
  const l2: 'fr' | 'en' | 'ar' = lang

  useEffect(() => {
    const q = params.get('q')
    if (q && !dejaEnvoye.current) { dejaEnvoye.current = true; envoyer(q.slice(0, 1000)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  const envoyer = async (texte: string) => {
    const question = texte.trim()
    if (!question || busy) return
    setInput('')
    const historique = tours.filter((t) => !t.note).map((t) => ({ role: t.role, texte: t.texte }))
    setTours((x) => [...x, { role: 'user', texte: question }])
    setBusy(true)
    try {
      if (mode !== 'live') {
        setTours((x) => [...x, { role: 'bot', texte: repondreLocal(question, data, etapes, l2, equipe), note: tr('Mode démo : réponse calculée sur les données d’exemple, sans IA.', 'Demo mode: answer computed from the sample data, without AI.') }])
        return
      }
      const { data: s } = await supabase.auth.getSession()
      const res = await fetch('/api/cabinet/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token ?? ''}` },
        body: JSON.stringify({ question, contexte, historique, langue: lang }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok && j.reponse) setTours((x) => [...x, { role: 'bot', texte: j.reponse }])
      else setTours((x) => [...x, { role: 'bot', texte: repondreLocal(question, data, etapes, l2, equipe), note: tr('L’IA est indisponible (clé non configurée ou service en panne) : réponse calculée directement sur vos données.', 'AI is unavailable (key not configured or service down): answer computed directly from your data.') }])
    } catch {
      setTours((x) => [...x, { role: 'bot', texte: repondreLocal(question, data, etapes, l2, equipe), note: tr('Connexion impossible : réponse calculée directement sur vos données.', 'Connection failed: answer computed directly from your data.') }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead title={tr('Assistant IA', 'AI Assistant')} sub={tr('Il connaît vos prospects, le pipeline, le catalogue, les sessions, les apprenants, le calendrier et la boîte de réception. Il répond, mais n’envoie rien et ne modifie rien.', 'It knows your prospects, pipeline, catalogue, sessions, learners, calendar and inbox. It answers, but sends and changes nothing.')} />
      <div className="cab-asst-grid">
      <Card pad={false}>
        <div className="flex flex-col" style={{ height: 'calc(100vh - 250px)', minHeight: 420 }}>
          <div className="flex-1 overflow-y-auto cab-scroll flex flex-col gap-3 p-4">
            <div className="flex justify-start">
              <div className="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] flex gap-2" style={{ background: 'var(--soft)', border: '1px solid var(--border)' }}>
                <Bot size={16} style={{ color: '#C9A24B', flexShrink: 0, marginTop: 2 }} />
                <span>{tr('Bonjour ! Posez-moi une question sur votre activité : prospects à relancer, sessions, apprenants, rendez-vous, messages non lus…', 'Hello! Ask me about your activity: prospects to follow up, sessions, learners, appointments, unread messages…')}</span>
              </div>
            </div>
            {tours.map((t, i) => (
              <div key={i} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[88%]">
                  <div className="rounded-2xl px-3.5 py-2.5 text-[13px] whitespace-pre-wrap" style={t.role === 'user' ? { background: '#1F6F78', color: '#fff' } : { background: 'var(--soft)', border: '1px solid var(--border)' }}>{t.texte}</div>
                  {t.note && <div className="text-[11px] mt-1 t-muted">{t.note}</div>}
                </div>
              </div>
            ))}
            {busy && <div className="cab-dots t-muted"><span /><span /><span /></div>}
            <div ref={fin} />
          </div>
          <div className="flex flex-wrap gap-2 px-4 pb-2">
            {SUGGESTIONS.map((s) => <button key={s.fr} className="cab-chip" disabled={busy} onClick={() => envoyer(lib(s, lang))}>{lib(s, lang)}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); envoyer(input) }} className="flex gap-2 p-4 pt-2">
            <input className="cab-input" value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)} placeholder={tr('Posez votre question…', 'Ask your question…')} />
            <button type="submit" disabled={busy || !input.trim()} className="cab-btn cab-btn-primary" aria-label={tr('Envoyer', 'Send')}><Send size={15} /></button>
          </form>
        </div>
      </Card>
      <Card>
        <div className="font-semibold mb-3">{tr('Ce que je peux faire', 'What I can do', 'ما يمكنني فعله')}</div>
        <div className="cab-asst-panel">
          {PANNEAU.map((g) => (
            <div key={g.cat.fr} className="mb-3">
              <div className="text-[13px] font-bold mb-1.5">{lib3(g.cat, lang)}</div>
              {g.items.map((it) => (
                <button key={it.fr} disabled={busy} onClick={() => envoyer(lib3(it, lang))} className="cab-asst-item">{lib3(it, lang)}</button>
              ))}
            </div>
          ))}
        </div>
      </Card>
      </div>
    </>
  )
}
