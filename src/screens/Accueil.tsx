import { Sparkles } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { dayLabel } from '../lib/format'

/** Accueil — contenu réel à l'étape 4 (reste à vivre, prélèvements, jauges...). */
export function Accueil() {
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const monthProgress = (now.getDate() - 0.5) / daysInMonth

  return (
    <>
      <PageHeader eyebrow={dayLabel(now)} title="Accueil" />

      <section className="glass card" aria-label="Reste à vivre">
        <p className="hero-label">Reste à vivre ce mois</p>
        <p className="hero-amount num">— €</p>
        <div className="progress" aria-hidden="true">
          <div className="progress-fill" style={{ width: '0%' }} />
          <div className="progress-today" style={{ left: `${monthProgress * 100}%` }} />
        </div>
        <div className="hero-sub">
          <span>Budget par jour</span>
          <strong className="num">— €</strong>
        </div>
      </section>

      <EmptyState
        icon={Sparkles}
        title="Prêts à démarrer"
        text="Vos comptes et vos catégories sont en place. Le bouton « + » permettra de saisir les dépenses à la prochaine étape."
      />
    </>
  )
}
