/**
 * Lectures réactives : les écrans se mettent à jour tout seuls à chaque écriture en base.
 * Les enregistrements supprimés (deletedAt) sont toujours filtrés ici.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { settingsFromRecords } from './settings'
import { merchantsFromExpenses } from './expenses'
import { accountAlerts } from '../domain/alerts'
import { monthBounds, monthSummary, spentByCategory } from '../domain/month'
import { goalProgress } from '../domain/goals'
import { BACKUP_KEYS, needsBackupReminder } from './backup'
import { todayIso } from '../lib/dates'
import type { Category } from './types'

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order

export function usePersons() {
  return useLiveQuery(async () => (await db.persons.filter((p) => p.deletedAt === null).toArray()).sort(byOrder))
}

export function useAccounts() {
  return useLiveQuery(async () => (await db.accounts.filter((a) => a.deletedAt === null).toArray()).sort(byOrder))
}

/** Catégories principales triées, chacune avec ses sous-catégories triées. */
export interface CategoryNode extends Category {
  subs: Category[]
}

export function useCategoryTree() {
  return useLiveQuery(async () => {
    const all = (await db.categories.filter((c) => c.deletedAt === null).toArray()).sort(byOrder)
    return all
      .filter((c) => c.parentId === null)
      .map<CategoryNode>((c) => ({ ...c, subs: all.filter((s) => s.parentId === c.id) }))
  })
}

export function useCategory(id: string | undefined) {
  return useLiveQuery(() => (id ? db.categories.get(id) : undefined), [id])
}

/** Budgets mensuels par identifiant de catégorie. */
export function useBudgets() {
  return useLiveQuery(async () => {
    const map = new Map<string, number>()
    for (const b of await db.budgets.toArray()) if (b.deletedAt === null) map.set(b.categoryId, b.monthlyCents)
    return map
  })
}

export function useSettings() {
  return useLiveQuery(async () => settingsFromRecords(await db.settings.toArray()))
}

export function useCurrentPersonId() {
  return useLiveQuery(async () => ((await db.device.get('personId'))?.value as string | undefined) ?? null)
}

/** Dernières dépenses (les plus récentes d'abord, à date égale la dernière saisie d'abord). */
export function useRecentExpenses(limit = 5) {
  return useLiveQuery(async () => {
    const list = await db.expenses
      .orderBy('date')
      .reverse()
      .filter((e) => e.deletedAt === null)
      .limit(limit * 4)
      .toArray()
    return list
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
  }, [limit])
}

/** Commerçants connus (pour l'autocomplétion). */
export function useMerchants() {
  return useLiveQuery(async () => merchantsFromExpenses(await db.expenses.toArray()))
}

export function useIncomes() {
  return useLiveQuery(async () =>
    (await db.incomes.filter((i) => i.deletedAt === null).toArray()).sort(
      (a, b) => Number(b.recurring) - Number(a.recurring) || b.date.localeCompare(a.date),
    ),
  )
}

/** Compte par défaut : le premier compte de la personne du téléphone, sinon le premier compte. */
export function useDefaultAccountId() {
  return useLiveQuery(async () => {
    const me = (await db.device.get('personId'))?.value as string | undefined
    const accounts = (await db.accounts.filter((a) => a.deletedAt === null).toArray()).sort((a, b) => a.order - b.order)
    return (accounts.find((a) => a.ownerId === me) ?? accounts[0])?.id ?? null
  })
}

export function useRecurrings() {
  return useLiveQuery(async () =>
    (await db.recurrings.filter((r) => r.deletedAt === null).toArray()).sort(
      (a, b) => a.dayOfMonth - b.dayOfMonth || a.name.localeCompare(b.name),
    ),
  )
}

/** Dépenses (non supprimées) entre deux dates incluses. */
export function useExpensesBetween(from: string, to: string) {
  return useLiveQuery(
    () => db.expenses.where('date').between(from, to, true, true).filter((e) => e.deletedAt === null).toArray(),
    [from, to],
  )
}

/** Alertes « compte juste » du jour. */
export function useAccountAlerts() {
  return useLiveQuery(async () => {
    const [accounts, recurrings, incomes, settings] = await Promise.all([
      db.accounts.toArray(),
      db.recurrings.toArray(),
      db.incomes.toArray(),
      db.settings.toArray(),
    ])
    return accountAlerts(accounts, recurrings, incomes, settingsFromRecords(settings).alertThresholdCents, todayIso())
  })
}

/** Résumé du mois en cours : reste à vivre, budget par jour, dépensé par catégorie. */
export function useMonthSummary() {
  return useLiveQuery(async () => {
    const today = todayIso()
    const [incomes, recurrings, goals, expenses] = await Promise.all([
      db.incomes.toArray(),
      db.recurrings.toArray(),
      db.goals.toArray(),
      db.expenses.toArray(),
    ])
    const summary = monthSummary({ today, incomes, recurrings, goals, expenses })
    const { start, end } = monthBounds(today)
    return { summary, spent: spentByCategory(expenses, start, end), today }
  })
}

/** Objectifs avec leur progression. */
export function useGoals() {
  return useLiveQuery(async () => {
    const today = todayIso()
    const [goals, expenses] = await Promise.all([db.goals.toArray(), db.expenses.where('goalId').notEqual('').toArray()])
    return goals
      .filter((g) => g.deletedAt === null)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((g) => ({ goal: g, progress: goalProgress(g, expenses, today), contributions: expenses.filter((e) => e.goalId === g.id && e.deletedAt === null).sort((a, b) => b.date.localeCompare(a.date)) }))
  })
}

/** Rappel discret : aucune sauvegarde depuis 30 jours (ou depuis le premier lancement). */
export function useBackupReminder() {
  return useLiveQuery(async () => {
    const [last, snooze, persons] = await Promise.all([
      db.device.get(BACKUP_KEYS.LAST_BACKUP_KEY),
      db.device.get(BACKUP_KEYS.SNOOZE_KEY),
      db.persons.toArray(),
    ])
    const firstUseAt = persons.map((p) => p.createdAt).sort()[0] ?? null
    const lastBackupAt = (last?.value as string | undefined) ?? null
    return {
      show: needsBackupReminder({ lastBackupAt, firstUseAt, snoozedUntil: (snooze?.value as string | undefined) ?? null, now: new Date() }),
      lastBackupAt,
    }
  })
}
