import { describe, expect, it } from 'vitest'
import { centsToInput, parseEurosToCents } from '../src/lib/format'

describe('parseEurosToCents', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['12.05', 1205],
    ['1 234,56 €', 123456],
    [',99', 99],
    ['0', 0],
    ['-3,10', -310],
    ['0,1', 10],
  ])('« %s » → %i centimes', (input, cents) => {
    expect(parseEurosToCents(input)).toBe(cents)
  })

  it.each(['', 'abc', '12,345', '1,2,3', ','])('refuse « %s »', (input) => {
    expect(parseEurosToCents(input)).toBeNull()
  })

  it('évite les erreurs de virgule flottante', () => {
    expect(parseEurosToCents('0,29')).toBe(29)
    expect(parseEurosToCents('1,15')).toBe(115)
  })
})

describe('centsToInput', () => {
  it('formate pour un champ modifiable', () => {
    expect(centsToInput(1250)).toBe('12,50')
    expect(centsToInput(5)).toBe('0,05')
    expect(centsToInput(-310)).toBe('-3,10')
    expect(centsToInput(null)).toBe('')
  })
})
