/**
 * Dates « calendaires » au format ISO (AAAA-MM-JJ), toujours en heure locale du téléphone
 * (jamais en UTC : une dépense saisie à 0 h 30 doit rester sur le bon jour).
 */

export function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const todayIso = () => toIsoDate(new Date())

/** "2026-11-28" → Date à midi local (évite les décalages d'heure d'été). */
export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(iso: string, days: number) {
  const d = fromIsoDate(iso)
  d.setDate(d.getDate() + days)
  return toIsoDate(d)
}

const shortFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const longFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

/** "Aujourd'hui", "Hier", ou "12 nov." */
export function relativeDayLabel(iso: string, today = todayIso()) {
  if (iso === today) return "Aujourd'hui"
  if (iso === addDays(today, -1)) return 'Hier'
  if (iso === addDays(today, 1)) return 'Demain'
  return shortFmt.format(fromIsoDate(iso))
}

export const longDayLabel = (iso: string) => longFmt.format(fromIsoDate(iso))
