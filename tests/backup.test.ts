import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache } from '../src/data/device'
import { completeOnboarding } from '../src/data/setup'
import { createExpense, updateExpense } from '../src/data/expenses'
import { createBackup, needsBackupReminder, parseBackup, restoreBackup } from '../src/data/backup'
import { decryptJson, deriveKey, encryptJson, randomBytes } from '../src/lib/crypto'
import { newer } from '../src/data/merge'

let accountId: string
beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceCache()
  const { accounts } = await completeOnboarding({ names: ['Alex', 'Sam'], me: 0, accounts: [{ name: 'CIC', bank: 'CIC', owner: 0, balanceCents: 1000 }] })
  accountId = accounts[0].id
})

const base = () => ({ amountCents: 1250, categoryId: 'cat-courses', subcategoryId: null, kind: 'besoin' as const, date: '2026-11-28', accountId, merchant: 'Lidl', note: null })

describe('chiffrement', () => {
  it('chiffre et déchiffre, refuse une mauvaise clé et un contenu modifié', async () => {
    const salt = randomBytes(16)
    const key = await deriveKey('un mot de passe', salt, 1000)
    const sealed = await encryptJson(key, { a: 1, é: 'ü' })
    expect(sealed.data).not.toContain('ü')
    expect(await decryptJson(key, sealed)).toEqual({ a: 1, é: 'ü' })
    const wrong = await deriveKey('autre mot de passe', salt, 1000)
    await expect(decryptJson(wrong, sealed)).rejects.toThrow()
    const tampered = { ...sealed, data: sealed.data.slice(0, -4) + 'AAAA' }
    await expect(decryptJson(key, tampered)).rejects.toThrow()
  })
})

describe('sauvegarde', () => {
  it('le fichier ne contient aucune donnée en clair', async () => {
    await createExpense(base())
    const { text } = await createBackup('motdepasse123')
    expect(text).not.toContain('Lidl')
    expect(text).not.toContain('Alex')
    expect(parseBackup(text).format).toBe('money-check-sauvegarde')
  }, 20000)

  it('restaure sur un téléphone vide, puis sans doublon', async () => {
    const e = await createExpense(base())
    const { text } = await createBackup('motdepasse123')
    await db.delete()
    await db.open()
    const r = await restoreBackup(text, 'motdepasse123')
    expect(r.added).toBeGreaterThan(15)
    expect((await db.expenses.get(e.id))?.merchant).toBe('Lidl')
    expect(await db.persons.count()).toBe(2)
    const again = await restoreBackup(text, 'motdepasse123')
    expect(again.added).toBe(0)
    expect(again.updated).toBe(0)
  }, 30000)

  it('ne remplace jamais une version plus récente', async () => {
    const e = await createExpense(base())
    const { text } = await createBackup('motdepasse123')
    await new Promise((r) => setTimeout(r, 5))
    await updateExpense(e.id, { ...base(), amountCents: 999 })
    const r = await restoreBackup(text, 'motdepasse123')
    expect(r.updated).toBe(0)
    expect((await db.expenses.get(e.id))?.amountCents).toBe(999)
  }, 30000)

  it('mauvais mot de passe, mauvais fichier, mot de passe trop court', async () => {
    const { text } = await createBackup('motdepasse123')
    await expect(restoreBackup(text, 'faux-mot-de-passe')).rejects.toThrow('Mot de passe incorrect')
    await expect(restoreBackup('{"hello":1}', 'x')).rejects.toThrow("n'est pas une sauvegarde")
    await expect(createBackup('court')).rejects.toThrow('trop court')
  }, 30000)
})

describe('fusion et rappel', () => {
  const r = (updatedAt: string, deviceId: string) => ({ id: 'x', createdAt: '', updatedAt, deletedAt: null, deviceId })
  it('la modification la plus récente gagne, égalité départagée par le téléphone', () => {
    expect(newer(r('2026-02-01', 'a'), r('2026-01-01', 'b'))).toBe(true)
    expect(newer(r('2026-01-01', 'b'), r('2026-01-01', 'a'))).toBe(true)
    expect(newer(r('2026-01-01', 'a'), r('2026-01-01', 'a'))).toBe(false)
  })
  it('rappel après 30 jours sans sauvegarde, repoussable', () => {
    const now = new Date('2026-03-31T12:00:00Z')
    expect(needsBackupReminder({ lastBackupAt: '2026-03-10T00:00:00Z', firstUseAt: '2026-01-01T00:00:00Z', snoozedUntil: null, now })).toBe(false)
    expect(needsBackupReminder({ lastBackupAt: '2026-02-20T00:00:00Z', firstUseAt: null, snoozedUntil: null, now })).toBe(true)
    expect(needsBackupReminder({ lastBackupAt: null, firstUseAt: '2026-02-01T00:00:00Z', snoozedUntil: null, now })).toBe(true)
    expect(needsBackupReminder({ lastBackupAt: null, firstUseAt: '2026-02-01T00:00:00Z', snoozedUntil: '2026-04-05T00:00:00Z', now })).toBe(false)
  })
})
