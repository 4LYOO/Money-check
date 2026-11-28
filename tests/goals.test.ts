import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache } from '../src/data/device'
import { completeOnboarding } from '../src/data/setup'
import { contribute, createGoal, deleteGoal } from '../src/data/goals'
import { updateExpense } from '../src/data/expenses'

let accountId: string
beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceCache()
  const { accounts } = await completeOnboarding({ names: ['Alex', 'Sam'], me: 0, accounts: [{ name: 'CIC', bank: 'CIC', owner: 0, balanceCents: null }] })
  accountId = accounts[0].id
})

describe('objectifs', () => {
  it('un versement crée une dépense Épargne liée', async () => {
    const g = await createGoal({ name: ' Vacances ', targetCents: 150000, targetDate: '2027-07-01', initialSavedCents: 0 })
    expect(g.name).toBe('Vacances')
    const e = await contribute(g.id, 5000, accountId, '2026-11-28')
    expect(await db.expenses.get(e.id)).toMatchObject({ categoryId: 'cat-epargne', goalId: g.id, amountCents: 5000, note: 'Vacances' })
  })

  it('modifier le versement garde le lien avec l’objectif', async () => {
    const g = await createGoal({ name: 'Voiture', targetCents: 500000, targetDate: null, initialSavedCents: 100000 })
    const e = await contribute(g.id, 5000, accountId, '2026-11-28')
    await updateExpense(e.id, { amountCents: 7000, categoryId: 'cat-epargne', subcategoryId: null, kind: 'besoin', date: '2026-11-28', accountId, merchant: null, note: null })
    expect(await db.expenses.get(e.id)).toMatchObject({ amountCents: 7000, goalId: g.id })
  })

  it('refuse les montants invalides et ne verse pas vers un objectif supprimé', async () => {
    await expect(createGoal({ name: 'X', targetCents: 0, targetDate: null, initialSavedCents: 0 })).rejects.toThrow()
    const g = await createGoal({ name: 'X', targetCents: 100, targetDate: null, initialSavedCents: 0 })
    await deleteGoal(g.id)
    await expect(contribute(g.id, 100, accountId, '2026-11-28')).rejects.toThrow()
  })
})
