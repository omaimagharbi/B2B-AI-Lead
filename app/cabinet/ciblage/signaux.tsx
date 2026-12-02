'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useCab } from '@/lib/cabinet-os/store'
import { Badge, Btn, Card, Empty, Field, Modal } from '@/lib/cabinet-os/ui'
import { lib, locale } from '@/lib/cabinet-os/helpers'
import type { Reseau, Signal, TypeSignal } from '@/lib/cabinet-os/types'
import { PREFS_DEFAUT, normaliserPrefs, type ServiceSignal, type SignauxPrefs } from '@/lib/cabinet-os/signaux-prefs'

// Signaux sociaux : saisie manuelle des interactions et des textes ou une personne exprime un besoin, analyse IA de compatibilite
// avec le catalogue, conversion en prospect. Aucune lecture automatique de LinkedIn ou Facebook (leurs API ne donnent pas acces a ces donnees).
const RESEAUX: { v: Reseau; l: string; color: string }[] = [
  { v: 'linkedin', l: 'LinkedIn', color: '#0A66C2' },
  { v: 'facebook', l: 'Facebook', color: '#1877F2' },
  { v: 'instagram', l: 'Instagram', color: '#E1306C' },
  { v: 'x', l: 'X (Twitter)', color: '#111827' },
  { v: 'autre', l: 'Autre', color: '#64748B' },
]
const TYPES: { v: TypeSignal; fr: string; en: string; ar: string }[] = [
  { v: 'besoin', fr: 'Besoin exprimé', en: 'Need expressed', ar: 'حاجة معبَّر عنها' },
  { v: 'commentaire', fr: 'Commentaire', en: 'Comment', ar: 'تعليق' },
  { v: 'message', fr: 'Message', en: 'Message', ar: 'رسالة' },
  { v: 'reaction', fr: 'Réaction (like)', en: 'Reaction (like)', ar: 'تفاعل (إعجاب)' },
  { v: 'visite', fr: 'Visite de profil', en: 'Profile visit', ar: 'زيارة الملف الشخصي' },
  { v: 'partage', fr: 'Partage', en: 'Share', ar: 'مشاركة' },
  { v: 'abonne', fr: 'Nouvel abonné', en: 'New follower', ar: 'متابع جديد' },
  { v: 'autre', fr: 'Autre', en: 'Other', ar: 'أخرى' },
]
type Filtre = 'nouveau' | 'converti' | 'ignore' | 'tous'
const URL_OK = /^https?:\/\/[^\s]+$/i
const vide = { reseau: 'linkedin' as Reseau, type: 'besoin' as TypeSignal, nom: '', url: '', texte: '', service: '', resume: '', score: null as number | null }

function Liste({ prefs }: { prefs: SignauxPrefs }) {
  const { data, tr, lang, mode, notify, addSignal, updateSignal, removeSignal, addProspect } = useCab()
  const [filtre, setFiltre] = useState<Filtre>('nouveau')
  const [ouvert, setOuvert] = useState(false)
  const [f, setF] = useState(vide)
  const [analyse, setAnalyse] = useState(false)
  const [busy, setBusy] = useState(false)
  const [analyseId, setAnalyseId] = useState<string | null>(null)

  const liste = data.signaux.filter((s) => filtre === 'tous' || s.statut === filtre)
  const compteur = (st: Signal['statut']) => data.signaux.filter((s) => s.statut === st).length
  const reseauDe = (v: string) => RESEAUX.find((r) => r.v === v) ?? RESEAUX[RESEAUX.length - 1]
  const typeLabel = (v: string) => { const t = TYPES.find((x) => x.v === v); return t ? lib(t, lang) : v }
  const couleurScore = (n: number) => (n >= prefs.scoreMin ? '#16A34A' : n >= prefs.scoreMin * 0.6 ? '#B45309' : '#64748B')

  const analyser = async () => {
    if (f.texte.trim().length < 5) return notify(tr('Collez d’abord le texte à analyser.', 'Paste the text to analyze first.', 'ألصقوا النص المراد تحليله أولاً.'), 'err')
    if (mode !== 'live') return notify(tr('Mode démo : analyse non disponible.', 'Demo mode: analysis not available.'))
    setAnalyse(true)
    try {
      const { data: s } = await supabase.auth.getSession()
      const res = await fetch('/api/cabinet/signaux-analyser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token ?? ''}` },
        body: JSON.stringify({ texte: f.texte, langue: lang }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) return notify(tr('L’analyse IA est indisponible : renseignez le résumé à la main ou réessayez.', 'AI analysis is unavailable: write the summary by hand or try again.', 'التحليل بالذكاء الاصطناعي غير متاح: اكتبوا الملخص يدوياً أو أعيدوا المحاولة.'), 'err')
      setF((x) => ({ ...x, score: j.score ?? 0, service: j.service ?? '', resume: j.resume ?? '' }))
    } catch {
      notify(tr('Connexion impossible', 'Connection failed', 'تعذّر الاتصال'), 'err')
    } finally {
      setAnalyse(false)
    }
  }

  const analyserExistant = async (sg: Signal) => {
    if (!sg.extrait) return
    if (mode !== 'live') return notify(tr('Mode démo : analyse non disponible.', 'Demo mode: analysis not available.'))
    setAnalyseId(sg.id)
    try {
      const { data: ses } = await supabase.auth.getSession()
      const res = await fetch('/api/cabinet/signaux-analyser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ses.session?.access_token ?? ''}` },
        body: JSON.stringify({ texte: sg.extrait, langue: lang }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) return notify(tr('L’analyse IA est indisponible : réessayez plus tard.', 'AI analysis is unavailable: try again later.', 'التحليل بالذكاء الاصطناعي غير متاح: أعيدوا المحاولة لاحقاً.'), 'err')
      await updateSignal(sg.id, { compatibilite: j.score ?? 0, service: j.service ?? null, analyse: j.resume || null })
    } catch {
      notify(tr('Connexion impossible', 'Connection failed', 'تعذّر الاتصال'), 'err')
    } finally {
      setAnalyseId(null)
    }
  }

  const enregistrer = async () => {
    if (!f.nom.trim()) return notify(tr('Indiquez le nom de la personne.', 'Enter the person’s name.', 'أدخلوا اسم الشخص.'), 'err')
    if (f.url.trim() && !URL_OK.test(f.url.trim())) return notify(tr('Lien invalide (il doit commencer par https://)', 'Invalid link (must start with https://)', 'رابط غير صالح (يجب أن يبدأ بـ https://)'), 'err')
    setBusy(true)
    const ok = await addSignal({
      reseau: f.reseau, type_signal: f.type, auteur_nom: f.nom.trim(), profil_url: f.url.trim() || null, extrait: f.texte.trim().slice(0, 2000) || null,
      service: f.service || null, compatibilite: f.score, analyse: f.resume.trim() || null, statut: 'nouveau', saisie: 'manuel',
    })
    setBusy(false)
    if (!ok) return
    setOuvert(false)
    setF(vide)
    notify(tr('Signal enregistré', 'Signal saved', 'تم حفظ الإشارة'))
  }

  const convertir = async (s: Signal) => {
    const ok = await addProspect({ nom: s.auteur_nom, origine_type: 'inbound', origine_source: s.reseau })
    if (!ok) return
    await updateSignal(s.id, { statut: 'converti' })
    notify(tr('Prospect créé depuis le signal', 'Prospect created from the signal', 'تم إنشاء العميل المحتمل من الإشارة'))
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
        <div className="font-semibold">📡 {tr('Signaux sur les réseaux sociaux', 'Social signals', 'الإشارات على الشبكات الاجتماعية')}</div>
        <Btn kind="gold" onClick={() => { setF(vide); setOuvert(true) }}>{tr('Ajouter un signal', 'Add a signal', 'إضافة إشارة')}</Btn>
      </div>
      <div className="text-[13px] t-muted mb-3">{tr(
        'Enregistrez les interactions avec vos pages (likes, commentaires, messages) et les textes où une personne exprime un besoin. L’IA indique si ce besoin correspond à votre catalogue. Facebook et Instagram peuvent arriver automatiquement grâce à la connexion Meta (Équipe & Paramètres > Réseaux sociaux) ; pour LinkedIn, vous saisissez ou collez le texte vous-même.',
        'Record interactions with your pages (likes, comments, messages) and texts where a person expresses a need. The AI tells you whether that need matches your catalogue. Facebook and Instagram can arrive automatically through the Meta connection (Team & Settings > Social networks); for LinkedIn you enter or paste the text yourself.',
        'سجّلوا التفاعلات مع صفحاتكم (إعجابات، تعليقات، رسائل) والنصوص التي يعبّر فيها شخص عن حاجة. يحدّد الذكاء الاصطناعي ما إذا كانت هذه الحاجة تتوافق مع كتالوجكم. يمكن أن تصل إشارات فيسبوك وإنستغرام تلقائياً عبر الربط بميتا (الفريق والإعدادات > الشبكات الاجتماعية)؛ أما لينكدإن فتُدخلون النص أو تلصقونه بأنفسكم.',
      )}</div>
      {!data.signauxOk && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('La table des signaux n’existe pas encore : exécutez 88_cabinet_signaux.sql dans Supabase.', 'The signals table does not exist yet: run 88_cabinet_signaux.sql in Supabase.', 'جدول الإشارات غير موجود بعد: نفّذوا 88_cabinet_signaux.sql في Supabase.')}</div>}

      <div className="flex flex-wrap gap-2 mb-3">
        {([['nouveau', tr('Nouveaux', 'New', 'الجديدة'), compteur('nouveau')], ['converti', tr('Convertis', 'Converted', 'المحوَّلة'), compteur('converti')], ['ignore', tr('Ignorés', 'Ignored', 'المتجاهَلة'), compteur('ignore')], ['tous', tr('Tous', 'All', 'الكل'), data.signaux.length]] as [Filtre, string, number][]).map(([k, l, n]) => (
          <button key={k} className={`cab-chip ${filtre === k ? 'on' : ''}`} onClick={() => setFiltre(k)}>{l} · {n}</button>
        ))}
      </div>

      {liste.length === 0 ? (
        <Empty title={tr('Aucun signal', 'No signal', 'لا توجد إشارات')} sub={tr('Ajoutez un commentaire, un message ou une réaction reçus sur vos pages pour qu’il soit analysé.', 'Add a comment, message or reaction received on your pages to have it analyzed.', 'أضيفوا تعليقاً أو رسالة أو تفاعلاً وردكم على صفحاتكم ليُحلَّل.')} />
      ) : (
        <div className="grid gap-2">
          {liste.map((s) => {
            const r = reseauDe(s.reseau)
            return (
              <div key={s.id} className="rounded-xl p-3" style={{ border: '1px solid var(--border)' }}>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <b>{s.profil_url && URL_OK.test(s.profil_url) ? <a href={s.profil_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--blue)' }}>{s.auteur_nom}</a> : s.auteur_nom}</b>
                  <Badge color={r.color}>{r.l}</Badge>
                  <Badge color="#64748B">{typeLabel(s.type_signal)}</Badge>
                  {s.saisie !== 'manuel' && <Badge color="#7C3AED">{tr('Auto', 'Auto', 'تلقائي')}</Badge>}
                  {s.compatibilite != null && <Badge color={couleurScore(s.compatibilite)}>{tr('Compatibilité', 'Match', 'التوافق')} {s.compatibilite} %</Badge>}
                  <span className="text-[11.5px] t-muted" style={{ marginInlineStart: 'auto' }}>{new Date(s.created_at).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' })}</span>
                </div>
                {s.extrait && <div className="text-[13px] t-muted" style={{ whiteSpace: 'pre-wrap' }}>« {s.extrait.length > 220 ? s.extrait.slice(0, 220) + '…' : s.extrait} »</div>}
                {(s.service || s.analyse) && <div className="text-[12.5px] mt-1">{s.service && <b>{s.service} · </b>}{s.analyse}</div>}
                <div className="flex flex-wrap gap-2 mt-2">
                  {s.statut === 'nouveau' && s.extrait && s.compatibilite == null && <Btn disabled={analyseId === s.id} onClick={() => analyserExistant(s)}>{analyseId === s.id ? tr('Analyse en cours…', 'Analyzing…', 'جارٍ التحليل…') : tr('Analyser avec l’IA', 'Analyze with AI', 'التحليل بالذكاء الاصطناعي')}</Btn>}
                  {s.statut === 'nouveau' && <><Btn kind="primary" onClick={() => convertir(s)}>{tr('Créer le prospect', 'Create the prospect', 'إنشاء عميل محتمل')}</Btn><Btn onClick={() => updateSignal(s.id, { statut: 'ignore' })}>{tr('Ignorer', 'Ignore', 'تجاهل')}</Btn></>}
                  {s.statut === 'ignore' && <Btn onClick={() => updateSignal(s.id, { statut: 'nouveau' })}>{tr('Remettre en nouveau', 'Mark as new', 'إعادة إلى «جديدة»')}</Btn>}
                  <button className="t-muted text-[12.5px]" onClick={() => removeSignal(s.id)}>{tr('Supprimer', 'Delete', 'حذف')}</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {ouvert && (
        <Modal title={tr('Ajouter un signal', 'Add a signal', 'إضافة إشارة')} onClose={() => setOuvert(false)} wide>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tr('Réseau', 'Network', 'الشبكة')}><select className="cab-select" value={f.reseau} onChange={(e) => setF({ ...f, reseau: e.target.value as Reseau })}>{RESEAUX.map((r) => <option key={r.v} value={r.v}>{r.v === 'autre' ? tr('Autre', 'Other', 'أخرى') : r.l}</option>)}</select></Field>
              <Field label={tr('Type de signal', 'Signal type', 'نوع الإشارة')}><select className="cab-select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as TypeSignal })}>{TYPES.map((t) => <option key={t.v} value={t.v}>{lib(t, lang)}</option>)}</select></Field>
              <Field label={tr('Nom de la personne', 'Person’s name', 'اسم الشخص')}><input className="cab-input" value={f.nom} maxLength={120} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Field>
            </div>
            <Field label={tr('Lien du profil (facultatif)', 'Profile link (optional)', 'رابط الملف الشخصي (اختياري)')}><input className="cab-input" value={f.url} maxLength={300} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" /></Field>
            <Field label={tr('Texte collé (commentaire, message, publication)', 'Pasted text (comment, message, post)', 'النص الملصوق (تعليق، رسالة، منشور)')}>
              <textarea className="cab-textarea" rows={4} maxLength={2000} value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Btn kind="primary" disabled={analyse} onClick={analyser}>{analyse ? tr('Analyse en cours…', 'Analyzing…', 'جارٍ التحليل…') : tr('Analyser avec l’IA', 'Analyze with AI', 'التحليل بالذكاء الاصطناعي')}</Btn>
              {f.score != null && <Badge color={couleurScore(f.score)}>{tr('Compatibilité avec le catalogue', 'Catalogue match', 'التوافق مع الكتالوج')} {f.score} %</Badge>}
            </div>
            {f.score != null && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={tr('Service suggéré', 'Suggested service', 'الخدمة المقترحة')}>
                  <select className="cab-select" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })}>
                    <option value="">{tr('Aucun service du catalogue ne correspond.', 'No catalogue service matches.', 'لا توجد خدمة في الكتالوج تتوافق.')}</option>
                    {data.offres.map((o) => <option key={o.id} value={o.nom}>{o.nom}</option>)}
                  </select>
                </Field>
                <Field label={tr('Résumé du besoin (modifiable)', 'Need summary (editable)', 'ملخص الحاجة (قابل للتعديل)')}><input className="cab-input" value={f.resume} maxLength={300} onChange={(e) => setF({ ...f, resume: e.target.value })} /></Field>
              </div>
            )}
            <div className="flex justify-end gap-2"><Btn onClick={() => setOuvert(false)}>{tr('Annuler', 'Cancel', 'إلغاء')}</Btn><Btn kind="primary" disabled={busy} onClick={enregistrer}>{tr('Enregistrer le signal', 'Save the signal', 'حفظ الإشارة')}</Btn></div>
          </div>
        </Modal>
      )}
    </Card>
  )
}


const SVC: { v: ServiceSignal; e: string; fr: string; en: string; ar: string }[] = [
  { v: 'formation', e: '🎓', fr: 'Formation', en: 'Training', ar: 'تكوين' },
  { v: 'coaching', e: '🧭', fr: 'Coaching', en: 'Coaching', ar: 'تدريب فردي' },
  { v: 'accompagnement', e: '🤝', fr: 'Accompagnement', en: 'Support', ar: 'مرافقة' },
  { v: 'conseil', e: '📊', fr: 'Conseil / Consulting', en: 'Consulting', ar: 'استشارة' },
]

// Carte de reglages de la detection (preferences enregistrees dans clients.signaux_prefs, appliquees aux signaux automatiques et a l'analyse IA)
function Reglages({ prefs, setPrefs }: { prefs: SignauxPrefs; setPrefs: (p: SignauxPrefs) => void }) {
  const { tr, lang, mode, clientId, notify } = useCab()
  const [etat, setEtat] = useState<'' | 'saving' | 'saved' | 'err'>('')
  const modifie = useRef(false)
  const maj = (p: SignauxPrefs) => { modifie.current = true; setPrefs(p) }
  useEffect(() => {
    if (!modifie.current) return
    if (mode !== 'live' || !clientId) { setEtat('saved'); return }
    setEtat('saving')
    const t = setTimeout(async () => {
      const { error } = await supabase.from('clients').update({ signaux_prefs: prefs }).eq('id', clientId)
      if (error) { setEtat('err'); notify(tr('Préférences non enregistrées : exécutez 90_cabinet_vitrine.sql dans Supabase.', 'Preferences not saved: run 90_cabinet_vitrine.sql in Supabase.', 'لم تُحفظ التفضيلات: نفّذوا 90_cabinet_vitrine.sql في Supabase.'), 'err') } else setEtat('saved')
    }, 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs])
  const Case = ({ ok, on, children, fort }: { ok: boolean; on: (v: boolean) => void; children: React.ReactNode; fort?: boolean }) => (
    <label className="flex items-center gap-2 text-[13.5px]" style={{ fontWeight: fort ? 700 : 400 }}><input type="checkbox" checked={ok} onChange={(e) => on(e.target.checked)} />{children}</label>
  )
  return (
    <Card>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="font-semibold">📡 {tr('Détection des signaux sur les réseaux sociaux', 'Social signal detection', 'رصد الإشارات على الشبكات الاجتماعية')}</div>
        <span className="text-[12px] t-muted">{etat === 'saving' ? tr('Enregistrement…', 'Saving…', 'جارٍ الحفظ…') : etat === 'saved' ? `✓ ${tr('Enregistré', 'Saved', 'تم الحفظ')}` : ''}</span>
      </div>
      <div className="text-[13px] t-muted mb-3">{tr('L’IA repère les personnes dont le besoin correspond à votre catalogue, ou qui interagissent avec les réseaux de votre cabinet.', 'The AI spots people whose need matches your catalogue, or who interact with your firm’s networks.', 'يرصد الذكاء الاصطناعي الأشخاص الذين تتوافق حاجتهم مع كتالوجكم، أو الذين يتفاعلون مع شبكات مكتبكم.')}</div>
      <div className="grid gap-2">
        <Case fort ok={prefs.besoin} on={(v) => maj({ ...prefs, besoin: v })}>{tr('Besoin détecté compatible avec mon catalogue', 'Need detected that matches my catalogue', 'حاجة مرصودة تتوافق مع كتالوجي')}</Case>
        <div className="text-[12.5px] t-muted" style={{ paddingInlineStart: 24 }}>{tr('Publications, commentaires ou demandes qui parlent d’un problème que vos services résolvent.', 'Posts, comments or requests that talk about a problem your services solve.', 'منشورات أو تعليقات أو طلبات تتحدث عن مشكلة تحلّها خدماتكم.')}</div>
        <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ paddingInlineStart: 24, opacity: prefs.besoin ? 1 : 0.5 }}>
          {SVC.map((x) => <Case key={x.v} ok={prefs.services.includes(x.v)} on={(v) => maj({ ...prefs, services: v ? [...prefs.services, x.v] : prefs.services.filter((s) => s !== x.v) })}>{x.e} {lib(x, lang)}</Case>)}
        </div>
        <div className="mt-1" />
        <Case fort ok={prefs.interactions} on={(v) => maj({ ...prefs, interactions: v })}>{tr('Interactions avec les réseaux de mon cabinet', 'Interactions with my firm’s networks', 'التفاعلات مع شبكات مكتبي')}</Case>
        <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ paddingInlineStart: 24, opacity: prefs.interactions ? 1 : 0.5 }}>
          {([['likes', 'Likes', 'Likes', 'الإعجابات'], ['commentaires', 'Commentaires', 'Comments', 'التعليقات'], ['partages', 'Partages', 'Shares', 'المشاركات'], ['abonnes', 'Nouveaux abonnés', 'New followers', 'المتابعون الجدد'], ['visites', 'Visites de profil', 'Profile visits', 'زيارات الملف الشخصي'], ['messages', 'Messages reçus', 'Messages received', 'الرسائل المستلمة']] as const).map(([k, fr, en, ar]) => (
            <Case key={k} ok={prefs.types[k]} on={(v) => maj({ ...prefs, types: { ...prefs.types, [k]: v } })}>{tr(fr, en, ar)}</Case>
          ))}
        </div>
        <div className="text-[13.5px] mt-1">{tr('Réseaux surveillés', 'Monitored networks', 'الشبكات المراقَبة')}</div>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {([['linkedin', 'LinkedIn'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['x', 'X (Twitter)']] as const).map(([k, l]) => (
            <Case key={k} ok={prefs.reseaux[k]} on={(v) => maj({ ...prefs, reseaux: { ...prefs.reseaux, [k]: v } })}>{l}</Case>
          ))}
        </div>
        <div className="text-[13.5px] mt-1">{tr('Score minimum de correspondance avec le catalogue', 'Minimum match score with the catalogue', 'الحد الأدنى لدرجة التوافق مع الكتالوج')} : <b>{prefs.scoreMin} %</b></div>
        <input type="range" min={0} max={100} step={5} value={prefs.scoreMin} onChange={(e) => maj({ ...prefs, scoreMin: Number(e.target.value) })} style={{ width: '100%' }} aria-label={tr('Score minimum', 'Minimum score', 'الدرجة الدنيا')} />
        <div className="text-[11.5px] t-muted">{tr('Ces préférences s’appliquent aux signaux reçus automatiquement (connexion Meta, import externe) et à l’analyse par l’IA : réseaux et types non cochés sont ignorés, et un besoin n’est jugé compatible qu’à partir du score minimum.', 'These preferences apply to signals received automatically (Meta connection, external import) and to AI analysis: unchecked networks and types are ignored, and a need is only judged compatible from the minimum score.', 'تُطبَّق هذه التفضيلات على الإشارات الواردة تلقائياً (ربط ميتا، الاستيراد الخارجي) وعلى تحليل الذكاء الاصطناعي: تُتجاهل الشبكات والأنواع غير المحددة، ولا تُعدّ الحاجة متوافقة إلا انطلاقاً من الدرجة الدنيا.')}</div>
      </div>
    </Card>
  )
}

export default function Signaux() {
  const { mode, clientId } = useCab()
  const [prefs, setPrefs] = useState<SignauxPrefs>(PREFS_DEFAUT)
  useEffect(() => {
    if (mode !== 'live' || !clientId) return
    supabase.from('clients').select('signaux_prefs').eq('id', clientId).single().then(({ data: c }) => { if (c) setPrefs(normaliserPrefs((c as { signaux_prefs?: unknown }).signaux_prefs)) })
  }, [mode, clientId])
  return (
    <div className="grid gap-4">
      <Reglages prefs={prefs} setPrefs={setPrefs} />
      <Liste prefs={prefs} />
    </div>
  )
}
