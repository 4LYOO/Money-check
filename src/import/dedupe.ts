/**
 * Doublons : une ligne importée qui correspond à une dépense déjà connue
 * (même montant, même compte, date à ±3 jours) est proposée en FUSION, pas en double.
 * Chaque dépense existante ne peut absorber qu'une seule ligne.
 */
import type { Expense } from '../data/types'
import { addDays } from '../lib/dates'

export const DUP_WINDOW_DAYS = 3

export function findDuplicates(lines: { date: string; amountCents: number }[], existing: Expense[], accountId: string) {
  const pool = existing.filter((e) => e.deletedAt === null && e.accountId === accountId)
  const used = new Set<string>()
  return lines.map((l) => {
    if (l.amountCents >= 0) return null
    const amount = -l.amountCents
    const from = addDays(l.date, -DUP_WINDOW_DAYS)
    const to = addDays(l.date, DUP_WINDOW_DAYS)
    const candidates = pool
      .filter((e) => !used.has(e.id) && e.amountCents === amount && e.date >= from && e.date <= to)
      // la plus proche en date d'abord
      .sort((a, b) => Math.abs(Date.parse(a.date) - Date.parse(l.date)) - Math.abs(Date.parse(b.date) - Date.parse(l.date)))
    const match = candidates[0]
    if (!match) return null
    used.add(match.id)
    return match
  })
}
