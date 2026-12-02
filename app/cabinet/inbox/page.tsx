'use client'

import { canalNom } from '@/lib/cabinet-os/helpers'
import { reponseLocale } from '@/lib/cabinet-os/reponse'
import { supabase } from '@/lib/supabase'

import { locale } from '@/lib/cabinet-os/helpers'
import { useEffect, useMemo, useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Avatar, Btn, Card, Empty, Field, Modal, PageHead } from '@/lib/cabinet-os/ui'
import { CANAUX, type Canal, type ConvMsg } from '@/lib/cabinet-os/types'
import { fm, totalNonLus, totalRecus } from '@/lib/cabinet-os/helpers'
import Fiche from '../fiche'

const couleur = (c: Canal) => CANAUX.find((x) => x.v === c)?.color ?? '#64748B'
const libelle = (c: Canal) => CANAUX.find((x) => x.v === c)?.l ?? c
const Bulle = ({ n }: { n: number }) => (n > 0 ? <span className="cab-nb" style={{ marginInlineStart: 6 }}>{n}</span> : null)

type Fil = { cle: string; targetId: string | null; nom: string; msgs: ConvMsg[]; dernier: ConvMsg; nonLus: number }

// Boite de reception unifiee : une conversation par prospect, tous canaux confondus
export default function Page() {
  const { data, tr, lang, markRead, sendMessage, logIncoming, notify, mode } = useCab()
  const [canal, setCanal] = useState<'tous' | Canal>('tous')
  const [sel, setSel] = useState<string | null>(null)
  const [texte, setTexte] = useState('')
  const [suggBusy, setSuggBusy] = useState(false)
  const [suggNote, setSuggNote] = useState<string | null>(null)
  const [canalRep, setCanalRep] = useState<Canal>('whatsapp')
  const [envoi, setEnvoi] = useState(false)
  const [add, setAdd] = useState(false)
  const [fiche, setFiche] = useState<string | null>(null)
  const [f, setF] = useState({ target_id: '', canal: 'linkedin' as Canal, contenu: '' })
  const loc = locale(lang)

  const fils = useMemo<Fil[]>(() => {
    const groupes = new Map<string, ConvMsg[]>()
    for (const m of data.inbox) {
      const cle = m.target_id ?? `x:${m.expediteur ?? '?'}`
      groupes.set(cle, [...(groupes.get(cle) ?? []), m])
    }
    return [...groupes.entries()]
      .map(([cle, msgs]) => {
        const tri = [...msgs].sort((a, b) => a.created_at.localeCompare(b.created_at))
        const tid = cle.startsWith('x:') ? null : cle
        const nom = tid ? (data.prospects.find((p) => p.id === tid)?.nom ?? '—') : cle.slice(2)
        return { cle, targetId: tid, nom, msgs: tri, dernier: tri[tri.length - 1], nonLus: tri.filter((m) => m.direction === 'entrant' && !m.lu).length }
      })
      .filter((x) => canal === 'tous' || x.msgs.some((m) => m.canal === canal))
      .sort((a, b) => b.dernier.created_at.localeCompare(a.dernier.created_at))
  }, [data.inbox, data.prospects, canal])

  const cur = fils.find((x) => x.cle === sel) ?? null
  // Ouvrir une conversation = marquer ses messages entrants comme lus
  useEffect(() => {
    if (cur) {
      markRead(cur.msgs)
      const dernierEntrant = [...cur.msgs].reverse().find((m) => m.direction === 'entrant')
      setCanalRep(dernierEntrant?.canal ?? cur.dernier.canal)
    }
    setSuggNote(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel])

  const manuel = !(CANAUX.find((c) => c.v === canalRep)?.auto ?? false)

  // Reponse IA : brouillon a partir de la conversation et du catalogue, a relire avant d'envoyer
  const suggerer = async () => {
    if (!cur?.targetId) return
    const p = data.prospects.find((x) => x.id === cur.targetId)
    const l3: 'fr' | 'en' | 'ar' = lang
    const local = (note: string) => { setTexte(reponseLocale(p, data.offres, l3)); setSuggNote(note) }
    if (mode !== 'live') return local(tr('Mode démo : brouillon type, sans IA. Relisez-le avant d’envoyer.', 'Demo mode: template draft, without AI. Review it before sending.', 'وضع تجريبي: مسودة نموذجية دون ذكاء اصطناعي. راجعوها قبل الإرسال.'))
    setSuggBusy(true)
    try {
      const { data: ses } = await supabase.auth.getSession()
      const res = await fetch('/api/cabinet/inbox-suggerer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ses.session?.access_token ?? ''}` },
        body: JSON.stringify({ target_id: cur.targetId, canal: canalRep, langue: lang, historique: cur.msgs.slice(-8).map((m) => ({ sens: m.direction === 'entrant' ? 'in' : 'out', texte: m.contenu })) }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok && j.reponse) { setTexte(j.reponse); setSuggNote(tr('Brouillon proposé par l’IA à partir de la conversation et de votre catalogue. Relisez-le avant d’envoyer.', 'Draft proposed by the AI from the conversation and your catalogue. Review it before sending.', 'مسودة اقترحها الذكاء الاصطناعي انطلاقاً من المحادثة والكتالوج. راجعوها قبل الإرسال.')) }
      else local(tr('L’IA est indisponible : brouillon type proposé. Relisez-le avant d’envoyer.', 'AI is unavailable: template draft proposed. Review it before sending.', 'الذكاء الاصطناعي غير متاح: اقتُرحت مسودة نموذجية. راجعوها قبل الإرسال.'))
    } catch {
      local(tr('Connexion impossible : brouillon type proposé. Relisez-le avant d’envoyer.', 'Connection failed: template draft proposed. Review it before sending.', 'تعذّر الاتصال: اقتُرحت مسودة نموذجية. راجعوها قبل الإرسال.'))
    } finally {
      setSuggBusy(false)
    }
  }
  const envoyer = async () => {
    if (!cur?.targetId || !texte.trim()) return
    setEnvoi(true)
    try {
      if (manuel) { try { await navigator.clipboard.writeText(texte) } catch {} }
      const ok = await sendMessage({ target_id: cur.targetId, canal: canalRep, contenu: texte })
      if (ok) {
        setTexte('')
        notify(manuel ? tr('Texte copié et enregistré : collez-le dans la conversation.', 'Text copied and logged: paste it into the conversation.') : tr('Message envoyé', 'Message sent'))
      }
    } finally {
      setEnvoi(false)
    }
  }

  const total = totalRecus(data.stats)
  const hm = (iso: string) => new Date(iso).toLocaleString(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <>
      <PageHead
        title={tr('Boîte de réception', 'Inbox')}
        sub={tr('Tous vos canaux au même endroit : une conversation par prospect, quel que soit le canal.', 'All your channels in one place: one conversation per prospect, whatever the channel.')}
        right={<Btn kind="gold" onClick={() => setAdd(true)}>{tr('Ajouter un message reçu', 'Log a received message')}</Btn>}
      />
      {!data.inboxOk && mode === 'live' && <div className="text-[12.5px] mb-3" style={{ color: '#B45309' }}>{tr('Les messages sortants et les saisies manuelles (LinkedIn, Facebook, SMS) ne sont pas enregistrés tant que 86_cabinet_inbox.sql n’est pas exécuté.', 'Outgoing messages and manual entries (LinkedIn, Facebook, SMS) are not stored until 86_cabinet_inbox.sql is run.')}</div>}

      <div className="cab-grid mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Card><div className="text-[12.5px] t-muted">{tr('Tous les canaux', 'All channels')}</div><div className="text-[24px] font-bold">{fm(total)}</div><div className="text-[12px] t-muted">{tr('reçus au total', 'received in total')}</div></Card>
        {CANAUX.map((c) => (
          <Card key={c.v} style={{ borderTop: `3px solid ${c.color}` }}>
            <div className="text-[12.5px] t-muted">{canalNom(c, lang)}</div>
            <div className="text-[24px] font-bold">{fm(data.stats[c.v].recus)}</div>
            <div className="text-[12px] t-muted">{tr('reçus', 'received')} · {data.stats[c.v].nonLus} {tr('non lus', 'unread')}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button className={`cab-chip ${canal === 'tous' ? 'on' : ''}`} onClick={() => setCanal('tous')}>{tr('Tous', 'All')}<Bulle n={totalNonLus(data.stats)} /></button>
        {CANAUX.map((c) => <button key={c.v} className={`cab-chip ${canal === c.v ? 'on' : ''}`} onClick={() => setCanal(c.v)}>{canalNom(c, lang)}<Bulle n={data.stats[c.v].nonLus} /></button>)}
      </div>

      <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(260px,340px) 1fr' }}>
        <Card pad={false}>
          {fils.length === 0 ? <Empty title={tr('Aucune conversation', 'No conversation')} sub={tr('Les réponses WhatsApp et e-mail arrivent ici automatiquement.', 'WhatsApp and email replies arrive here automatically.')} /> : fils.map((x) => (
            <button key={x.cle} onClick={() => setSel(x.cle)} className="flex w-full gap-2.5 text-left px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)', background: x.cle === sel ? 'var(--soft)' : 'transparent' }}>
              <Avatar name={x.nom} size={34} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2"><b className="text-[13px] truncate">{x.nom}</b><span className="text-[11px] t-muted shrink-0">{hm(x.dernier.created_at)}</span></div>
                <div className="text-[12px] t-muted truncate">{x.dernier.direction === 'sortant' ? `${tr('Vous', 'You')} : ` : ''}{x.dernier.contenu}</div>
                <div className="flex items-center gap-1 mt-1">
                  {[...new Set(x.msgs.map((m) => m.canal))].map((c) => <i key={c} title={libelle(c)} style={{ width: 8, height: 8, borderRadius: 99, background: couleur(c), display: 'inline-block' }} />)}
                  <Bulle n={x.nonLus} />
                </div>
              </div>
            </button>
          ))}
        </Card>

        <Card>
          {!cur ? <Empty title={tr('Sélectionnez une conversation', 'Select a conversation')} /> : (
            <>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2"><Avatar name={cur.nom} size={36} /><b>{cur.nom}</b></div>
                {cur.targetId && <button className="text-[12.5px] underline" style={{ color: 'var(--blue)' }} onClick={() => setFiche(cur.targetId)}>{tr('Voir la fiche prospect', 'View prospect file')}</button>}
              </div>
              <div className="overflow-y-auto pe-1" style={{ maxHeight: 380 }}>
                {cur.msgs.map((m) => (
                  <div key={m.key} className="mb-2.5" style={{ display: 'flex', justifyContent: m.direction === 'sortant' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '80%', borderRadius: 14, padding: '9px 12px', fontSize: 13, background: m.direction === 'sortant' ? '#DCF8C6' : 'var(--soft)', color: m.direction === 'sortant' ? '#0F2540' : 'var(--text)', border: m.direction === 'sortant' ? 0 : '1px solid var(--border)' }}>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: m.direction === 'sortant' ? '#0F2540' : couleur(m.canal), marginBottom: 3 }}>{libelle(m.canal)} · {hm(m.created_at)}{m.manuel ? ` · ${tr('saisi à la main', 'entered manually')}` : ''}</div>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{m.contenu}</div>
                    </div>
                  </div>
                ))}
              </div>
              {cur.targetId ? (
                <div className="mt-3">
                  <div className="flex flex-wrap gap-2 mb-2">
                    <select className="cab-select" style={{ width: 'auto' }} value={canalRep} onChange={(e) => setCanalRep(e.target.value as Canal)} aria-label={tr('Répondre via', 'Reply via')}>
                      {CANAUX.map((c) => <option key={c.v} value={c.v}>{canalNom(c, lang)}{c.auto ? '' : ` (${tr('manuel', 'manual')})`}</option>)}
                    </select>
                  </div>
                  <textarea className="cab-textarea" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={tr('Votre réponse…', 'Your reply…')} />
                  {manuel && <div className="text-[12px] t-muted mt-1">{tr('Ce canal n’est pas automatisé : le texte est copié et enregistré dans la conversation, collez-le ensuite dans LinkedIn, Messenger ou vos SMS.', 'This channel is not automated: the text is copied and logged in the conversation; then paste it into LinkedIn, Messenger or your SMS.')}</div>}
                  {suggNote && <div className="text-[11.5px] t-muted mt-1">{suggNote}</div>}
                  <div className="flex justify-end gap-2 mt-2"><Btn kind="gold" disabled={suggBusy} onClick={suggerer}>✨ {suggBusy ? tr('Rédaction…', 'Writing…', 'جارٍ الكتابة…') : tr('Réponse IA', 'AI reply', 'رد بالذكاء الاصطناعي')}</Btn><Btn kind="primary" disabled={envoi || !texte.trim()} onClick={envoyer}>{manuel ? tr('Copier et enregistrer', 'Copy and log') : tr('Envoyer', 'Send')}</Btn></div>
                </div>
              ) : <div className="text-[12.5px] t-muted mt-3">{tr('Expéditeur non rattaché à un prospect : ajoutez-le dans Prospects pour répondre.', 'Sender not linked to a prospect: add them in Prospects to reply.')}</div>}
            </>
          )}
        </Card>
      </div>

      {fiche && <Fiche id={fiche} onClose={() => setFiche(null)} />}
      {add && (
        <Modal title={tr('Ajouter un message reçu', 'Log a received message')} onClose={() => setAdd(false)}>
          <div className="grid gap-3">
            <div className="text-[12.5px] t-muted">{tr('Pour les messages reçus sur LinkedIn, Facebook Messenger ou par SMS, que la plateforme ne peut pas lire automatiquement.', 'For messages received on LinkedIn, Facebook Messenger or SMS, which the platform cannot read automatically.')}</div>
            <Field label={tr('Prospect', 'Prospect')}><select className="cab-select" value={f.target_id} onChange={(e) => setF({ ...f, target_id: e.target.value })}><option value="">—</option>{data.prospects.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></Field>
            <Field label={tr('Canal', 'Channel')}><select className="cab-select" value={f.canal} onChange={(e) => setF({ ...f, canal: e.target.value as Canal })}>{CANAUX.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}</select></Field>
            <Field label={tr('Message', 'Message')}><textarea className="cab-textarea" value={f.contenu} onChange={(e) => setF({ ...f, contenu: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Btn onClick={() => setAdd(false)}>{tr('Annuler', 'Cancel')}</Btn>
              <Btn kind="primary" onClick={async () => { if (!f.target_id || !f.contenu.trim()) return; if (await logIncoming({ target_id: f.target_id, canal: f.canal, contenu: f.contenu })) { setAdd(false); setF({ ...f, contenu: '' }) } }}>{tr('Enregistrer', 'Save')}</Btn>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
