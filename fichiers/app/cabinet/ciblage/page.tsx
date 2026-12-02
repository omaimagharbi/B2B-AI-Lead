'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { traduire } from '@/lib/i18n'
import { PAYS_DISPONIBLES } from '@/lib/pays'
import { SECTEURS_DISPONIBLES } from '@/lib/secteurs'
import { PROFILS_PARTICULIER, professionsDisponibles } from '@/lib/professions'
import { useCab } from '@/lib/cabinet-os/store'
import { Card, PageHead } from '@/lib/cabinet-os/ui'
import Flag from '../flag'
import MultiDrop from '../multi-drop'

type Res = { erreur?: string; info?: string; pays?: string; source?: string; nouveaux_ajoutes?: number; profils_trouves?: number }

// Ciblage : memes colonnes et meme moteur de sourcing que le dashboard classique (/api/sourcing/lancer),
// avec des menus deroulants (pays avec drapeau, postes) et plus de choix.
export default function Page() {
  const { mode, clientId, lang, tr, notify, reload } = useCab()
  const T = useCallback((k: string) => traduire(lang, k), [lang])
  const live = mode === 'live' && !!clientId
  const [c, setC] = useState({ mode_ciblage: 'entreprise', secteur_activite: '', taille_entreprise: 'indifferent', canal_sourcing: 'tous', profil_particulier: '' })
  const [pays, setPays] = useState<Set<string>>(new Set(['TN']))
  const [postes, setPostes] = useState<Set<string>>(new Set(['DRH', 'Responsable Formation']))
  const [lancement, setLancement] = useState(false)
  const [res, setRes] = useState<Res[] | null>(null)

  useEffect(() => {
    if (!live) return
    ;(async () => {
      const { data: row } = await supabase.from('clients').select('mode_ciblage, secteur_activite, taille_entreprise, canal_sourcing, profil_particulier').eq('id', clientId).single()
      if (row) setC({ mode_ciblage: row.mode_ciblage ?? 'entreprise', secteur_activite: row.secteur_activite ?? '', taille_entreprise: row.taille_entreprise ?? 'indifferent', canal_sourcing: row.canal_sourcing ?? 'tous', profil_particulier: row.profil_particulier ?? '' })
      const { data: p } = await supabase.from('client_countries').select('country_code').eq('client_id', clientId)
      setPays(new Set((p ?? []).map((x) => x.country_code)))
      const { data: pr } = await supabase.from('client_professions').select('profession').eq('client_id', clientId)
      setPostes(new Set((pr ?? []).map((x) => x.profession)))
    })()
  }, [live, clientId])

  const maj = async (patch: Partial<typeof c>) => {
    setC((x) => ({ ...x, ...patch }))
    if (live) { const { error } = await supabase.from('clients').update(Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === '' ? null : v]))).eq('id', clientId); if (error) notify(error.message, 'err') }
  }
  const basculer = async (table: 'client_countries' | 'client_professions', col: 'country_code' | 'profession', v: string, set: Set<string>, setSet: (s: Set<string>) => void) => {
    const dej = set.has(v)
    const n = new Set(set); dej ? n.delete(v) : n.add(v); setSet(n)
    if (!live) return
    const { error } = dej ? await supabase.from(table).delete().eq('client_id', clientId).eq(col, v) : await supabase.from(table).insert({ client_id: clientId, [col]: v })
    if (error) notify(error.message, 'err')
  }

  const lancer = async () => {
    setLancement(true); setRes(null)
    if (!live) { setRes([{ pays: 'Tunisie', source: 'linkedin', nouveaux_ajoutes: 3, profils_trouves: 11 }]); setLancement(false); return }
    try {
      const { data: s } = await supabase.auth.getSession()
      const r = await fetch('/api/sourcing/lancer', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token}` } })
      const j = await r.json()
      if (!r.ok) setRes([{ erreur: j.error ?? tr('Erreur lors du lancement', 'Error while launching') }])
      else { setRes(j.resultats); await reload() }
    } catch { setRes([{ erreur: tr('Impossible de contacter le serveur', 'Could not reach the server') }]) }
    setLancement(false)
  }

  const entreprise = c.mode_ciblage === 'entreprise'
  const paysOpts = PAYS_DISPONIBLES.map((p) => ({ value: p.code, label: p.nom, icon: <Flag code={p.code} /> }))
  const postesOpts = professionsDisponibles('cabinet-formation', 'entreprise').map((p) => ({ value: p, label: p }))
  const label = (txt: string) => <label className="cab-label">{txt}</label>

  return (
    <>
      <PageHead title={tr('Ciblage', 'Targeting')} sub={tr('Définissez qui chercher et où. Les résultats arrivent dans Prospects.', 'Define who to look for and where. Results arrive in Prospects.')} />
      <div className="grid gap-4" style={{ maxWidth: 820 }}>
        <div>
          {label(T('mode_ciblage'))}
          <div className="flex gap-2.5 flex-wrap">
            {(['entreprise', 'particulier'] as const).map((m) => (
              <button key={m} onClick={() => maj({ mode_ciblage: m })} className="cab-btn" style={{ padding: '12px 18px', fontWeight: 600, borderColor: c.mode_ciblage === m ? '#16A34A' : undefined, boxShadow: c.mode_ciblage === m ? '0 0 0 2px rgba(22,163,74,.15)' : undefined }}>{m === 'entreprise' ? `🏢 ${T('entreprise')}` : `🙋 ${T('particulier')}`}</button>
            ))}
          </div>
        </div>
        <div>
          {label(T('pays_cibles'))}
          <MultiDrop options={paysOpts} selected={pays} onToggle={(v) => basculer('client_countries', 'country_code', v, pays, setPays)} placeholder={T('selectionner_pays')} search={tr('Rechercher un pays…', 'Search a country…')}
            summary={(n, sel) => <>{sel.slice(0, 6).map((o) => <Flag key={o.value} code={o.value} />)}<span className="text-[13px]">{n} {n > 1 ? tr('pays sélectionnés', 'countries selected') : tr('pays sélectionné', 'country selected')}</span></>} />
        </div>
        {entreprise ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>{label(T('secteur'))}<select className="cab-select" value={c.secteur_activite} onChange={(e) => maj({ secteur_activite: e.target.value })}><option value="">{T('indifferent')}</option>{SECTEURS_DISPONIBLES.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
              <div>{label(T('taille'))}<select className="cab-select" value={c.taille_entreprise} onChange={(e) => maj({ taille_entreprise: e.target.value })}><option value="indifferent">{T('indifferent')}</option><option value="startup">{T('startup_option')}</option><option value="pme">{T('pme_option')}</option><option value="grande_entreprise">{T('grande_entreprise_option')}</option></select></div>
            </div>
            <div>
              {label(T('poste'))}
              <MultiDrop options={postesOpts} selected={postes} onToggle={(v) => basculer('client_professions', 'profession', v, postes, setPostes)} placeholder={T('selectionner_postes')} search={tr('Rechercher un poste…', 'Search a role…')} summary={(n, sel) => <span className="text-[13px]">{n <= 2 ? sel.map((o) => o.label).join(', ') : `${n} ${tr('postes sélectionnés', 'roles selected')}`}</span>} />
            </div>
          </>
        ) : (
          <div>{label(T('profil_particulier'))}<select className="cab-select" value={c.profil_particulier} onChange={(e) => maj({ profil_particulier: e.target.value })}><option value="">{T('selectionner_profil')}</option>{PROFILS_PARTICULIER.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
        )}
        <div>
          {label(T('source_sourcing'))}
          <select className="cab-select" value={c.canal_sourcing} onChange={(e) => maj({ canal_sourcing: e.target.value })}>
            <option value="linkedin">{T('source_linkedin')}</option><option value="google_maps">{T('source_gmaps')}</option><option value="facebook">{T('source_facebook')}</option><option value="web">{T('source_web')}</option><option value="tous">{T('source_toutes')}</option>
          </select>
          <div className="text-[12px] t-muted mt-1.5">{tr('💡 En Tunisie, beaucoup de PME sont plus présentes sur Google Maps/Facebook que sur LinkedIn — pense à activer "Toutes les sources" pour maximiser la couverture.', '💡 In Tunisia, many SMEs are more present on Google Maps/Facebook than on LinkedIn — consider enabling "All sources" to maximise coverage.')}</div>
        </div>

        <div>
          <button className="cab-btn" style={{ background: '#065F46', color: '#fff', borderColor: '#065F46', padding: '13px 26px', fontWeight: 600, fontSize: 15 }} disabled={lancement || pays.size === 0} onClick={lancer}>{lancement ? '…' : `${T('lancer_recherche')} →`}</button>
          {pays.size === 0 && <div className="text-[12.5px] mt-1.5" style={{ color: '#D97706' }}>{tr('Sélectionne au moins un pays d’abord.', 'Select at least one country first.')}</div>}
          {res && (
            <div className="mt-3 grid gap-1 text-[13px]">
              {res.some((r) => r.erreur && String(r.erreur).includes('APIFY_API_TOKEN')) ? (
                <div><div>{tr('⚙️ La recherche automatique n’est pas encore configurée.', '⚙️ Automatic search is not configured yet.')}</div><div className="t-muted">{tr('En attendant, ajoutez vos cibles à la main dans Prospects.', 'Meanwhile, add your targets by hand in Prospects.')}</div></div>
              ) : res.map((r, i) => (
                <div key={i}>{r.erreur ? `❌ ${r.erreur}` : r.info ? `ℹ️ ${r.info}` : `✅ ${r.pays} (${r.source ?? ''}) — ${r.nouveaux_ajoutes} ${tr('nouveaux prospects ajoutés (', 'new prospects added (')}${r.profils_trouves} ${tr('trouvés au total)', 'found in total)')}`}</div>
              ))}
              <Link href="/cabinet/prospects" className="text-[12.5px] underline" style={{ color: 'var(--blue)' }}>{tr('Voir les prospects', 'View prospects')}</Link>
            </div>
          )}
        </div>

        <Card>
          <div className="font-semibold mb-1">📡 {tr('Détection des signaux sur les réseaux sociaux', 'Social signal detection')} <span className="cab-badge" style={{ background: '#F59E0B22', color: '#B45309' }}>{tr('À venir', 'Coming soon')}</span></div>
          <div className="text-[13px] t-muted">{tr('Repérer les personnes dont le besoin correspond à votre catalogue, ou qui interagissent avec vos pages (likes, commentaires, messages). Cette fonction n’existe pas encore : elle dépend des API LinkedIn et Facebook, qui limitent l’accès à ces données.', 'Spot people whose need matches your catalogue, or who interact with your pages (likes, comments, messages). This does not exist yet: it depends on the LinkedIn and Facebook APIs, which restrict access to this data.')}</div>
        </Card>
      </div>
    </>
  )
}
