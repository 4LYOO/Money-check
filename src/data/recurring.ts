/**
 * Charges récurrentes (fixes et abonnements) et génération automatique des dépenses.
 */
import { db } from './db'
import { createRecord, softDelete, stamp, updateRecord } from './records'
import type { Cents, Expense, Frequency, Id, IsoDate, NeedOrWant, Recurring } from './types'
import { generatedExpenseId, recurringDates } from '../domain/schedule'
import { todayIso } from '../lib/dates'

export interface RecurringInput {
  name: string
  amountCents: Cents
  frequency: Frequency
  /** Premier prélèvement : fixe le jour et le mois de référence. */
  startDate: IsoDate
  accountId: Id
  categoryId: Id
  subcategoryId: Id | null
  kind: NeedOrWant
  type: 'fixe' | 'abonnement'
  commitmentEndDate: IsoDate | null
}

function check(input: RecurringInput) {
  if (!input.name.trim()) throw new Error('Nom obligatoire')
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new Error('Montant invalide')
  if (!input.accountId || !input.categoryId) throw new Error('Compte et catégorie obligatoires')
}

const fields = (input: RecurringInput) => ({
  ...input,
  name: input.name.trim(),
  dayOfMonth: Number(input.startDate.slice(8, 10)),
})

export async function createRecurring(input: RecurringInput, today = todayIso()) {
  check(input)
  // Génération à partir du 1er du mois en cours : un prélèvement déjà passé ce mois-ci est
  // ajouté (il compte dans le mois), mais rien n'est créé pour les mois précédents.
  const r = await createRecord<Recurring>(db.recurrings, {
    ...fields(input),
    status: 'actif',
    activeSince: `${today.slice(0, 7)}-01`,
  })
  await generateDueExpenses(today)
  return r
}

export async function updateRecurring(id: Id, input: RecurringInput, today = todayIso()) {
  check(input)
  await updateRecord<Recurring>(db.recurrings, id, fields(input))
  await generateDueExpenses(today)
}

/** Pause / reprise. À la reprise, rien n'est généré pour la période de pause. */
export async function setRecurringPaused(id: Id, paused: boolean, today = todayIso()) {
  await updateRecord<Recurring>(
    db.recurrings,
    id,
    paused ? { status: 'pause' } : { status: 'actif', activeSince: today },
  )
  if (!paused) await generateDueExpenses(today)
}

export async function deleteRecurring(id: Id) {
  await softDelete<Recurring>(db.recurrings, id)
}

/**
 * Crée les dépenses des prélèvements arrivés à échéance (jusqu'à aujourd'hui inclus).
 * - Identifiant fixe par charge et par date : jamais de doublon, même entre les deux téléphones.
 * - Une dépense générée puis supprimée à la main n'est pas recréée (son identifiant existe encore).
 * - On ne remonte pas avant `activeSince` (1er du mois de création, ou jour de reprise après pause).
 * Renvoie le nombre de dépenses créées.
 */
export async function generateDueExpenses(today = todayIso()): Promise<number> {
  const recurrings = await db.recurrings.filter((r) => r.deletedAt === null && r.status === 'actif').toArray()
  const accounts = new Map((await db.accounts.toArray()).map((a) => [a.id, a]))
  const toCreate: Expense[] = []
  for (const r of recurrings) {
    const from = r.activeSince > r.startDate ? r.activeSince : r.startDate
    const dates = recurringDates(r, from, today)
    if (!dates.length) continue
    const ids = dates.map((d) => generatedExpenseId(r.id, d))
    const existing = new Set((await db.expenses.bulkGet(ids)).filter(Boolean).map((e) => e!.id))
    for (const [i, date] of dates.entries()) {
      if (existing.has(ids[i])) continue
      toCreate.push(
        await stamp<Expense>({
          id: ids[i],
          amountCents: r.amountCents,
          categoryId: r.categoryId,
          subcategoryId: r.subcategoryId,
          kind: r.kind,
          date,
          accountId: r.accountId,
          // Dépense générée : attribuée au titulaire du compte prélevé
          enteredBy: accounts.get(r.accountId)?.ownerId ?? '',
          merchant: r.name,
          note: null,
          source: 'recurrente',
          importBank: null,
          recurringId: r.id,
          goalId: null,
        }),
      )
    }
  }
  if (toCreate.length) {
    // bulkPut avec vérification juste avant, dans une transaction : sûr même si deux appels se croisent
    await db.transaction('rw', db.expenses, async () => {
      const already = new Set((await db.expenses.bulkGet(toCreate.map((e) => e.id))).filter(Boolean).map((e) => e!.id))
      await db.expenses.bulkAdd(toCreate.filter((e) => !already.has(e.id)))
    })
  }
  return toCreate.length
}
