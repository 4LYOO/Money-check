/**
 * Contenu de la feuille de saisie (ouverte par le bouton « + » ou pour modifier une opération).
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { ExpenseForm } from './saisie/ExpenseForm'
import { IncomeForm } from './saisie/IncomeForm'

export type SaisieMode = 'expense' | 'income'
/** Opération à modifier ; null = nouvelle saisie. */
export type SaisieTarget = { type: SaisieMode; id: string } | null

export function Saisie({ mode, target, onDone }: { mode: SaisieMode; target: SaisieTarget; onDone: () => void }) {
  const record = useLiveQuery(
    async () => {
      if (!target) return null
      const r = target.type === 'expense' ? await db.expenses.get(target.id) : await db.incomes.get(target.id)
      return r ?? null
    },
    [target?.type, target?.id],
  )
  if (target) {
    if (record === undefined) return null
    if (record === null) return <p className="saisie-hint">Cette opération n'existe plus.</p>
    return target.type === 'expense' ? (
      <ExpenseForm key={target.id} editing={record as never} onDone={onDone} />
    ) : (
      <IncomeForm key={target.id} editing={record as never} onDone={onDone} />
    )
  }
  return mode === 'expense' ? <ExpenseForm key="new-expense" /> : <IncomeForm key="new-income" />
}
