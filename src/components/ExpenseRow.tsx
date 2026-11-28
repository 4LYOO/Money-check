/** Ligne de dépense : icône de catégorie, commerçant ou catégorie, détails, montant. */
import { colorValue } from '../data/colors'
import type { CategoryNode } from '../data/hooks'
import { categoryIcon } from '../data/icons'
import type { Account, Expense } from '../data/types'
import { relativeDayLabel } from '../lib/dates'
import { formatCents } from '../lib/format'

interface Props {
  expense: Expense
  tree: CategoryNode[]
  accounts: Account[]
  onClick: () => void
}

export function ExpenseRow({ expense: e, tree, accounts, onClick }: Props) {
  const cat = tree.find((c) => c.id === e.categoryId)
  const sub = cat?.subs.find((s) => s.id === e.subcategoryId)
  const Icon = categoryIcon(sub?.icon ?? cat?.icon ?? 'Ellipsis')
  const title = e.merchant ?? sub?.name ?? cat?.name ?? 'Dépense'
  const details = [
    e.merchant ? (sub?.name ?? cat?.name) : sub ? cat?.name : null,
    relativeDayLabel(e.date),
    accounts.find((a) => a.id === e.accountId)?.name,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <button className="row row-button expense-row" onClick={onClick}>
      <span className="cat-tile" style={{ ['--cat' as string]: colorValue(cat?.color ?? 'ardoise') }}>
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="row-label">
        {title}
        <span className="row-sub">{details}</span>
      </span>
      <span className="expense-amount">
        <span className="num">−{formatCents(e.amountCents)}</span>
        <span className={`kind-tag kind-tag-${e.kind}`}>{e.kind === 'besoin' ? 'Besoin' : 'Envie'}</span>
      </span>
    </button>
  )
}
