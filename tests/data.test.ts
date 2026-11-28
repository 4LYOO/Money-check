import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache, getDeviceId } from '../src/data/device'
import { completeOnboarding, isOnboarded } from '../src/data/setup'
import { moveCategory, seedDefaultCategories, setBudget, updateCategory } from '../src/data/categories'
import { createAccount, deleteAccount, updateAccount } from '../src/data/people'
import { getSettings, setSetting } from '../src/data/settings'
import { DEFAULT_CATEGORIES } from '../src/data/defaults'

const onboard = () =>
  completeOnboarding({
    names: ['Alex', 'Sam'],
    me: 1,
    accounts: [
      { name: 'La Banque Postale', bank: 'La Banque Postale', owner: 0, balanceCents: 120000 },
      { name: 'Revolut', bank: 'Revolut', owner: 1, balanceCents: null },
    ],
  })

beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceCache()
})

describe('premier lancement', () => {
  it('crée les personnes, les comptes, les catégories et mémorise la personne du téléphone', async () => {
    expect(await isOnboarded()).toBe(false)
    const { persons } = await onboard()
    expect(await isOnboarded()).toBe(true)
    expect((await db.persons.toArray()).map((p) => p.name).sort()).toEqual(['Alex', 'Sam'])
    expect((await db.device.get('personId'))?.value).toBe(persons[1].id)
    const accounts = await db.accounts.toArray()
    expect(accounts).toHaveLength(2)
    expect(accounts.find((a) => a.name === 'Revolut')?.ownerId).toBe(persons[1].id)
    const expectedCats = DEFAULT_CATEGORIES.reduce((n, c) => n + 1 + (c.subs?.length ?? 0), 0)
    expect(await db.categories.count()).toBe(expectedCats)
  })

  it('remplit les champs de synchro sur chaque enregistrement', async () => {
    await onboard()
    const deviceId = await getDeviceId()
    for (const r of [...(await db.persons.toArray()), ...(await db.accounts.toArray()), ...(await db.categories.toArray())]) {
      expect(r.id).toBeTruthy()
      expect(r.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
      expect(r.updatedAt).toBe(r.createdAt)
      expect(r.deletedAt).toBeNull()
      expect(r.deviceId).toBe(deviceId)
    }
  })

  it('les catégories par défaut ont des identifiants fixes et ne sont pas dupliquées', async () => {
    await seedDefaultCategories()
    const n = await db.categories.count()
    await seedDefaultCategories()
    expect(await db.categories.count()).toBe(n)
    expect(await db.categories.get('cat-logement-loyer')).toMatchObject({ parentId: 'cat-logement', name: 'Loyer' })
  })
})

describe('comptes', () => {
  it('modifie le solde et date la mise à jour, supprime logiquement', async () => {
    const { persons } = await onboard()
    const acc = await createAccount({ name: 'CIC', bank: 'CIC', ownerId: persons[0].id, balanceCents: null })
    expect(acc.balanceUpdatedAt).toBeNull()
    await new Promise((r) => setTimeout(r, 5))
    await updateAccount(acc.id, { balanceCents: 4550 })
    const after = await db.accounts.get(acc.id)
    expect(after?.balanceCents).toBe(4550)
    expect(after?.balanceUpdatedAt).not.toBeNull()
    expect(after!.updatedAt > acc.updatedAt).toBe(true)
    await deleteAccount(acc.id)
    expect((await db.accounts.get(acc.id))?.deletedAt).not.toBeNull()
  })
})

describe('catégories et budgets', () => {
  it('réordonne parmi les catégories sœurs', async () => {
    await seedDefaultCategories()
    await moveCategory('cat-courses', -1)
    const top = (await db.categories.filter((c) => c.parentId === null).toArray()).sort((a, b) => a.order - b.order)
    expect(top.slice(0, 2).map((c) => c.id)).toEqual(['cat-courses', 'cat-logement'])
    await moveCategory('cat-courses', -1) // déjà en tête : rien ne change
    const again = (await db.categories.filter((c) => c.parentId === null).toArray()).sort((a, b) => a.order - b.order)
    expect(again[0].id).toBe('cat-courses')
  })

  it('propage la couleur aux sous-catégories', async () => {
    await seedDefaultCategories()
    await updateCategory('cat-loisirs', { color: 'vert' })
    expect((await db.categories.get('cat-loisirs-sport'))?.color).toBe('vert')
  })

  it('définit, modifie et retire un budget sans dupliquer', async () => {
    await setBudget('cat-courses', 40000)
    await setBudget('cat-courses', 45000)
    expect(await db.budgets.count()).toBe(1)
    expect((await db.budgets.get('budget-cat-courses'))?.monthlyCents).toBe(45000)
    await setBudget('cat-courses', null)
    expect((await db.budgets.get('budget-cat-courses'))?.deletedAt).not.toBeNull()
    await setBudget('cat-courses', 30000)
    expect((await db.budgets.get('budget-cat-courses'))?.deletedAt).toBeNull()
  })
})

describe('réglages partagés', () => {
  it('seuil d’alerte à 50 € par défaut, modifiable', async () => {
    expect((await getSettings()).alertThresholdCents).toBe(5000)
    await setSetting('alertThresholdCents', 10000)
    expect((await getSettings()).alertThresholdCents).toBe(10000)
  })
})
