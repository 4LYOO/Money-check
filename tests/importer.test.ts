import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../src/data/db'
import { resetDeviceCache } from '../src/data/device'
import { completeOnboarding } from '../src/data/setup'
import { createExpense } from '../src/data/expenses'
import { createRecurring, generateDueExpenses } from '../src/data/recurring'
import { applyImport, buildPreview } from '../src/data/importer'
import { decodeBytes } from '../src/import/csv'
import { parseStatement } from '../src/import/banks'
import type { Account } from '../src/data/types'

let account: Account
beforeEach(async () => {
  await db.delete()
  await db.open()
  resetDeviceCache()
  const r = await completeOnboarding({ names: ['Alex', 'Sam'], me: 0, accounts: [{ name: 'CIC', bank: 'CIC', owner: 1, balanceCents: 100 }] })
  account = r.accounts[0]
})

const cic = () => parseStatement(decodeBytes(new Uint8Array(readFileSync('tests/fixtures/cic.csv'))))

describe('import CSV', () => {
  it('prépare la validation : nouvelles lignes, crédits ignorés, doublon avec une charge récurrente', async () => {
    // Le loyer a été généré par la charge récurrente le 25/11 : la ligne du relevé doit fusionner
    await createRecurring(
      { name: 'Loyer', amountCents: 85000, frequency: 'mensuelle', startDate: '2026-11-25', accountId: account.id, categoryId: 'cat-logement', subcategoryId: 'cat-logement-loyer', kind: 'besoin', type: 'fixe', commitmentEndDate: null },
      '2026-11-20',
    )
    await generateDueExpenses('2026-11-25')
    const lines = await buildPreview(cic(), account.id)
    expect(lines.map((l) => l.status)).toEqual(['nouvelle', 'ignoree', 'doublon'])
    expect(lines[0]).toMatchObject({ categoryId: 'cat-courses', kind: 'besoin', merchant: 'Paris Leclerc Drive' })
    expect(lines[1].reason).toContain('Crédit')
    expect(lines[2].duplicate?.source).toBe('recurrente')
  })

  it('enregistre, fusionne sans doublon, apprend la correction, met à jour le solde', async () => {
    await createExpense({ amountCents: 85000, categoryId: 'cat-logement', subcategoryId: null, kind: 'besoin', date: '2026-11-24', accountId: account.id, merchant: null, note: null })
    const st = cic()
    const lines = await buildPreview(st, account.id)
    // Correction de l'utilisateur : Leclerc → Maison, Envie
    lines[0] = { ...lines[0], categoryId: 'cat-maison', kind: 'envie', merchant: 'Leclerc' }
    const r = await applyImport({ lines, account, bank: st.bank, balanceCents: st.balanceCents })
    expect(r).toMatchObject({ created: 1, merged: 1, ignored: 1, learned: 1, balanceUpdated: true })
    const all = await db.expenses.toArray()
    expect(all).toHaveLength(2)
    const imported = all.find((e) => e.source === 'import')!
    expect(imported).toMatchObject({ amountCents: 6120, categoryId: 'cat-maison', kind: 'envie', importBank: 'cic', merchant: 'Leclerc', date: '2026-11-27' })
    expect(imported.enteredBy).toBe(account.ownerId)
    const merged = all.find((e) => e.source === 'manuel')!
    expect(merged.importBank).toBe('cic')
    expect((await db.accounts.get(account.id))?.balanceCents).toBe(84530)

    // Ré-import du même fichier : tout est reconnu comme doublon, la correction est appliquée
    const again = await buildPreview(cic(), account.id)
    expect(again.map((l) => l.status)).toEqual(['doublon', 'ignoree', 'doublon'])
    expect(again[0].suggestion).toMatchObject({ source: 'appris', categoryId: 'cat-maison', kind: 'envie', merchant: 'Leclerc' })
  })
})
