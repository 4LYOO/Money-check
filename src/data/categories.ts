/** Catégories, sous-catégories et budgets par catégorie. */
import { db } from './db'
import { DEFAULT_CATEGORIES } from './defaults'
import { createRecord, softDelete, stamp, updateRecord, upsertRecord } from './records'
import type { Budget, Category, Cents, Id } from './types'

/** Crée les catégories par défaut qui n'existent pas encore (identifiants fixes). */
export async function seedDefaultCategories() {
  const records: Category[] = []
  for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
    records.push(
      await stamp<Category>({ id: c.id, name: c.name, parentId: null, icon: c.icon, color: c.color, order: i, hidden: false }),
    )
    for (const [j, s] of (c.subs ?? []).entries()) {
      records.push(
        await stamp<Category>({ id: s.id, name: s.name, parentId: c.id, icon: s.icon, color: c.color, order: j, hidden: false }),
      )
    }
  }
  await db.transaction('rw', db.categories, async () => {
    const existing = new Set(await db.categories.toCollection().primaryKeys())
    await db.categories.bulkAdd(records.filter((r) => !existing.has(r.id)))
  })
}

const siblings = async (parentId: Id | null) =>
  (await db.categories.filter((c) => c.deletedAt === null && c.parentId === parentId).toArray()).sort(
    (a, b) => a.order - b.order,
  )

export async function createCategory(data: { name: string; icon: string; color: string; parentId: Id | null }) {
  const list = await siblings(data.parentId)
  const order = list.reduce((m, c) => Math.max(m, c.order), -1) + 1
  return createRecord<Category>(db.categories, { ...data, name: data.name.trim(), order, hidden: false })
}

export async function updateCategory(id: Id, patch: Partial<Pick<Category, 'name' | 'icon' | 'color' | 'hidden'>>) {
  await updateRecord<Category>(db.categories, id, patch.name !== undefined ? { ...patch, name: patch.name.trim() } : patch)
  // Les sous-catégories gardent la couleur de leur catégorie
  if (patch.color) {
    const subs = await db.categories.where('parentId').equals(id).toArray()
    for (const s of subs) await updateRecord<Category>(db.categories, s.id, { color: patch.color })
  }
}

/** Déplace une catégorie d'un cran vers le haut (-1) ou le bas (+1) parmi ses sœurs. */
export async function moveCategory(id: Id, direction: -1 | 1) {
  await db.transaction('rw', db.categories, db.device, async () => {
    const cat = await db.categories.get(id)
    if (!cat) return
    const list = await siblings(cat.parentId)
    // Renumérote proprement 0..n-1 puis échange avec la voisine
    const i = list.findIndex((c) => c.id === id)
    const j = i + direction
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    for (const [order, c] of list.entries()) {
      if (c.order !== order) await updateRecord<Category>(db.categories, c.id, { order })
    }
  })
}

/** Supprime une sous-catégorie (les catégories principales se masquent plutôt). */
export async function deleteCategory(id: Id) {
  await softDelete<Category>(db.categories, id)
}

export const budgetId = (categoryId: Id) => `budget-${categoryId}`

/** Définit le budget mensuel d'une catégorie (null = pas de budget). */
export async function setBudget(categoryId: Id, monthlyCents: Cents | null) {
  const id = budgetId(categoryId)
  if (monthlyCents === null) {
    const existing = await db.budgets.get(id)
    if (existing && existing.deletedAt === null) await softDelete<Budget>(db.budgets, id)
    return
  }
  await upsertRecord<Budget>(db.budgets, id, { categoryId, monthlyCents })
}
