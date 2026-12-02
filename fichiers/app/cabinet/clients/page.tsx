'use client'

import { locale } from '@/lib/cabinet-os/helpers'
import { lib } from '@/lib/cabinet-os/helpers'
import Link from 'next/link'
import { useState } from 'react'
import { CheckCircle2, FileText, GraduationCap, Star } from 'lucide-react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Btn, Card, Empty, Field, Kpi, Modal, PageHead, Trend } from '@/lib/cabinet-os/ui'
import type { Apprenant, PaiementApprenant, ResultatApprenant } from '@/lib/cabinet-os/types'
import { fm } from '@/lib/cabinet-os/helpers'
import { bornesMois, croissanceCumulee, tendance } from '@/lib/cabinet-os/metrics'

const RESULTATS: { v: ResultatApprenant; fr: string; en: string; ar: string; color: string }[] = [
  { v: 'en_cours', fr: 'En cours', en: 'In progress', ar: 'قيد المتابعة', color: '#64748B' },
  { v: 'reussi', fr: 'Réussi', en: 'Passed', ar: 'ناجح', color: '#16A34A' },
  { v: 'a_repasser', fr: 'À repasser', en: 'To retake', ar: 'إعادة الاختبار', color: '#B45309' },
  { v: 'abandon', fr: 'Abandon', en: 'Dropped', ar: 'انسحاب', color: '#DC2626' },
]
const PAIEMENTS: { v: PaiementApprenant; fr: string; en: string; ar: string; color: string }[] = [
  { v: 'paye', fr: 'Payé', en: 'Paid', ar: 'مدفوع', color: '#16A34A' },
  { v: 'partiel', fr: 'Partiel', en: 'Partial', ar: 'جزئي', color: '#B45309' },
  { v: 'en_attente', fr: 'En attente', en: 'Pending', ar: 'قيد الانتظار', color: '#DC2626' },
]
// Un prospect devient "client entreprise" a partir de la proposition, ou des qu'il a au moins un apprenant rattache
const ETAPES_CLIENT = ['proposition', 'rdv_planifie', 'negociation', 'gagne']

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n || 0)))
const vide = { nom: '', organisation: '', service: '', session: '', groupe: '', montant: '', paiement: 'en_attente' as PaiementApprenant, progression: '0', presence: '0', resultat: 'en_cours' as ResultatApprenant, email: '', telephone: '' }

// Clients & apprenants : apprenants, resultats, paiements, attestations + entreprises clientes (deduites du pipeline)
export default function Page() {
  const { data, tr, lang, mode, clientName, etapes, addApprenant, updateApprenant, removeApprenant } = useCab()
  const [tab, setTab] = useState<'app' | 'cli'>('app')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<{ id: string | null } | null>(null)
  const [f, setF] = useState(vide)
  const lbl = (list: { v: string; fr: string; en: string; ar?: string }[], v: string) => { const x = list.find((y) => y.v === v); return x ? (lib(x, lang)) : v }
  const col = (list: { v: string; color: string }[], v: string) => list.find((y) => y.v === v)?.color ?? '#64748B'

  const apprenants = data.apprenants
  const clos = apprenants.filter((a) => a.resultat !== 'en_cours')
  const taux = clos.length ? Math.round((apprenants.filter((a) => a.resultat === 'reussi').length / clos.length) * 100) : null
  const notes = data.sessions.filter((s) => s.statut === 'terminee' && s.satisfaction != null)
  const sat = notes.length ? notes.reduce((a, s) => a + (s.satisfaction ?? 0), 0) / notes.length : null
  const attestations = apprenants.filter((a) => a.attestation_date).length
  // Evolutions « vs mois dernier » : seulement quand les dates permettent de les calculer (sinon on affiche le sous-titre habituel)
  const maintenant = new Date()
  const vsMois = tr('vs mois dernier', 'vs last month', 'مقارنة بالشهر الماضي')
  const tendApp = croissanceCumulee(apprenants, (a) => a.created_at, maintenant)
  const tendAtt = croissanceCumulee(apprenants.filter((a) => a.attestation_date), (a) => a.attestation_date, maintenant)
  const moy = (l: { satisfaction: number | null }[]) => (l.length ? l.reduce((x, s) => x + (s.satisfaction ?? 0), 0) / l.length : null)
  const { debut: debutMois, debutPrec } = bornesMois(maintenant)
  const noteDuMois = notes.filter((s) => new Date(s.date_session + 'T12:00') >= debutMois)
  const notePrec = notes.filter((s) => { const d = new Date(s.date_session + 'T12:00'); return d >= debutPrec && d < debutMois })
  const tendSat = moy(noteDuMois) != null && moy(notePrec) != null ? tendance(moy(noteDuMois)!, moy(notePrec)!) : null
  const aDelivrer = apprenants.filter((a) => a.resultat === 'reussi' && !a.attestation_date).length
  const enCours = apprenants.filter((a) => a.resultat === 'en_cours').length

  const liste = apprenants.filter((a) => `${a.nom} ${a.organisation ?? ''} ${a.service ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  const entreprises = data.prospects.filter((p) => ETAPES_CLIENT.includes(p.etape_pipeline) || apprenants.some((a) => a.target_id === p.id))
  const etapeLabel = (e: string) => etapes.find((x) => x.etape === e)?.label ?? e

  const ouvrir = (a?: Apprenant) => {
    setF(a ? { nom: a.nom, organisation: a.organisation ?? '', service: a.service ?? '', session: a.session_id ?? '', groupe: a.groupe ?? '', montant: a.montant != null ? String(a.montant) : '', paiement: a.paiement, progression: String(a.progression), presence: String(a.presence), resultat: a.resultat, email: a.email ?? '', telephone: a.telephone ?? '' } : vide)
    setEdit({ id: a?.id ?? null })
  }
  const enregistrer = async () => {
    if (!f.nom.trim() || !edit) return
    const offre = data.offres.find((o) => o.nom === f.service)
    const prospect = f.organisation ? data.prospects.find((p) => (p.entreprise_ou_objectif ?? '') === f.organisation) : undefined
    const session = data.sessions.find((s) => s.id === f.session)
    const corps = {
      nom: f.nom.trim(), email: f.email.trim() || null, telephone: f.telephone.trim() || null, organisation: f.organisation.trim() || null, service: f.service.trim() || null,
      groupe: f.groupe.trim() || session?.titre || null, session_id: f.session || null, offre_id: offre?.id ?? null, target_id: prospect?.id ?? null,
      progression: clamp(Number(f.progression)), presence: clamp(Number(f.presence)), resultat: f.resultat, paiement: f.paiement, montant: f.montant ? Number(f.montant) : null,
    }
    if (edit.id) await updateApprenant(edit.id, corps)
    else if (!(await addApprenant({ ...corps, attestation_date: null }))) return
    setEdit(null)
  }

  // Attestation : page imprimable (le cabinet imprime ou enregistre en PDF depuis le navigateur). Marque l'attestation comme delivree.
  const attestation = async (a: Apprenant) => {
    const date = new Date()
    const iso = a.attestation_date ?? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const jour = new Date(iso + 'T12:00').toLocaleDateString(locale(lang), { day: 'numeric', month: 'long', year: 'numeric' })
    const w = window.open('', '_blank')
    if (!w) return
    const t = lang === 'en'
      ? { h: 'Certificate of completion', p1: 'This certifies that', p2: 'has successfully completed the programme', p3: 'Issued on', sig: 'Signature' }
      : { h: 'Attestation de formation', p1: 'Nous attestons que', p2: 'a suivi avec succès le programme', p3: 'Délivrée le', sig: 'Signature' }
    w.document.write(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(t.h)} - ${esc(a.nom)}</title><style>body{font-family:Georgia,serif;margin:0;padding:60px;color:#0B2447;text-align:center}.b{border:6px double #C9A24B;padding:60px 40px;min-height:420px}h1{font-size:34px;margin:0 0 34px;letter-spacing:.04em}.o{font-size:15px;letter-spacing:.2em;text-transform:uppercase;color:#8A6A1F;margin-bottom:26px}.n{font-size:30px;font-weight:bold;margin:14px 0}.s{font-size:22px;font-style:italic;margin:14px 0 34px}p{font-size:16px;margin:6px 0}.g{margin-top:60px;display:flex;justify-content:space-between;font-size:14px}@media print{body{padding:0}}</style></head><body><div class="b"><div class="o">${esc(clientName)}</div><h1>${esc(t.h)}</h1><p>${esc(t.p1)}</p><div class="n">${esc(a.nom)}</div><p>${esc(t.p2)}</p><div class="s">${esc(a.service ?? '')}${a.groupe ? ` · ${esc(a.groupe)}` : ''}</div><p>${esc(t.p3)} ${esc(jour)}</p><div class="g"><span>${esc(t.sig)} : ____________</span><span>${esc(clientName)}</span></div></div><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`)
    w.document.close()
    if (!a.attestation_date) await updateApprenant(a.id, { attestation_date: iso })
  }

  return (
    <>
      <PageHead
        title={tr('Clients & apprenants', 'Clients & learners')}
        sub={tr('Entreprises clientes, apprenants, résultats et attestations.', 'Client companies, learners, results and certificates.')}
        right={<Btn kind="gold" onClick={() => ouvrir()}>{tr('Ajouter un apprenant', 'Add a learner')}</Btn>}
      />
      {!data.apprenantsOk && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('La table des apprenants n’existe pas encore : exécutez 87_cabinet_apprenants.sql dans Supabase.', 'The learners table does not exist yet: run 87_cabinet_apprenants.sql in Supabase.')}</div>}
      <div className="cab-grid cab-g-kpi mb-4">
        <Kpi icon={<GraduationCap size={22} />} color="#7C3AED" label={tr('Apprenants formés', 'Learners trained', 'المتدرّبون المكوَّنون')} value={apprenants.length} sub={tendApp != null ? <Trend pct={tendApp} label={vsMois} /> : tr(`${enCours} en cours`, `${enCours} in progress`)} />
        <Kpi icon={<CheckCircle2 size={22} />} color="#16A34A" label={tr('Taux de réussite', 'Pass rate')} value={taux != null ? `${taux} %` : '—'} sub={tr('Sur les parcours terminés', 'On completed paths')} />
        <Kpi icon={<Star size={22} />} color="#F97316" label={tr('Satisfaction moyenne', 'Average satisfaction')} value={sat != null ? `${sat.toFixed(1).replace('.', ',')}/5` : '—'} sub={tendSat != null ? <Trend pct={tendSat} label={vsMois} /> : tr('Sessions terminées', 'Completed sessions')} />
        <Kpi icon={<FileText size={22} />} color="#0891B2" label={tr('Attestations délivrées', 'Certificates issued')} value={attestations} sub={tendAtt != null ? <Trend pct={tendAtt} label={vsMois} /> : aDelivrer ? tr(`${aDelivrer} à délivrer`, `${aDelivrer} to issue`) : undefined} />
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button className={`cab-chip ${tab === 'app' ? 'on' : ''}`} onClick={() => setTab('app')}>🎓 {tr('Apprenants', 'Learners')} · {apprenants.length}</button>
        <button className={`cab-chip ${tab === 'cli' ? 'on' : ''}`} onClick={() => setTab('cli')}>🏢 {tr('Clients entreprises', 'Client companies')} · {entreprises.length}</button>
        {tab === 'app' && <input className="cab-input" style={{ maxWidth: 260, marginInlineStart: 'auto' }} placeholder={tr('Rechercher un apprenant…', 'Search a learner…')} value={q} onChange={(e) => setQ(e.target.value)} />}
      </div>

      {tab === 'app' && (
        <Card pad={false}>
          {liste.length === 0 ? (
            <Empty title={tr('Aucun apprenant', 'No learner')} sub={tr('Ajoutez les personnes inscrites à vos formations et accompagnements pour suivre leur progression.', 'Add the people enrolled in your trainings and support programmes to follow their progress.')} action={<Btn kind="gold" onClick={() => ouvrir()}>{tr('Ajouter un apprenant', 'Add a learner')}</Btn>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="cab-table">
                <thead><tr><th>{tr('Apprenant', 'Learner')}</th><th>{tr('Organisation', 'Organisation')}</th><th>{tr('Service suivi', 'Service')}</th><th>{tr('Groupe', 'Group')}</th><th>{tr('Progression', 'Progress')}</th><th>{tr('Présence', 'Attendance')}</th><th>{tr('Résultat', 'Result')}</th><th>{tr('Paiement', 'Payment')}</th><th /></tr></thead>
                <tbody>
                  {liste.map((a) => (
                    <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => ouvrir(a)}>
                      <td><div className="flex items-center gap-2"><Avatar name={a.nom} size={28} /><b>{a.nom}</b></div></td>
                      <td>{a.organisation ?? '—'}</td>
                      <td>{a.service ?? '—'}</td>
                      <td>{a.groupe ?? '—'}</td>
                      <td style={{ minWidth: 110 }}><div className="cab-bar"><i style={{ width: `${a.progression}%`, background: '#1F6F78' }} /></div><div className="text-[11.5px] t-muted">{a.progression} %</div></td>
                      <td>{a.presence} %</td>
                      <td><Badge color={col(RESULTATS, a.resultat)}>{lbl(RESULTATS, a.resultat)}</Badge></td>
                      <td><Badge color={col(PAIEMENTS, a.paiement)}>{lbl(PAIEMENTS, a.paiement)}</Badge></td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {a.resultat === 'reussi' ? (
                          <button className="cab-chip" onClick={() => attestation(a)}>{a.attestation_date ? tr('Réimprimer', 'Reprint') : tr('Attestation', 'Certificate')}</button>
                        ) : <span className="t-muted text-[12px]">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'cli' && (
        <Card pad={false}>
          {entreprises.length === 0 ? (
            <Empty title={tr('Aucun client entreprise pour l’instant', 'No client company yet')} sub={tr('Les prospects arrivés à l’étape Proposition ou plus, ou ayant un apprenant rattaché, apparaissent ici.', 'Prospects at the Proposal stage or beyond, or with a linked learner, appear here.')} action={<Link href="/cabinet/pipeline" className="cab-btn">{tr('Ouvrir le pipeline', 'Open the pipeline')}</Link>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="cab-table">
                <thead><tr><th>{tr('Entreprise', 'Company')}</th><th>Contact</th><th>{tr('Services', 'Services')}</th><th>{tr('Apprenants', 'Learners')}</th><th>{tr('Montant', 'Amount')}</th><th>{tr('Statut', 'Status')}</th></tr></thead>
                <tbody>
                  {entreprises.map((p) => {
                    const ap = apprenants.filter((a) => a.target_id === p.id)
                    const services = [...new Set(ap.map((a) => a.service).filter(Boolean))].join(', ')
                    const montant = ap.reduce((s, a) => s + (a.montant ?? 0), 0)
                    return (
                      <tr key={p.id}>
                        <td><div className="flex items-center gap-2"><Avatar name={p.entreprise_ou_objectif ?? p.nom} size={28} /><b>{p.entreprise_ou_objectif ?? p.nom}</b></div></td>
                        <td>{p.nom}{p.poste_ou_budget ? ` · ${p.poste_ou_budget}` : ''}</td>
                        <td>{services || '—'}</td>
                        <td>{ap.length}</td>
                        <td>{montant ? `${fm(montant)} TND` : '—'}</td>
                        <td><Badge color="#1F6F78">{etapeLabel(p.etape_pipeline)}</Badge></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {edit && (
        <Modal title={edit.id ? tr('Fiche apprenant', 'Learner record') : tr('Ajouter un apprenant', 'Add a learner')} onClose={() => setEdit(null)} wide>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr('Nom complet', 'Full name')}><input className="cab-input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Field>
              <Field label={tr('Organisation', 'Organisation')}>
                <input className="cab-input" list="cab-orgs" value={f.organisation} onChange={(e) => setF({ ...f, organisation: e.target.value })} placeholder={tr('Entreprise ou « Particulier »', 'Company or “Individual”')} />
                <datalist id="cab-orgs">{[...new Set(data.prospects.map((p) => p.entreprise_ou_objectif).filter(Boolean))].map((o) => <option key={o as string} value={o as string} />)}</datalist>
              </Field>
              <Field label="E-mail"><input className="cab-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
              <Field label={tr('Téléphone', 'Phone')}><input className="cab-input" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tr('Service du catalogue', 'Catalogue service')}>
                <input className="cab-input" list="cab-services" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })} />
                <datalist id="cab-services">{data.offres.map((o) => <option key={o.id} value={o.nom} />)}</datalist>
              </Field>
              <Field label={tr('Session', 'Session')}>
                <select className="cab-select" value={f.session} onChange={(e) => setF({ ...f, session: e.target.value })}>
                  <option value="">{tr('— Aucune —', '— None —')}</option>
                  {data.sessions.map((s) => <option key={s.id} value={s.id}>{s.titre}</option>)}
                </select>
              </Field>
              <Field label={tr('Groupe / séance', 'Group / meeting')}><input className="cab-input" value={f.groupe} onChange={(e) => setF({ ...f, groupe: e.target.value })} placeholder="Groupe 3" /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tr('Progression (%)', 'Progress (%)')}><input className="cab-input" type="number" min="0" max="100" value={f.progression} onChange={(e) => setF({ ...f, progression: e.target.value })} /></Field>
              <Field label={tr('Présence (%)', 'Attendance (%)')}><input className="cab-input" type="number" min="0" max="100" value={f.presence} onChange={(e) => setF({ ...f, presence: e.target.value })} /></Field>
              <Field label={tr('Résultat', 'Result')}>
                <select className="cab-select" value={f.resultat} onChange={(e) => setF({ ...f, resultat: e.target.value as ResultatApprenant })}>{RESULTATS.map((r) => <option key={r.v} value={r.v}>{lib(r, lang)}</option>)}</select>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr('Montant dû (TND)', 'Amount due (TND)')}><input className="cab-input" type="number" value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} /></Field>
              <Field label={tr('Paiement', 'Payment')}>
                <select className="cab-select" value={f.paiement} onChange={(e) => setF({ ...f, paiement: e.target.value as PaiementApprenant })}>{PAIEMENTS.map((r) => <option key={r.v} value={r.v}>{lib(r, lang)}</option>)}</select>
              </Field>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div>{edit.id && <button className="t-muted text-[12.5px]" onClick={async () => { await removeApprenant(edit.id as string); setEdit(null) }}>{tr('Supprimer', 'Delete')}</button>}</div>
              <div className="flex gap-2"><Btn onClick={() => setEdit(null)}>{tr('Annuler', 'Cancel')}</Btn><Btn kind="primary" onClick={enregistrer}>{tr('Enregistrer', 'Save')}</Btn></div>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
