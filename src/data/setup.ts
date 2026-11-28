/** Premier lancement : création du couple, des comptes et des catégories par défaut. */
import { db } from './db'
import { seedDefaultCategories } from './categories'
import { setCurrentPersonId } from './device'
import { stamp, nowIso } from './records'
import type { Account, Cents, Person } from './types'

export interface OnboardingData {
  names: [string, string]
  /** Index (0 ou 1) de la personne qui utilise ce téléphone. */
  me: 0 | 1
  accounts: { name: string; bank: string; owner: 0 | 1; balanceCents: Cents | null }[]
}

export async function completeOnboarding(data: OnboardingData) {
  const persons = await Promise.all(
    data.names.map((name, order) => stamp<Person>({ name: name.trim(), order })),
  )
  const now = nowIso()
  const accounts = await Promise.all(
    data.accounts.map((a, order) =>
      stamp<Account>({
        name: a.name.trim(),
        bank: a.bank.trim(),
        ownerId: persons[a.owner].id,
        balanceCents: a.balanceCents,
        balanceUpdatedAt: a.balanceCents === null ? null : now,
        order,
      }),
    ),
  )
  await db.transaction('rw', [db.persons, db.accounts, db.categories, db.device], async () => {
    await db.persons.bulkAdd(persons)
    await db.accounts.bulkAdd(accounts)
    await seedDefaultCategories()
    await setCurrentPersonId(persons[data.me].id)
  })
  return { persons, accounts }
}

/** Vrai si le premier lancement a déjà été fait sur ce téléphone. */
export async function isOnboarded() {
  const me = await db.device.get('personId')
  return !!me
}
