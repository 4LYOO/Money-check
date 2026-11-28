/**
 * Import CSV : préparation de l'écran de validation, puis enregistrement.
 * - nouvelle ligne → dépense « import » ;
 * - doublon probable → FUSION avec la dépense existante (pas de double) ;
 * - ignorée → rien.
 * Les choix validés sont appris (règle par libellé), et synchronisés.
 */
import { db } from './db'
import { stamp, updateRecord, upsertRecord, nowIso } from './records'
import type { Account, Bank, Expense, Id, MerchantRule, NeedOrWant } from './types'
import type { BankId, ParsedStatement } from '../import/banks'
import { classify, historyIndex, type Suggestion } from '../import/classify'
import { findDuplicates } from '../import/dedupe'

export type LineStatus = 'nouvelle' | 'doublon' | 'ignoree'

export interface ImportLine {
  n: number
  date: string
  label: string
  amountCents: number
  suggestion: Suggestion
  categoryId: Id
  subcategoryId: Id | null
  kind: NeedOrWant
  merchant: string
  status: LineStatus
  /** Raison d'ignorer (crédit, devise…). */
  reason: string | null
  duplicate: Pick<Expense, 'id' | 'date' | 'amountCents' | 'merchant' | 'source'> | null
}

export async function buildPreview(statement: ParsedStatement, accountId: Id): Promise<ImportLine[]> {
  const [rules, expenses, categories] = await Promise.all([db.merchantRules.toArray(), db.expenses.toArray(), db.categories.toArray()])
  const ctx = {
    rules: new Map(rules.filter((r) => r.deletedAt === null).map((r) => [r.key, r])),
    history: historyIndex(expenses),
    validCategories: new Set(categories.filter((c) => c.deletedAt === null && c.parentId === null && !c.hidden).map((c) => c.id)),
  }
  // Les sous-catégories valides servent aussi à vérifier les suggestions
  const validSubs = new Set(categories.filter((c) => c.deletedAt === null && c.parentId !== null).map((c) => c.id))
  const dups = findDuplicates(statement.rows, expenses, accountId)
  return statement.rows.map((r, i) => {
    const s = classify(r.label, ctx)
    const dup = dups[i]
    const reason = r.skip ?? (r.amountCents > 0 ? 'Crédit (revenu ou remboursement)' : null)
    return {
      n: i,
      date: r.date,
      label: r.label,
      amountCents: r.amountCents,
      suggestion: s,
      categoryId: s.categoryId,
      subcategoryId: s.subcategoryId && validSubs.has(s.subcategoryId) ? s.subcategoryId : null,
      kind: s.kind,
      merchant: s.merchant,
      status: reason ? 'ignoree' : dup ? 'doublon' : 'nouvelle',
      reason,
      duplicate: dup ? { id: dup.id, date: dup.date, amountCents: dup.amountCents, merchant: dup.merchant, source: dup.source } : null,
    }
  })
}

export const ruleId = (key: string) => `rule-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export interface ImportResult {
  created: number
  merged: number
  ignored: number
  learned: number
  balanceUpdated: boolean
}

export async function applyImport(input: {
  lines: ImportLine[]
  account: Account
  bank: BankId
  balanceCents: number | null
}): Promise<ImportResult> {
  const { lines, account } = input
  const importBank: Bank | null = input.bank === 'autre' ? null : input.bank
  const result: ImportResult = { created: 0, merged: 0, ignored: 0, learned: 0, balanceUpdated: false }
  const toCreate: Expense[] = []
  for (const l of lines) {
    if (l.status === 'ignoree' || l.amountCents >= 0) {
      result.ignored++
      continue
    }
    if (l.status === 'doublon' && l.duplicate) {
      // Fusion : la dépense existante est conservée et marquée comme retrouvée dans le relevé
      const cur = await db.expenses.get(l.duplicate.id)
      if (cur && cur.deletedAt === null) {
        await updateRecord<Expense>(db.expenses, cur.id, {
          importBank: importBank ?? cur.importBank,
          merchant: cur.merchant ?? l.merchant,
          note: cur.note ?? l.label,
        })
        result.merged++
        continue
      }
    }
    toCreate.push(
      await stamp<Expense>({
        amountCents: -l.amountCents,
        categoryId: l.categoryId,
        subcategoryId: l.subcategoryId,
        kind: l.kind,
        date: l.date,
        accountId: account.id,
        // Importée : attribuée au titulaire du compte
        enteredBy: account.ownerId,
        merchant: l.merchant.trim() || null,
        note: l.label,
        source: 'import',
        importBank,
        recurringId: null,
        goalId: null,
      }),
    )
  }
  if (toCreate.length) await db.expenses.bulkAdd(toCreate)
  result.created = toCreate.length

  // Apprentissage : une règle par libellé importé (les lignes fusionnées gardent la dépense existante)
  const seen = new Set<string>()
  for (const l of lines) {
    if (l.status !== 'nouvelle' || l.amountCents >= 0 || seen.has(l.suggestion.key)) continue
    seen.add(l.suggestion.key)
    const changed =
      l.suggestion.source !== 'appris' ||
      l.categoryId !== l.suggestion.categoryId ||
      l.kind !== l.suggestion.kind ||
      l.merchant !== l.suggestion.merchant ||
      l.subcategoryId !== l.suggestion.subcategoryId
    if (!changed) continue
    await upsertRecord<MerchantRule>(db.merchantRules, ruleId(l.suggestion.key), {
      key: l.suggestion.key,
      merchant: l.merchant.trim() || l.suggestion.merchant,
      categoryId: l.categoryId,
      subcategoryId: l.subcategoryId,
      kind: l.kind,
    })
    result.learned++
  }

  if (input.balanceCents !== null) {
    await updateRecord<Account>(db.accounts, account.id, { balanceCents: input.balanceCents, balanceUpdatedAt: nowIso() })
    result.balanceUpdated = true
  }
  return result
}
