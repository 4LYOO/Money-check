/**
 * Alerte « compte juste » (cahier des charges, section 6.5) :
 * si le solde connu d'un compte, moins les prélèvements prévus sur ce compte avant
 * le prochain revenu, passe sous le seuil, on prévient.
 */
import type { Account, Cents, Id, Income, IsoDate, Recurring } from '../data/types'
import { addDays } from '../lib/dates'
import { incomeDates, recurringDates } from './schedule'

/** Sans revenu prévu sur le compte, on regarde ce nombre de jours. */
const HORIZON_DAYS = 31

export interface AccountAlert {
  accountId: Id
  accountName: string
  /** Jour où le solde passe sous le seuil. */
  date: IsoDate
  /** Solde estimé ce jour-là. */
  projectedCents: Cents
  balanceCents: Cents
  /** Prélèvements pris en compte jusqu'au prochain revenu. */
  chargesCents: Cents
  chargesCount: number
  nextIncomeDate: IsoDate | null
}

export function accountAlerts(
  accounts: Account[],
  recurrings: Recurring[],
  incomes: Income[],
  thresholdCents: Cents,
  today: IsoDate,
): AccountAlert[] {
  const alerts: AccountAlert[] = []
  for (const a of accounts) {
    if (a.deletedAt !== null || a.balanceCents === null) continue
    // Le solde est connu à sa date de mise à jour : seuls les prélèvements suivants comptent
    const balanceDay = a.balanceUpdatedAt ? a.balanceUpdatedAt.slice(0, 10) : today
    const from = addDays(balanceDay > today ? balanceDay : today, balanceDay >= today ? 1 : 0)
    const horizon = addDays(today, HORIZON_DAYS)

    const nextIncome = incomes
      .filter((i) => i.deletedAt === null && i.accountId === a.id)
      .flatMap((i) => incomeDates(i, addDays(today, 1), horizon))
      .sort()[0]
    const until = nextIncome ? addDays(nextIncome, -1) : horizon

    const charges = recurrings
      .filter((r) => r.deletedAt === null && r.status === 'actif' && r.accountId === a.id)
      .flatMap((r) => recurringDates(r, from, until).map((date) => ({ date, amount: r.amountCents })))
      .sort((x, y) => x.date.localeCompare(y.date))

    let balance = a.balanceCents
    let alertDate: IsoDate | null = balance < thresholdCents ? today : null
    let total = 0
    for (const c of charges) {
      balance -= c.amount
      total += c.amount
      if (alertDate === null && balance < thresholdCents) alertDate = c.date
    }
    if (alertDate !== null) {
      alerts.push({
        accountId: a.id,
        accountName: a.name,
        date: alertDate,
        projectedCents: balance,
        balanceCents: a.balanceCents,
        chargesCents: total,
        chargesCount: charges.length,
        nextIncomeDate: nextIncome ?? null,
      })
    }
  }
  return alerts.sort((x, y) => x.date.localeCompare(y.date))
}
