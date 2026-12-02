'use client'

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Badge, Btn, Card, Field, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { TIMEZONES_DISPONIBLES } from '@/lib/pays'

// Equipe & Parametres (lot 10) : coordonnees du cabinet, equipe (invitation / retrait), e-mail (IMAP), WhatsApp, Google Agenda.
// Memes tables et memes routes API que le dashboard classique : rien n'est duplique cote serveur.
type Onglet = 'cabinet' | 'equipe' | 'email' | 'whatsapp' | 'reseaux' | 'agenda'
type Membre = { id: string; nom_complet: string | null; role: string | null; email: string | null; telephone: string | null }

const CHAMPS = [
  ['site_web', 'Site web', 'Website', 'https://www.votre-site.com', 'الموقع الإلكتروني'],
  ['linkedin_url', 'Page LinkedIn entreprise', 'Company LinkedIn page', 'https://linkedin.com/company/…', 'صفحة لينكدإن للشركة'],
  ['facebook_url', 'Page Facebook', 'Facebook page', 'https://facebook.com/…', 'صفحة فيسبوك'],
  ['instagram_url', 'Page Instagram', 'Instagram page', 'https://instagram.com/…', 'صفحة إنستغرام'],
] as const
const ROLES: Record<string, [string, string, string]> = {
  proprietaire: ['Propriétaire', 'Owner', 'المالك'], admin: ['Admin', 'Admin', 'مشرف'], directeur_commercial: ['Directeur commercial', 'Sales director', 'المدير التجاري'], membre: ['Commercial', 'Sales rep', 'مندوب مبيعات'],
}
const DIRECTION = ['proprietaire', 'admin', 'directeur_commercial']
const COLS = 'site_web, linkedin_url, facebook_url, instagram_url, imap_host, imap_port, imap_utilisateur, imap_secure, imap_actif, imap_derniere_sync_at, imap_derniere_erreur, whatsapp_directeur, whatsapp_equipe, google_calendar_connecte, google_calendar_email, reservation_duree_minutes, fuseau_horaire'
const NUM_OK = /^\+?[0-9 ()-]{8,20}$/

export default function Page() {
  const { mode, clientId, tr, lang, notify, clientName, me, api } = useCab()
  const live = mode === 'live' && !!clientId
  const [onglet, setOnglet] = useState<Onglet>('equipe')
  const [v, setV] = useState<Record<string, string>>({})
  const [membres, setMembres] = useState<Membre[]>([])
  const [imap, setImap] = useState({ host: '', port: '993', user: '', pass: '', secure: true, actif: false, sync: null as string | null, erreur: null as string | null })
  const [wa, setWa] = useState({ directeur: '', equipe: [] as string[], nouveau: '' })
  const [g, setG] = useState({ connecte: false, email: '', duree: 30, fuseau: 'Africa/Tunis' })
  const [inv, setInv] = useState({ email: '', nom: '', role: 'membre' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [rs, setRs] = useState<{ metaConfiguree: boolean; meta: { etat: string; pageNom: string | null; instagram: boolean }; import: { actif: boolean } } | null>(null)
  const [pagesMeta, setPagesMeta] = useState<{ id: string; nom: string; instagram: string | null }[]>([])
  const [jeton, setJeton] = useState<string | null>(null)
  const [origine, setOrigine] = useState('')
  const [invOuvert, setInvOuvert] = useState(false)
  useEffect(() => { setOrigine(window.location.origin) }, [])

  const direction = !!me && DIRECTION.includes(me.role)
  const peutNommerDirecteur = me?.role === 'proprietaire' || me?.role === 'admin'
  const roleLabel = (r: string | null) => { const x = ROLES[r ?? 'membre'] as string[] | undefined; return x ? (lang === 'en' ? x[1] : lang === 'ar' ? (x[2] ?? x[0]) : x[0]) : (r ?? '') }
  const demo = () => notify(tr('Mode démo : rien n’est enregistré.', 'Demo mode: nothing is saved.'))

  const appel = async (method: string, path: string, body?: unknown) => {
    const { data: s } = await supabase.auth.getSession()
    const res = await fetch(path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${s.session?.access_token ?? ''}` }, body: body ? JSON.stringify(body) : undefined })
    return { ok: res.ok, json: await res.json().catch(() => ({})) }
  }

  const charger = useCallback(async () => {
    if (!live) {
      setMembres([{ id: 'd1', nom_complet: 'Omaima Gharbi', role: 'proprietaire', email: 'direction@cabinet.tn', telephone: null }, { id: 'd2', nom_complet: 'Karim Ben Ali', role: 'membre', email: 'karim@cabinet.tn', telephone: null }])
      return
    }
    const { data: c } = await supabase.from('clients').select(COLS).eq('id', clientId).single()
    if (c) {
      const x = c as any
      setV(Object.fromEntries(CHAMPS.map(([k]) => [k, x[k] ?? ''])))
      setImap({ host: x.imap_host ?? '', port: String(x.imap_port ?? 993), user: x.imap_utilisateur ?? '', pass: '', secure: x.imap_secure ?? true, actif: !!x.imap_actif, sync: x.imap_derniere_sync_at ?? null, erreur: x.imap_derniere_erreur ?? null })
      setWa({ directeur: x.whatsapp_directeur ?? '', equipe: Array.isArray(x.whatsapp_equipe) ? x.whatsapp_equipe : [], nouveau: '' })
      setG({ connecte: !!x.google_calendar_connecte, email: x.google_calendar_email ?? '', duree: x.reservation_duree_minutes ?? 30, fuseau: x.fuseau_horaire ?? 'Africa/Tunis' })
    }
    const { data: m } = await supabase.from('client_users').select('id, nom_complet, role, email, telephone').eq('client_id', clientId).order('created_at', { ascending: false })
    setMembres((m ?? []) as Membre[])
  }, [live, clientId])
  useEffect(() => { charger() }, [charger])

  // Retour de l'autorisation Google (?google_calendar=succes|erreur)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const r = q.get('google_calendar')
    if (!r) return
    setOnglet('agenda')
    notify(r === 'succes' ? tr('Google Agenda connecté', 'Google Calendar connected') : q.get('message') ?? tr('Connexion Google refusée', 'Google connection failed'), r === 'succes' ? undefined : 'err')
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const majClient = async (maj: Record<string, unknown>, ok: string) => {
    if (!live) return demo()
    setBusy(true)
    const { error } = await supabase.from('clients').update(maj).eq('id', clientId)
    setBusy(false)
    if (error) notify(error.message, 'err'); else notify(ok)
  }

  const enregistrerCabinet = () => majClient(Object.fromEntries(CHAMPS.map(([k]) => [k, v[k]?.trim() || null])), tr('Paramètres enregistrés', 'Settings saved'))
  const enregistrerWaDirecteur = () => {
    if (wa.directeur.trim() && !NUM_OK.test(wa.directeur.trim())) return notify(tr('Numéro invalide (ex. +216 20 123 456)', 'Invalid number (e.g. +216 20 123 456)'), 'err')
    return majClient({ whatsapp_directeur: wa.directeur.trim() || null }, tr('Numéro du directeur enregistré', 'Director number saved'))
  }
  const ajouterNumero = async () => {
    const n = wa.nouveau.trim()
    if (!n) return
    if (!NUM_OK.test(n)) return notify(tr('Numéro invalide (ex. +216 20 123 456)', 'Invalid number (e.g. +216 20 123 456)'), 'err')
    if (wa.equipe.includes(n)) return notify(tr('Ce numéro est déjà dans la liste', 'This number is already in the list'), 'err')
    const equipe = [...wa.equipe, n]
    if (live) await majClient({ whatsapp_equipe: equipe }, tr('Numéro ajouté', 'Number added')); else demo()
    setWa({ ...wa, equipe: live ? equipe : wa.equipe, nouveau: live ? '' : wa.nouveau })
  }
  const retirerNumero = async (n: string) => {
    const equipe = wa.equipe.filter((x) => x !== n)
    if (live) await majClient({ whatsapp_equipe: equipe }, tr('Numéro retiré', 'Number removed')); else return demo()
    setWa({ ...wa, equipe })
  }

  const enregistrerImap = async () => {
    if (!live) return demo()
    if (imap.actif && (!imap.host.trim() || !imap.user.trim())) return notify(tr('Renseignez le serveur et l’identifiant pour activer la synchronisation', 'Enter the server and username to enable syncing'), 'err')
    setBusy(true)
    const r = await api('/api/parametres/imap', { imap_host: imap.host, imap_port: Number(imap.port) || 993, imap_utilisateur: imap.user, imap_mot_de_passe: imap.pass, imap_secure: imap.secure, imap_actif: imap.actif })
    setBusy(false)
    if (!r.ok) return notify(r.json?.error ?? tr('Erreur lors de la sauvegarde', 'Save failed'), 'err')
    setImap({ ...imap, pass: '' })
    notify(tr('Configuration e-mail enregistrée', 'Email settings saved'))
  }

  const inviter = async () => {
    if (!inv.email.trim()) return
    if (!live) return demo()
    setBusy(true); setMsg(null)
    const r = await api('/api/team/invite', { email: inv.email.trim(), nom_complet: inv.nom.trim(), role: inv.role })
    setBusy(false)
    if (!r.ok) return setMsg(`❌ ${r.json?.error ?? tr('Erreur lors de l’invitation', 'Invitation failed')}`)
    setMsg(r.json?.emailEnvoye
      ? tr(`✅ Compte créé pour ${inv.email} : ses identifiants lui ont été envoyés par e-mail.`, `✅ Account created for ${inv.email}: credentials were sent by email.`, `✅ تم إنشاء حساب لـ ${inv.email}: أُرسلت إليه بيانات الدخول عبر البريد الإلكتروني.`)
      : tr(`✅ Compte créé pour ${inv.email}, mais l’e-mail automatique a échoué. Transmettez-lui ce mot de passe temporaire : ${r.json?.motDePasseTemporaire}`, `✅ Account created for ${inv.email}, but the automatic email failed. Give them this temporary password: ${r.json?.motDePasseTemporaire}`, `✅ تم إنشاء حساب لـ ${inv.email}، لكن فشل البريد الإلكتروني التلقائي. سلّموه كلمة المرور المؤقتة هذه: ${r.json?.motDePasseTemporaire}`))
    setInv({ email: '', nom: '', role: 'membre' })
    charger()
  }
  const retirer = async (m: Membre) => {
    if (!live) return demo()
    if (!window.confirm(tr(`Retirer ${m.nom_complet || 'ce membre'} de l’équipe ? Il ne pourra plus se connecter.`, `Remove ${m.nom_complet || 'this member'} from the team? They will no longer be able to sign in.`, `حذف ${m.nom_complet || 'هذا العضو'} من الفريق؟ لن يتمكن من تسجيل الدخول بعد الآن.`))) return
    const r = await api('/api/team/remove', { client_user_id: m.id })
    if (!r.ok) return notify(r.json?.error ?? tr('Erreur lors du retrait', 'Removal failed'), 'err')
    notify(tr('Membre retiré', 'Member removed'))
    charger()
  }

  const connecterGoogle = async () => {
    if (!live) return demo()
    const r = await appel('POST', '/api/calendrier/google/connecter', { retour: 'cabinet' })
    if (r.json?.url) window.location.href = r.json.url
    else notify(r.json?.error ?? tr('Connexion Google impossible', 'Google connection failed'), 'err')
  }
  const deconnecterGoogle = async () => {
    if (!live) return demo()
    const r = await appel('DELETE', '/api/calendrier/google/deconnecter')
    if (!r.ok) return notify(r.json?.error ?? tr('Erreur', 'Error'), 'err')
    notify(tr('Google Agenda déconnecté', 'Google Calendar disconnected'))
    charger()
  }
  const reglageGoogle = async (maj: { duree_minutes?: number; fuseau_horaire?: string }) => {
    if (!live) return demo()
    const r = await appel('PATCH', '/api/calendrier/google/reglages', maj)
    if (!r.ok) notify(r.json?.error ?? tr('Erreur', 'Error'), 'err'); else notify(tr('Réglage enregistré', 'Setting saved'))
  }

  const chargerReseaux = useCallback(async () => {
    if (!live) { setRs({ metaConfiguree: true, meta: { etat: 'deconnecte', pageNom: null, instagram: false }, import: { actif: false } }); return }
    const r = await appel('GET', '/api/cabinet/reseaux/statut')
    if (r.ok) {
      setRs(r.json)
      if (r.json?.meta?.etat === 'page_a_choisir') {
        const p = await appel('GET', '/api/cabinet/meta/pages')
        if (p.ok) setPagesMeta(p.json.pages ?? []); else notify(p.json?.error ?? tr('Lecture des pages impossible', 'Could not read the pages', 'تعذّرت قراءة الصفحات'), 'err')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])
  useEffect(() => { chargerReseaux() }, [chargerReseaux])
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const r = q.get('meta')
    if (!r) return
    setOnglet('reseaux')
    notify(r === 'ok' ? tr('Compte Meta autorisé : choisissez la page à connecter.', 'Meta account authorized: choose the page to connect.', 'تم تفويض حساب ميتا: اختاروا الصفحة المراد ربطها.') : q.get('message') ?? tr('Connexion Meta refusée', 'Meta connection failed', 'تم رفض الاتصال بميتا'), r === 'ok' ? undefined : 'err')
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const connecterMeta = async () => {
    if (!live) return demo()
    const r = await appel('POST', '/api/cabinet/meta/connecter')
    if (r.json?.url) window.location.href = r.json.url
    else notify(r.json?.error ?? tr('Connexion Meta impossible', 'Meta connection failed', 'تعذّر الاتصال بميتا'), 'err')
  }
  const choisirPage = async (id: string) => {
    setBusy(true)
    const r = await appel('POST', '/api/cabinet/meta/choisir', { page_id: id })
    setBusy(false)
    if (!r.ok) return notify(r.json?.error ?? tr('Connexion de la page impossible', 'Could not connect the page', 'تعذّر ربط الصفحة'), 'err')
    notify(tr('Page connectée', 'Page connected', 'تم ربط الصفحة'))
    setPagesMeta([])
    chargerReseaux()
  }
  const deconnecterMeta = async () => {
    if (!live) return demo()
    if (!window.confirm(tr('Déconnecter la page ? Les signaux déjà reçus sont conservés.', 'Disconnect the page? Signals already received are kept.', 'فصل الصفحة؟ تبقى الإشارات التي وردت سابقاً محفوظة.'))) return
    const r = await appel('POST', '/api/cabinet/meta/deconnecter')
    if (!r.ok) return notify(r.json?.error ?? tr('Erreur', 'Error', 'خطأ'), 'err')
    notify(tr('Page déconnectée', 'Page disconnected', 'تم فصل الصفحة'))
    chargerReseaux()
  }
  const genererJeton = async () => {
    if (!live) return demo()
    if (rs?.import.actif && !window.confirm(tr('Générer un nouveau jeton désactive l’ancien : l’outil externe devra être mis à jour. Continuer ?', 'Generating a new token disables the old one: the external tool must be updated. Continue?', 'توليد رمز جديد يعطّل القديم: يجب تحديث الأداة الخارجية. المتابعة؟'))) return
    const r = await appel('POST', '/api/cabinet/reseaux/webhook-jeton')
    if (!r.ok) return notify(r.json?.error ?? tr('Erreur', 'Error', 'خطأ'), 'err')
    setJeton(r.json.jeton)
    chargerReseaux()
  }
  const desactiverJeton = async () => {
    if (!live) return demo()
    const r = await appel('DELETE', '/api/cabinet/reseaux/webhook-jeton')
    if (!r.ok) return notify(r.json?.error ?? tr('Erreur', 'Error', 'خطأ'), 'err')
    setJeton(null)
    notify(tr('Import externe désactivé', 'External import disabled', 'تم تعطيل الاستيراد الخارجي'))
    chargerReseaux()
  }

  const onglets: [Onglet, string, string, string][] = [['equipe', 'Équipe', 'Team', 'الفريق'], ['cabinet', 'Cabinet', 'Cabinet', 'المكتب'], ['email', 'E-mail', 'Email', 'البريد الإلكتروني'], ['whatsapp', 'WhatsApp', 'WhatsApp', 'واتساب'], ['reseaux', 'Réseaux sociaux', 'Social networks', 'الشبكات الاجتماعية'], ['agenda', 'Google Agenda', 'Google Calendar', 'تقويم غوغل']]
  const lectureSeule = live && !direction
  const grise = lectureSeule ? { opacity: 0.6, pointerEvents: 'none' as const } : undefined

  return (
    <>
      <PageHead title={tr('Équipe & Paramètres', 'Team & Settings')} sub={tr('Coordonnées du cabinet, équipe, e-mail, WhatsApp et agenda.', 'Cabinet details, team, email, WhatsApp and calendar.')} />
      {lectureSeule && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('Seule la direction (propriétaire, admin, directeur commercial) peut modifier ces paramètres.', 'Only management (owner, admin, sales director) can change these settings.')}</div>}
      <div className="flex flex-wrap gap-2 mb-4">
        {onglets.map(([k, fr, en, ar]) => <button key={k} className={`cab-chip ${onglet === k ? 'on' : ''}`} onClick={() => setOnglet(k)}>{tr(fr, en, ar)}</button>)}
      </div>

      {onglet === 'cabinet' && (
        <Card>
          <div className="font-semibold mb-3">{tr('Informations du cabinet', 'Cabinet information')} · {clientName}</div>
          <div className="grid gap-3" style={grise}>
            {CHAMPS.map(([k, fr, en, ph, ar]) => <Field key={k} label={tr(fr, en, ar)}><input className="cab-input" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={ph} /></Field>)}
            <div><Btn kind="primary" disabled={busy} onClick={enregistrerCabinet}>{tr('Enregistrer', 'Save')}</Btn></div>
            <div className="text-[12px] t-muted">{tr('Ces champs activent « Analyser mon site » et « Analyser mes réseaux » dans Marketing / Sales / Stratégie.', 'These fields enable “Analyze my website” and “Analyze my social media” in Marketing / Sales / Strategy.')}</div>
          </div>
        </Card>
      )}

      {onglet === 'equipe' && (
        <div className="grid gap-4">
          <Card>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="font-semibold">{tr('Équipe', 'Team', 'الفريق')} · {membres.length}</div>
              {(direction || !live) && <Btn kind="gold" onClick={() => { setMsg(null); setInvOuvert(true) }}>{tr('Inviter', 'Invite', 'دعوة')}</Btn>}
            </div>
            {membres.map((m) => {
              const protege = m.role === 'proprietaire' || m.role === 'admin'
              return (
                <div key={m.id} className="flex items-center justify-between gap-3 py-2" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="flex items-center gap-2.5"><Avatar name={m.nom_complet ?? m.email ?? '?'} size={34} /><div><b className="text-[14px]">{m.nom_complet ?? '—'}</b><div className="text-[11.5px] t-muted">{m.email ?? ''}</div></div></div>
                  <div className="flex items-center gap-3">
                    <Badge color={m.role === 'proprietaire' || m.role === 'admin' ? '#C9A24B' : m.role === 'directeur_commercial' ? '#7C3AED' : '#64748B'}>{roleLabel(m.role)}</Badge>
                    {direction && !protege && m.id !== me?.id && <button className="t-muted text-[12.5px]" onClick={() => retirer(m)}>{tr('Retirer', 'Remove', 'حذف')}</button>}
                  </div>
                </div>
              )
            })}
          </Card>
          <Card>
            <div className="font-semibold mb-3">{tr('Connexions', 'Connections', 'الاتصالات')}</div>
            {[
              { cible: 'email' as Onglet, nom: tr('E-mail (IMAP)', 'Email (IMAP)', 'البريد الإلكتروني (IMAP)'), ...(!live ? { t: tr('Connecté', 'Connected', 'مرتبط'), ok: true } : imap.actif && !imap.erreur ? { t: tr('Connecté', 'Connected', 'مرتبط'), ok: true } : imap.actif ? { t: tr('Erreur', 'Error', 'خطأ'), ok: false } : { t: tr('À connecter', 'To connect', 'للربط'), ok: false }) },
              { cible: 'whatsapp' as Onglet, nom: 'WhatsApp', ...(!live || wa.directeur || wa.equipe.length ? { t: !live ? tr('Connecté', 'Connected', 'مرتبط') : tr('Configuré', 'Configured', 'مضبوط'), ok: true } : { t: tr('À connecter', 'To connect', 'للربط'), ok: false }) },
              { cible: 'agenda' as Onglet, nom: tr('Google Agenda', 'Google Calendar', 'تقويم غوغل'), ...(!live || g.connecte ? { t: tr('Connecté', 'Connected', 'مرتبط'), ok: true } : { t: tr('À connecter', 'To connect', 'للربط'), ok: false }) },
              { cible: 'reseaux' as Onglet, nom: 'LinkedIn', ...(rs?.import.actif ? { t: tr('Import externe', 'External import', 'استيراد خارجي'), ok: true } : { t: tr('Manuel', 'Manual', 'يدوي'), ok: false, neutre: true }) },
              { cible: 'reseaux' as Onglet, nom: 'Facebook Messenger', ...(rs?.meta.etat === 'connecte' ? { t: tr('Connecté', 'Connected', 'مرتبط'), ok: true } : rs?.meta.etat === 'page_a_choisir' ? { t: tr('Page à choisir', 'Page to choose', 'اختيار الصفحة'), ok: false } : { t: tr('À connecter', 'To connect', 'للربط'), ok: false }) },
            ].map((c) => (
              <button key={c.nom} onClick={() => setOnglet(c.cible)} className="flex w-full items-center justify-between py-2.5 text-[14px]" style={{ borderBottom: '1px solid var(--border)', textAlign: 'start' }}>
                <span>{c.nom}</span>
                <Badge color={c.ok ? '#16A34A' : (c as { neutre?: boolean }).neutre ? '#64748B' : '#B45309'}>{c.t}</Badge>
              </button>
            ))}
            <div className="text-[11.5px] t-muted mt-2">{tr('Cliquez sur une ligne pour la configurer.', 'Click a row to configure it.', 'انقروا على سطر لضبطه.')}</div>
          </Card>
          {invOuvert && (
            <Modal title={tr('Inviter un membre', 'Invite a member', 'دعوة عضو')} onClose={() => setInvOuvert(false)}>
              <div className="grid gap-3">
                <Field label="E-mail"><input className="cab-input" type="email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} /></Field>
                <Field label={tr('Nom complet', 'Full name', 'الاسم الكامل')}><input className="cab-input" value={inv.nom} onChange={(e) => setInv({ ...inv, nom: e.target.value })} /></Field>
                <Field label={tr('Rôle', 'Role', 'الدور')}>
                  <select className="cab-select" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>
                    <option value="membre">{roleLabel('membre')}</option>
                    {(peutNommerDirecteur || !live) && <option value="directeur_commercial">{roleLabel('directeur_commercial')}</option>}
                  </select>
                </Field>
                {msg && <div className="text-[12.5px] whitespace-pre-wrap">{msg}</div>}
                <div className="text-[12px] t-muted">{tr('Le compte est créé tout de suite et un mot de passe temporaire est envoyé par e-mail à la personne.', 'The account is created right away and a temporary password is emailed to the person.', 'يُنشأ الحساب فوراً وتُرسل كلمة مرور مؤقتة إلى الشخص عبر البريد الإلكتروني.')}</div>
                <div className="flex justify-end gap-2"><Btn onClick={() => setInvOuvert(false)}>{tr('Fermer', 'Close', 'إغلاق')}</Btn><Btn kind="primary" disabled={busy || !inv.email.trim()} onClick={inviter}>{tr('Créer le compte', 'Create the account', 'إنشاء الحساب')}</Btn></div>
              </div>
            </Modal>
          )}
        </div>
      )}

      {onglet === 'email' && (
        <Card>
          <div className="font-semibold mb-1">{tr('Connexion e-mail (IMAP)', 'Email connection (IMAP)')}</div>
          <div className="text-[12.5px] t-muted mb-3">{tr('Permet de recevoir dans la boîte de réception les réponses des prospects envoyées par e-mail.', 'Lets prospects’ email replies arrive in the inbox.')}</div>
          <div className="grid gap-3" style={grise}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tr('Serveur IMAP', 'IMAP server')}><input className="cab-input" value={imap.host} onChange={(e) => setImap({ ...imap, host: e.target.value })} placeholder="imap.exemple.com" /></Field>
              <Field label="Port"><input className="cab-input" type="number" value={imap.port} onChange={(e) => setImap({ ...imap, port: e.target.value })} /></Field>
              <Field label={tr('Identifiant', 'Username')}><input className="cab-input" value={imap.user} onChange={(e) => setImap({ ...imap, user: e.target.value })} placeholder="contact@votre-cabinet.com" /></Field>
            </div>
            <Field label={tr('Mot de passe', 'Password')}><input className="cab-input" type="password" autoComplete="new-password" value={imap.pass} onChange={(e) => setImap({ ...imap, pass: e.target.value })} placeholder={tr('Laisser vide pour ne pas le changer', 'Leave empty to keep the current one')} /></Field>
            <div className="flex flex-wrap gap-5 text-[13px]">
              <label className="flex items-center gap-2"><input type="checkbox" checked={imap.secure} onChange={(e) => setImap({ ...imap, secure: e.target.checked })} />{tr('Connexion sécurisée (SSL/TLS)', 'Secure connection (SSL/TLS)')}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={imap.actif} onChange={(e) => setImap({ ...imap, actif: e.target.checked })} />{tr('Synchronisation active', 'Sync enabled')}</label>
            </div>
            <div><Btn kind="primary" disabled={busy} onClick={enregistrerImap}>{tr('Enregistrer', 'Save')}</Btn></div>
            <div className="text-[12px] t-muted">
              {imap.sync ? tr(`Dernière synchronisation : ${new Date(imap.sync).toLocaleString('fr-FR')}`, `Last sync: ${new Date(imap.sync).toLocaleString('en-GB')}`, `آخر مزامنة: ${new Date(imap.sync).toLocaleString('ar-TN')}`) : tr('Aucune synchronisation pour l’instant.', 'No sync yet.')}
              {imap.erreur && <div style={{ color: '#DC2626' }} className="mt-1">{tr('Dernière erreur : ', 'Last error: ')}{imap.erreur}</div>}
            </div>
            <div className="text-[12px] t-muted">{tr('Le mot de passe n’est jamais réaffiché une fois enregistré.', 'The password is never shown again once saved.')}</div>
          </div>
        </Card>
      )}

      {onglet === 'whatsapp' && (
        <div className="cab-grid cab-g-2">
          <Card>
            <div className="font-semibold mb-1">{tr('Numéro du directeur', 'Director number')}</div>
            <div className="text-[12.5px] t-muted mb-3">{tr('Il reçoit les alertes de la plateforme par WhatsApp.', 'It receives the platform’s WhatsApp alerts.')}</div>
            <div className="grid gap-3" style={grise}>
              <Field label="WhatsApp"><input className="cab-input" value={wa.directeur} onChange={(e) => setWa({ ...wa, directeur: e.target.value })} placeholder="+216 20 123 456" /></Field>
              <div><Btn kind="primary" disabled={busy} onClick={enregistrerWaDirecteur}>{tr('Enregistrer', 'Save')}</Btn></div>
            </div>
          </Card>
          <Card>
            <div className="font-semibold mb-3">{tr('Numéros WhatsApp de l’équipe', 'Team WhatsApp numbers')}</div>
            <div className="flex flex-wrap gap-2 mb-3">
              {wa.equipe.map((n) => <span key={n} className="cab-chip" style={{ cursor: 'default' }}>{n}{direction || !live ? <button className="ms-2 t-muted" aria-label={tr('Retirer', 'Remove')} onClick={() => retirerNumero(n)}>✕</button> : null}</span>)}
              {wa.equipe.length === 0 && <span className="text-[12.5px] t-muted italic">{tr('Aucun numéro ajouté.', 'No number added.')}</span>}
            </div>
            <div className="flex gap-2" style={grise}>
              <input className="cab-input" value={wa.nouveau} onChange={(e) => setWa({ ...wa, nouveau: e.target.value })} placeholder="+216 XX XXX XXX" onKeyDown={(e) => { if (e.key === 'Enter') ajouterNumero() }} />
              <Btn kind="primary" onClick={ajouterNumero}>{tr('Ajouter', 'Add')}</Btn>
            </div>
            <div className="text-[12px] t-muted mt-3">{tr('L’envoi et la réception WhatsApp dépendent de la connexion GreenAPI configurée sur le serveur.', 'WhatsApp sending and receiving depend on the GreenAPI connection configured on the server.')}</div>
          </Card>
        </div>
      )}

      {onglet === 'reseaux' && (
        <div className="grid gap-4">
          <Card>
            <div className="font-semibold mb-1">{tr('Connexion Meta : Facebook, Instagram, Messenger', 'Meta connection: Facebook, Instagram, Messenger', 'الربط بميتا: فيسبوك وإنستغرام وماسنجر')}</div>
            <div className="text-[12.5px] t-muted mb-3">{tr(
              'Connectez votre page Facebook (et le compte Instagram professionnel qui lui est lié) : les commentaires, les réactions et les messages que vous recevez arrivent automatiquement comme signaux dans Ciblage. La plateforme ne répond pas à votre place et ne publie rien.',
              'Connect your Facebook page (and the professional Instagram account linked to it): the comments, reactions and messages you receive arrive automatically as signals in Targeting. The platform does not reply for you and publishes nothing.',
              'اربطوا صفحتكم على فيسبوك (وحساب إنستغرام المهني المرتبط بها): تصل التعليقات والتفاعلات والرسائل التي تتلقونها تلقائياً كإشارات في قسم الاستهداف. لا ترد المنصة نيابة عنكم ولا تنشر أي شيء.',
            )}</div>
            {rs && live && !rs.metaConfiguree && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('La connexion Meta n’est pas encore configurée sur le serveur (clés META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN). Voir GUIDE-META.md.', 'The Meta connection is not configured on the server yet (keys META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN). See GUIDE-META.md.', 'الربط بميتا غير مضبوط بعد على الخادم (المفاتيح META_APP_ID وMETA_APP_SECRET وMETA_VERIFY_TOKEN). راجعوا GUIDE-META.md.')}</div>}
            <div style={grise}>
              {(!rs || rs.meta.etat === 'deconnecte') && <Btn kind="gold" onClick={connecterMeta}>{tr('Connecter Facebook / Instagram', 'Connect Facebook / Instagram', 'ربط فيسبوك / إنستغرام')}</Btn>}
              {rs?.meta.etat === 'page_a_choisir' && (
                <div className="grid gap-2">
                  <div className="text-[13px] font-semibold">{tr('Choisissez la page à connecter', 'Choose the page to connect', 'اختاروا الصفحة المراد ربطها')}</div>
                  {pagesMeta.length === 0 && <div className="text-[12.5px] t-muted">{tr('Aucune page trouvée sur ce compte.', 'No page found on this account.', 'لم يتم العثور على أي صفحة في هذا الحساب.')}</div>}
                  {pagesMeta.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl p-3" style={{ border: '1px solid var(--border)' }}>
                      <span><b>{p.nom}</b>{p.instagram && <span className="t-muted"> · Instagram @{p.instagram}</span>}</span>
                      <Btn kind="primary" disabled={busy} onClick={() => choisirPage(p.id)}>{tr('Connecter', 'Connect', 'ربط')}</Btn>
                    </div>
                  ))}
                  <div><Btn onClick={deconnecterMeta}>{tr('Annuler', 'Cancel', 'إلغاء')}</Btn></div>
                </div>
              )}
              {rs?.meta.etat === 'connecte' && (
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[13px]" style={{ color: '#16A34A' }}>✓ {tr('Connecté', 'Connected', 'مرتبط')} : {rs.meta.pageNom}{rs.meta.instagram ? ` · Instagram` : ''}</span>
                  <Btn kind="danger" onClick={deconnecterMeta}>{tr('Déconnecter', 'Disconnect', 'فصل الربط')}</Btn>
                </div>
              )}
            </div>
            <div className="text-[12px] t-muted mt-3">{tr(
              'Prérequis, une seule fois : une application Meta avec les autorisations validées par Meta (voir GUIDE-META.md). En mode développement, la connexion fonctionne déjà pour les administrateurs de l’application.',
              'One-time prerequisite: a Meta app with the permissions approved by Meta (see GUIDE-META.md). In development mode, the connection already works for the app’s administrators.',
              'شرط يُنجز مرة واحدة: تطبيق على ميتا بصلاحيات معتمدة من ميتا (راجعوا GUIDE-META.md). في وضع التطوير، يعمل الربط مسبقاً لمديري التطبيق.',
            )}</div>
          </Card>

          <Card>
            <div className="font-semibold mb-1">{tr('Option B : import par un outil externe', 'Option B: import by an external tool', 'الخيار ب: الاستيراد عبر أداة خارجية')}</div>
            <div className="text-[12.5px] t-muted mb-2">{tr(
              'Un outil tiers (Zapier, n8n, PhantomBuster, Apify…) envoie les signaux à votre adresse privée ci-dessous, y compris pour LinkedIn. Chaque signal arrive dans Ciblage avec la mention « Auto ».',
              'A third-party tool (Zapier, n8n, PhantomBuster, Apify…) sends signals to your private address below, including for LinkedIn. Each signal arrives in Targeting marked “Auto”.',
              'تُرسل أداة خارجية (Zapier أو n8n أو PhantomBuster أو Apify…) الإشارات إلى عنوانكم الخاص أدناه، بما في ذلك لينكدإن. تصل كل إشارة إلى قسم الاستهداف بعلامة «تلقائي».',
            )}</div>
            <div className="text-[12.5px] mb-3 rounded-xl p-3" style={{ background: '#FFF7ED', border: '1px solid #FDBA74', color: '#9A3412' }}>⚠️ {tr(
              'Attention : les outils qui lisent LinkedIn ou Facebook à votre place peuvent enfreindre leurs conditions d’utilisation et exposer votre compte à des restrictions. À utiliser en connaissance de cause ; pour Facebook et Instagram, préférez la connexion Meta ci-dessus.',
              'Warning: tools that read LinkedIn or Facebook on your behalf may break their terms of use and expose your account to restrictions. Use at your own risk; for Facebook and Instagram, prefer the Meta connection above.',
              'تنبيه: الأدوات التي تقرأ لينكدإن أو فيسبوك نيابة عنكم قد تخالف شروط استخدامهما وتعرّض حسابكم لقيود. استخدموها على مسؤوليتكم؛ وبالنسبة إلى فيسبوك وإنستغرام يُفضَّل الربط بميتا أعلاه.',
            )}</div>
            <div className="grid gap-3" style={grise}>
              <div className="flex flex-wrap items-center gap-2">
                <Btn kind="primary" onClick={genererJeton}>{rs?.import.actif ? tr('Régénérer le jeton', 'Regenerate the token', 'إعادة توليد الرمز') : tr('Activer et générer un jeton', 'Enable and generate a token', 'تفعيل وتوليد رمز')}</Btn>
                {rs?.import.actif && <Btn onClick={desactiverJeton}>{tr('Désactiver', 'Disable', 'تعطيل')}</Btn>}
                <span className="text-[12.5px]" style={{ color: rs?.import.actif ? '#16A34A' : undefined }}>{rs?.import.actif ? `✓ ${tr('Actif', 'Active', 'مفعّل')}` : ''}</span>
              </div>
              {jeton && (
                <div className="rounded-xl p-3" style={{ border: '1px solid var(--border)' }}>
                  <div className="text-[12.5px] mb-1" style={{ color: '#B45309' }}>{tr('Copiez ce jeton maintenant : il ne sera plus jamais affiché.', 'Copy this token now: it will never be shown again.', 'انسخوا هذا الرمز الآن: لن يُعرض مرة أخرى أبداً.')}</div>
                  <code className="block text-[12px] break-all" dir="ltr">{jeton}</code>
                  <div className="mt-2"><Btn onClick={() => { navigator.clipboard?.writeText(jeton).catch(() => {}); notify(tr('Jeton copié', 'Token copied', 'تم نسخ الرمز')) }}>{tr('Copier le jeton', 'Copy the token', 'نسخ الرمز')}</Btn></div>
                </div>
              )}
              <div className="text-[12.5px]">
                <div className="font-semibold mb-1">{tr('Adresse à appeler (méthode POST)', 'Address to call (POST method)', 'العنوان المراد استدعاؤه (طريقة POST)')}</div>
                <code className="block text-[12px] break-all" dir="ltr">{origine}/api/webhook/signaux</code>
                <div className="font-semibold mt-2 mb-1">{tr('En-tête', 'Header', 'الترويسة')}</div>
                <code className="block text-[12px]" dir="ltr">Authorization: Bearer &lt;jeton&gt;</code>
                <div className="font-semibold mt-2 mb-1">{tr('Corps (50 signaux maximum par appel)', 'Body (50 signals maximum per call)', 'المحتوى (50 إشارة كحد أقصى في كل استدعاء)')}</div>
                <pre className="text-[11.5px] overflow-x-auto rounded-xl p-3" dir="ltr" style={{ background: 'var(--soft)', border: '1px solid var(--border)' }}>{`{ "signaux": [ {
  "reseau": "linkedin",
  "type_signal": "commentaire",
  "auteur_nom": "Prénom Nom",
  "profil_url": "https://www.linkedin.com/in/...",
  "extrait": "Texte du commentaire"
} ] }`}</pre>
                <div className="t-muted mt-1">{tr('reseau : linkedin, facebook, instagram ou autre. type_signal : besoin, commentaire, message, reaction, visite, partage ou autre.', 'reseau: linkedin, facebook, instagram or autre. type_signal: besoin, commentaire, message, reaction, visite, partage or autre.', 'reseau: linkedin أو facebook أو instagram أو autre. type_signal: besoin أو commentaire أو message أو reaction أو visite أو partage أو autre.')}</div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {onglet === 'agenda' && (
        <Card>
          <div className="font-semibold mb-1">{tr('Google Agenda', 'Google Calendar')}</div>
          <div className="text-[12.5px] t-muted mb-3">{tr('Connecté, il alimente les créneaux libres proposés aux prospects et reçoit les rendez-vous réservés.', 'When connected, it feeds the free slots offered to prospects and receives booked appointments.')}</div>
          <div style={grise}>
            {g.connecte ? (
              <div className="grid gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[13px]" style={{ color: '#16A34A' }}>✓ {tr('Connecté', 'Connected')}{g.email ? ` (${g.email})` : ''}</span>
                  <Btn kind="danger" onClick={deconnecterGoogle}>{tr('Déconnecter', 'Disconnect')}</Btn>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={tr('Durée d’un créneau', 'Slot length')}>
                    <select className="cab-select" value={g.duree} onChange={(e) => { const d = Number(e.target.value); setG({ ...g, duree: d }); reglageGoogle({ duree_minutes: d }) }}>
                      {[15, 30, 45, 60].map((d) => <option key={d} value={d}>{d === 60 ? '1 h' : `${d} min`}</option>)}
                    </select>
                  </Field>
                  <Field label={tr('Fuseau horaire', 'Time zone')}>
                    <select className="cab-select" value={g.fuseau} onChange={(e) => { setG({ ...g, fuseau: e.target.value }); reglageGoogle({ fuseau_horaire: e.target.value }) }}>
                      {TIMEZONES_DISPONIBLES.map((z) => <option key={z.zone} value={z.zone}>{z.label}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            ) : (
              <div><Btn kind="gold" onClick={connecterGoogle}>{tr('Connecter Google Agenda', 'Connect Google Calendar')}</Btn></div>
            )}
          </div>
        </Card>
      )}
    </>
  )
}
