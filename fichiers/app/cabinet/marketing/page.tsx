'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { traduire } from '@/lib/i18n'
import { useCab } from '@/lib/cabinet-os/store'
import { Btn, Card, Empty, PageHead } from '@/lib/cabinet-os/ui'
import { fm } from '@/lib/cabinet-os/helpers'

type Onglet = 'donnees' | 'commercial' | 'marketing'
type Agregat = { canal: string; total: number; gagnes?: number; taux?: number }
type Strategie = {
  recommandationCommerciale: string
  recommandationMarketing: string | null
  parCanal: Agregat[]
  parSegment: Agregat[]
  historique: { id: string; recommandation_commerciale: string | null; recommandation_marketing: string | null; created_at: string }[]
  filtresRecommandes: { postes: string[]; secteur: string; taille: string } | null
  scriptAppel: string | null
  scriptLinkedin: string | null
  guideQualification: string[]
  ligneEditoriale: string | null
  leadMagnets: string[]
}
type Cal = { id: string; semaine: number; theme: string; format_suggere: string; angle_accroche: string; statut: string }
type Mat = { id: string; objection: string; angle_contenu: string; format_suggere: string }
type Cl = Record<string, any> // ligne `clients` (colonnes strategiques)

const COLS =
  'site_web, linkedin_url, facebook_url, instagram_url, positionnement_site, ligne_editoriale_reseaux, token_badge_public, taux_closing_historique, mots_cles_expertise, idees_recues_marche, motifs_rejet_passes, canaux_echoues, volume_equipe_commerciale, taille_min_salaries, taille_max_salaries, portee_geographique, villes_ciblees, reseaux_actifs, blog_actif, base_email_existante, budget_publicitaire, objectif_chiffre'

const DEMO_STRAT: Strategie = {
  recommandationCommerciale: 'Concentrez-vous sur les DRH et responsables formation des PME industrielles de Tunisie. Ouvrez avec un diagnostic gratuit plutôt qu’avec le catalogue.',
  recommandationMarketing: 'Publiez deux fois par semaine sur LinkedIn et animez un webinaire par mois : c’est votre canal le plus rentable.',
  parCanal: [{ canal: 'Webinaire', total: 14, gagnes: 5, taux: 36 }, { canal: 'LinkedIn', total: 31, gagnes: 6, taux: 19 }],
  parSegment: [{ canal: 'PME industrielles', total: 30, gagnes: 7, taux: 23 }],
  historique: [],
  filtresRecommandes: { postes: ['DRH', 'Responsable Formation'], secteur: 'Industrie', taille: 'pme' },
  scriptAppel: 'Bonjour {nom}, je suis Omaima (PiloBrain). J’aide les équipes projet à livrer à temps. Avez-vous 2 minutes ?',
  scriptLinkedin: 'Bonjour {nom}, vos équipes pilotent plusieurs projets en parallèle. Je propose un diagnostic gratuit pour repérer où vous perdez du temps.',
  guideQualification: ['Combien de chefs de projet et de projets simultanés ?', 'Qui décide du budget formation ?', 'Quel est votre calendrier de décision ?'],
  ligneEditoriale: 'Pédagogue et direct, appuyé sur des cas terrain, sans jargon corporate.',
  leadMagnets: ['Checklist : 10 signaux qu’un projet va déraper', 'Modèle de registre des risques'],
}

export default function Page() {
  const { mode, lang, tr, clientId, data, notify } = useCab()
  const T = useCallback((k: string) => traduire(lang, k), [lang])
  const [onglet, setOnglet] = useState<Onglet>('donnees')
  const [cl, setCl] = useState<Cl>({})
  const [f, setF] = useState<Record<string, any>>({ li: false, fb: false, ig: false, blog: false })
  const [strat, setStrat] = useState<Strategie | null>(null)
  const [cal, setCal] = useState<Cal[]>([])
  const [mat, setMat] = useState<Mat[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<Record<string, string | null>>({})
  const [copie, setCopie] = useState(false)
  const [msgFiltres, setMsgFiltres] = useState<string | null>(null)
  const live = mode === 'live' && !!clientId

  const appel = useCallback(async (methode: 'GET' | 'POST' | 'PATCH', chemin: string, corps?: unknown) => {
    const { data: s } = await supabase.auth.getSession()
    const res = await fetch(chemin, { method: methode, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token ?? ''}` }, body: corps === undefined ? undefined : JSON.stringify(corps) })
    return { ok: res.ok, json: await res.json().catch(() => ({})) }
  }, [])

  const hydrate = (c: Cl) => {
    setCl(c)
    setF({
      taux: c.taux_closing_historique?.toString() ?? '', mots: c.mots_cles_expertise ?? '', idees: c.idees_recues_marche ?? '', rejet: c.motifs_rejet_passes ?? '', canaux: c.canaux_echoues ?? '', volume: c.volume_equipe_commerciale ?? '',
      tmin: c.taille_min_salaries?.toString() ?? '', tmax: c.taille_max_salaries?.toString() ?? '', portee: c.portee_geographique ?? '', villes: c.villes_ciblees ?? '',
      li: Boolean(c.reseaux_actifs?.linkedin), fb: Boolean(c.reseaux_actifs?.facebook), ig: Boolean(c.reseaux_actifs?.instagram), blog: Boolean(c.blog_actif),
      base: c.base_email_existante ?? '', budget: c.budget_publicitaire ?? '', obj: c.objectif_chiffre ?? '',
    })
  }

  useEffect(() => {
    if (!live) { if (mode === 'demo') hydrate({ token_badge_public: null }); return }
    ;(async () => {
      const { data: row } = await supabase.from('clients').select(COLS).eq('id', clientId).single()
      if (row) hydrate(row as unknown as Cl)
      const r = await appel('GET', '/api/marketing/calendrier-editorial')
      if (r.ok) { setCal(r.json.calendrier ?? []); setMat(r.json.matrice ?? []) }
    })()
  }, [live, mode, clientId, appel])

  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }))
  const num = (v: string) => (v ? Number(v) : null)

  const enregistrer = async () => {
    setBusy('save')
    const maj = {
      taux_closing_historique: num(f.taux), mots_cles_expertise: f.mots?.trim() || null, idees_recues_marche: f.idees?.trim() || null, motifs_rejet_passes: f.rejet?.trim() || null,
      canaux_echoues: f.canaux?.trim() || null, volume_equipe_commerciale: f.volume?.trim() || null, reseaux_actifs: { linkedin: f.li, facebook: f.fb, instagram: f.ig }, blog_actif: f.blog,
      base_email_existante: f.base?.trim() || null, budget_publicitaire: f.budget || null, objectif_chiffre: f.obj?.trim() || null, taille_min_salaries: num(f.tmin), taille_max_salaries: num(f.tmax),
      portee_geographique: f.portee || null, villes_ciblees: f.villes?.trim() || null,
    }
    if (live) { const { error } = await supabase.from('clients').update(maj).eq('id', clientId); if (error) notify(error.message, 'err'); else { setCl({ ...cl, ...maj }); notify(tr('Enregistré', 'Saved')) } }
    else notify(tr('Mode démo : rien n’est enregistré.', 'Demo mode: nothing is saved.'))
    setBusy(null)
    return maj
  }

  const analyser = async (type: 'site' | 'reseaux') => {
    setBusy(type); setErr((e) => ({ ...e, [type]: null }))
    if (!live) { notify(tr('Mode démo : analyse non disponible.', 'Demo mode: analysis unavailable.')); setBusy(null); return }
    const r = await appel('POST', type === 'site' ? '/api/cabinet/analyser-site' : '/api/cabinet/analyser-reseaux')
    if (!r.ok) setErr((e) => ({ ...e, [type]: r.json.error ?? 'Erreur' }))
    else setCl((c) => (type === 'site' ? { ...c, positionnement_site: r.json.positionnement_site } : { ...c, ligne_editoriale_reseaux: r.json.ligne_editoriale_reseaux }))
    setBusy(null)
  }

  const generer = async () => {
    setBusy('gen')
    await enregistrer()
    if (!live) { setStrat(DEMO_STRAT); setOnglet('commercial'); setBusy(null); return }
    const r = await appel('POST', '/api/strategie/generer', {})
    if (r.ok) { setStrat(r.json as Strategie); setOnglet('commercial') } else notify(r.json.error ?? 'Erreur', 'err')
    setBusy(null)
  }

  const appliquer = async () => {
    if (!strat?.filtresRecommandes) return
    setBusy('filtres'); setMsgFiltres(null)
    if (live) { const r = await appel('POST', '/api/strategie/appliquer-filtres', strat.filtresRecommandes); if (r.ok) setMsgFiltres(`✅ ${traduire(lang, 'appliquer_onglet_ciblage')}`) }
    else setMsgFiltres(tr('Mode démo : filtres non appliqués.', 'Demo mode: filters not applied.'))
    setBusy(null)
  }

  const genererCalendrier = async () => {
    setBusy('cal'); setErr((e) => ({ ...e, cal: null }))
    if (!live) { setCal([{ id: 'c1', semaine: 1, theme: 'Pourquoi la certification PMP® sert sur le terrain', format_suggere: 'Post LinkedIn', angle_accroche: 'Un projet sur trois dérape.', statut: 'a_faire' }]); setMat([{ id: 'm1', objection: 'La certification PMP est trop théorique', angle_contenu: 'Trois cas de projets tunisiens menés avec les outils PMP®', format_suggere: 'Étude de cas LinkedIn' }]); setBusy(null); return }
    const r = await appel('POST', '/api/marketing/calendrier-editorial')
    if (!r.ok) setErr((e) => ({ ...e, cal: r.json.error ?? 'Erreur' }))
    else { const g = await appel('GET', '/api/marketing/calendrier-editorial'); if (g.ok) { setCal(g.json.calendrier ?? []); setMat(g.json.matrice ?? []) } }
    setBusy(null)
  }
  const basculer = async (e: Cal) => {
    const nv = e.statut === 'publie' ? 'a_faire' : 'publie'
    setCal((p) => p.map((x) => (x.id === e.id ? { ...x, statut: nv } : x)))
    if (live) await appel('PATCH', '/api/marketing/calendrier-editorial', { id: e.id, statut: nv })
  }

  const sessionsPassees = data.sessions.filter((s) => s.statut === 'terminee')
  const sessionsProg = data.sessions.filter((s) => s.statut === 'programmee')
  const fill = sessionsPassees.length ? Math.round((sessionsPassees.reduce((a, s) => a + s.inscrits, 0) / Math.max(1, sessionsPassees.reduce((a, s) => a + s.places, 0))) * 100) : 0
  const badgeUrl = cl.token_badge_public ? `/api/marketing/badge?token=${cl.token_badge_public}` : null
  const dateFr = useMemo(() => (iso: string) => new Date(iso).toLocaleString(locale(lang)), [lang])

  const aide = (txt: string) => <div className="text-[11.5px] t-muted mb-1">{txt}</div>
  const champ = (label: string, help: string | null, node: React.ReactNode) => <div><label className="cab-label">{label}</label>{help && aide(help)}{node}</div>
  const txt = (k: string, ph?: string, type = 'text') => <input className="cab-input" type={type} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} placeholder={ph} />
  const area = (k: string, ph?: string) => <textarea className="cab-textarea" style={{ minHeight: 60 }} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} placeholder={ph} />
  const carte = (titre: string, corps: React.ReactNode) => <Card className="mb-3"><div className="font-semibold mb-1.5">{titre}</div><div className="text-[13px]" style={{ whiteSpace: 'pre-line' }}>{corps}</div></Card>
  const vide = <div className="text-[13.5px] italic t-muted mb-3">{T('generer_dabord_strategie')}</div>

  const siteOk = Boolean(cl.site_web)
  const reseauxOk = Boolean(cl.linkedin_url || cl.facebook_url)
  const onglets: [Onglet, string][] = [['donnees', T('remplir_donnees')], ['commercial', T('strategie_commerciale')], ['marketing', T('strategie_marketing')]]

  return (
    <>
      <PageHead title={tr('Marketing / Sales / Stratégie', 'Marketing / Sales / Strategy', 'التسويق / المبيعات / الاستراتيجية')} sub={tr('Données, stratégie commerciale et stratégie marketing, générées à partir de votre catalogue, de vos cibles et de vos sessions.', 'Data, sales strategy and marketing strategy, generated from your catalogue, targets and sessions.')} />
      <div className="flex flex-wrap gap-1 mb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        {onglets.map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className="px-3.5 py-2.5 text-[14px]" style={{ borderBottom: `2px solid ${onglet === k ? '#15803D' : 'transparent'}`, color: onglet === k ? '#15803D' : 'var(--muted)', fontWeight: onglet === k ? 600 : 500 }}>{l}</button>)}
      </div>

      {onglet === 'donnees' && (
        <div className="grid gap-4">
          <div className="text-[13px] t-muted">{lang === 'ar' ? T('sources_ia_intro') : tr('L’IA se base sur trois sources déjà remplies ailleurs dans la plateforme :', 'The AI relies on three sources already filled in elsewhere on the platform:')}</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card><div className="font-semibold">📚 {tr('Catalogue', 'Catalogue', 'الكتالوج')}</div><div className="text-[12.5px] t-muted my-1.5">{data.offres.length} {tr('services renseignés', 'services listed')}</div><Link href="/cabinet/catalogue" className="text-[12.5px]" style={{ color: 'var(--blue)' }}>{T('aller_au_catalogue')}</Link></Card>
            <Card><div className="font-semibold">🎯 {T('historique_cibles')}</div><div className="text-[12.5px] t-muted my-1.5">{fm(data.prospects.length)} {tr('cibles au total', 'targets in total')}</div><Link href="/cabinet/prospects" className="text-[12.5px]" style={{ color: 'var(--blue)' }}>{T('aller_aux_cibles')}</Link></Card>
            <Card><div className="font-semibold">🗓️ {tr('Sessions', 'Sessions', 'الجلسات')}</div><div className="text-[12.5px] t-muted my-1.5">{sessionsProg.length} {tr('programmées', 'scheduled')} · {sessionsPassees.length} {tr('passées', 'past')}{sessionsPassees.length ? ` · ${tr('remplissage moyen', 'avg fill')} ${fill} %` : ''}</div><Link href="/cabinet/sessions" className="text-[12.5px]" style={{ color: 'var(--blue)' }}>{tr('Aller aux sessions →', 'Go to sessions →')}</Link></Card>
          </div>

          <Card>
            <div className="font-semibold">🧠 {T('inputs_strategiques')}</div>
            <div className="text-[12.5px] t-muted mb-3">{T('inputs_strategiques_intro')}</div>
            <div className="grid gap-3.5">
              {champ(T('taux_closing_label'), T('taux_closing_aide'), txt('taux', 'Ex: 15', 'number'))}
              {champ(T('mots_cles_expertise_label'), T('mots_cles_expertise_aide'), txt('mots', 'Ex: Management Agile, Conduite du changement, RSE & Climat'))}
              {champ(T('idees_recues_label'), T('idees_recues_aide'), area('idees'))}
              {champ(T('motifs_rejet_label'), T('motifs_rejet_aide'), area('rejet', T('motifs_rejet_placeholder')))}
              {champ(T('canaux_echoues_label'), T('canaux_echoues_aide'), area('canaux', T('canaux_echoues_placeholder')))}
              {champ(T('volume_equipe_label'), T('volume_equipe_aide'), area('volume', T('volume_equipe_placeholder')))}
              <div>
                <div className="font-semibold text-[13px] mb-1.5">{T('profil_ciblage_precis')}</div>
                <div className="grid gap-3 sm:grid-cols-2">{champ(T('taille_min_salaries_label'), null, txt('tmin', '20', 'number'))}{champ(T('taille_max_salaries_label'), null, txt('tmax', '100', 'number'))}</div>
              </div>
              {champ(T('portee_geo_label'), null, (
                <select className="cab-select" value={f.portee ?? ''} onChange={(e) => set('portee', e.target.value)}>
                  <option value="">{T('non_precise')}</option><option value="local">{T('local')}</option><option value="national">{T('national')}</option><option value="international">{T('international')}</option>
                </select>
              ))}
              {f.portee === 'local' && champ(T('villes_ciblees_label'), null, txt('villes', 'Tunis, Sfax, Sousse'))}
              <div>
                <div className="font-semibold text-[13px] mb-1.5">{T('presence_digitale_titre')}</div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {([['li', 'linkedin_actif_label'], ['fb', 'facebook_actif_label'], ['ig', 'instagram_actif_label'], ['blog', 'blog_actif_label']] as const).map(([k, lab]) => <label key={k} className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={Boolean(f[k])} onChange={(e) => set(k, e.target.checked)} />{T(lab)}</label>)}
                </div>
              </div>
              {champ(T('base_email_label'), null, txt('base', T('base_email_placeholder')))}
              {champ(T('budget_pub_label'), null, (
                <select className="cab-select" value={f.budget ?? ''} onChange={(e) => set('budget', e.target.value)}>
                  <option value="">{T('non_precise')}</option><option value="organique">{T('organique_uniquement')}</option><option value="payant">{T('pret_pub_payante')}</option><option value="mixte">{T('les_deux')}</option>
                </select>
              ))}
              {champ(T('objectifs_chiffres_label'), null, txt('obj', T('objectifs_chiffres_placeholder')))}

              <div className="cab-card cab-card-pad">
                <div className="font-semibold">🌐 {T('analyse_positionnement_titre')}</div>
                <div className="text-[12.5px] t-muted mb-2">{T('analyse_positionnement_desc')}</div>
                {cl.positionnement_site && <div className="text-[12.5px] mb-2">{cl.positionnement_site}</div>}
                {cl.ligne_editoriale_reseaux && <div className="text-[12.5px] mb-2">🔗 {T('reseaux_label')} : {cl.ligne_editoriale_reseaux}</div>}
                {err.site && <div className="text-[12.5px]" style={{ color: '#DC2626' }}>{err.site}</div>}
                <Btn disabled={busy === 'site' || !siteOk} onClick={() => analyser('site')}>{busy === 'site' ? T('analyse_en_cours') : cl.positionnement_site ? T('relancer_analyse') : T('analyser_mon_site')}</Btn>
                {!siteOk && <div className="text-[12.5px] mt-1.5" style={{ color: '#D97706' }}>{T('ajouter_site_web_dabord')} <Link href="/cabinet/equipe" className="underline">{tr('Ouvrir', 'Open')}</Link></div>}
                {err.reseaux && <div className="text-[12.5px] mt-2" style={{ color: '#DC2626' }}>{err.reseaux}</div>}
                <div className="mt-2"><Btn disabled={busy === 'reseaux' || !reseauxOk} onClick={() => analyser('reseaux')}>{busy === 'reseaux' ? T('analyse_en_cours') : cl.ligne_editoriale_reseaux ? T('relancer_analyse_reseaux') : T('analyser_mes_reseaux')}</Btn></div>
                {!reseauxOk && <div className="text-[12.5px] mt-1.5" style={{ color: '#D97706' }}>{T('ajouter_reseau_dabord')} <Link href="/cabinet/equipe" className="underline">{tr('Ouvrir', 'Open')}</Link></div>}
                <div className="text-[12.5px] t-muted mt-3 mb-1">{T('ou_remplir_manuellement')}</div>
                <textarea className="cab-textarea" value={cl.ligne_editoriale_reseaux ?? ''} placeholder={T('ligne_editoriale_placeholder')} onChange={(e) => setCl({ ...cl, ligne_editoriale_reseaux: e.target.value })} onBlur={async (e) => { if (live) await supabase.from('clients').update({ ligne_editoriale_reseaux: e.target.value || null }).eq('id', clientId) }} />
              </div>
            </div>
          </Card>
          <div className="flex flex-wrap gap-2">
            <Btn disabled={busy === 'save'} onClick={enregistrer}>{busy === 'save' ? T('enregistrement_en_cours') : T('enregistrer')}</Btn>
            <button className="cab-btn" style={{ background: '#065F46', color: '#fff', borderColor: '#065F46' }} disabled={busy === 'gen'} onClick={generer}>{busy === 'gen' ? T('analyse_en_cours') : `🧭 ${T('generer_ma_strategie')}`}</button>
          </div>
        </div>
      )}

      {onglet === 'commercial' && (
        !strat ? vide : (
          <>
            {carte(`📈 ${T('label_commerciale')}`, strat.recommandationCommerciale)}
            {strat.filtresRecommandes && (
              <Card className="mb-3">
                <div className="font-semibold mb-1.5">🎯 {T('plan_chasse_recommande')}</div>
                <div className="text-[13px]">
                  {strat.filtresRecommandes.postes.length > 0 && <div><b>{T('postes_label')} :</b> {strat.filtresRecommandes.postes.join(', ')}</div>}
                  {strat.filtresRecommandes.secteur && <div><b>{T('secteur_label')} :</b> {strat.filtresRecommandes.secteur}</div>}
                  {strat.filtresRecommandes.taille && <div><b>{T('taille_label')} :</b> {strat.filtresRecommandes.taille}</div>}
                </div>
                <Btn kind="primary" className="mt-2" disabled={busy === 'filtres'} onClick={appliquer}>{busy === 'filtres' ? T('application_en_cours') : T('appliquer_onglet_ciblage')}</Btn>
                {msgFiltres && <div className="text-[12.5px] mt-1.5">{msgFiltres}</div>}
              </Card>
            )}
            {strat.scriptAppel && carte(`📞 ${T('script_appel')}`, strat.scriptAppel)}
            {strat.scriptLinkedin && carte(`💬 ${T('message_linkedin')}`, strat.scriptLinkedin)}
            {strat.guideQualification.length > 0 && carte(`❓ ${T('guide_qualification')}`, <ul style={{ paddingInlineStart: 18 }}>{strat.guideQualification.map((q, i) => <li key={i}>{q}</li>)}</ul>)}
            {strat.parCanal.length > 0 && carte(T('conversion_par_canal'), strat.parCanal.map((a) => <div key={a.canal} className="flex justify-between"><span>{a.canal}</span><span>{a.gagnes}/{a.total} · {a.taux} %</span></div>))}
            {strat.parSegment.length > 0 && carte(T('conversion_par_segment'), strat.parSegment.map((a) => <div key={a.canal} className="flex justify-between"><span>{a.canal}</span><span>{a.gagnes}/{a.total} · {a.taux} %</span></div>))}
            {strat.historique.length > 0 && carte(`🕓 ${T('historique_label')}`, strat.historique.map((h) => <details key={h.id}><summary className="cursor-pointer t-muted">{dateFr(h.created_at)}</summary>{h.recommandation_commerciale && <div className="mt-1"><b>{T('commercial_label')} :</b> {h.recommandation_commerciale}</div>}</details>))}
          </>
        )
      )}

      {onglet === 'marketing' && (
        <>
          {!strat?.recommandationMarketing ? vide : (
            <>
              {carte(`📣 ${T('label_marketing')}`, strat.recommandationMarketing)}
              {strat.ligneEditoriale && carte(`🖊️ ${T('ligne_editoriale')}`, strat.ligneEditoriale)}
              {strat.leadMagnets.length > 0 && carte(`🧲 ${T('idees_lead_magnets')}`, <ul style={{ paddingInlineStart: 18 }}>{strat.leadMagnets.map((m, i) => <li key={i}>{m}</li>)}</ul>)}
            </>
          )}
          <Card className="mb-3">
            <div className="flex items-start justify-between gap-3">
              <div><div className="font-semibold">🗓️ {T('calendrier_editorial_mois')}</div><div className="text-[12.5px] t-muted mt-0.5">{T('calendrier_editorial_aide')}</div></div>
              <button className="cab-btn shrink-0" style={{ background: '#15803D', color: '#fff', borderColor: '#15803D' }} disabled={busy === 'cal'} onClick={genererCalendrier}>{busy === 'cal' ? T('generation_en_cours') : cal.length > 0 ? T('regenerer') : T('generer_calendrier')}</button>
            </div>
            {err.cal && <div className="text-[12.5px] mt-2" style={{ color: '#DC2626' }}>{err.cal}</div>}
            {cal.length === 0 ? <div className="text-[13px] italic t-muted mt-2">{T('pas_de_calendrier')}</div> : cal.map((e) => (
              <div key={e.id} className="flex items-start justify-between gap-3 py-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="text-[13px]"><b>{T('semaine_label')} {e.semaine}</b><div>{e.theme}</div><div className="t-muted text-[12px]">{e.format_suggere}</div>{e.angle_accroche && <div className="italic t-muted text-[12px]">“{e.angle_accroche}”</div>}</div>
                <button className="cab-badge" style={{ background: e.statut === 'publie' ? '#16A34A22' : 'var(--soft)', color: e.statut === 'publie' ? '#15803D' : 'var(--muted)', cursor: 'pointer' }} onClick={() => basculer(e)}>{e.statut === 'publie' ? T('publie_label') : T('a_faire_label')}</button>
              </div>
            ))}
          </Card>
          <Card className="mb-3">
            <div className="font-semibold">🛡️ {T('matrice_contre_objection')}</div>
            <div className="text-[12.5px] t-muted mt-0.5 mb-2">{T('matrice_contre_objection_aide')}</div>
            {mat.length === 0 ? <div className="text-[13px] italic t-muted">{T('generer_calendrier_pour_obtenir')}</div> : mat.map((m) => (
              <div key={m.id} className="py-2 text-[13px]" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="t-muted text-[12px]">{T('idee_recue_label')} :</div><div>{m.objection}</div>
                <div className="t-muted text-[12px] mt-1">{T('angle_contenu_label')} :</div><div>{m.angle_contenu}</div>
                {m.format_suggere && <div className="t-muted text-[12px]">{m.format_suggere}</div>}
              </div>
            ))}
          </Card>
          <Card className="mb-3">
            <div className="font-semibold">🏆 {T('badge_marketing')}</div>
            <div className="text-[12.5px] t-muted mt-0.5 mb-2">{T('badge_marketing_desc')}</div>
            {badgeUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={badgeUrl} alt="Badge marketing PiloBrain" style={{ maxWidth: 460, width: '100%', borderRadius: 14 }} />
                <div className="mt-2"><Btn onClick={async () => { try { await navigator.clipboard.writeText(`${window.location.origin}${badgeUrl}`); setCopie(true); setTimeout(() => setCopie(false), 1800) } catch {} }}>{copie ? T('lien_copie') : T('copier_le_lien')}</Btn></div>
              </>
            ) : <Empty title="—" sub={tr('Le badge apparaît dès que votre lien public est créé.', 'The badge appears once your public link is created.')} />}
          </Card>
          {strat && strat.historique.filter((h) => h.recommandation_marketing).length > 0 && carte(`🕓 ${T('historique_strategies_precedentes')}`, strat.historique.filter((h) => h.recommandation_marketing).map((h) => <details key={h.id}><summary className="cursor-pointer t-muted">{dateFr(h.created_at)}</summary><div className="mt-1">{h.recommandation_marketing}</div></details>))}
        </>
      )}
    </>
  )
}
