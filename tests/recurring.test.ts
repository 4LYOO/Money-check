import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache } from '../src/data/device'
import { completeOnboarding } from '../src/data/setup'
import { createRecurring, deleteRecurring, generateDueExpenses, setRecurringPaused, type RecurringInput } from '../src/data/recurring'
import { deleteExpense } from '../src/data/expenses'

let input: RecurringInput
let ownerId: string

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceCache()
  const { accounts, persons } = await completeOnboarding({
    names: ['Alex', 'Sam'],
    me: 0,
    accounts: [{ name: 'CIC', bank: 'CIC', owner: 1, balanceCents: null }],
  })
  ownerId = persons[1].id
  input = {
    name: 'Loyer',
    amountCents: 80000,
    frequency: 'mensuelle',
    startDate: '2026-01-05',
    accountId: accounts[0].id,
    categoryId: 'cat-logement',
    subcategoryId: 'cat-logement-loyer',
    kind: 'besoin',
    type: 'fixe',
    commitmentEndDate: null,
  }
})

const generated = async () => (await db.expenses.where('recurringId').notEqual('').toArray()).filter((e) => e.source === 'recurrente')

describe('génération automatique', () => {
  it('à la création, ajoute le prélèvement déjà passé ce mois-ci mais pas les mois précédents', async () => {
    const r = await createRecurring({ ...input, startDate: '2025-06-05' }, '2026-03-20')
    expect((await generated()).map((e) => e.date)).toEqual(['2026-03-05'])
    expect(r.activeSince).toBe('2026-03-01')
  })

  it('ne remplit pas le passé à la création', async () => {
    const r = await createRecurring(input, '2026-03-02')
    expect(r.dayOfMonth).toBe(5)
    expect(await generated()).toHaveLength(0)
    await generateDueExpenses('2026-03-05')
    const list = await generated()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: `rec-${r.id}-2026-03-05`,
      date: '2026-03-05',
      amountCents: 80000,
      merchant: 'Loyer',
      subcategoryId: 'cat-logement-loyer',
      enteredBy: ownerId,
      recurringId: r.id,
    })
  })

  it('rattrape les échéances manquées sans doublon', async () => {
    await createRecurring(input, '2026-03-01')
    await generateDueExpenses('2026-05-20')
    await generateDueExpenses('2026-05-20')
    await Promise.all([generateDueExpenses('2026-05-20'), generateDueExpenses('2026-05-20')])
    expect((await generated()).map((e) => e.date).sort()).toEqual(['2026-03-05', '2026-04-05', '2026-05-05'])
  })

  it('ne recrée pas une dépense générée supprimée à la main', async () => {
    const r = await createRecurring(input, '2026-03-01')
    await generateDueExpenses('2026-03-05')
    await deleteExpense(`rec-${r.id}-2026-03-05`)
    await generateDueExpenses('2026-03-06')
    const all = await generated()
    expect(all).toHaveLength(1)
    expect(all[0].deletedAt).not.toBeNull()
  })

  it('rien pendant une pause, reprise sans rattrapage', async () => {
    const r = await createRecurring(input, '2026-03-01')
    await setRecurringPaused(r.id, true)
    await generateDueExpenses('2026-05-20')
    expect(await generated()).toHaveLength(0)
    await setRecurringPaused(r.id, false, '2026-05-20')
    await generateDueExpenses('2026-06-05')
    expect((await generated()).map((e) => e.date)).toEqual(['2026-06-05'])
  })

  it('une charge supprimée ne génère plus rien, les dépenses passées restent', async () => {
    const r = await createRecurring(input, '2026-03-01')
    await generateDueExpenses('2026-03-05')
    await deleteRecurring(r.id)
    await generateDueExpenses('2026-06-30')
    expect(await generated()).toHaveLength(1)
  })
})
