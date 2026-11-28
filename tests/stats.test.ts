import { describe, expect, it } from 'vitest'
import {
  byCategory, cumulative, fixedShare, heatmap, monthEndProjection, monthly, monthsOf, periodFor, splitBy, topMerchants,
} from '../src/domain/stats'
import type { Expense, Income, Recurring } from '../src/data/types'

const sync = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null, deviceId: 'd' }
let n = 0
const exp = (o: Partial<Expense>): Expense => ({
  ...sync, id: `e${n++}`, amountCents: 1000, categoryId: 'cat-courses', subcategoryId: null, kind: 'besoin', date: '2026-03-10',
  accountId: 'a', enteredBy: 'p1', merchant: null, note: null, source: 'manuel', importBank: null, recurringId: null, goalId: null, ...o,
})
const inc: Income = { ...sync, id: 'i', source: 'salaire', label: null, amountCents: 200000, accountId: 'a', date: '2026-01-27', recurring: true, dayOfMonth: 27 }

describe('périodes', () => {
  it('mois, trimestre, année, avec décalage', () => {
    expect(periodFor('mois', '2026-03-20')).toEqual({ start: '2026-03-01', end: '2026-03-31' })
    expect(periodFor('mois', '2026-01-20', -1)).toEqual({ start: '2025-12-01', end: '2025-12-31' })
    expect(periodFor('trimestre', '2026-05-02')).toEqual({ start: '2026-04-01', end: '2026-06-30' })
    expect(periodFor('trimestre', '2026-02-02', -1)).toEqual({ start: '2025-10-01', end: '2025-12-31' })
    expect(periodFor('annee', '2026-05-02')).toEqual({ start: '2026-01-01', end: '2026-12-31' })
  })
  it('au moins 6 mois pour les évolutions', () => {
    expect(monthsOf({ start: '2026-03-01', end: '2026-03-31' }, 6)).toEqual(['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03'])
    expect(monthsOf({ start: '2026-01-01', end: '2026-12-31' }, 6)).toHaveLength(12)
  })
})

describe('calculs', () => {
  const list = [
    exp({ amountCents: 5000, categoryId: 'cat-courses', merchant: 'Carrefour', kind: 'besoin' }),
    exp({ amountCents: 3000, categoryId: 'cat-restos', merchant: 'carrefour', kind: 'envie', enteredBy: 'p2', date: '2026-03-14' }),
    exp({ amountCents: 80000, categoryId: 'cat-logement', source: 'recurrente', recurringId: 'r1', date: '2026-03-05' }),
    exp({ amountCents: 1500, categoryId: 'cat-abonnements', source: 'recurrente', recurringId: 'r2', date: '2026-03-12' }),
    exp({ amountCents: 9999, categoryId: 'cat-epargne', goalId: 'g' }), // épargne : exclue
  ]
  const recs = [{ id: 'r1', type: 'fixe' }, { id: 'r2', type: 'abonnement' }] as Recurring[]

  it('répartition par catégorie hors épargne, avec « Autres »', () => {
    const r = byCategory(list, 2)
    expect(r.parts.map((x) => x.id)).toEqual(['cat-logement', 'cat-courses'])
    expect(r.others).toBe(4500)
    expect(r.total).toBe(89500)
  })

  it('dépenses, revenus, besoins/envies et taux d’épargne par mois', () => {
    const [m] = monthly(list, [inc], ['2026-03'])
    expect(m).toMatchObject({ spent: 89500, income: 200000, besoin: 86500, envie: 3000 })
    expect(m.savingsRate).toBeCloseTo((200000 - 89500) / 200000)
    expect(monthly([], [], ['2026-03'])[0].savingsRate).toBeNull()
  })

  it('cumul jour par jour, arrêté à aujourd’hui', () => {
    const c = cumulative(list, '2026-03', '2026-03-12')
    expect(c[4]).toBe(80000)
    expect(c[9]).toBe(85000)
    expect(c[11]).toBe(86500)
    expect(c[12]).toBeNull()
  })

  it('commerçants regroupés, sans les charges récurrentes', () => {
    expect(topMerchants([...list, exp({ merchant: 'Loyer', source: 'recurrente', recurringId: 'r1', amountCents: 80000 })])).toEqual([{ name: 'Carrefour', v: 8000, n: 2 }])
  })

  it('part des fixes et abonnements', () => {
    expect(fixedShare(list, recs)).toEqual({ fixe: 80000, abonnement: 1500, autres: 8000, total: 89500 })
  })

  it('carte de chaleur : lundi = colonne 0, semaines', () => {
    // 2026-03-10 est un mardi
    const h = heatmap(list, { start: '2026-03-01', end: '2026-03-31' })
    expect(h.byMonth).toBe(false)
    expect(h.totals[1]).toBe(5000)
    expect(h.rows[0].key).toBe('2026-02-23')
    expect(heatmap(list, { start: '2026-01-01', end: '2026-12-31' }).rows).toHaveLength(12)
  })

  it('projection de fin de mois (hors charges)', () => {
    expect(monthEndProjection(list, '2026-03-15')).toEqual({ spent: 8000, projected: Math.round((8000 / 15) * 31), day: 15, days: 31 })
  })

  it('par personne et par compte', () => {
    const m = splitBy(list, 'enteredBy')
    expect(m.get('p1')).toBe(86500)
    expect(m.get('p2')).toBe(3000)
  })
})
