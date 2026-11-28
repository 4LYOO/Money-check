/** Liste des catégories avec leur budget ; mode « Ordonner » pour les déplacer. */
import { useState } from 'react'
import { ChevronDown, ChevronRight, ChevronUp, EyeOff, Plus } from 'lucide-react'
import { money } from '../../components/ui/Form'
import { moveCategory } from '../../data/categories'
import { colorValue } from '../../data/colors'
import { useBudgets, useCategoryTree } from '../../data/hooks'
import { categoryIcon } from '../../data/icons'
import { formatCents } from '../../lib/format'
import type { Navigate } from './routes'

export function Categories({ navigate }: { navigate: Navigate }) {
  const tree = useCategoryTree()
  const budgets = useBudgets()
  const [ordering, setOrdering] = useState(false)
  if (!tree || !budgets) return null
  const total = tree.reduce((s, c) => s + (c.hidden ? 0 : (budgets.get(c.id) ?? 0)), 0)

  return (
    <>
      <section className="group">
        <div className="group-head">
          <h3 className="group-title">{tree.length} catégories</h3>
          <button className="text-button" onClick={() => setOrdering((o) => !o)}>
            {ordering ? 'Terminé' : 'Ordonner'}
          </button>
        </div>
        <div className="list glass">
          {tree.map((c, i) => {
            const Icon = categoryIcon(c.icon)
            const budget = budgets.get(c.id)
            const tile = (
              <span className="cat-tile" style={{ ['--cat' as string]: colorValue(c.color) }}>
                <Icon size={18} strokeWidth={1.8} />
              </span>
            )
            const label = (
              <span className="row-label">
                {c.name}
                {c.subs.length > 0 && <span className="row-sub">{c.subs.map((s) => s.name).join(' · ')}</span>}
              </span>
            )
            if (ordering) {
              return (
                <div key={c.id} className={`row cat-row${c.hidden ? ' is-hidden' : ''}`}>
                  {tile}
                  {label}
                  <div className="order-buttons">
                    <button disabled={i === 0} aria-label={`Monter ${c.name}`} onClick={() => moveCategory(c.id, -1)}>
                      <ChevronUp size={20} strokeWidth={2} />
                    </button>
                    <button
                      disabled={i === tree.length - 1}
                      aria-label={`Descendre ${c.name}`}
                      onClick={() => moveCategory(c.id, 1)}
                    >
                      <ChevronDown size={20} strokeWidth={2} />
                    </button>
                  </div>
                </div>
              )
            }
            return (
              <button
                key={c.id}
                className={`row row-button cat-row${c.hidden ? ' is-hidden' : ''}`}
                onClick={() => navigate({ name: 'categorie', id: c.id })}
              >
                {tile}
                {label}
                {c.hidden ? (
                  <EyeOff size={17} strokeWidth={1.8} className="row-chevron" aria-label="Masquée" />
                ) : (
                  <span className="row-value num">{budget !== undefined ? money(budget) : ''}</span>
                )}
                <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
              </button>
            )
          })}
          {!ordering && (
            <button className="row row-button" onClick={() => navigate({ name: 'categorie', id: null })}>
              <span className="cat-tile" style={{ ['--cat' as string]: 'var(--accent)' }}>
                <Plus size={18} strokeWidth={2} />
              </span>
              <span className="row-label" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                Ajouter une catégorie
              </span>
            </button>
          )}
        </div>
        <p className="group-footer">
          Budgets prévus : <strong className="num">{formatCents(total)}</strong> par mois. Une catégorie masquée
          n'apparaît plus à la saisie, mais ses dépenses passées restent dans les statistiques.
        </p>
      </section>
    </>
  )
}
