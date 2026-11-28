/** Liste des revenus : récurrents d'abord, puis ponctuels. Toucher pour modifier. */
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Repeat, Banknote } from 'lucide-react'
import { Group, NavRow } from '../../components/ui/Form'
import { db } from '../../data/db'
import { useAccounts, useIncomes } from '../../data/hooks'
import { incomeSourceLabel } from '../../data/incomes'
import { relativeDayLabel } from '../../lib/dates'
import { formatCents } from '../../lib/format'
import { IncomeForm } from '../saisie/IncomeForm'
import type { Navigate } from './routes'

export function Revenus({ navigate }: { navigate: Navigate }) {
  const incomes = useIncomes()
  const accounts = useAccounts()
  if (!incomes || !accounts) return null
  const account = (id: string) => accounts.find((a) => a.id === id)?.name ?? ''
  const recurring = incomes.filter((i) => i.recurring)
  const oneOff = incomes.filter((i) => !i.recurring)
  const monthly = recurring.reduce((s, i) => s + i.amountCents, 0)

  const row = (i: (typeof incomes)[number]) => (
    <NavRow
      key={i.id}
      icon={i.recurring ? Repeat : Banknote}
      iconColor="var(--positive)"
      label={i.label ?? incomeSourceLabel(i.source)}
      sub={[
        i.recurring ? `Le ${i.dayOfMonth === 1 ? '1er' : i.dayOfMonth} de chaque mois` : relativeDayLabel(i.date),
        account(i.accountId),
      ].join(' · ')}
      value={<span className="num">+{formatCents(i.amountCents)}</span>}
      onClick={() => navigate({ name: 'revenu', id: i.id })}
    />
  )

  return (
    <>
      <Group
        title="Chaque mois"
        footer={recurring.length ? `Total : ${formatCents(monthly)} par mois.` : 'Salaires, aides… versés chaque mois.'}
      >
        {recurring.map(row)}
        <button className="row row-button" onClick={() => navigate({ name: 'revenu', id: null })}>
          <span className="row-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Plus size={18} strokeWidth={2} />
          </span>
          <span className="row-label" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            Ajouter un revenu
          </span>
        </button>
      </Group>
      {oneOff.length > 0 && <Group title="Ponctuels">{oneOff.map(row)}</Group>}
    </>
  )
}

export function RevenuEdit({ id, done }: { id: string; done: () => void }) {
  const income = useLiveQuery(async () => (await db.incomes.get(id)) ?? null, [id])
  if (income === undefined) return null
  if (income === null) return <p className="saisie-hint">Ce revenu n'existe plus.</p>
  return <IncomeForm editing={income} onDone={done} />
}
