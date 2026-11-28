/**
 * Formats d'export des banques (La Banque Postale, Revolut, CIC) et format générique.
 * Les colonnes sont reconnues par leur NOM (plusieurs variantes), pas par leur position :
 * les banques changent régulièrement leurs exports. Si rien n'est reconnu, l'utilisateur
 * choisit les colonnes lui-même.
 */
import { parseAmount, parseCsv, parseDate } from './csv'
import type { Bank } from '../data/types'

export type BankId = Bank | 'autre'

export const BANK_LABELS: Record<BankId, string> = {
  'banque-postale': 'La Banque Postale',
  revolut: 'Revolut',
  cic: 'CIC',
  autre: 'Autre banque',
}

export interface Mapping {
  date: number
  label: number
  /** Montant signé… */
  amount?: number
  /** …ou débit et crédit séparés. */
  debit?: number
  credit?: number
  fee?: number
  balance?: number
  state?: number
  /** Revolut : la devise (seules les lignes en EUR sont importées). */
  currency?: number
  /** Montant signé où les dépenses sont écrites en positif. */
  invert?: boolean
}

export interface BankRow {
  line: number
  date: string
  label: string
  /** Négatif = dépense, positif = crédit. */
  amountCents: number
  balanceCents: number | null
  /** Raison d'ignorer d'office (opération annulée, autre devise…). */
  skip: string | null
}

export interface ParsedStatement {
  bank: BankId
  headerRow: number
  headers: string[]
  mapping: Mapping
  rows: BankRow[]
  /** Solde le plus récent trouvé dans le fichier (en-tête ou colonne Solde). */
  balanceCents: number | null
  /** Lignes illisibles (date ou montant), pour information. */
  rejected: number
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Synonymes des noms de colonnes (sans accents ni majuscules). */
const COLS: Record<Exclude<keyof Mapping, 'invert'>, RegExp> = {
  date: /^(date( de l ?operation| operation| d ?operation| de debut| started date| completed date| de fin| comptable)?|started date|completed date|booking date|transaction date|date de comptabilisation)$/,
  label: /^(libelle( de l ?operation| operation| simplifie)?|description|intitule|operation|details?|reference|nature de l ?operation)$/,
  amount: /^(montant( euros?| eur| en euros| de l ?operation| operation)?|amount|montant\s*\(?euros?\)?)$/,
  debit: /^(debit( euros?| eur)?|debits?)$/,
  credit: /^(credit( euros?| eur)?|credits?)$/,
  fee: /^(fee|frais)$/,
  balance: /^(solde( euros?| eur| apres operation)?|balance)$/,
  state: /^(state|etat|statut)$/,
  currency: /^(currency|devise)$/,
}

/** Préférences quand plusieurs colonnes « date » existent (Revolut : date de fin = opération réalisée). */
const DATE_PRIORITY = [/completed date|date de fin/, /^date( de l ?operation| operation| d ?operation)?$/, /started date|date de debut/]

export function guessMapping(headers: string[]): Mapping | null {
  const f = headers.map(fold)
  const find = (k: keyof typeof COLS) => f.findIndex((h) => COLS[k].test(h))
  let date = -1
  for (const p of DATE_PRIORITY) {
    date = f.findIndex((h) => p.test(h) && COLS.date.test(h))
    if (date >= 0) break
  }
  if (date < 0) date = find('date')
  const label = find('label')
  const amount = find('amount')
  const debit = find('debit')
  const credit = find('credit')
  if (date < 0 || label < 0 || (amount < 0 && debit < 0 && credit < 0)) return null
  const opt = (i: number) => (i >= 0 ? i : undefined)
  return {
    date,
    label,
    amount: opt(amount),
    debit: amount >= 0 ? undefined : opt(debit),
    credit: amount >= 0 ? undefined : opt(credit),
    fee: opt(find('fee')),
    balance: opt(find('balance')),
    state: opt(find('state')),
    currency: opt(find('currency')),
  }
}

/** Reconnaît la banque d'après les colonnes et l'en-tête du fichier. */
export function detectBank(headers: string[], preamble: string[][]): BankId {
  const f = headers.map(fold)
  const has = (re: RegExp) => f.some((h) => re.test(h))
  if ((has(/^product$|^produit$/) && has(/started date|date de debut/)) || (has(/^type$/) && has(/completed date|date de fin/) && has(/^(fee|frais)$/)))
    return 'revolut'
  if (has(/date de valeur/) && has(/^debit/) && has(/^credit/)) return 'cic'
  const pre = preamble.map((r) => fold(r.join(' '))).join(' ')
  if (/numero compte|compte tenu en|solde euros|ccp|banque postale/.test(pre) || has(/montant euros/) || has(/montant francs/)) return 'banque-postale'
  return 'autre'
}

/** Cherche la ligne d'en-tête : la première dont les noms de colonnes sont reconnus. */
function findHeader(rows: string[][]) {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const m = guessMapping(rows[i])
    if (m) return { index: i, mapping: m }
  }
  return null
}

/** Solde indiqué dans l'en-tête (La Banque Postale : « Solde (EUROS) ;1234,56 »). */
function preambleBalance(preamble: string[][]): number | null {
  for (const r of preamble) {
    const k = fold(r[0] ?? '')
    if (/^solde/.test(k) && !/franc/.test(k)) {
      const v = r.slice(1).map(parseAmount).find((x) => x !== null)
      if (v !== undefined && v !== null) return v
    }
  }
  return null
}

export function readRows(rows: string[][], headerIndex: number, mapping: Mapping): { rows: BankRow[]; rejected: number } {
  const out: BankRow[] = []
  let rejected = 0
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const r = rows[i]
    const date = parseDate(r[mapping.date] ?? '')
    const label = (r[mapping.label] ?? '').replace(/\s+/g, ' ').trim()
    let amount: number | null = null
    if (mapping.amount !== undefined) {
      amount = parseAmount(r[mapping.amount] ?? '')
      if (amount !== null && mapping.invert) amount = -amount
    }
    else {
      const d = mapping.debit !== undefined ? parseAmount(r[mapping.debit] ?? '') : null
      const c = mapping.credit !== undefined ? parseAmount(r[mapping.credit] ?? '') : null
      if (d !== null && d !== 0) amount = -Math.abs(d)
      else if (c !== null && c !== 0) amount = Math.abs(c)
      else if (d === 0 || c === 0) amount = 0
    }
    if (!date || amount === null) {
      // ligne de total ou de pied de page : on l'ignore sans bruit si elle est presque vide
      if (r.filter(Boolean).length > 1) rejected++
      continue
    }
    const fee = mapping.fee !== undefined ? (parseAmount(r[mapping.fee] ?? '') ?? 0) : 0
    const state = mapping.state !== undefined ? fold(r[mapping.state] ?? '') : ''
    const currency = mapping.currency !== undefined ? (r[mapping.currency] ?? '').trim().toUpperCase() : ''
    let skip: string | null = null
    if (state && !/^(completed|termine|terminee|effectue|effectuee)$/.test(state)) skip = 'Opération non finalisée'
    else if (currency && currency !== 'EUR') skip = `Devise ${currency}`
    else if (amount === 0) skip = 'Montant nul'
    out.push({
      line: i + 1,
      date,
      label: label || '(sans libellé)',
      // les frais s'ajoutent à la dépense
      amountCents: amount - Math.abs(fee),
      balanceCents: mapping.balance !== undefined ? parseAmount(r[mapping.balance] ?? '') : null,
      skip,
    })
  }
  return { rows: out, rejected }
}

export class UnknownFormatError extends Error {
  rows: string[][]
  constructor(rows: string[][]) {
    super('Colonnes non reconnues')
    this.rows = rows
  }
}

/** Lit un relevé. `force` : banque choisie à la main ; `manual` : colonnes choisies à la main. */
export function parseStatement(text: string, opts: { force?: BankId; manual?: { headerRow: number; mapping: Mapping } } = {}): ParsedStatement {
  const rows = parseCsv(text)
  const header = opts.manual ? { index: opts.manual.headerRow, mapping: opts.manual.mapping } : findHeader(rows)
  if (!header) throw new UnknownFormatError(rows)
  const headers = rows[header.index] ?? []
  const preamble = rows.slice(0, header.index)
  const bank = opts.force ?? detectBank(headers, preamble)
  const { rows: data, rejected } = readRows(rows, header.index, header.mapping)
  // Solde le plus récent : celui de l'en-tête, sinon celui de la dernière opération par date
  let balance = preambleBalance(preamble)
  if (balance === null) {
    const withBal = data.filter((r) => r.balanceCents !== null && !r.skip)
    if (withBal.length) {
      // Les relevés sont triés dans un sens ou l'autre : on prend la date la plus récente,
      // et à date égale la ligne la plus proche de la fin du relevé dans son propre ordre
      const latest = withBal.reduce((a, b) => (b.date > a.date ? b : a))
      const sameDay = withBal.filter((r) => r.date === latest.date)
      const ascending = withBal[0].date <= withBal[withBal.length - 1].date
      balance = (ascending ? sameDay[sameDay.length - 1] : sameDay[0]).balanceCents
    }
  }
  return { bank, headerRow: header.index, headers, mapping: header.mapping, rows: data, balanceCents: balance, rejected }
}
