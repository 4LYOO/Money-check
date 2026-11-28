/**
 * Statistiques (cahier des charges, section 6.8) : fonctions pures, testées.
 * Toutes les sommes sont en centimes.
 */
import type { Cents, Expense, Id, Income, IsoDate, Recurring } from '../data/types'
import { addDays, fromIsoDate, toIsoDate } from '../lib/dates'
import { addMonths } from './goals'
import { incomeDates } from './schedule'

export type PeriodKind = 'mois' | 'trimestre' | 'annee' | 'perso'
export interface Period {
  start: IsoDate
  end: IsoDate
}

/** Période courante décalée de `offset` (−1 = précédente). */
export function periodFor(kind: Exclude<PeriodKind, 'perso'>, today: IsoDate, offset = 0): Period {
  const [y, m] = today.split('-').map(Number)
  if (kind === 'mois') {
    const first = addMonths(today.slice(0, 7), offset)
    return monthPeriod(first)
  }
  if (kind === 'trimestre') {
    const q0 = Math.floor((m - 1) / 3) * 3 + 1
    const first = addMonths(`${y}-${String(q0).padStart(2, '0')}`, offset * 3)
    return { start: `${first}-01`, end: monthPeriod(addMonths(first, 2)).end }
  }
  const year = y + offset
  return { start: `${year}-01-01`, end: `${year}-12-31` }
}

export function monthPeriod(month: string): Period {
  const [y, m] = month.split('-').map(Number)
  return { start: `${month}-01`, end: toIsoDate(new Date(y, m, 0, 12)) }
}

/** Mois couverts par la période, au moins `min` mois finissant au mois de fin. */
export function monthsOf(p: Period, min = 1): string[] {
  const last = p.end.slice(0, 7)
  let first = p.start.slice(0, 7)
  const out: string[] = []
  for (let k = 0; ; k++) {
    const mm = addMonths(first, k)
    if (mm > last) break
    out.push(mm)
  }
  while (out.length < min) {
    first = addMonths(out[0] ?? last, -1)
    out.unshift(first)
  }
  return out
}

const alive = (e: Expense) => e.deletedAt === null
const inPeriod = (p: Period) => (e: { date: IsoDate }) => e.date >= p.start && e.date <= p.end
/** Épargne : versement vers un objectif ou catégorie Épargne (ce n'est pas une consommation). */
export const isSaving = (e: Expense) => !!e.goalId || e.categoryId === 'cat-epargne'

export function periodExpenses(expenses: Expense[], p: Period) {
  return expenses.filter(alive).filter(inPeriod(p))
}

export function sumCents<T>(list: T[], f: (x: T) => Cents) {
  return list.reduce((s, x) => s + f(x), 0)
}

/** Revenus d'une période (occurrences des revenus ponctuels et récurrents). */
export function incomesIn(incomes: Income[], p: Period): Cents {
  return incomes.filter((i) => i.deletedAt === null).reduce((s, i) => s + incomeDates(i, p.start, p.end).length * i.amountCents, 0)
}

/** 1. Répartition par catégorie (hors épargne), triée ; au-delà de `max` parts, regroupées en « Autres ». */
export function byCategory(expenses: Expense[], max = 6) {
  const map = new Map<Id, Cents>()
  for (const e of expenses) if (!isSaving(e)) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amountCents)
  const sorted = [...map.entries()].map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v)
  const head = sorted.slice(0, max)
  const rest = sorted.slice(max)
  const others = sumCents(rest, (x) => x.v)
  return { parts: head, others, otherIds: rest.map((x) => x.id), total: sumCents(sorted, (x) => x.v) }
}

/** 2 et 6. Par mois : dépenses (hors épargne), revenus, taux d'épargne. */
export function monthly(expenses: Expense[], incomes: Income[], months: string[]) {
  return months.map((month) => {
    const p = monthPeriod(month)
    const list = periodExpenses(expenses, p).filter((e) => !isSaving(e))
    const spent = sumCents(list, (e) => e.amountCents)
    const income = incomesIn(incomes, p)
    return {
      month,
      spent,
      income,
      besoin: sumCents(list.filter((e) => e.kind === 'besoin'), (e) => e.amountCents),
      envie: sumCents(list.filter((e) => e.kind === 'envie'), (e) => e.amountCents),
      /** (revenus − dépenses) / revenus ; null sans revenu. */
      savingsRate: income > 0 ? (income - spent) / income : null,
    }
  })
}

/** 4. Dépenses cumulées jour par jour d'un mois (jusqu'à `until` inclus si fourni). */
export function cumulative(expenses: Expense[], month: string, until?: IsoDate): (Cents | null)[] {
  const p = monthPeriod(month)
  const days = Number(p.end.slice(8, 10))
  const perDay = new Array<Cents>(days).fill(0)
  for (const e of periodExpenses(expenses, p)) if (!isSaving(e)) perDay[Number(e.date.slice(8, 10)) - 1] += e.amountCents
  let acc = 0
  return perDay.map((v, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`
    if (until && date > until) return null
    acc += v
    return acc
  })
}

/** 5. Classement des commerçants (hors charges récurrentes ; sans accents ni majuscules pour regrouper). */
export function topMerchants(expenses: Expense[], limit = 8) {
  const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  const map = new Map<string, { name: string; v: Cents; n: number }>()
  for (const e of expenses) {
    if (!e.merchant || isSaving(e) || e.source === 'recurrente') continue
    const k = fold(e.merchant)
    const m = map.get(k) ?? { name: e.merchant, v: 0, n: 0 }
    m.v += e.amountCents
    m.n++
    map.set(k, m)
  }
  return [...map.values()].sort((a, b) => b.v - a.v).slice(0, limit)
}

/** 7. Part des charges fixes et abonnements dans les dépenses de la période. */
export function fixedShare(expenses: Expense[], recurrings: Recurring[]) {
  const type = new Map(recurrings.map((r) => [r.id, r.type]))
  let fixe = 0
  let abonnement = 0
  let autres = 0
  for (const e of expenses) {
    if (isSaving(e)) continue
    const t = e.recurringId ? type.get(e.recurringId) : undefined
    if (t === 'fixe') fixe += e.amountCents
    else if (t === 'abonnement') abonnement += e.amountCents
    else autres += e.amountCents
  }
  return { fixe, abonnement, autres, total: fixe + abonnement + autres }
}

/**
 * 8. Carte de chaleur par jour de la semaine (lundi = 0).
 * Lignes : semaines (période courte) ou mois (période longue).
 */
export function heatmap(expenses: Expense[], p: Period) {
  const long = (fromIsoDate(p.end).getTime() - fromIsoDate(p.start).getTime()) / 86400000 > 45
  const rows = new Map<string, Cents[]>()
  const keyOf = (date: IsoDate) => {
    if (long) return date.slice(0, 7)
    const d = fromIsoDate(date)
    return addDays(date, -((d.getDay() + 6) % 7)) // lundi de la semaine
  }
  // Toutes les lignes de la période, même vides
  for (let d = p.start; d <= p.end; d = addDays(d, long ? 28 : 7)) rows.set(keyOf(d), new Array(7).fill(0))
  rows.set(keyOf(p.end), rows.get(keyOf(p.end)) ?? new Array(7).fill(0))
  for (const e of expenses) {
    if (isSaving(e)) continue
    const wd = (fromIsoDate(e.date).getDay() + 6) % 7
    const row = rows.get(keyOf(e.date))
    if (row) row[wd] += e.amountCents
  }
  const list = [...rows.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, cells]) => ({ key, cells }))
  const totals = Array.from({ length: 7 }, (_, i) => sumCents(list, (r) => r.cells[i]))
  return { rows: list, byMonth: long, max: Math.max(0, ...list.flatMap((r) => r.cells)), totals }
}

/** 9. Projection de fin de mois des dépenses (hors charges et épargne) au rythme actuel. */
export function monthEndProjection(expenses: Expense[], today: IsoDate) {
  const p = monthPeriod(today.slice(0, 7))
  const list = periodExpenses(expenses, { start: p.start, end: today }).filter((e) => !isSaving(e) && e.source !== 'recurrente')
  const spent = sumCents(list, (e) => e.amountCents)
  const day = Number(today.slice(8, 10))
  const days = Number(p.end.slice(8, 10))
  return { spent, projected: Math.round((spent / day) * days), day, days }
}

/** 10. Répartition par personne (saisi par) ou par compte. */
export function splitBy(expenses: Expense[], key: 'enteredBy' | 'accountId') {
  const map = new Map<Id, Cents>()
  for (const e of expenses) if (!isSaving(e)) map.set(e[key], (map.get(e[key]) ?? 0) + e.amountCents)
  return map
}
