import { describe, expect, it } from 'vitest'
import { centsToKeypad, displayKeypad, keypadToCents, pressKey, type Key } from '../src/lib/keypad'
import { addDays, relativeDayLabel, toIsoDate } from '../src/lib/dates'

const type = (keys: Key[]) => keys.reduce(pressKey, '')

describe('pavé numérique', () => {
  it('saisit un montant simple', () => {
    expect(type(['1', '2', ',', '5'])).toBe('12,5')
    expect(keypadToCents('12,5')).toBe(1250)
    expect(keypadToCents('12,05')).toBe(1205)
    expect(keypadToCents('')).toBe(0)
  })
  it('limite à 2 décimales et une seule virgule', () => {
    expect(type(['1', ',', '2', '3', '4'])).toBe('1,23')
    expect(type(['1', ',', ',', '2'])).toBe('1,2')
  })
  it('gère le zéro et la virgule en premier', () => {
    expect(type([',', '5'])).toBe('0,5')
    expect(type(['0', '0', '7'])).toBe('7')
    expect(type(['0', ',', '0', '9'])).toBe('0,09')
  })
  it('efface', () => {
    expect(type(['1', '2', 'del'])).toBe('1')
    expect(type(['1', '2', 'clear'])).toBe('')
  })
  it('limite la taille', () => {
    expect(type(['9', '9', '9', '9', '9', '9', '9'])).toBe('999999')
  })
  it('convertit dans les deux sens', () => {
    for (const c of [1, 10, 99, 100, 1250, 1205, 123456]) expect(keypadToCents(centsToKeypad(c))).toBe(c)
    expect(centsToKeypad(1200)).toBe('12')
    expect(centsToKeypad(1250)).toBe('12,5')
  })
  it('affiche avec séparateur de milliers', () => {
    expect(displayKeypad('1234,5')).toBe('1 234,5')
    expect(displayKeypad('')).toBe('0')
  })
})

describe('dates locales', () => {
  it('formate en AAAA-MM-JJ local', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
  })
  it('ajoute des jours en traversant les mois', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('libellés relatifs', () => {
    expect(relativeDayLabel('2026-11-28', '2026-11-28')).toBe("Aujourd'hui")
    expect(relativeDayLabel('2026-11-27', '2026-11-28')).toBe('Hier')
  })
})
