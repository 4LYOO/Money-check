/** Grille d'icônes des catégories visibles, puis rangée des sous-catégories si besoin. */
import { colorValue } from '../../data/colors'
import type { CategoryNode } from '../../data/hooks'
import { categoryIcon } from '../../data/icons'

interface Props {
  tree: CategoryNode[]
  categoryId: string | null
  subcategoryId: string | null
  onCategory: (id: string) => void
  onSubcategory: (id: string) => void
}

export function CategoryGrid({ tree, categoryId, subcategoryId, onCategory, onSubcategory }: Props) {
  // Les catégories masquées ne sont plus proposées, sauf celle de la saisie modifiée
  const visible = tree.filter((c) => !c.hidden || c.id === categoryId)
  const selected = visible.find((c) => c.id === categoryId)
  const subs = selected?.subs.filter((s) => !s.hidden || s.id === subcategoryId) ?? []

  return (
    <>
      <div className="cat-grid" role="radiogroup" aria-label="Catégorie">
        {visible.map((c) => {
          const Icon = categoryIcon(c.icon)
          return (
            <button
              key={c.id}
              role="radio"
              aria-checked={c.id === categoryId}
              className="cat-choice"
              style={{ ['--cat' as string]: colorValue(c.color) }}
              onClick={() => onCategory(c.id)}
            >
              <span className="cat-choice-icon">
                <Icon size={22} strokeWidth={1.7} />
              </span>
              <span className="cat-choice-label">{c.name}</span>
            </button>
          )
        })}
      </div>
      {subs.length > 0 && selected && (
        <div className="sub-chips" role="radiogroup" aria-label={`Sous-catégorie de ${selected.name}`}>
          {subs.map((s) => {
            const Icon = categoryIcon(s.icon)
            return (
              <button
                key={s.id}
                role="radio"
                aria-checked={s.id === subcategoryId}
                className="sub-chip"
                style={{ ['--cat' as string]: colorValue(selected.color) }}
                onClick={() => onSubcategory(s.id)}
              >
                <Icon size={16} strokeWidth={1.8} />
                {s.name}
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}
