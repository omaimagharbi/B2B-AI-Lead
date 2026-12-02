'use client'

import { useMemo, useState } from 'react'
import { useCab } from '@/lib/cabinet-os/store'
import { Btn, Modal } from '@/lib/cabinet-os/ui'
import { analyserCsv, sansDoublons } from '@/lib/cabinet-os/import'
import { PAYS_DISPONIBLES } from '@/lib/pays'

// Import de prospects depuis un fichier CSV : modele telechargeable, apercu, doublons retires, origine = Outbound / Import.
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const CODES: Record<string, string> = Object.fromEntries(PAYS_DISPONIBLES.map((p) => [norm(p.nom), p.code]))
const MODELE = 'nom;entreprise;poste;email;telephone;pays;secteur;budget;service\nSonia Ben Amor;Groupe Délice;DRH;sonia@exemple.tn;+216 20 123 456;Tunisie;Industrie;28000;Préparation PMP®\n'
const MAX_OCTETS = 1_000_000

export default function ImportProspects({ onClose }: { onClose: () => void }) {
  const { data, tr, notify, importProspects } = useCab()
  const [texte, setTexte] = useState('')
  const [fichier, setFichier] = useState('')
  const [busy, setBusy] = useState(false)
  const analyse = useMemo(() => (texte.trim() ? analyserCsv(texte, CODES) : null), [texte])
  const apercu = useMemo(() => (analyse && !analyse.erreur ? sansDoublons(analyse.lignes, data.prospects) : null), [analyse, data.prospects])

  const lire = (f: File | undefined) => {
    if (!f) return
    if (/\.xlsx?$/i.test(f.name)) return notify(tr('Enregistrez d’abord le fichier Excel au format CSV (Fichier > Enregistrer sous > CSV).', 'First save the Excel file as CSV (File > Save as > CSV).', 'احفظوا ملف إكسل أولاً بصيغة CSV (ملف > حفظ باسم > CSV).'), 'err')
    if (f.size > MAX_OCTETS) return notify(tr('Fichier trop volumineux (1 Mo maximum).', 'File too large (1 MB maximum).', 'الملف كبير جداً (الحد الأقصى 1 ميغابايت).'), 'err')
    const r = new FileReader()
    r.onload = () => { setTexte(String(r.result ?? '')); setFichier(f.name) }
    r.readAsText(f, 'utf-8')
  }
  const modele = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + MODELE], { type: 'text/csv;charset=utf-8' }))
    a.download = 'modele-import-prospects.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const importer = async () => {
    if (!apercu || apercu.gardees.length === 0) return
    setBusy(true)
    const r = await importProspects(analyse!.lignes)
    setBusy(false)
    if (!r) return
    notify(tr(`${r.ajoutes} prospect(s) importé(s)${r.doublons ? `, ${r.doublons} doublon(s) ignoré(s)` : ''}`, `${r.ajoutes} prospect(s) imported${r.doublons ? `, ${r.doublons} duplicate(s) skipped` : ''}`, `تم استيراد ${r.ajoutes} عميل محتمل${r.doublons ? `، وتم تجاهل ${r.doublons} مكرراً` : ''}`))
    onClose()
  }

  return (
    <Modal title={tr('Importer des prospects', 'Import prospects', 'استيراد العملاء المحتملين')} onClose={onClose} wide>
      <div className="grid gap-3">
        <div className="text-[13px] t-muted">{tr(
          'Importez une liste au format CSV (exportée d’Excel ou de Google Sheets). Colonne obligatoire : nom. Facultatives : entreprise, poste, email, telephone, pays, secteur, budget, service. Les prospects importés arrivent en Outbound, source Import, à l’étape Nouveau. Les doublons (même e-mail, même téléphone, ou même nom et entreprise) sont ignorés.',
          'Import a list in CSV format (exported from Excel or Google Sheets). Required column: nom. Optional: entreprise, poste, email, telephone, pays, secteur, budget, service. Imported prospects arrive as Outbound, source Import, at the New stage. Duplicates (same email, same phone, or same name and company) are skipped.',
          'استوردوا قائمة بصيغة CSV (مصدَّرة من إكسل أو Google Sheets). العمود الإلزامي: nom. الأعمدة الاختيارية: entreprise وposte وemail وtelephone وpays وsecteur وbudget وservice. يصل العملاء المحتملون المستوردون بصفة «صادر» من مصدر «استيراد» في مرحلة «جديد». تُتجاهل التكرارات (نفس البريد أو الهاتف أو الاسم مع الشركة).',
        )}</div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="cab-btn cab-btn-primary" style={{ cursor: 'pointer' }}>
            {tr('Choisir un fichier CSV', 'Choose a CSV file', 'اختيار ملف CSV')}
            <input type="file" accept=".csv,.txt,text/csv" style={{ display: 'none' }} onChange={(e) => lire(e.target.files?.[0])} />
          </label>
          <Btn onClick={modele}>{tr('Télécharger un modèle', 'Download a template', 'تنزيل نموذج')}</Btn>
          {fichier && <span className="text-[12.5px] t-muted">{fichier}</span>}
        </div>
        <textarea className="cab-textarea" rows={4} value={texte} onChange={(e) => { setTexte(e.target.value); setFichier('') }} placeholder={tr('…ou collez ici le contenu du fichier (première ligne = noms des colonnes)', '…or paste the file content here (first line = column names)', '…أو الصقوا هنا محتوى الملف (السطر الأول = أسماء الأعمدة)')} />
        {analyse?.erreur === 'vide' && <div className="text-[12.5px]" style={{ color: '#B45309' }}>{tr('Le fichier est vide ou ne contient qu’une ligne.', 'The file is empty or has only one line.', 'الملف فارغ أو يحتوي على سطر واحد فقط.')}</div>}
        {analyse?.erreur === 'nom' && <div className="text-[12.5px]" style={{ color: '#DC2626' }}>{tr('Colonne « nom » introuvable : ajoutez-la en première ligne (nom, name ou nom complet).', 'Column “nom” not found: add it in the first line (nom, name or full name).', 'لم يتم العثور على العمود «nom»: أضيفوه في السطر الأول (nom أو name أو nom complet).')}</div>}
        {analyse && !analyse.erreur && apercu && (
          <div className="rounded-xl p-3" style={{ border: '1px solid var(--border)' }}>
            <div className="text-[13px] font-semibold mb-2">{tr(`${apercu.gardees.length} prospect(s) à importer`, `${apercu.gardees.length} prospect(s) to import`, `${apercu.gardees.length} عميل محتمل للاستيراد`)}
              <span className="t-muted font-normal">{apercu.doublons ? ` · ${tr(`${apercu.doublons} doublon(s) ignoré(s)`, `${apercu.doublons} duplicate(s) skipped`, `${apercu.doublons} مكرر متجاهَل`)}` : ''}{analyse.ignorees ? ` · ${tr(`${analyse.ignorees} ligne(s) sans nom ignorée(s)`, `${analyse.ignorees} line(s) without a name skipped`, `${analyse.ignorees} سطر بدون اسم متجاهَل`)}` : ''}</span>
            </div>
            {analyse.manquantes.length > 0 && <div className="text-[12px] mb-2" style={{ color: '#B45309' }}>{tr('Pas de colonne e-mail ou téléphone : ces prospects ne pourront pas être contactés automatiquement.', 'No email or phone column: these prospects cannot be contacted automatically.', 'لا يوجد عمود للبريد أو الهاتف: لا يمكن التواصل مع هؤلاء العملاء المحتملين تلقائياً.')}</div>}
            <div className="overflow-x-auto">
              <table className="cab-table">
                <thead><tr><th>{tr('Nom', 'Name', 'الاسم')}</th><th>{tr('Entreprise', 'Company', 'الشركة')}</th><th>{tr('Poste', 'Role', 'الوظيفة')}</th><th>E-mail</th><th>{tr('Service', 'Service', 'الخدمة')}</th></tr></thead>
                <tbody>{apercu.gardees.slice(0, 5).map((l, i) => <tr key={i}><td>{l.nom}</td><td>{l.entreprise ?? '—'}</td><td>{l.poste ?? '—'}</td><td>{l.email ?? '—'}</td><td>{l.service ?? '—'}</td></tr>)}</tbody>
              </table>
            </div>
            {apercu.gardees.length > 5 && <div className="text-[11.5px] t-muted mt-1">{tr(`… et ${apercu.gardees.length - 5} autre(s)`, `… and ${apercu.gardees.length - 5} more`, `… و${apercu.gardees.length - 5} آخرين`)}</div>}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Btn onClick={onClose}>{tr('Annuler', 'Cancel', 'إلغاء')}</Btn>
          <Btn kind="primary" disabled={busy || !apercu || apercu.gardees.length === 0} onClick={importer}>{apercu && apercu.gardees.length ? tr(`Importer ${apercu.gardees.length} prospect(s)`, `Import ${apercu.gardees.length} prospect(s)`, `استيراد ${apercu.gardees.length} عميل محتمل`) : tr('Importer', 'Import', 'استيراد')}</Btn>
        </div>
      </div>
    </Modal>
  )
}
