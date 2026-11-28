/**
 * Reste à vivre du mois (cahier des charges, section 7) :
 *
 *   revenus du mois (reçus + prévus)
 * − charges fixes du mois
 * − abonnements du mois
 * − provisions des charges trimestrielles / annuelles (lissées)
 * − épargne du mois (objectifs)
 * − dépenses variables déjà faites ce mois
 *
 * Budget par jour = reste à vivre ÷ jours restants (aujourd'hui inclus).
 *
 * Pour ne rien compter deux fois :
 * - une dépense générée par une charge comptée ci-dessus n'est pas une dépense variable ;
 * - un versement vers un objectif n'est pas une dépense variable : l'épargne du mois retient
 *   le plus grand entre l'épargne prévue et les versements faits ce mois.
 */
import type { Cents, Expense, Goal, Income, IsoDate, Recurring } from '../data/types'
import { toIsoDate } from '../lib/dates'
import { plannedMonthlySaving } from './goals'
import { incomeDates, monthlyEquivalent, recurringDates } from './schedule'

export interface MonthSummary {
  month: string
  incomesCents: Cents
  fixedCents: Cents
  subscriptionsCents: Cents
  provisionsCents: Cents
  savingsCents: Cents
  variableCents: Cents
  /** Disponible pour les dépenses variables (avant celles déjà faites). */
  plannedVariableCents: Cents
  remainingCents: Cents
  daysLeft: number
  daysInMonth: number
  perDayCents: Cents
  /** Avancement du mois (0 à 1), milieu de la journée en cours. */
  monthProgress: number
}

export function monthBounds(today: IsoDate) {
  const [y, m] = today.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  return { month: today.slice(0, 7), start: `${today.slice(0, 7)}-01`, end: toIsoDate(new Date(y, m - 1, daysInMonth, 12)), daysInMonth }
}

export function monthSummary(input: {
  today: IsoDate
  incomes: Income[]
  recurrings: Recurring[]
  goals: Goal[]
  /** Toutes les dépenses (nécessaire pour l'épargne déjà constituée). */
  expenses: Expense[]
}): MonthSummary {
  const { today } = input
  const { month, start, end, daysInMonth } = monthBounds(today)

  const incomesCents = input.incomes
    .filter((i) => i.deletedAt === null)
    .reduce((s, i) => s + incomeDates(i, start, end).length * i.amountCents, 0)

  let fixedCents = 0
  let subscriptionsCents = 0
  let provisionsCents = 0
  const counted = new Set<string>()
  for (const r of input.recurrings) {
    if (r.deletedAt !== null || r.status !== 'actif') continue
    if (r.frequency === 'mensuelle') {
      const n = recurringDates(r, start, end).length
      if (!n) continue
      if (r.type === 'fixe') fixedCents += n * r.amountCents
      else subscriptionsCents += n * r.amountCents
    } else {
      if (r.startDate > end) continue // pas encore commencée
      provisionsCents += monthlyEquivalent(r)
    }
    counted.add(r.id)
  }

  const monthExpenses = input.expenses.filter((e) => e.deletedAt === null && e.date >= start && e.date <= end)

  let savingsCents = 0
  for (const g of input.goals) {
    if (g.deletedAt !== null) continue
    const planned = plannedMonthlySaving(g, input.expenses, month)
    const done = monthExpenses.filter((e) => e.goalId === g.id).reduce((s, e) => s + e.amountCents, 0)
    savingsCents += Math.max(planned, done)
  }
  // Versements vers un objectif supprimé : comptés comme épargne faite
  const liveGoals = new Set(input.goals.filter((g) => g.deletedAt === null).map((g) => g.id))
  savingsCents += monthExpenses.filter((e) => e.goalId && !liveGoals.has(e.goalId)).reduce((s, e) => s + e.amountCents, 0)

  const variableCents = monthExpenses
    .filter((e) => !e.goalId && !(e.source === 'recurrente' && e.recurringId && counted.has(e.recurringId)))
    .reduce((s, e) => s + e.amountCents, 0)

  const plannedVariableCents = incomesCents - fixedCents - subscriptionsCents - provisionsCents - savingsCents
  const remainingCents = plannedVariableCents - variableCents
  const daysLeft = daysInMonth - Number(today.slice(8, 10)) + 1
  return {
    month,
    incomesCents,
    fixedCents,
    subscriptionsCents,
    provisionsCents,
    savingsCents,
    variableCents,
    plannedVariableCents,
    remainingCents,
    daysLeft,
    daysInMonth,
    // Arrondi vers le bas : on n'annonce jamais plus que ce qui est disponible
    perDayCents: Math.floor(remainingCents / daysLeft),
    monthProgress: (Number(today.slice(8, 10)) - 0.5) / daysInMonth,
  }
}

/** Dépensé par catégorie sur une période (toutes dépenses, charges comprises). */
export function spentByCategory(expenses: Expense[], start: IsoDate, end: IsoDate) {
  const map = new Map<string, Cents>()
  for (const e of expenses) {
    if (e.deletedAt !== null || e.date < start || e.date > end) continue
    map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amountCents)
  }
  return map
}

export type GaugeLevel = 'normal' | 'attention' | 'depasse'
/** Couleur d'une jauge : normal → attention à 80 % → dépassé au-delà de 100 %. */
export const gaugeLevel = (spent: Cents, budget: Cents): GaugeLevel =>
  spent > budget ? 'depasse' : spent >= budget * 0.8 ? 'attention' : 'normal'
