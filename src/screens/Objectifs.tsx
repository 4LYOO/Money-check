/** Objectifs d'épargne (section 6.7) : une carte par objectif, bouton « Verser ». */
import { Plus, Target } from 'lucide-react'
import { GoalCard } from '../components/GoalCard'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { useGoals } from '../data/hooks'
import { formatCents } from '../lib/format'

export interface GoalActions {
  openGoal: (id: string) => void
  newGoal: () => void
  contribute: (id: string) => void
}

export function Objectifs({ actions }: { actions: GoalActions }) {
  const goals = useGoals()
  if (!goals) return <PageHeader title="Objectifs" />
  const saved = goals.reduce((s, g) => s + g.progress.savedCents, 0)
  const target = goals.reduce((s, g) => s + g.goal.targetCents, 0)
  const thisMonth = goals.reduce((s, g) => s + g.progress.thisMonthCents, 0)

  return (
    <>
      <PageHeader title="Objectifs" />
      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Aucun objectif"
          text="Vacances, voiture, épargne de précaution… Fixez un montant, et éventuellement une date : l'appli calcule le rythme."
        />
      ) : (
        <>
          <div className="glass card budget-total">
            <div>
              <span className="card-caption">Épargné</span>
              <strong className="num">{formatCents(saved)}</strong>
              <span className="card-caption num">sur {formatCents(target)}</span>
            </div>
            <div>
              <span className="card-caption">Ce mois-ci</span>
              <strong className="num is-income">{formatCents(thisMonth)}</strong>
            </div>
          </div>
          {goals.map(({ goal, progress }) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              progress={progress}
              onOpen={() => actions.openGoal(goal.id)}
              onContribute={() => actions.contribute(goal.id)}
            />
          ))}
        </>
      )}
      <button className="btn btn-secondary glass btn-block" onClick={actions.newGoal}>
        <Plus size={20} strokeWidth={2} /> Nouvel objectif
      </button>
    </>
  )
}
