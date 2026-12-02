'use client'

import type { Rapport } from '@/lib/cabinet-os/rapport'

// Apercu du rapport tel qu'il sera presente (memes modeles que les rapports valides par le cabinet)
export default function RapportView({ r, prospect, cabinet }: { r: Rapport; prospect: string; cabinet: string }) {
  if (r.template === 'acc') {
    return (
      <div className="cab-rpt">
        <div className="cab-rh">
          <small>RAPPORT D’AUDIT PRÉLIMINAIRE</small>
          <h2>Plan Stratégique d’Accompagnement</h2>
          <small style={{ letterSpacing: 0, fontSize: 13, color: '#64748B' }}>Préparé par {cabinet} pour le projet {prospect}</small>
        </div>
        <div className="cab-rb">
          <div className="cab-rs">
            <div><b style={{ color: '#EF4444' }}>{r.urgence}/100</b><small>URGENCE OPÉRATIONNELLE</small></div>
            <div><small>Axe prioritaire analysé :</small><b>{r.axe}</b></div>
          </div>
          <h4>1. Analyse de la situation &amp; Évaluation des risques</h4>
          <p>{r.analyse}</p>
          <div className="cab-rk"><b>⚠️ Risque Financier &amp; Humain à 90 jours :</b><p>{r.risque90}</p></div>
          <h4>2. Les 3 Piliers de Résolution Préconisés</h4>
          {r.piliers.map((p, i) => (
            <div key={i} className="cab-pl"><span>{['🧠', '🛠️', '🎯'][i] ?? '•'}</span><div><b>{p.nom}</b><p>{p.description}</p></div></div>
          ))}
          <div className="cab-fp">
            <span className="cab-fb">FORMAT PRÉCONISÉ</span>
            <h3>{r.format}</h3>
            <p><b>Pourquoi cette recommandation ?</b> {r.pourquoi}</p>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="cab-rpt">
      <div className="cab-rh">
        <small>DOCUMENT D’ORIENTATION STRATÉGIQUE</small>
        <h2>Plan Global d’Accompagnement &amp; Performance</h2>
        <small style={{ letterSpacing: 0, fontSize: 13, color: '#64748B' }}>Préparé par {cabinet} · {prospect}</small>
      </div>
      <div className="cab-rb">
        <span className="cab-ur">⚠️ Diagnostic d’Urgence : {r.urgence >= 70 ? 'Impact Critique Détecté' : 'Impact à surveiller'} ({r.urgence}/100)</span>
        <h4>1. Analyse des Causes Racines &amp; Cartographie des Risques</h4>
        <p>{r.analyse}</p>
        <div className="cab-rg2">
          <div className="cab-rc"><span className="cab-tg1" style={{ background: '#DBEAFE', color: '#1E40AF' }}>PERSPECTIVE ÉQUIPE &amp; FORMATION</span><p><b>Le Risque :</b> {r.risqueEquipe}</p></div>
          <div className="cab-rc"><span className="cab-tg1" style={{ background: '#FEF3C7', color: '#92400E' }}>PERSPECTIVE DIRIGEANT &amp; COACHING</span><p><b>Le Risque :</b> {r.risqueDirigeant}</p></div>
        </div>
        <h4>2. Architecture de la Solution Proposée (Les 3 Piliers)</h4>
        <ul style={{ paddingInlineStart: 20 }}>{r.piliers.map((p, i) => <li key={i}><b>{p.nom} :</b> {p.description}</li>)}</ul>
        <h4>3. Arbitrage &amp; Recommandation Stratégique</h4>
        <div className="cab-rg2">
          <div className="cab-op" style={{ background: '#ECFDF5', borderColor: '#A7F3D0' }}><span className="cab-fb">OPTION FORMATION INGÉNIERIE</span><p style={{ marginTop: 8 }}>{r.optionFormation}</p></div>
          <div className="cab-op" style={{ background: '#FFFBEB', borderColor: '#FDE68A' }}><span className="cab-fb" style={{ background: '#D97706' }}>OPTION COACHING D’AFFAIRES</span><p style={{ marginTop: 8 }}>{r.optionCoaching}</p></div>
        </div>
        {r.recommandation && <div className="cab-fp"><b>💡 Recommandation de l’expert</b><p>{r.recommandation}</p></div>}
        <div className="cab-fp" style={{ marginTop: 14 }}><span className="cab-fb">FORMAT PRÉCONISÉ</span><h3>{r.format}</h3></div>
      </div>
    </div>
  )
}
