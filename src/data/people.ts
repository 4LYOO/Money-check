/** Personnes et comptes bancaires. */
import { db } from './db'
import { createRecord, softDelete, updateRecord, nowIso } from './records'
import type { Account, Cents, Id, Person } from './types'

export async function renamePerson(id: Id, name: string) {
  await updateRecord<Person>(db.persons, id, { name: name.trim() })
}

export async function createAccount(data: { name: string; bank: string; ownerId: Id; balanceCents: Cents | null }) {
  const accounts = await db.accounts.filter((a) => a.deletedAt === null).toArray()
  const order = accounts.reduce((m, a) => Math.max(m, a.order), -1) + 1
  return createRecord<Account>(db.accounts, {
    name: data.name.trim(),
    bank: data.bank.trim(),
    ownerId: data.ownerId,
    balanceCents: data.balanceCents,
    balanceUpdatedAt: data.balanceCents === null ? null : nowIso(),
    order,
  })
}

export async function updateAccount(
  id: Id,
  patch: Partial<Pick<Account, 'name' | 'bank' | 'ownerId' | 'balanceCents'>>,
) {
  const current = await db.accounts.get(id)
  const balanceChanged = patch.balanceCents !== undefined && patch.balanceCents !== current?.balanceCents
  await updateRecord<Account>(db.accounts, id, {
    ...patch,
    ...(patch.name !== undefined && { name: patch.name.trim() }),
    ...(patch.bank !== undefined && { bank: patch.bank.trim() }),
    ...(balanceChanged && { balanceUpdatedAt: patch.balanceCents === null ? null : nowIso() }),
  })
}

export async function deleteAccount(id: Id) {
  await softDelete<Account>(db.accounts, id)
}
