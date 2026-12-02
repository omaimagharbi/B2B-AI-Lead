import type { Offre, Prospect } from './types'
import { fm } from './helpers'
import { uniteTarif } from './metrics'

// Brouillon de reponse SANS IA (mode demo, ou IA indisponible) : trame courte, uniquement avec ce qui est connu (service vise, catalogue).
export function reponseLocale(p: Prospect | undefined, offres: Offre[], lang: 'fr' | 'en' | 'ar'): string {
  const prenom = (p?.nom ?? '').split(' ')[0]
  const o = p?.offre_visee ? offres.find((x) => x.nom === p.offre_visee) : undefined
  const detail = (l: 'fr' | 'en' | 'ar') => {
    if (!o) return ''
    const parts = [o.duree, o.format, o.prix != null ? `${fm(o.prix)} ${o.devise ?? 'TND'}${uniteTarif(o.mode_facturation, l)}` : null].filter(Boolean).join(' · ')
    return l === 'en' ? ` Regarding “${o.nom}”${parts ? ` (${parts})` : ''}, I can send you the details.` : l === 'ar' ? ` بخصوص «${o.nom}»${parts ? ` (${parts})` : ''}، يمكنني إرسال التفاصيل إليكم.` : ` Concernant « ${o.nom} »${parts ? ` (${parts})` : ''}, je peux vous envoyer le détail.`
  }
  if (lang === 'en') return `Hello ${prenom},\n\nThank you for your message.${detail('en')} Could we have a quick 15-minute call this week to understand your needs precisely? Which slot suits you best?\n\nKind regards`
  if (lang === 'ar') return `مرحباً ${prenom}،\n\nشكراً على رسالتكم.${detail('ar')} هل يمكننا إجراء مكالمة قصيرة مدتها 15 دقيقة هذا الأسبوع لفهم حاجتكم بدقة؟ ما هو الوقت الأنسب لكم؟\n\nمع أطيب التحيات`
  return `Bonjour ${prenom},\n\nMerci pour votre message.${detail('fr')} Pouvons-nous prévoir un échange de 15 minutes cette semaine pour cerner précisément votre besoin ? Quel créneau vous conviendrait ?\n\nCordialement`
}
