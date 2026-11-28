/** Dépenses : création, modification, suppression, et commerçants connus. */
import { db } from './db'
import { getCurrentPersonId } from './device'
import { createRecord, softDelete, updateRecord } from './records'
import type { Cents, Expense, Id, IsoDate, NeedOrWant } from './types'

export interface ExpenseInput {
  amountCents: Cents
  categoryId: Id
  subcategoryId: Id | null
  kind: NeedOrWant
  date: IsoDate
  accountId: Id
  merchant: string | null
  note: string | null
  /** Versement vers un objectif d'épargne (facultatif). */
  goalId?: Id | null
}

const clean = (s: string | null) => {
  const t = s?.trim().replace(/\s+/g, ' ')
  return t ? t : null
}

function validate(e: ExpenseInput) {
  if (!Number.isSafeInteger(e.amountCents) || e.amountCents <= 0) throw new Error('Montant invalide')
  if (!e.categoryId || !e.accountId) throw new Error('Catégorie et compte obligatoires')
}

/** Saisie manuelle : « saisi par » = la personne du téléphone. */
export async function createExpense(input: ExpenseInput) {
  validate(input)
  const enteredBy = await getCurrentPersonId()
  if (!enteredBy) throw new Error('Personne du téléphone inconnue')
  return createRecord<Expense>(db.expenses, {
    ...input,
    merchant: clean(input.merchant),
    note: clean(input.note),
    enteredBy,
    source: 'manuel',
    importBank: null,
    recurringId: null,
    goalId: input.goalId ?? null,
  })
}

export async function updateExpense(id: Id, input: ExpenseInput) {
  validate(input)
  const { goalId, ...rest } = input
  await updateRecord<Expense>(db.expenses, id, {
    ...rest,
    // goalId absent : on garde le lien existant
    ...(goalId !== undefined && { goalId }),
    merchant: clean(input.merchant),
    note: clean(input.note),
  })
}

export async function deleteExpense(id: Id) {
  await softDelete<Expense>(db.expenses, id)
}

/** Clé de comparaison sans accents ni majuscules. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

export interface MerchantInfo {
  name: string
  count: number
  /** Dernière catégorie utilisée avec ce commerçant (suggestion). */
  categoryId: Id
  subcategoryId: Id | null
  lastDate: IsoDate
}

/** Commerçants de l'historique, du plus fréquent au moins fréquent. */
export function merchantsFromExpenses(expenses: Expense[]): MerchantInfo[] {
  const map = new Map<string, MerchantInfo>()
  for (const e of expenses) {
    if (e.deletedAt !== null || !e.merchant) continue
    const key = fold(e.merchant)
    const m = map.get(key)
    if (!m) {
      map.set(key, { name: e.merchant, count: 1, categoryId: e.categoryId, subcategoryId: e.subcategoryId, lastDate: e.date })
    } else {
      m.count++
      if (e.date >= m.lastDate) {
        m.lastDate = e.date
        m.name = e.merchant
        m.categoryId = e.categoryId
        m.subcategoryId = e.subcategoryId
      }
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate))
}

/** Autocomplétion : d'abord ceux qui commencent par la saisie, puis ceux qui la contiennent. */
export function suggestMerchants(all: MerchantInfo[], query: string, limit = 4): MerchantInfo[] {
  const q = fold(query)
  if (!q) return all.slice(0, limit)
  const starts: MerchantInfo[] = []
  const contains: MerchantInfo[] = []
  for (const m of all) {
    const k = fold(m.name)
    if (k === q) continue // déjà saisi en entier
    if (k.startsWith(q) || k.split(/[\s'-]/).some((w) => w.startsWith(q))) starts.push(m)
    else if (k.includes(q)) contains.push(m)
  }
  return [...starts, ...contains].slice(0, limit)
}
