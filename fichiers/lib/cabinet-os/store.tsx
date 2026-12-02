'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { etapesPipelinePourVertical, type EtapePipeline } from '@/lib/vocabulaire'
import { EMPTY_DATA, type Canal, type ConvMsg, type Data, type Diag, type Evt, type Lang, type Note, type Offre, type Prospect, type Session } from './types'
import { makeDemo } from './demo'

type Mode = 'loading' | 'live' | 'demo'
type Toast = { id: number; msg: string; kind: 'ok' | 'err' }
type Me = { id: string; name: string; role: string; photo: string | null }

type Ctx = {
  mode: Mode
  data: Data
  clientId: string | null
  clientName: string
  logo: string | null
  me: Me | null
  lang: Lang
  setLang: (l: Lang) => void
  tr: (fr: string, en: string) => string
  dark: boolean
  toggleDark: () => void
  etapes: EtapePipeline[]
  hasOrigin: boolean
  toasts: Toast[]
  notify: (msg: string, kind?: 'ok' | 'err') => void
  reload: () => Promise<void>
  enterDemo: () => void
  moveStage: (id: string, etape: string) => Promise<void>
  updateProspect: (id: string, patch: Partial<Prospect>) => Promise<void>
  addProspect: (p: { nom: string; entreprise_ou_objectif?: string; poste_ou_budget?: string; telephone?: string; email?: string; country?: string; origine_type?: 'outbound' | 'inbound'; origine_source?: string }) => Promise<boolean>
  addNote: (targetId: string, contenu: string) => Promise<void>
  addEvent: (e: Omit<Evt, 'id'>) => Promise<boolean>
  removeEvent: (id: string) => Promise<void>
  addOffre: (o: Omit<Offre, 'id'>) => Promise<boolean>
  api: (path: string, body: unknown) => Promise<{ ok: boolean; status: number; json: any }>
  addSession: (s: Omit<Session, 'id'>) => Promise<boolean>
  updateSession: (id: string, patch: Partial<Session>) => Promise<void>
  removeSession: (id: string) => Promise<void>
  patchDiag: (id: string, patch: Partial<Diag>) => void
  markRead: (msgs: ConvMsg[]) => Promise<void>
  sendMessage: (m: { target_id: string; canal: Canal; contenu: string }) => Promise<boolean>
  logIncoming: (m: { target_id: string; canal: Canal; contenu: string }) => Promise<boolean>
}

const CANAUX_LISTE: Canal[] = ['whatsapp', 'email', 'linkedin', 'facebook', 'sms']
const statsVides = (): Data['stats'] => ({ whatsapp: { recus: 0, nonLus: 0 }, email: { recus: 0, nonLus: 0 }, linkedin: { recus: 0, nonLus: 0 }, facebook: { recus: 0, nonLus: 0 }, sms: { recus: 0, nonLus: 0 } })

const C = createContext<Ctx | null>(null)
export const useCab = () => {
  const c = useContext(C)
  if (!c) throw new Error('useCab outside provider')
  return c
}

const THEME_KEY = 'cab_theme'
const LANG_KEY = 'cab_lang'
const uid = () => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

const TARGET_COLS =
  'id, nom, entreprise_ou_objectif, poste_ou_budget, telephone, email, country, statut, etape_pipeline, segment_categorie, segment_urgence, score_chaleur, nb_relances, derniere_relance_at, created_at, assigne_a, signal_ia, dernier_canal_contact, linkedin_url, source_scraping'
const OFFRE_COLS = 'id, nom, description, prix, devise, duree, public_cible, mode_facturation, thematique, format, mode_delivrance, usp'
const EVENT_COLS = 'id, titre, description, date_evenement, type, lien, heure_debut, duree_minutes, lieu, target_id'

export function CabinetProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('loading')
  const [data, setData] = useState<Data>(EMPTY_DATA)
  const [clientId, setClientId] = useState<string | null>(null)
  const [clientName, setClientName] = useState('PiloBrain')
  const [logo, setLogo] = useState<string | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [lang, setLangState] = useState<Lang>('fr')
  const [dark, setDark] = useState(false)
  const [hasOrigin, setHasOrigin] = useState(true)
  const [toasts, setToasts] = useState<Toast[]>([])

  const notify = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800)
  }, [])

  const setLang = (l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(LANG_KEY, l)
    } catch {}
  }
  const toggleDark = () =>
    setDark((d) => {
      try {
        localStorage.setItem(THEME_KEY, d ? 'light' : 'dark')
      } catch {}
      return !d
    })
  const tr = useCallback((fr: string, en: string) => (lang === 'en' ? en : fr), [lang])
  const etapes = useMemo(() => etapesPipelinePourVertical(null, lang), [lang])

  const enterDemo = useCallback(() => {
    setData(makeDemo())
    setMode('demo')
    setHasOrigin(true)
  }, [])

  const load = useCallback(
    async (cid: string) => {
      // Chaque requete tente d'abord les colonnes de la migration 84, puis retombe sur les colonnes d'origine si elle n'est pas encore executee
      let origin = true
      let tq: { data: any; error: any } = await supabase.from('targets').select(`${TARGET_COLS}, origine_type, origine_source`).eq('client_id', cid).order('created_at', { ascending: false })
      if (tq.error) {
        origin = false
        tq = await supabase.from('targets').select(TARGET_COLS).eq('client_id', cid).order('created_at', { ascending: false })
      }
      setHasOrigin(origin)
      let oq: { data: any; error: any } = await supabase.from('catalogue_offres').select(`${OFFRE_COLS}, type_service`).eq('client_id', cid).order('created_at', { ascending: false })
      if (oq.error) oq = await supabase.from('catalogue_offres').select(OFFRE_COLS).eq('client_id', cid).order('created_at', { ascending: false })
      const eq = await supabase.from('calendrier_entrees').select(EVENT_COLS).eq('client_id', cid).order('date_evenement', { ascending: true }).order('heure_debut', { ascending: true })
      const mq = await supabase.from('messages_recus').select('id, target_id, canal, contenu, expediteur, lu, created_at, targets(nom)').eq('client_id', cid).order('created_at', { ascending: false }).limit(500)
      const cq = await supabase.from('conversation_messages').select('id, target_id, canal, direction, contenu, lu, created_at, cree_manuellement').eq('client_id', cid).order('created_at', { ascending: false }).limit(500)
      const inboxOk = !cq.error
      const inbox: ConvMsg[] = [
        ...((mq.data ?? []) as unknown as Data['messages']).map((m) => ({ key: `r${m.id}`, source: 'recu' as const, id: m.id, target_id: m.target_id, canal: (m.canal ?? 'email') as Canal, direction: 'entrant' as const, contenu: m.contenu ?? '', lu: m.lu, created_at: m.created_at, expediteur: m.expediteur })),
        ...((cq.data ?? []) as any[]).map((m) => ({ key: `c${m.id}`, source: 'conv' as const, id: m.id as string, target_id: m.target_id as string | null, canal: m.canal as Canal, direction: m.direction as 'entrant' | 'sortant', contenu: m.contenu as string, lu: m.lu as boolean, created_at: m.created_at as string, manuel: m.cree_manuellement as boolean })),
      ]
      // Totaux exacts par canal (comptage en base, pas limite aux 500 derniers messages)
      const stats = statsVides()
      const compte = async (table: string, canal: Canal, nonLu: boolean) => {
        let q = supabase.from(table).select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('canal', canal)
        if (table === 'conversation_messages') q = q.eq('direction', 'entrant')
        if (nonLu) q = q.eq('lu', false)
        const r = await q
        return r.count ?? 0
      }
      await Promise.all(
        CANAUX_LISTE.flatMap((c) => {
          const tables = ['messages_recus', ...(inboxOk ? ['conversation_messages'] : [])].filter((t) => t !== 'messages_recus' || c === 'whatsapp' || c === 'email')
          return tables.map(async (t) => {
            const [a, b] = await Promise.all([compte(t, c, false), compte(t, c, true)])
            stats[c].recus += a
            stats[c].nonLus += b
          })
        })
      )
      const nq = await supabase.from('notes_cibles').select('id, target_id, contenu, created_at').eq('client_id', cid).order('created_at', { ascending: false })
      const da = await supabase.from('diagnostics').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('statut_validation', 'en_attente_validation')
      const dv = await supabase.from('diagnostics').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('statut_validation', 'valide_par_expert')
      const dq = await supabase.from('diagnostics').select('id, target_id, token_acces, phrase_brute_prospect, json_ia_brouillon, recommandations_json, lien_ouvert_at, commentaire_expert, statut_validation, created_at, targets(nom)').eq('client_id', cid).order('created_at', { ascending: false }).limit(300)
      const sq = await supabase.from('sessions_formation').select('id, offre_id, titre, type_service, date_session, heure_debut, duree_minutes, lieu, places, inscrits, statut, satisfaction, chiffre_affaires, resultat').eq('client_id', cid).order('date_session', { ascending: true })
      const notes: Record<string, Note[]> = {}
      for (const n of (nq.data ?? []) as Note[]) (notes[n.target_id] ||= []).push(n)
      setData({
        prospects: (tq.data ?? []) as unknown as Prospect[],
        offres: ((oq.data ?? []) as unknown as Offre[]).map((o) => ({ ...o, type_service: o.type_service ?? 'formation' })),
        events: (eq.data ?? []) as unknown as Evt[],
        messages: (mq.data ?? []) as unknown as Data['messages'],
        notes,
        diagnostics: (dq.data ?? []) as unknown as Diag[],
        sessions: (sq.error ? [] : sq.data ?? []) as unknown as Session[],
        sessionsOk: !sq.error,
        inbox,
        stats,
        inboxOk,
        diagEnAttente: da.count ?? 0,
        diagValides: dv.count ?? 0,
      })
    },
    []
  )

  useEffect(() => {
    try {
      setDark(localStorage.getItem(THEME_KEY) === 'dark')
      const l = localStorage.getItem(LANG_KEY)
      if (l === 'fr' || l === 'en' || l === 'ar') setLangState(l)
    } catch {}
    ;(async () => {
      const { data: s } = await supabase.auth.getSession()
      if (!s.session) {
        router.replace('/auth')
        return
      }
      const { data: cu } = await supabase.from('client_users').select('id, client_id, role, nom_complet, photo_url').eq('auth_user_id', s.session.user.id).single()
      if (!cu) {
        enterDemo()
        return
      }
      setMe({ id: cu.id, name: cu.nom_complet ?? s.session.user.email ?? 'Membre', role: cu.role ?? 'membre', photo: cu.photo_url ?? null })
      const { data: cl } = await supabase.from('clients').select('id, nom_entreprise, logo_url, langue_preferee').eq('id', cu.client_id).single()
      setClientId(cu.client_id)
      if (cl) {
        setClientName(cl.nom_entreprise ?? 'PiloBrain')
        setLogo(cl.logo_url ?? null)
        try {
          if (!localStorage.getItem(LANG_KEY) && (cl.langue_preferee === 'fr' || cl.langue_preferee === 'en' || cl.langue_preferee === 'ar')) setLangState(cl.langue_preferee)
        } catch {}
      }
      await load(cu.client_id)
      setMode('live')
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reload = useCallback(async () => {
    if (mode === 'live' && clientId) await load(clientId)
  }, [mode, clientId, load])

  const live = mode === 'live' && !!clientId

  const updateProspect: Ctx['updateProspect'] = async (id, patch) => {
    setData((d) => ({ ...d, prospects: d.prospects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }))
    if (live) {
      const { error } = await supabase.from('targets').update(patch).eq('id', id)
      if (error) {
        notify(error.message, 'err')
        await reload()
      }
    }
  }

  // Meme regle que le dashboard actuel : une cible qui quitte "nouveau" passe aussi au statut "contacte"
  const moveStage: Ctx['moveStage'] = async (id, etape) => {
    const p = data.prospects.find((x) => x.id === id)
    if (!p || p.etape_pipeline === etape) return
    await updateProspect(id, { etape_pipeline: etape, statut: etape === 'nouveau' ? 'nouveau' : 'contacte' })
    const lbl = etapes.find((e) => e.etape === etape)?.label ?? etape
    notify(`${p.nom} → ${lbl}`)
  }

  const addProspect: Ctx['addProspect'] = async (p) => {
    const base = {
      nom: p.nom.trim(),
      entreprise_ou_objectif: p.entreprise_ou_objectif?.trim() || null,
      poste_ou_budget: p.poste_ou_budget?.trim() || null,
      telephone: p.telephone?.trim() || null,
      email: p.email?.trim() || null,
      country: p.country || 'TN',
    }
    if (!base.nom) return false
    if (!live) {
      setData((d) => ({ ...d, prospects: [{ id: uid(), ...base, statut: 'nouveau', etape_pipeline: 'nouveau', created_at: new Date().toISOString(), origine_type: p.origine_type ?? 'outbound', origine_source: p.origine_source ?? 'import' }, ...d.prospects] }))
      return true
    }
    const row: Record<string, unknown> = { client_id: clientId, ...base, statut: 'nouveau', etape_pipeline: 'nouveau' }
    if (hasOrigin) {
      row.origine_type = p.origine_type ?? 'outbound'
      row.origine_source = p.origine_source ?? null
    }
    const { error } = await supabase.from('targets').insert(row)
    if (error) {
      notify(error.message, 'err')
      return false
    }
    await reload()
    return true
  }

  const addNote: Ctx['addNote'] = async (targetId, contenu) => {
    const c = contenu.trim()
    if (!c) return
    if (!live) {
      setData((d) => ({ ...d, notes: { ...d.notes, [targetId]: [{ id: uid(), target_id: targetId, contenu: c, created_at: new Date().toISOString() }, ...(d.notes[targetId] ?? [])] } }))
      return
    }
    const { error } = await supabase.from('notes_cibles').insert({ target_id: targetId, client_id: clientId, auteur_id: me?.id ?? null, contenu: c })
    if (error) return notify(error.message, 'err')
    await reload()
  }

  const addEvent: Ctx['addEvent'] = async (e) => {
    if (!live) {
      setData((d) => ({ ...d, events: [...d.events, { ...e, id: uid() }] }))
      return true
    }
    const { error } = await supabase.from('calendrier_entrees').insert({ client_id: clientId, ...e })
    if (error) {
      notify(error.message, 'err')
      return false
    }
    await reload()
    return true
  }

  const removeEvent: Ctx['removeEvent'] = async (id) => {
    setData((d) => ({ ...d, events: d.events.filter((x) => x.id !== id) }))
    if (live) {
      const { error } = await supabase.from('calendrier_entrees').delete().eq('id', id)
      if (error) notify(error.message, 'err')
    }
  }

  const addOffre: Ctx['addOffre'] = async (o) => {
    if (!live) {
      setData((d) => ({ ...d, offres: [{ ...o, id: uid() }, ...d.offres] }))
      return true
    }
    const row: Record<string, unknown> = { client_id: clientId, ...o }
    let { error } = await supabase.from('catalogue_offres').insert(row)
    if (error) {
      // migration 84 pas encore executee : on enregistre sans le type de service
      const { type_service: _t, ...sans } = row
      void _t
      ;({ error } = await supabase.from('catalogue_offres').insert(sans))
    }
    if (error) {
      notify(error.message, 'err')
      return false
    }
    await reload()
    return true
  }

  const api: Ctx['api'] = async (path, body) => {
    const { data: ses } = await supabase.auth.getSession()
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ses.session?.access_token ?? ''}` },
      body: JSON.stringify(body),
    })
    const json = await res.json().catch(() => ({}))
    return { ok: res.ok, status: res.status, json }
  }

  const addSession: Ctx['addSession'] = async (x) => {
    if (!live) {
      setData((d) => ({ ...d, sessions: [...d.sessions, { ...x, id: uid() }] }))
      return true
    }
    const { error } = await supabase.from('sessions_formation').insert({ client_id: clientId, ...x })
    if (error) {
      notify(error.message, 'err')
      return false
    }
    await reload()
    return true
  }
  const updateSession: Ctx['updateSession'] = async (id, patch) => {
    setData((d) => ({ ...d, sessions: d.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
    if (live) {
      const { error } = await supabase.from('sessions_formation').update(patch).eq('id', id)
      if (error) notify(error.message, 'err')
    }
  }
  const removeSession: Ctx['removeSession'] = async (id) => {
    setData((d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== id) }))
    if (live) {
      const { error } = await supabase.from('sessions_formation').delete().eq('id', id)
      if (error) notify(error.message, 'err')
    }
  }

  const markRead: Ctx['markRead'] = async (msgs) => {
    const aLire = msgs.filter((m) => m.direction === 'entrant' && !m.lu)
    if (aLire.length === 0) return
    const ids = new Set(aLire.map((m) => m.key))
    setData((d) => {
      const stats = { ...d.stats }
      for (const m of aLire) stats[m.canal] = { ...stats[m.canal], nonLus: Math.max(0, stats[m.canal].nonLus - 1) }
      return { ...d, stats, inbox: d.inbox.map((m) => (ids.has(m.key) ? { ...m, lu: true } : m)), messages: d.messages.map((m) => (aLire.some((x) => x.source === 'recu' && x.id === m.id) ? { ...m, lu: true } : m)) }
    })
    if (live) {
      const r = aLire.filter((m) => m.source === 'recu').map((m) => m.id)
      const c = aLire.filter((m) => m.source === 'conv').map((m) => m.id)
      if (r.length) await supabase.from('messages_recus').update({ lu: true }).in('id', r)
      if (c.length) await supabase.from('conversation_messages').update({ lu: true }).in('id', c)
    }
  }

  const ajouteLocal = (target_id: string, canal: Canal, contenu: string, direction: 'entrant' | 'sortant') =>
    setData((d) => ({ ...d, inbox: [...d.inbox, { key: `l${uid()}`, source: 'conv', id: uid(), target_id, canal, direction, contenu, lu: direction === 'sortant', created_at: new Date().toISOString(), manuel: true }], stats: direction === 'entrant' ? { ...d.stats, [canal]: { recus: d.stats[canal].recus + 1, nonLus: d.stats[canal].nonLus + 1 } } : d.stats }))

  const sendMessage: Ctx['sendMessage'] = async ({ target_id, canal, contenu }) => {
    const txt = contenu.trim()
    if (!txt) return false
    if (!live) {
      ajouteLocal(target_id, canal, txt, 'sortant')
      return true
    }
    if (canal === 'whatsapp' || canal === 'email') {
      const r = await api('/api/cabinet/repondre', { target_id, canal, message: txt })
      if (!r.ok) {
        notify(r.json.error ?? 'Échec de l’envoi', 'err')
        return false
      }
      if (r.json.journal === false) notify('Envoyé, mais non journalisé : exécutez 86_cabinet_inbox.sql.', 'err')
      await reload()
      return true
    }
    const { error } = await supabase.from('conversation_messages').insert({ client_id: clientId, target_id, canal, direction: 'sortant', contenu: txt, lu: true, auteur_id: me?.id ?? null, cree_manuellement: true })
    if (error) {
      notify(error.message, 'err')
      return false
    }
    await reload()
    return true
  }

  const logIncoming: Ctx['logIncoming'] = async ({ target_id, canal, contenu }) => {
    const txt = contenu.trim()
    if (!txt) return false
    if (!live) {
      ajouteLocal(target_id, canal, txt, 'entrant')
      return true
    }
    const { error } = await supabase.from('conversation_messages').insert({ client_id: clientId, target_id, canal, direction: 'entrant', contenu: txt, lu: false, auteur_id: me?.id ?? null, cree_manuellement: true })
    if (error) {
      notify(error.message, 'err')
      return false
    }
    await reload()
    return true
  }

  const patchDiag: Ctx['patchDiag'] = (id, patch) => setData((d) => ({ ...d, diagnostics: d.diagnostics.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))

  const value: Ctx = {
    mode, data, clientId, clientName, logo, me, lang, setLang, tr, dark, toggleDark, etapes, hasOrigin, toasts, notify, reload, enterDemo,
    moveStage, updateProspect, addProspect, addNote, addEvent, removeEvent, addOffre, api, addSession, updateSession, removeSession, patchDiag, markRead, sendMessage, logIncoming,
  }
  return <C.Provider value={value}>{children}</C.Provider>
}
