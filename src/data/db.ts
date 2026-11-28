/**
 * Base locale IndexedDB (via Dexie). Toutes les données restent dans le téléphone.
 *
 * Tables synchronisées : persons … settings (toutes portent les champs de synchro).
 * Table locale : device (identifiant du téléphone, personne qui l'utilise…), jamais envoyée.
 */
import Dexie, { type Table } from 'dexie'
import type {
  Account,
  Budget,
  Category,
  DeviceEntry,
  Expense,
  Goal,
  Income,
  Person,
  Recurring,
  SettingRecord,
} from './types'

export class MoneyDb extends Dexie {
  persons!: Table<Person, string>
  accounts!: Table<Account, string>
  categories!: Table<Category, string>
  expenses!: Table<Expense, string>
  recurrings!: Table<Recurring, string>
  incomes!: Table<Income, string>
  goals!: Table<Goal, string>
  budgets!: Table<Budget, string>
  settings!: Table<SettingRecord, string>
  device!: Table<DeviceEntry, string>

  constructor(name = 'money-check') {
    super(name)
    // Index : clé primaire en premier, puis les champs utilisés dans les recherches.
    // `updatedAt` est indexé partout : la synchro cherchera « ce qui a changé depuis… ».
    this.version(1).stores({
      persons: 'id, updatedAt',
      accounts: 'id, ownerId, updatedAt',
      categories: 'id, parentId, updatedAt',
      expenses: 'id, date, categoryId, accountId, merchant, recurringId, goalId, updatedAt, [accountId+date]',
      recurrings: 'id, accountId, updatedAt',
      incomes: 'id, date, accountId, updatedAt',
      goals: 'id, updatedAt',
      budgets: 'id, categoryId, updatedAt',
      settings: 'id, updatedAt',
      device: 'key',
    })
  }
}

export const db = new MoneyDb()

/** Tables synchronisées, dans l'ordre (utile pour la sauvegarde et la synchro). */
export const SYNCED_TABLES = [
  'persons',
  'accounts',
  'categories',
  'expenses',
  'recurrings',
  'incomes',
  'goals',
  'budgets',
  'settings',
] as const
export type SyncedTable = (typeof SYNCED_TABLES)[number]
