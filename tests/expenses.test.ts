import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache } from '../src/data/device'
import { completeOnboarding } from '../src/data/setup'
import {
  createExpense,
  deleteExpense,
  merchantsFromExpenses,
  suggestMerchants,
  updateExpense,
  type ExpenseInput,
} from '../src/data/expenses'
import { createIncome, updateIncome } from '../src/data/incomes'

let base: ExpenseInput

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceCache()
  const { accounts } = await completeOnboarding({
    names: ['Alex', 'Sam'],
    me: 0,
    accounts: [{ name: 'CIC', bank: 'CIC', owner: 0, balanceCents: null }],
  })
  base = {
    amountCents: 1250,
    categoryId: 'cat-courses',
    subcategoryId: null,
    kind: 'besoin',
    date: '2026-11-28',
    accountId: accounts[0].id,
    merchant: '  Carrefour   City ',
    note: '',
  }
})

describe('dépenses', () => {
  it('enregistre une saisie manuelle complète', async () => {
    const e = await createExpense(base)
    const stored = await db.expenses.get(e.id)
    const me = (await db.device.get('personId'))?.value
    expect(stored).toMatchObject({
      amountCents: 1250,
      source: 'manuel',
      enteredBy: me,
      merchant: 'Carrefour City',
      note: null,
      deletedAt: null,
      recurringId: null,
    })
  })

  it('refuse un montant nul ou à virgule', async () => {
    await expect(createExpense({ ...base, amountCents: 0 })).rejects.toThrow()
    await expect(createExpense({ ...base, amountCents: 12.5 })).rejects.toThrow()
  })

  it('modifie puis supprime logiquement', async () => {
    const e = await createExpense(base)
    await updateExpense(e.id, { ...base, amountCents: 990, kind: 'envie' })
    expect(await db.expenses.get(e.id)).toMatchObject({ amountCents: 990, kind: 'envie' })
    await deleteExpense(e.id)
    expect((await db.expenses.get(e.id))?.deletedAt).not.toBeNull()
  })
})

describe('commerçants', () => {
  it('apprend de l’historique et suggère sans accents ni majuscules', async () => {
    await createExpense({ ...base, merchant: 'Carrefour' })
    await createExpense({ ...base, merchant: 'carrefour', date: '2026-11-29', categoryId: 'cat-maison' })
    await createExpense({ ...base, merchant: 'Café de Flore', categoryId: 'cat-restos' })
    const all = merchantsFromExpenses(await db.expenses.toArray())
    expect(all[0]).toMatchObject({ name: 'carrefour', count: 2, categoryId: 'cat-maison' })
    expect(suggestMerchants(all, 'cafe').map((m) => m.name)).toEqual(['Café de Flore'])
    expect(suggestMerchants(all, 'flo').map((m) => m.name)).toEqual(['Café de Flore'])
    expect(suggestMerchants(all, 'four').map((m) => m.name)).toEqual(['carrefour'])
    expect(suggestMerchants(all, 'carrefour')).toEqual([])
  })
})

describe('revenus', () => {
  it('déduit le jour de versement d’un revenu récurrent', async () => {
    const accountId = base.accountId
    const inc = await createIncome({ source: 'salaire', label: null, amountCents: 210000, accountId, date: '2026-11-27', recurring: true })
    expect(inc.dayOfMonth).toBe(27)
    await updateIncome(inc.id, { source: 'salaire', label: 'Salaire', amountCents: 210000, accountId, date: '2026-11-27', recurring: false })
    expect(await db.incomes.get(inc.id)).toMatchObject({ dayOfMonth: null, recurring: false, label: 'Salaire' })
  })
})
