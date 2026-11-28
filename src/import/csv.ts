/**
 * Lecture bas niveau des fichiers CSV bancaires : encodage, séparateur, guillemets,
 * montants « à la française », dates.
 */

/** Décode en UTF-8 si possible, sinon en Windows-1252 (Latin-1 étendu, fréquent dans les banques). */
export function decodeBytes(bytes: Uint8Array): string {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes)
  }
  return text.replace(/^﻿/, '')
}

/** Détecte le séparateur le plus probable sur les premières lignes non vides. */
export function detectSeparator(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 30)
  const score = (sep: string) => {
    const counts = lines.map((l) => splitLine(l, sep).length - 1)
    // séparateur présent souvent, et nombre de colonnes stable
    const max = Math.max(...counts)
    return counts.filter((c) => c === max && c > 0).length * 10 + max
  }
  return [';', ',', '\t'].sort((a, b) => score(b) - score(a))[0]
}

/** Découpe une ligne CSV (guillemets doubles, "" échappé). */
export function splitLine(line: string, sep: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((c) => c.trim())
}

/** Toutes les lignes du fichier (les retours à la ligne entre guillemets sont gérés). */
export function parseCsv(text: string, sep = detectSeparator(text)): string[][] {
  const rows: string[][] = []
  let buf = ''
  for (const line of text.split(/\r?\n/)) {
    buf = buf ? `${buf}\n${line}` : line
    // ligne incomplète si nombre impair de guillemets
    if ((buf.match(/"/g)?.length ?? 0) % 2 === 1) continue
    rows.push(splitLine(buf, sep))
    buf = ''
  }
  return rows.filter((r) => r.some((c) => c !== ''))
}

/**
 * Montant texte → centimes (entiers). Gère "1 234,56", "-1234.56", "1.234,56", "+42,00 €",
 * "(12,00)", "12,5". Renvoie null si ce n'est pas un montant.
 */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[\s  €]|EUR/gi, '')
  if (!s) return null
  let neg = false
  if (/^\(.*\)$/.test(s)) {
    neg = true
    s = s.slice(1, -1)
  }
  if (s.startsWith('-')) {
    neg = !neg
    s = s.slice(1)
  } else if (s.startsWith('+')) s = s.slice(1)
  if (s.endsWith('-')) {
    neg = !neg
    s = s.slice(0, -1)
  }
  if (!/^[\d.,']+$/.test(s)) return null
  s = s.replace(/'/g, '')
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  const decPos = Math.max(lastComma, lastDot)
  let intPart = s
  let decPart = ''
  // Le dernier séparateur est décimal s'il est suivi de 1 ou 2 chiffres
  if (decPos >= 0 && s.length - decPos - 1 <= 2 && s.length - decPos - 1 >= 1) {
    intPart = s.slice(0, decPos)
    decPart = s.slice(decPos + 1)
  }
  intPart = intPart.replace(/[.,]/g, '')
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(decPart) || (intPart === '' && decPart === '')) return null
  const cents = Number(intPart || '0') * 100 + Number(decPart.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) return null
  return neg ? -cents : cents
}

/** Date texte → AAAA-MM-JJ. Formats : JJ/MM/AAAA, JJ/MM/AA, JJ-MM-AAAA, JJ.MM.AAAA, AAAA-MM-JJ[ hh:mm[:ss]]. */
export function parseDate(raw: string): string | null {
  const s = raw.trim()
  let y: number, m: number, d: number
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?)?$/.exec(s)
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])]
  else {
    r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/.exec(s)
    if (!r) return null
    ;[d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])]
    if (y < 100) y += 2000
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  const dt = new Date(y, m - 1, d, 12)
  if (dt.getMonth() !== m - 1) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
