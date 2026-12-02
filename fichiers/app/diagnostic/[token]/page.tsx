'use client'

import { useState, useEffect } from 'react'
import { traduire, type Langue } from '@/lib/i18n'
import { definirLangueLitterale } from '@/lib/litteral'
import { OBJECTIFS_IMMO, ZONES_IMMO, TYPES_BIEN_IMMO } from '@/lib/immobilier'

type Etape = 'saisie' | 'envoi' | 'termine'
type ModeCiblage = 'entreprise' | 'particulier'

const TXT_IMMO: Record<Langue, { titre: string; objectif: string; zone: string; type: string; budget: string; budgetPlaceholder: string; incomplet: string }> = {
  en: {
    titre: 'Describe your Qatar Real Estate Project',
    objectif: 'What is your main objective?',
    zone: 'Target area (Freehold zones)',
    type: 'Property type',
    budget: 'What is your overall budget (in QAR)?',
    budgetPlaceholder: 'e.g. 1,500,000',
    incomplet: 'Please complete all the fields, including your budget.',
  },
  fr: {
    titre: 'Décrivez votre projet immobilier au Qatar',
    objectif: 'Quel est votre objectif principal ?',
    zone: 'Zone ciblée (Zones Freehold)',
    type: 'Type de bien',
    budget: 'Quel est votre budget global (en QAR) ?',
    budgetPlaceholder: 'ex. 1 500 000',
    incomplet: 'Merci de compléter tous les champs, y compris votre budget.',
  },
  ar: {
    titre: 'صف مشروعك العقاري في قطر',
    objectif: 'ما هو هدفك الرئيسي؟',
    zone: 'المنطقة المستهدفة (مناطق التملك الحر)',
    type: 'نوع العقار',
    budget: 'ما هي ميزانيتك الإجمالية (بالريال القطري)؟',
    budgetPlaceholder: 'مثال: 1,500,000',
    incomplet: 'يرجى إكمال جميع الحقول، بما في ذلك الميزانية.',
  },
}

export default function DiagnosticPage({ params }: { params: { token: string } }) {
  const [etape, setEtape] = useState<Etape>('saisie')
  const [modeCiblage, setModeCiblage] = useState<ModeCiblage>('entreprise')
  const [erreur, setErreur] = useState<string | null>(null)
  const [langue, setLangue] = useState<Langue>('en')
  definirLangueLitterale(langue)
  // Secteur du cabinet (formulaire adapte a l'immobilier) + attente de la reponse avant d'afficher le formulaire
  const [verticalSlug, setVerticalSlug] = useState<string | null>(null)
  const [chargement, setChargement] = useState(true)
  const t = (cle: string) => traduire(langue, cle)

  // Questionnaire structure (au lieu d'une seule case libre) : de meilleures
  // reponses ici donnent un diagnostic bien plus precis a l'expert et a l'IA.
  const [defiMajeur, setDefiMajeur] = useState('')
  const [defiAutre, setDefiAutre] = useState('')
  const [besoins, setBesoins] = useState<string[]>([])
  const [defi, setDefi] = useState('')
  const [depuisQuand, setDepuisQuand] = useState('')
  const [dejaEssaye, setDejaEssaye] = useState('')
  const [urgence, setUrgence] = useState('')

  // Suivi d'ouverture + recuperation du mode de ciblage (entreprise/particulier)
  // et de la langue preferee du cabinet (defaut d'affichage, modifiable par
  // le prospect via le selecteur) pour adapter les questions posees.
  useEffect(() => {
    fetch('/api/diagnostic/ouverture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: params.token }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.mode_ciblage === 'particulier') setModeCiblage('particulier')
        if (data?.langue_preferee === 'fr' || data?.langue_preferee === 'en' || data?.langue_preferee === 'ar') {
          setLangue(data.langue_preferee)
        }
        setVerticalSlug(data?.vertical_slug ?? null)
      })
      .catch(() => {})
      .finally(() => setChargement(false))
  }, [params.token])

  // --- Questionnaire immobilier (Qatar)
  const [immoObjectif, setImmoObjectif] = useState('')
  const [immoZone, setImmoZone] = useState('')
  const [immoType, setImmoType] = useState('')
  const [immoBudget, setImmoBudget] = useState('')
  const budgetNombre = Number(immoBudget.replace(/[^0-9]/g, ''))
  const immoValide = !!immoObjectif && !!immoZone && !!immoType && budgetNombre > 0

  const soumettreImmo = async () => {
    if (!immoValide) {
      setErreur(TXT_IMMO[langue].incomplet)
      return
    }
    setErreur(null)
    setEtape('envoi')
    try {
      const controleur = new AbortController()
      const minuteur = setTimeout(() => controleur.abort(), 45_000)
      const res = await fetch('/api/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: params.token,
          probleme: 'immobilier',
          langue,
          immobilier: { objectif: immoObjectif, zone: immoZone, type_bien: immoType, budget_qar: budgetNombre },
        }),
        signal: controleur.signal,
      })
      clearTimeout(minuteur)
      const data = await res.json()
      if (!res.ok) {
        setErreur(data.error ?? t('diag_erreur_survenue'))
        setEtape('saisie')
        return
      }
      setEtape('termine')
    } catch {
      setErreur(t('diag_serveur_trop_lent'))
      setEtape('saisie')
    }
  }

  const MIN_CARACTERES_DEFI = 15
  const defiMajeurChoisi = Boolean(defiMajeur || defiAutre.trim())
  const estValide = defiMajeurChoisi && defi.trim().length >= MIN_CARACTERES_DEFI && depuisQuand && urgence

  const soumettre = async () => {
    if (!estValide) {
      const manques: string[] = []
      if (!defiMajeurChoisi) manques.push(t('diag_defi_majeur_court'))
      if (defi.trim().length < MIN_CARACTERES_DEFI) {
        manques.push(
          `${t('diag_description_label_court')} (${t('diag_encore')} ${MIN_CARACTERES_DEFI - defi.trim().length} ${t('diag_caracteres_min_court')})`
        )
      }
      if (!depuisQuand) manques.push(t('diag_depuis_quand_court'))
      if (!urgence) manques.push(t('diag_urgence_court'))
      setErreur(`${t('diag_merci_completer')} ${manques.join(', ')}.`)
      return
    }
    setErreur(null)
    setEtape('envoi')

    // On combine les reponses en un texte structure envoye au backend (le
    // format de l'API ne change pas : une seule chaine "probleme"), mais
    // desormais bien plus riche que "quelques mots". Toujours redige en
    // francais cote donnees internes (pour le prompt IA / le cabinet), quelle
    // que soit la langue affichee au prospect.
    const probleme = [
      ...(defiMajeur || defiAutre.trim() ? [`Défi majeur actuel : ${[defiMajeur, defiAutre.trim() ? `Autre : ${defiAutre.trim()}` : ''].filter(Boolean).join(' | ')}`] : []),
      `Défi / objectif : ${defi.trim()}`,
      `Depuis quand : ${depuisQuand}`,
      `Déjà essayé : ${dejaEssaye.trim() || 'Rien de particulier pour le moment'}`,
      `Urgence à agir : ${urgence}`,
      ...(besoins.length > 0 ? [`Besoin exprimé : ${besoins.join(', ')}`] : []),
    ].join('\n')

    try {
      // Garde-fou cote client : si le serveur ne repond vraiment pas (au lieu
      // d'un retour d'erreur propre), on ne laisse jamais le spinner tourner
      // indefiniment - on coupe et on invite a reessayer.
      const controleur = new AbortController()
      const minuteur = setTimeout(() => controleur.abort(), 45_000)
      const res = await fetch('/api/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: params.token, probleme, langue }),
        signal: controleur.signal,
      })
      clearTimeout(minuteur)
      const data = await res.json()

      if (!res.ok) {
        setErreur(data.error ?? t('diag_erreur_survenue'))
        setEtape('saisie')
        return
      }

      setEtape('termine')
    } catch {
      setErreur(t('diag_serveur_trop_lent'))
      setEtape('saisie')
    }
  }

  const libelleDefi = modeCiblage === 'particulier' ? t('diag_defi_particulier') : t('diag_defi_entreprise')

  if (chargement) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="animate-spin h-10 w-10 border-4 border-accent border-t-transparent rounded-full" />
      </main>
    )
  }

  return (
    <main
      className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center px-4 py-10"
      dir={langue === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-2xl">
        {erreur && (
          <div className="mb-4 text-center text-red-400 bg-red-950/40 border border-red-800 rounded-lg p-3">
            {erreur}
          </div>
        )}

        {etape === 'saisie' && verticalSlug === 'immobilier' && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h1 className="text-3xl md:text-4xl font-bold">{TXT_IMMO[langue].titre}</h1>
              <p className="text-slate-400">{t('diag_sous_titre')}</p>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{TXT_IMMO[langue].objectif}</label>
                <select
                  value={immoObjectif}
                  onChange={(e) => setImmoObjectif(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white focus:outline-none focus:border-accent"
                >
                  <option value="">{t('diag_selectionner')}</option>
                  {OBJECTIFS_IMMO.map((o) => (
                    <option key={o.code} value={o.code}>{o[langue]}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm text-slate-300">{TXT_IMMO[langue].zone}</label>
                  <select
                    value={immoZone}
                    onChange={(e) => setImmoZone(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white focus:outline-none focus:border-accent"
                  >
                    <option value="">{t('diag_selectionner')}</option>
                    {ZONES_IMMO.map((z) => (
                      <option key={z.code} value={z.code}>{z[langue]}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm text-slate-300">{TXT_IMMO[langue].type}</label>
                  <select
                    value={immoType}
                    onChange={(e) => setImmoType(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white focus:outline-none focus:border-accent"
                  >
                    <option value="">{t('diag_selectionner')}</option>
                    {TYPES_BIEN_IMMO.map((o) => (
                      <option key={o.code} value={o.code}>{o[langue]}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{TXT_IMMO[langue].budget} *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={immoBudget}
                  onChange={(e) => setImmoBudget(e.target.value.replace(/[^0-9 ,.]/g, ''))}
                  placeholder={TXT_IMMO[langue].budgetPlaceholder}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white placeholder-slate-500 focus:outline-none focus:border-accent"
                />
              </div>
            </div>
            <button
              onClick={soumettreImmo}
              className={`w-full md:w-auto px-8 py-3 rounded-xl font-semibold transition ${
                immoValide ? 'bg-accent text-slate-950 hover:opacity-90' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {t('diag_envoyer_cta')}
            </button>
          </div>
        )}

        {etape === 'saisie' && verticalSlug !== 'immobilier' && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h1 className="text-3xl md:text-4xl font-bold">{t('diag_titre')}</h1>
              <p className="text-slate-400">{t('diag_sous_titre')}</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm text-slate-300 font-semibold">{t('diag_defi_majeur_label')}</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    ['Performance & Efficacité', 'diag_defi_perf'],
                    ['Organisation & Temps', 'diag_defi_orga'],
                    ['Management & Cohésion', 'diag_defi_mgmt'],
                    ['Outils & Digitalisation', 'diag_defi_outils'],
                  ] as const).map(([valeur, cle]) => (
                    <button
                      key={valeur}
                      type="button"
                      onClick={() => setDefiMajeur(defiMajeur === valeur ? '' : valeur)}
                      className={`text-left rounded-xl border p-4 transition ${
                        defiMajeur === valeur ? 'border-accent bg-slate-800 text-white' : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      {t(cle)}
                    </button>
                  ))}
                </div>
                <input
                  value={defiAutre}
                  onChange={(e) => setDefiAutre(e.target.value)}
                  placeholder={t('diag_defi_autre_placeholder')}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white placeholder-slate-500 focus:outline-none focus:border-accent"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{libelleDefi}</label>
                <textarea
                  value={defi}
                  onChange={(e) => setDefi(e.target.value)}
                  placeholder={t('diag_defi_placeholder')}
                  className="w-full h-28 rounded-xl bg-slate-900 border border-slate-700 p-4 text-white placeholder-slate-500 focus:outline-none focus:border-accent"
                />
                <p
                  className={`text-xs ${
                    defi.trim().length >= MIN_CARACTERES_DEFI ? 'text-slate-500' : 'text-amber-400'
                  }`}
                >
                  {defi.trim().length}/{MIN_CARACTERES_DEFI} {t('diag_caracteres_min')}
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{t('diag_depuis_quand_label')}</label>
                <select
                  value={depuisQuand}
                  onChange={(e) => setDepuisQuand(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white focus:outline-none focus:border-accent"
                >
                  <option value="">{t('diag_selectionner')}</option>
                  <option value="Moins d'1 mois">{t('diag_moins_1_mois')}</option>
                  <option value="1 à 6 mois">{t('diag_1_a_6_mois')}</option>
                  <option value="Plus de 6 mois">{t('diag_plus_6_mois')}</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{t('diag_deja_essaye_label')}</label>
                <textarea
                  value={dejaEssaye}
                  onChange={(e) => setDejaEssaye(e.target.value)}
                  placeholder={t('diag_deja_essaye_placeholder')}
                  className="w-full h-20 rounded-xl bg-slate-900 border border-slate-700 p-4 text-white placeholder-slate-500 focus:outline-none focus:border-accent"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{t('diag_urgence_label')}</label>
                <select
                  value={urgence}
                  onChange={(e) => setUrgence(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-white focus:outline-none focus:border-accent"
                >
                  <option value="">{t('diag_selectionner')}</option>
                  <option value="Pas pressé, j'explore">{t('diag_pas_presse')}</option>
                  <option value="Modéré, dans les prochains mois">{t('diag_modere')}</option>
                  <option value="Urgent, je veux avancer rapidement">{t('diag_urgent')}</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">{t('diag_besoin_label')}</label>
                <div className="flex flex-wrap gap-2">
                  {([
                    ['Formation', 'diag_besoin_formation'],
                    ['Coaching', 'diag_besoin_coaching'],
                    ['Accompagnement', 'diag_besoin_accompagnement'],
                    ['Conseil / Audit', 'diag_besoin_conseil'],
                    ['Autre', 'diag_besoin_autre'],
                    ['Je ne sais pas encore', 'diag_besoin_ne_sais_pas'],
                  ] as const).map(([valeur, cle]) => (
                    <label key={valeur} className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={besoins.includes(valeur)}
                        onChange={() => setBesoins(besoins.includes(valeur) ? besoins.filter((b) => b !== valeur) : [...besoins, valeur])}
                      />
                      {t(cle)}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-slate-500">{t('diag_besoin_aide')}</p>
              </div>
            </div>

            <button
              onClick={soumettre}
              className={`w-full md:w-auto px-8 py-3 rounded-xl font-semibold transition ${
                estValide
                  ? 'bg-accent text-slate-950 hover:opacity-90'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {t('diag_envoyer_cta')}
            </button>
          </div>
        )}

        {etape === 'envoi' && (
          <div className="text-center space-y-4">
            <div className="animate-spin h-10 w-10 border-4 border-accent border-t-transparent rounded-full mx-auto" />
            <p className="text-slate-400">{t('diag_transmission')}</p>
          </div>
        )}

        {etape === 'termine' && (
          <div className="text-center space-y-4">
            <div className="text-5xl">✅</div>
            <h1 className="text-2xl md:text-3xl font-bold">{t('diag_cest_envoye')}</h1>
            <p className="text-slate-400 max-w-md mx-auto">{t('diag_confirmation_desc')}</p>
          </div>
        )}
      </div>
    </main>
  )
}
