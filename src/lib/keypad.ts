/**
 * Logique du pavé numérique : le montant est gardé sous forme de texte ("12,5")
 * pendant la frappe, puis converti en centimes entiers.
 */

export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'del' | 'clear'

const MAX_INT_DIGITS = 6 // jusqu'à 999 999 €

export function pressKey(text: string, key: Key): string {
  if (key === 'clear') return ''
  if (key === 'del') return text.slice(0, -1)
  const [int, dec] = text.split(',')
  if (key === ',') {
    if (text.includes(',')) return text
    return (text === '' ? '0' : text) + ','
  }
  if (dec !== undefined) {
    if (dec.length >= 2) return text
    return text + key
  }
  if (int === '0') return key // pas de zéro en tête
  if (int.length >= MAX_INT_DIGITS) return text
  return text + key
}

/** Texte du pavé → centimes. "" → 0. */
export function keypadToCents(text: string): number {
  if (!text) return 0
  const [int, dec = ''] = text.split(',')
  return Number(int || '0') * 100 + Number(dec.padEnd(2, '0'))
}

/** Centimes → texte du pavé (pour modifier une saisie). 1250 → "12,5", 1200 → "12". */
export function centsToKeypad(cents: number): string {
  if (!cents) return ''
  const int = Math.floor(cents / 100)
  const dec = cents % 100
  if (dec === 0) return String(int)
  return `${int},${String(dec).padStart(2, '0').replace(/0$/, '')}`
}

/** Affichage pendant la frappe : "1234,5" → "1 234,5" (espaces fines). */
export function displayKeypad(text: string): string {
  const [int, dec] = (text || '0').split(',')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return dec === undefined ? grouped : `${grouped},${dec}`
}
