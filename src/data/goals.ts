/** Objectifs d'épargne et versements (un versement = une dépense Épargne liée à l'objectif). */
import { db } from './db'
import { SAVINGS_CATEGORY_ID } from './defaults'
import { createExpense } from './expenses'
import { createRecord, softDelete, updateRecord } from './records'
import type { Cents, Goal, Id, IsoDate } from './types'

export interface GoalInput {
  name: string
  targetCents: Cents
  targetDate: IsoDate | null
  initialSavedCents: Cents
}

function check(g: GoalInput) {
  if (!g.name.trim()) throw new Error('Nom obligatoire')
  if (!Number.isSafeInteger(g.targetCents) || g.targetCents <= 0) throw new Error('Montant visé invalide')
  if (!Number.isSafeInteger(g.initialSavedCents) || g.initialSavedCents < 0) throw new Error('Montant déjà épargné invalide')
}

export async function createGoal(g: GoalInput) {
  check(g)
  return createRecord<Goal>(db.goals, { ...g, name: g.name.trim() })
}

export async function updateGoal(id: Id, g: GoalInput) {
  check(g)
  await updateRecord<Goal>(db.goals, id, { ...g, name: g.name.trim() })
}

/** Supprime l'objectif. Les versements restent (ils ont eu lieu) et comptent toujours comme épargne. */
export async function deleteGoal(id: Id) {
  await softDelete<Goal>(db.goals, id)
}

/** Verser vers un objectif : crée la dépense Épargne liée. */
export async function contribute(goalId: Id, amountCents: Cents, accountId: Id, date: IsoDate) {
  const goal = await db.goals.get(goalId)
  if (!goal || goal.deletedAt) throw new Error('Objectif introuvable')
  return createExpense({
    amountCents,
    categoryId: SAVINGS_CATEGORY_ID,
    subcategoryId: null,
    kind: 'besoin',
    date,
    accountId,
    merchant: null,
    note: goal.name,
    goalId,
  })
}
