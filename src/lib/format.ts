/**
 * Formats français. Les montants sont toujours manipulés en centimes (entiers).
 */
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export function formatCents(cents: number) {
  return euro.format(cents / 100)
}

export function monthLabel(date = new Date()) {
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date)
}

export function dayLabel(date = new Date()) {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
}

/**
 * Convertit une saisie en euros ("12,5", "1 234,56", "12.50 €") en centimes entiers.
 * Renvoie null si la saisie n'est pas un montant valide. Aucun calcul à virgule flottante.
 */
export function parseEurosToCents(input: string): number | null {
  const s = input.replace(/[\s  €]/g, '').replace(',', '.')
  const m = /^(-?)(\d*)(?:\.(\d{0,2}))?$/.exec(s)
  if (!m || (m[2] === '' && !m[3])) return null
  const euros = m[2] === '' ? 0 : Number(m[2])
  const cents = Number((m[3] ?? '').padEnd(2, '0'))
  const total = euros * 100 + cents
  if (!Number.isSafeInteger(total)) return null
  return m[1] ? -total : total
}

/** Centimes vers texte modifiable, sans symbole : 1250 → "12,50". */
export function centsToInput(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return ''
  const sign = cents < 0 ? '-' : ''
  const a = Math.abs(cents)
  return `${sign}${Math.floor(a / 100)},${String(a % 100).padStart(2, '0')}`
}
