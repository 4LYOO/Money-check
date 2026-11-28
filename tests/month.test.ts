import { describe, expect, it } from 'vitest'
import { gaugeLevel, monthSummary, spentByCategory } from '../src/domain/month'
import { monthsBetweenInclusive, plannedMonthlySaving } from '../src/domain/goals'
import type { Expense, Goal, Income, Recurring } from '../src/data/types'

const sync = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null, deviceId: 'd' }
let n = 0
const rec = (o: Partial<Recurring>): Recurring => ({
  ...sync, id: `r${n++}`, name: 'x', amountCents: 0, frequency: 'mensuelle', dayOfMonth: 5, startDate: '2026-01-05',
  accountId: 'a', categoryId: 'cat-logement', subcategoryId: null, kind: 'besoin', type: 'fixe', commitmentEndDate: null,
  status: 'actif', activeSince: '2026-01-01', ...o,
})
const inc = (o: Partial<Income>): Income => ({
  ...sync, id: `i${n++}`, source: 'salaire', label: null, amountCents: 0, accountId: 'a', date: '2026-01-27', recurring: true, dayOfMonth: 27, ...o,
})
const exp = (o: Partial<Expense>): Expense => ({
  ...sync, id: `e${n++}`, amountCents: 0, categoryId: 'cat-courses', subcategoryId: null, kind: 'besoin', date: '2026-03-10',
  accountId: 'a', enteredBy: 'p', merchant: null, note: null, source: 'manuel', importBank: null, recurringId: null, goalId: null, ...o,
})
const goal = (o: Partial<Goal>): Goal => ({ ...sync, id: `g${n++}`, name: 'Vacances', targetCents: 120000, targetDate: '2026-06-30', initialSavedCents: 0, ...o })

describe('reste à vivre', () => {
  it('applique la formule de la section 7', () => {
    const loyer = rec({ amountCents: 80000 })
    const netflix = rec({ amountCents: 1349, type: 'abonnement', dayOfMonth: 12, startDate: '2026-01-12' })
    const assurance = rec({ amountCents: 24000, frequency: 'annuelle', dayOfMonth: 15, startDate: '2026-03-15' })
    const s = monthSummary({
      today: '2026-03-20',
      incomes: [inc({ amountCents: 200000 }), inc({ amountCents: 150000, dayOfMonth: 1, date: '2026-01-01' }), inc({ recurring: false, dayOfMonth: null, amountCents: 5000, date: '2026-03-03' })],
      recurrings: [loyer, netflix, assurance, rec({ amountCents: 9999, status: 'pause' })],
      goals: [],
      expenses: [
        exp({ amountCents: 4550 }),
        exp({ amountCents: 1200, date: '2026-03-20' }),
        exp({ amountCents: 9999, date: '2026-02-28' }), // mois précédent
        exp({ amountCents: 777, deletedAt: '2026-03-11T00:00:00Z' }), // supprimée
        // Dépenses générées par des charges déjà comptées : pas variables
        exp({ amountCents: 80000, source: 'recurrente', recurringId: loyer.id, date: '2026-03-05' }),
        exp({ amountCents: 24000, source: 'recurrente', recurringId: assurance.id, date: '2026-03-15' }),
      ],
    })
    expect(s).toMatchObject({
      incomesCents: 355000,
      fixedCents: 80000,
      subscriptionsCents: 1349,
      provisionsCents: 2000,
      savingsCents: 0,
      variableCents: 5750,
      daysLeft: 12,
      daysInMonth: 31,
    })
    expect(s.remainingCents).toBe(355000 - 80000 - 1349 - 2000 - 5750)
    expect(s.perDayCents).toBe(Math.floor(s.remainingCents / 12))
  })

  it('négatif quand on dépense plus que disponible', () => {
    const s = monthSummary({ today: '2026-03-31', incomes: [], recurrings: [], goals: [], expenses: [exp({ amountCents: 1000, date: '2026-03-31' })] })
    expect(s.remainingCents).toBe(-1000)
    expect(s.daysLeft).toBe(1)
    expect(s.perDayCents).toBe(-1000)
  })

  it('ne compte pas une charge qui n’a pas encore commencé ce mois', () => {
    const s = monthSummary({ today: '2026-03-01', incomes: [], recurrings: [rec({ amountCents: 5000, startDate: '2026-04-05' })], goals: [], expenses: [] })
    expect(s.fixedCents).toBe(0)
  })
})

describe('épargne', () => {
  it('répartit le reste à épargner sur les mois restants', () => {
    expect(monthsBetweenInclusive('2026-03', '2026-06')).toBe(4)
    const g = goal({ initialSavedCents: 20000 })
    // (1200 − 200) / 4 mois = 250 €
    expect(plannedMonthlySaving(g, [], '2026-03')).toBe(25000)
    expect(plannedMonthlySaving(goal({ targetDate: null }), [], '2026-03')).toBe(0)
  })

  it('retient le plus grand entre prévu et versé, sans compter le versement en dépense variable', () => {
    const g = goal({})
    const base = { today: '2026-03-20', incomes: [inc({ amountCents: 300000 })], recurrings: [], goals: [g] }
    // prévu : 1200 / 4 = 300 € ; versé 100 € → 300 €
    let s = monthSummary({ ...base, expenses: [exp({ amountCents: 10000, goalId: g.id, categoryId: 'cat-epargne' })] })
    expect(s.savingsCents).toBe(30000)
    expect(s.variableCents).toBe(0)
    // versé 500 € → 500 €
    s = monthSummary({ ...base, expenses: [exp({ amountCents: 50000, goalId: g.id, categoryId: 'cat-epargne' })] })
    expect(s.savingsCents).toBe(50000)
  })
})

describe('jauges', () => {
  it('niveaux à 80 % et au-delà de 100 %', () => {
    expect(gaugeLevel(7900, 10000)).toBe('normal')
    expect(gaugeLevel(8000, 10000)).toBe('attention')
    expect(gaugeLevel(10000, 10000)).toBe('attention')
    expect(gaugeLevel(10001, 10000)).toBe('depasse')
  })
  it('totalise par catégorie sur la période', () => {
    const m = spentByCategory([exp({ amountCents: 100 }), exp({ amountCents: 50 }), exp({ amountCents: 9, date: '2026-04-01' })], '2026-03-01', '2026-03-31')
    expect(m.get('cat-courses')).toBe(150)
  })
})
