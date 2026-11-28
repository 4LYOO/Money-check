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

export interface GoalProgress {
  savedCents: Cents
  remainingCents: Cents
  /** 0 à 1 (plafonné). */
  ratio: number
  reached: boolean
  /** Versé ce mois-ci. */
  thisMonthCents: Cents
  /** Avec une date : épargne nécessaire par mois (calculée au début du mois). */
  requiredMonthlyCents: Cents | null
  /** Date visée dépassée sans avoir atteint l'objectif. */
  late: boolean
  /** Rythme actuel : moyenne mensuelle des versements des 3 derniers mois (mois couverts seulement). */
  rateMonthlyCents: Cents
  /** Mois estimé (AAAA-MM) où l'objectif sera atteint au rythme actuel ; null si inconnu. */
  estimatedMonth: string | null
}

/** Ajoute `n` mois à "AAAA-MM". */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number)
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

const RATE_WINDOW_DAYS = 90

export function goalProgress(goal: Goal, expenses: Expense[], today: IsoDate): GoalProgress {
  const month = today.slice(0, 7)
  const saved = savedFor(goal, expenses)
  const remaining = Math.max(0, goal.targetCents - saved)
  const reached = remaining === 0
  const mine = expenses.filter((e) => e.deletedAt === null && e.goalId === goal.id)
  const thisMonth = mine.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amountCents, 0)

  const d = new Date(`${today}T12:00:00`)
  d.setDate(d.getDate() - RATE_WINDOW_DAYS)
  const windowStart = d.toISOString().slice(0, 10)
  // Rythme : versements des 3 derniers mois, divisés par le nombre de mois réellement couverts
  // (un seul versement ce mois-ci compte pour un mois, pas pour trois)
  const recent = mine.filter((e) => e.date > windowStart && e.date <= today)
  const firstMonth = recent.reduce((m, e) => (e.date.slice(0, 7) < m ? e.date.slice(0, 7) : m), month)
  const span = Math.min(3, Math.max(1, monthsBetweenInclusive(firstMonth, month)))
  const rate = Math.round(recent.reduce((s, e) => s + e.amountCents, 0) / span)

  let estimatedMonth: string | null = null
  if (reached) estimatedMonth = month
  else if (rate > 0) estimatedMonth = addMonths(month, Math.ceil(remaining / rate))

  const late = !!goal.targetDate && goal.targetDate < today && !reached
  return {
    savedCents: saved,
    remainingCents: remaining,
    ratio: goal.targetCents > 0 ? Math.min(1, saved / goal.targetCents) : 1,
    reached,
    thisMonthCents: thisMonth,
    requiredMonthlyCents: goal.targetDate && !reached ? plannedMonthlySaving(goal, expenses, month) || remaining : null,
    late,
    rateMonthlyCents: rate,
    estimatedMonth,
  }
}
