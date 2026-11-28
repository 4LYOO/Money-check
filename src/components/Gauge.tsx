/** Jauge de budget d'une catégorie : dépensé / budget, couleur normal → attention (80 %) → dépassé. */
import { colorValue } from '../data/colors'
import { categoryIcon } from '../data/icons'
import type { Category, Cents } from '../data/types'
import { gaugeLevel } from '../domain/month'
import { formatCents } from '../lib/format'

interface Props {
  category: Category
  spent: Cents
  budget: Cents
  onClick?: () => void
}

export function Gauge({ category, spent, budget, onClick }: Props) {
  const Icon = categoryIcon(category.icon)
  const level = gaugeLevel(spent, budget)
  const ratio = budget > 0 ? spent / budget : 0
  const left = budget - spent
  return (
    <button className={`gauge row-button gauge-${level}`} onClick={onClick} disabled={!onClick}>
      <span className="cat-tile" style={{ ['--cat' as string]: colorValue(category.color) }}>
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="gauge-body">
        <span className="gauge-top">
          <span className="gauge-name">{category.name}</span>
          <span className="gauge-values num">
            {formatCents(spent)} <span>/ {formatCents(budget)}</span>
          </span>
        </span>
        <span className="gauge-track" role="meter" aria-valuemin={0} aria-valuemax={budget} aria-valuenow={spent} aria-label={category.name}>
          <span className="gauge-fill" style={{ transform: `scaleX(${Math.min(1, ratio)})` }} />
        </span>
        <span className="gauge-foot">
          {left >= 0 ? `Reste ${formatCents(left)}` : `Dépassé de ${formatCents(-left)}`}
          <span className="num">{Math.round(ratio * 100)} %</span>
        </span>
      </span>
    </button>
  )
}
