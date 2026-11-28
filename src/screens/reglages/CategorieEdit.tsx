/**
 * Création ou modification d'une catégorie : nom, budget, couleur, icône, masquage,
 * et gestion des sous-catégories (pour une catégorie existante).
 */
import { useEffect, useState } from 'react'
import { Eye, Plus, Trash2 } from 'lucide-react'
import { Group, MoneyRow, TextRow, ToggleRow } from '../../components/ui/Form'
import { createCategory, deleteCategory, setBudget, updateCategory } from '../../data/categories'
import { CATEGORY_COLORS, colorValue } from '../../data/colors'
import { useBudgets, useCategory, useCategoryTree } from '../../data/hooks'
import { CATEGORY_ICONS } from '../../data/icons'
import type { Category } from '../../data/types'

function SubRow({ sub }: { sub: Category }) {
  const [name, setName] = useState(sub.name)
  useEffect(() => setName(sub.name), [sub.name])
  return (
    <div className="row">
      <input
        className="row-input row-input-title"
        style={{ fontWeight: 400 }}
        value={name}
        maxLength={40}
        aria-label="Nom de la sous-catégorie"
        onChange={(e) => setName(e.target.value)}
        onBlur={() => (name.trim() ? name.trim() !== sub.name && updateCategory(sub.id, { name }) : setName(sub.name))}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <button
        className="icon-button"
        style={{ background: 'transparent', color: 'var(--danger)' }}
        aria-label={`Supprimer ${sub.name}`}
        onClick={() => confirm(`Supprimer la sous-catégorie « ${sub.name} » ?`) && deleteCategory(sub.id)}
      >
        <Trash2 size={18} strokeWidth={1.8} />
      </button>
    </div>
  )
}

export function CategorieEdit({ id, done }: { id: string | null; done: () => void }) {
  const category = useCategory(id ?? undefined)
  const tree = useCategoryTree()
  const budgets = useBudgets()
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('Ellipsis')
  const [color, setColor] = useState('bleu')
  const [hidden, setHidden] = useState(false)
  const [budget, setBudgetValue] = useState<number | null>(null)
  const [budgetOk, setBudgetOk] = useState(true)
  const [newSub, setNewSub] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (loaded || !budgets || (id && !category)) return
    if (category) {
      setName(category.name)
      setIcon(category.icon)
      setColor(category.color)
      setHidden(category.hidden)
      setBudgetValue(budgets.get(category.id) ?? null)
    }
    setLoaded(true)
  }, [category, budgets, id, loaded])

  if (!loaded) return null
  const subs = tree?.find((c) => c.id === id)?.subs ?? []
  const valid = name.trim() !== '' && budgetOk
  const accent = colorValue(color)

  const save = async () => {
    if (!valid) return
    let catId = id
    if (category) await updateCategory(category.id, { name, icon, color, hidden })
    else catId = (await createCategory({ name, icon, color, parentId: null })).id
    await setBudget(catId!, budget)
    done()
  }

  const addSub = async () => {
    if (!id || !newSub.trim()) return
    await createCategory({ name: newSub, icon, color, parentId: id })
    setNewSub('')
  }

  return (
    <>
      <Group>
        <TextRow label="Nom" value={name} onChange={setName} placeholder="Ex. Animaux" autoFocus={!id} />
        <MoneyRow
          label="Budget mensuel"
          cents={budget}
          placeholder="Aucun"
          onChange={(c, ok) => {
            setBudgetValue(c)
            setBudgetOk(ok)
          }}
        />
      </Group>

      <section className="group">
        <h3 className="group-title">Couleur</h3>
        <div className="list glass">
          <div className="picker-grid" role="radiogroup" aria-label="Couleur">
            {Object.entries(CATEGORY_COLORS).map(([key, c]) => (
              <button key={key} role="radio" aria-checked={key === color} aria-label={c.label} onClick={() => setColor(key)}>
                <span className="swatch" style={{ ['--sw' as string]: c.value }} />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="group">
        <h3 className="group-title">Icône</h3>
        <div className="list glass">
          <div className="picker-grid" role="radiogroup" aria-label="Icône" style={{ ['--cat' as string]: accent }}>
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button key={key} role="radio" aria-checked={key === icon} aria-label={key} onClick={() => setIcon(key)}>
                <Icon size={22} strokeWidth={1.7} />
              </button>
            ))}
          </div>
        </div>
      </section>

      {category && (
        <Group
          title="Sous-catégories"
          footer="Facultatives. Si la catégorie en a, on choisit la sous-catégorie à la saisie."
        >
          {subs.map((s) => (
            <SubRow key={s.id} sub={s} />
          ))}
          <div className="row">
            <input
              className="row-input row-input-title"
              style={{ fontWeight: 400 }}
              value={newSub}
              maxLength={40}
              placeholder="Nouvelle sous-catégorie"
              onChange={(e) => setNewSub(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addSub()}
            />
            <button className="text-button" disabled={!newSub.trim()} onClick={addSub}>
              <Plus size={18} strokeWidth={2} /> Ajouter
            </button>
          </div>
        </Group>
      )}

      {category && (
        <Group footer="Masquée, la catégorie n'est plus proposée à la saisie. Rien n'est supprimé.">
          <ToggleRow
            label="Masquer la catégorie"
            checked={hidden}
            onChange={setHidden}
            icon={
              <span className="row-icon" style={{ background: '#7a869c' }}>
                <Eye size={18} strokeWidth={2} />
              </span>
            }
          />
        </Group>
      )}

      <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
        {category ? 'Enregistrer' : 'Ajouter la catégorie'}
      </button>
    </>
  )
}
