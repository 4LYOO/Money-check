/**
 * Lectures réactives : les écrans se mettent à jour tout seuls à chaque écriture en base.
 * Les enregistrements supprimés (deletedAt) sont toujours filtrés ici.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { settingsFromRecords } from './settings'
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
