import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache, setCurrentPersonId } from '../src/data/device'
import { completeOnboarding } from '../src/data/setup'
import { createExpense, deleteExpense, updateExpense } from '../src/data/expenses'
import { createSpace, joinSpace, syncNow, SYNC_KEYS } from '../src/sync/engine'
import { newSpaceKey } from '../src/sync/space'
import { handle } from '../worker/src/relay'
import { FakeKV } from './fakeKv'

const RELAY = 'https://relais.test'
let kv: FakeKV

beforeEach(async () => {
  kv = new FakeKV()
  // fetch → relais en mémoire
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => handle(new Request(input, init), { RELAY: kv }))
  await db.delete()
  await db.open()
  resetDeviceCache()
})

/** Simule le changement de téléphone : base vide, nouvel identifiant d'appareil. */
async function otherPhone() {
  await db.delete()
  await db.open()
  resetDeviceCache()
}

const exp = (accountId: string, o = {}) => ({ amountCents: 1250, categoryId: 'cat-courses', subcategoryId: null, kind: 'besoin' as const, date: '2026-11-28', accountId, merchant: 'Lidl', note: null, ...o })

describe('synchro', () => {
  it('le relais ne reçoit que du chiffré', async () => {
    const { accounts } = await completeOnboarding({ names: ['Alex', 'Sam'], me: 0, accounts: [{ name: 'CIC', bank: 'CIC', owner: 0, balanceCents: null }] })
    await createExpense(exp(accounts[0].id))
    const key = newSpaceKey()
    const st = await createSpace(key, RELAY)
    expect(st?.ok).toBe(true)
    expect(st?.sent).toBeGreaterThan(15)
    const stored = [...kv.map.values()].join('\n')
    expect(stored).not.toMatch(/Lidl|Alex|Sam|CIC|cat-courses/)
    expect(stored).not.toContain(Buffer.from(key).toString('base64'))
  })

  it('le second téléphone récupère tout, puis les modifications circulent dans les deux sens', async () => {
    const { accounts } = await completeOnboarding({ names: ['Alex', 'Sam'], me: 0, accounts: [{ name: 'CIC', bank: 'CIC', owner: 0, balanceCents: null }] })
    const e = await createExpense(exp(accounts[0].id))
    const key = newSpaceKey()
    await createSpace(key, RELAY)

    // Téléphone B
    await otherPhone()
    const st = await joinSpace(key, RELAY, false)
    expect(st?.ok).toBe(true)
    expect(await db.persons.count()).toBe(2)
    expect((await db.expenses.get(e.id))?.merchant).toBe('Lidl')
    // Sur B, on choisit la personne du téléphone (comme dans l'appli)
    await setCurrentPersonId((await db.persons.toArray())[1].id)
    // B modifie et supprime
    await new Promise((r) => setTimeout(r, 5))
    await updateExpense(e.id, exp(accounts[0].id, { amountCents: 999 }))
    const e2 = await createExpense(exp(accounts[0].id, { merchant: 'Picard' }))
    await deleteExpense(e2.id)
    const sent = await syncNow()
    expect(sent?.sent).toBe(2)
    // Rien de neuf : pas de renvoi
    expect((await syncNow())?.sent).toBe(0)

    // Retour sur un « téléphone A » qui rejoint avec la même clé : il voit les changements de B
    await otherPhone()
    await joinSpace(key, RELAY, false)
    expect((await db.expenses.get(e.id))?.amountCents).toBe(999)
    expect((await db.expenses.get(e2.id))?.deletedAt).not.toBeNull()
  })

  it('erreur claire si le relais est injoignable, et rien n’est enregistré', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(createSpace(newSpaceKey(), RELAY)).rejects.toThrow()
    expect(await db.device.get(SYNC_KEYS.space)).toBeUndefined()
  })

  it('un mauvais jeton (autre espace) est refusé par le relais', async () => {
    await completeOnboarding({ names: ['Alex', 'Sam'], me: 0, accounts: [] })
    const key = newSpaceKey()
    await createSpace(key, RELAY)
    // Altère le jeton stocké
    const space = (await db.device.get(SYNC_KEYS.space))!.value as { token: string }
    await db.device.put({ key: SYNC_KEYS.space, value: { ...space, token: 'faux-jeton-0123456789abcdef' } })
    await createExpense(exp('x'))
    const st = await syncNow()
    expect(st?.ok).toBe(false)
    expect(st?.error).toContain('403')
  })
})
