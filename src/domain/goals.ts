/**
 * Objectifs d'épargne : épargne prévue par mois.
 * Un versement vers un objectif est une dépense (catégorie Épargne) portant `goalId`.
 */
import type { Cents, Expense, Goal, IsoDate } from '../data/types'

/** Nombre de mois de `from` (AAAA-MM) à `to` (AAAA-MM), bornes incluses. */
export function monthsBetweenInclusive(fromMonth: string, toMonth: string) {
  const [fy, fm] = fromMonth.split('-').map(Number)
  const [ty, tm] = toMonth.split('-').map(Number)
  return ty * 12 + tm - (fy * 12 + fm) + 1
}

/** Total épargné pour un objectif (montant initial + versements non supprimés). */
export function savedFor(goal: Goal, expenses: Expense[], before?: IsoDate): Cents {
  return (
    goal.initialSavedCents +
    expenses
      .filter((e) => e.deletedAt === null && e.goalId === goal.id && (before === undefined || e.date < before))
      .reduce((s, e) => s + e.amountCents, 0)
  )
}

/**
 * Épargne prévue ce mois pour un objectif daté : ce qui reste à épargner au début du mois,
 * réparti sur les mois restants (mois courant et mois visé inclus). 0 sans date ou si atteint.
 */
export function plannedMonthlySaving(goal: Goal, allExpenses: Expense[], month: string): Cents {
  if (goal.deletedAt !== null || !goal.targetDate) return 0
  const remaining = goal.targetCents - savedFor(goal, allExpenses, `${month}-01`)
  if (remaining <= 0) return 0
  const months = Math.max(1, monthsBetweenInclusive(month, goal.targetDate.slice(0, 7)))
  return Math.ceil(remaining / months)
}
