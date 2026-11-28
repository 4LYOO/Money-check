/**
 * Échéancier : dates des prélèvements récurrents et des revenus.
 * Fonctions pures (sans base de données), testées dans tests/schedule.test.ts.
 */
import type { Cents, Frequency, Id, Income, IsoDate, Recurring } from '../data/types'
import { toIsoDate } from '../lib/dates'

export const FREQUENCY_MONTHS: Record<Frequency, number> = { mensuelle: 1, trimestrielle: 3, annuelle: 12 }

const daysInMonth = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate()

/** Date d'un jour dans un mois, ramené au dernier jour si le mois est plus court (31 → 30, 28…). */
function dateInMonth(y: number, m0: number, day: number): IsoDate {
  return toIsoDate(new Date(y, m0, Math.min(day, daysInMonth(y, m0)), 12))
}

/**
 * Toutes les dates d'une série mensuelle (tous les `step` mois à partir du mois de `anchor`,
 * au jour `day`) comprises entre `from` et `to` inclus, et jamais avant `anchor`.
 */
export function seriesDates(anchor: IsoDate, day: number, step: number, from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = []
  const [ay, am] = anchor.split('-').map(Number)
  const [fy, fm] = from.split('-').map(Number)
  // Premier mois de la série à partir du mois de `from`
  let k = Math.max(0, Math.ceil((fy * 12 + fm - (ay * 12 + am)) / step) - 1)
  for (;;) {
    const total = ay * 12 + (am - 1) + k * step
    const d = dateInMonth(Math.floor(total / 12), total % 12, day)
    k++
    if (d > to) break
    if (d >= from && d >= anchor) out.push(d)
  }
  return out
}

/** Dates de prélèvement d'une charge entre `from` et `to` (charge active ou non). */
export function recurringDates(r: Recurring, from: IsoDate, to: IsoDate): IsoDate[] {
  return seriesDates(r.startDate, r.dayOfMonth, FREQUENCY_MONTHS[r.frequency], from, to)
}

/** Dates d'un revenu entre `from` et `to` : sa date s'il est ponctuel, chaque mois s'il est récurrent. */
export function incomeDates(i: Income, from: IsoDate, to: IsoDate): IsoDate[] {
  if (!i.recurring) return i.date >= from && i.date <= to ? [i.date] : []
  return seriesDates(i.date, i.dayOfMonth ?? Number(i.date.slice(8, 10)), 1, from, to)
}

/** Provision mensuelle lissée : 240 €/an → 20 €/mois (arrondi au centime). */
export function monthlyEquivalent(r: Pick<Recurring, 'amountCents' | 'frequency'>): Cents {
  return Math.round(r.amountCents / FREQUENCY_MONTHS[r.frequency])
}

/** Identifiant fixe d'une dépense générée : identique sur les deux téléphones (pas de doublon). */
export const generatedExpenseId = (recurringId: Id, date: IsoDate) => `rec-${recurringId}-${date}`

export interface PlannedEvent {
  date: IsoDate
  type: 'charge' | 'revenu'
  amountCents: Cents
  accountId: Id
  refId: Id
  name: string
  categoryId: Id | null
}

/**
 * Événements prévus entre `from` et `to` : prélèvements des charges actives et revenus.
 * Triés par date, puis revenus avant prélèvements le même jour.
 */
export function plannedEvents(
  recurrings: Recurring[],
  incomes: Income[],
  from: IsoDate,
  to: IsoDate,
  names: { income: (i: Income) => string },
): PlannedEvent[] {
  const events: PlannedEvent[] = []
  for (const r of recurrings) {
    if (r.deletedAt !== null || r.status !== 'actif') continue
    for (const date of recurringDates(r, from, to)) {
      events.push({ date, type: 'charge', amountCents: r.amountCents, accountId: r.accountId, refId: r.id, name: r.name, categoryId: r.categoryId })
    }
  }
  for (const i of incomes) {
    if (i.deletedAt !== null) continue
    for (const date of incomeDates(i, from, to)) {
      events.push({ date, type: 'revenu', amountCents: i.amountCents, accountId: i.accountId, refId: i.id, name: names.income(i), categoryId: null })
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || (a.type === b.type ? 0 : a.type === 'revenu' ? -1 : 1))
}
