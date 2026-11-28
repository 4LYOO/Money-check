import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decodeBytes, detectSeparator, parseAmount, parseCsv, parseDate } from '../src/import/csv'
import { parseStatement, UnknownFormatError } from '../src/import/banks'

const file = (name: string) => decodeBytes(new Uint8Array(readFileSync(`tests/fixtures/${name}`)))

describe('lecture bas niveau', () => {
  it('montants', () => {
    const cases: [string, number | null][] = [
      ['-42,50', -4250], ['1 234,56', 123456], ['1.234,56', 123456], ['-1,234.50', -123450], ['+42,00 €', 4200],
      ['12,5', 1250], ['(12,00)', -1200], ['1234', 123400], ['42,50-', -4250], ['abc', null], ['', null], ['1 500,00', 150000],
    ]
    for (const [raw, cents] of cases) expect(parseAmount(raw), raw).toBe(cents)
  })
  it('dates', () => {
    expect(parseDate('27/11/2026')).toBe('2026-11-27')
    expect(parseDate('27/11/26')).toBe('2026-11-27')
    expect(parseDate('2026-11-21 09:00:00')).toBe('2026-11-21')
    expect(parseDate('7.1.2026')).toBe('2026-01-07')
    expect(parseDate('31/02/2026')).toBeNull()
    expect(parseDate('Solde')).toBeNull()
  })
  it('encodage Latin-1 et séparateur', () => {
    const t = file('cic.csv')
    expect(t).toContain('Débit')
    expect(detectSeparator(t)).toBe(';')
    expect(detectSeparator(file('revolut.csv'))).toBe(',')
    expect(parseCsv('a;"b;c";"d ""e"""')[0]).toEqual(['a', 'b;c', 'd "e"'])
  })
})

describe('La Banque Postale', () => {
  const s = parseStatement(file('banque-postale.csv'))
  it('détecte la banque, saute l’en-tête, lit le solde', () => {
    expect(s.bank).toBe('banque-postale')
    expect(s.rows).toHaveLength(4)
    expect(s.balanceCents).toBe(123456)
    expect(s.rows[0]).toMatchObject({ date: '2026-11-27', label: 'CB CARREFOUR CITY 26/11', amountCents: -4250, skip: null })
    expect(s.rows[2].amountCents).toBe(150000)
  })
})

describe('Revolut', () => {
  const s = parseStatement(file('revolut.csv'))
  it('détecte la banque, date de fin, frais, état et devise', () => {
    expect(s.bank).toBe('revolut')
    expect(s.rows.map((r) => r.date)).toContain('2026-11-23')
    const amazon = s.rows.find((r) => r.label === 'Amazon')
    // sans date de fin, la ligne en attente n'a pas de date lisible : rejetée ou ignorée
    expect(amazon === undefined || amazon.skip !== null).toBe(true)
    expect(s.rows.find((r) => r.label.startsWith('Pret'))?.skip).toBe('Devise GBP')
    expect(s.rows.find((r) => r.label === 'Monoprix')?.amountCents).toBe(-123500)
    expect(s.balanceCents).toBe(-23639)
  })
})

describe('CIC', () => {
  const s = parseStatement(file('cic.csv'))
  it('débit et crédit séparés, solde le plus récent', () => {
    expect(s.bank).toBe('cic')
    expect(s.rows.map((r) => r.amountCents)).toEqual([-6120, 210000, -85000])
    expect(s.balanceCents).toBe(84530)
  })
  it('débit écrit sans signe', () => {
    const t = 'Date;Date de valeur;Débit;Crédit;Libellé;Solde\n27/11/2026;27/11/2026;61,20;;CB TEST;0\n'
    expect(parseStatement(t).rows[0].amountCents).toBe(-6120)
  })
})

describe('format inconnu', () => {
  it('signale les colonnes non reconnues, puis accepte un choix manuel', () => {
    const t = file('autre.csv')
    expect(() => parseStatement(t)).toThrow(UnknownFormatError)
    const s = parseStatement(t, { manual: { headerRow: 1, mapping: { date: 1, label: 0, amount: 2 } }, force: 'autre' })
    expect(s.rows[0]).toMatchObject({ date: '2026-11-01', label: 'achat', amountCents: 1000 })
    const inv = parseStatement(t, { manual: { headerRow: 1, mapping: { date: 1, label: 0, amount: 2, invert: true } } })
    expect(inv.rows[0].amountCents).toBe(-1000)
  })
})

import { classify, historyIndex, labelKey, merchantName } from '../src/import/classify'
import { findDuplicates } from '../src/import/dedupe'
import type { Expense, MerchantRule } from '../src/data/types'

describe('classement', () => {
  it('nettoie les libellés bancaires', () => {
    expect(labelKey('CB CARREFOUR CITY 26/11')).toBe('CARREFOUR CITY')
    expect(labelKey('PAIEMENT CB 2611 PARIS LECLERC DRIVE CARTE 4X12')).toBe('PARIS LECLERC DRIVE')
    expect(labelKey('PRLV SEPA FREE MOBILE')).toBe('FREE MOBILE')
    expect(labelKey('FACTURE CARTE DU 261126 NETFLIX.COM CARTE X1234')).toBe('NETFLIX.COM')
    expect(merchantName('CARREFOUR CITY')).toBe('Carrefour City')
    expect(merchantName('SNCF INTERNET')).toBe('SNCF Internet')
  })
  const cats = new Set(['cat-courses', 'cat-restos', 'cat-transport', 'cat-transport-ponctuel', 'cat-transport-abonnement', 'cat-autre', 'cat-abonnements', 'cat-logement', 'cat-logement-internet', 'cat-loisirs'])
  const sync = { createdAt: '', updatedAt: '', deletedAt: null, deviceId: 'd' }
  it('règle apprise > historique > dictionnaire > Autre', () => {
    const rule: MerchantRule = { ...sync, id: 'rule-x', key: 'CARREFOUR CITY', merchant: 'Carrefour', categoryId: 'cat-loisirs', subcategoryId: null, kind: 'envie' }
    const hist = historyIndex([{ ...sync, id: 'e', merchant: 'Uber Eats', categoryId: 'cat-transport', subcategoryId: null, kind: 'besoin', date: '2026-11-01' } as Expense])
    const ctx = { rules: new Map([[rule.key, rule]]), history: hist, validCategories: cats }
    expect(classify('CB CARREFOUR CITY 26/11', ctx)).toMatchObject({ categoryId: 'cat-loisirs', kind: 'envie', source: 'appris' })
    expect(classify('Uber Eats', ctx)).toMatchObject({ categoryId: 'cat-transport', source: 'historique' })
    expect(classify('CB MONOPRIX 12/11', ctx)).toMatchObject({ categoryId: 'cat-courses', kind: 'besoin', source: 'dictionnaire', merchant: 'Monoprix' })
    expect(classify('Netflix', ctx)).toMatchObject({ categoryId: 'cat-abonnements', kind: 'envie' })
    expect(classify('CB TOTAL ACCESS 3/11', ctx)).toMatchObject({ categoryId: 'cat-transport', subcategoryId: 'cat-transport-ponctuel' })
    expect(classify('XYZ INCONNU', ctx)).toMatchObject({ categoryId: 'cat-autre', source: 'defaut' })
  })
})

describe('doublons', () => {
  const sync = { createdAt: '', updatedAt: '', deletedAt: null, deviceId: 'd' }
  const e = (id: string, date: string, amountCents: number, accountId = 'a') => ({ ...sync, id, date, amountCents, accountId }) as Expense
  it('même montant, même compte, ±3 jours ; une dépense n’absorbe qu’une ligne', () => {
    const existing = [e('x', '2026-11-25', 4250), e('y', '2026-11-25', 1999, 'autre'), e('z', '2026-11-10', 4250)]
    const r = findDuplicates(
      [{ date: '2026-11-27', amountCents: -4250 }, { date: '2026-11-27', amountCents: -4250 }, { date: '2026-11-26', amountCents: -1999 }, { date: '2026-11-27', amountCents: 4250 }],
      existing,
      'a',
    )
    expect(r.map((x) => x?.id ?? null)).toEqual(['x', null, null, null])
  })
})
