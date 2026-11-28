/** Revenus : ponctuels ou récurrents (chaque mois, à un jour donné). */
import { db } from './db'
import { createRecord, softDelete, updateRecord } from './records'
import type { Cents, Id, Income, IncomeSource, IsoDate } from './types'

export interface IncomeInput {
  source: IncomeSource
  label: string | null
  amountCents: Cents
  accountId: Id
  date: IsoDate
  recurring: boolean
}

export const INCOME_SOURCES: { value: IncomeSource; label: string }[] = [
  { value: 'salaire', label: 'Salaire' },
  { value: 'aide', label: 'Aide' },
  { value: 'prime', label: 'Prime' },
  { value: 'remboursement', label: 'Rembour­sement' },
  { value: 'autre', label: 'Autre' },
]

export const incomeSourceLabel = (s: IncomeSource) =>
  INCOME_SOURCES.find((x) => x.value === s)!.label.replace('­', '')

function toRecord(input: IncomeInput) {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new Error('Montant invalide')
  return {
    ...input,
    label: input.label?.trim() || null,
    // Le jour de versement d'un revenu récurrent est celui de sa date
    dayOfMonth: input.recurring ? Number(input.date.slice(8, 10)) : null,
  }
}

export async function createIncome(input: IncomeInput) {
  return createRecord<Income>(db.incomes, toRecord(input))
}

export async function updateIncome(id: Id, input: IncomeInput) {
  await updateRecord<Income>(db.incomes, id, toRecord(input))
}

export async function deleteIncome(id: Id) {
  await softDelete<Income>(db.incomes, id)
}
