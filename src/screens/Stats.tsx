import { useState } from 'react'
import { ChartColumn } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'

const PERIODES = ['Mois', 'Trimestre', 'Année', 'Personnalisé'] as const

/** Stats — les 10 graphiques à l'étape 7. Le filtre de période est déjà en place. */
export function Stats() {
  const [periode, setPeriode] = useState<(typeof PERIODES)[number]>('Mois')
  return (
    <>
      <PageHeader title="Stats" />
      {/* Zone qui défile horizontalement : le glissement entre onglets y est désactivé */}
      <div className="chips" data-no-swipe role="radiogroup" aria-label="Période">
        {PERIODES.map((p) => (
          <button
            key={p}
            role="radio"
            aria-checked={p === periode}
            className={`chip ${p === periode ? 'is-active' : 'glass'}`}
            onClick={() => setPeriode(p)}
          >
            {p}
          </button>
        ))}
      </div>
      <EmptyState
        icon={ChartColumn}
        title="Statistiques"
        text="Répartition, évolution, besoins et envies, commerçants, taux d'épargne... Disponible à l'étape 7."
      />
    </>
  )
}
