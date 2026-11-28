import { Receipt } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { ExpenseRow } from '../components/ExpenseRow'
import { useAccountAlerts, useAccounts, useCategoryTree, useRecentExpenses } from '../data/hooks'
import { AlertCard } from '../components/AlertCard'
import { dayLabel } from '../lib/format'
import type { SaisieTarget } from './Saisie'

/**
 * Accueil. Étape 2 : les 5 dernières dépenses (toucher pour modifier ou supprimer).
 * Le reste à vivre, les prélèvements et les jauges arrivent à l'étape 4.
 */
export function Accueil({ onOpen }: { onOpen: (t: NonNullable<SaisieTarget>) => void }) {
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const monthProgress = (now.getDate() - 0.5) / daysInMonth
  const recent = useRecentExpenses(5)
  const tree = useCategoryTree()
  const accounts = useAccounts()
  const alerts = useAccountAlerts()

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

      {/* Alerte, uniquement si nécessaire */}
      {alerts?.map((a) => <AlertCard key={a.accountId} alert={a} />)}

      {recent && tree && accounts && (
        recent.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="Aucune dépense"
            text="Touchez « + » en bas à droite : montant, catégorie, Besoin ou Envie, c'est enregistré."
          />
        ) : (
          <section className="group">
            <h3 className="group-title">Dernières dépenses</h3>
            <div className="list glass">
              {recent.map((e) => (
                <ExpenseRow
                  key={e.id}
                  expense={e}
                  tree={tree}
                  accounts={accounts}
                  onClick={() => onOpen({ type: 'expense', id: e.id })}
                />
              ))}
            </div>
          </section>
        )
      )}
    </>
  )
}
