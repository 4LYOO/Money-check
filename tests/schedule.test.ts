import { describe, expect, it } from 'vitest'
import { incomeDates, monthlyEquivalent, plannedEvents, recurringDates, seriesDates } from '../src/domain/schedule'
import { accountAlerts } from '../src/domain/alerts'
import type { Account, Income, Recurring } from '../src/data/types'

const sync = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null, deviceId: 'd' }

const rec = (o: Partial<Recurring>): Recurring => ({
  ...sync,
  id: 'r1',
  name: 'Loyer',
  amountCents: 80000,
  frequency: 'mensuelle',
  dayOfMonth: 5,
  startDate: '2026-01-05',
  accountId: 'cic',
  categoryId: 'cat-logement',
  subcategoryId: null,
  kind: 'besoin',
  type: 'fixe',
  commitmentEndDate: null,
  status: 'actif',
  activeSince: '2026-01-01',
  ...o,
})

const inc = (o: Partial<Income>): Income => ({
  ...sync,
  id: 'i1',
  source: 'salaire',
  label: null,
  amountCents: 200000,
  accountId: 'cic',
  date: '2026-01-27',
  recurring: true,
  dayOfMonth: 27,
  ...o,
})

describe('échéancier', () => {
  it('mensuel, borné par la période et la date de départ', () => {
    expect(recurringDates(rec({}), '2026-02-01', '2026-04-30')).toEqual(['2026-02-05', '2026-03-05', '2026-04-05'])
    expect(recurringDates(rec({ startDate: '2026-03-05' }), '2026-01-01', '2026-04-30')).toEqual(['2026-03-05', '2026-04-05'])
  })

  it('le 31 devient le dernier jour des mois courts', () => {
    expect(seriesDates('2026-01-31', 31, 1, '2026-01-01', '2026-04-30')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ])
  })

  it('trimestriel et annuel, ancrés sur le mois de départ', () => {
    expect(recurringDates(rec({ frequency: 'trimestrielle', startDate: '2026-02-10', dayOfMonth: 10 }), '2026-01-01', '2026-12-31')).toEqual([
      '2026-02-10',
      '2026-05-10',
      '2026-08-10',
      '2026-11-10',
    ])
    expect(recurringDates(rec({ frequency: 'annuelle', startDate: '2025-09-15', dayOfMonth: 15 }), '2026-01-01', '2027-12-31')).toEqual([
      '2026-09-15',
      '2027-09-15',
    ])
  })

  it('revenus ponctuels et récurrents', () => {
    expect(incomeDates(inc({}), '2026-01-01', '2026-03-31')).toEqual(['2026-01-27', '2026-02-27', '2026-03-27'])
    expect(incomeDates(inc({ recurring: false, dayOfMonth: null, date: '2026-02-03' }), '2026-01-01', '2026-03-31')).toEqual(['2026-02-03'])
  })

  it('lisse les charges trimestrielles et annuelles', () => {
    expect(monthlyEquivalent({ amountCents: 24000, frequency: 'annuelle' })).toBe(2000)
    expect(monthlyEquivalent({ amountCents: 10000, frequency: 'trimestrielle' })).toBe(3333)
  })

  it('ignore les charges en pause et supprimées', () => {
    const ev = plannedEvents(
      [rec({}), rec({ id: 'r2', status: 'pause' }), rec({ id: 'r3', deletedAt: '2026-01-02T00:00:00Z' })],
      [inc({})],
      '2026-02-01',
      '2026-02-28',
      { income: () => 'Salaire' },
    )
    expect(ev.map((e) => `${e.date} ${e.type} ${e.refId}`)).toEqual(['2026-02-05 charge r1', '2026-02-27 revenu i1'])
  })
})

describe('alerte compte juste', () => {
  const account = (o: Partial<Account>): Account => ({
    ...sync,
    id: 'cic',
    name: 'CIC',
    bank: 'CIC',
    ownerId: 'p1',
    balanceCents: 100000,
    balanceUpdatedAt: '2026-02-01T09:00:00.000Z',
    order: 0,
    ...o,
  })

  it('prévient si les prélèvements avant le prochain revenu font passer sous le seuil', () => {
    const recs = [rec({}), rec({ id: 'r2', name: 'Internet', amountCents: 3000, dayOfMonth: 10, startDate: '2026-01-10' })]
    const alerts = accountAlerts([account({})], recs, [inc({})], 5000, '2026-02-01')
    // 1000 − 800 = 200 le 5 ; 200 − 30 = 170 le 10 : au-dessus de 50 € → pas d'alerte
    expect(alerts).toEqual([])
    const tight = accountAlerts([account({ balanceCents: 83000 })], recs, [inc({})], 5000, '2026-02-01')
    // 830 − 800 = 30 € le 5 → sous 50 €
    expect(tight).toHaveLength(1)
    expect(tight[0]).toMatchObject({ date: '2026-02-05', projectedCents: 0, chargesCount: 2, nextIncomeDate: '2026-02-27' })
  })

  it('ne compte pas les prélèvements après le prochain revenu', () => {
    const alerts = accountAlerts([account({ balanceCents: 10000 })], [rec({ dayOfMonth: 28, startDate: '2026-01-28' })], [inc({})], 5000, '2026-02-01')
    expect(alerts).toEqual([])
  })

  it('ignore les comptes sans solde connu, alerte si le solde est déjà sous le seuil', () => {
    expect(accountAlerts([account({ balanceCents: null })], [rec({})], [], 5000, '2026-02-01')).toEqual([])
    expect(accountAlerts([account({ balanceCents: 1000 })], [], [], 5000, '2026-02-01')[0].date).toBe('2026-02-01')
  })
})
