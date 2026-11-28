/**
 * Détail d'une catégorie pour un mois : jauge, budget modifiable sur place,
 * répartition par sous-catégorie, liste des dépenses (toucher pour modifier).
 */
import { useEffect, useState } from 'react'
import { Receipt } from 'lucide-react'
import { ExpenseRow } from '../../components/ExpenseRow'
import { Gauge } from '../../components/Gauge'
import { Group, MoneyRow } from '../../components/ui/Form'
import { setBudget } from '../../data/categories'
import { colorValue } from '../../data/colors'
import { useAccounts, useBudgets, useCategoryTree, useExpensesBetween } from '../../data/hooks'
import { formatCents } from '../../lib/format'
import { monthRange } from '../Budgets'

export function CategoryDetail(props: { categoryId: string; month: string; openExpense: (id: string) => void }) {
  const { start, end } = monthRange(props.month)
  const tree = useCategoryTree()
  const budgets = useBudgets()
  const accounts = useAccounts()
  const expenses = useExpensesBetween(start, end)
  const [draft, setDraft] = useState<number | null>(null)
  const [draftOk, setDraftOk] = useState(true)
  const [ready, setReady] = useState(false)

  const current = budgets?.get(props.categoryId) ?? null
  useEffect(() => {
    if (!ready && budgets) {
      setDraft(budgets.get(props.categoryId) ?? null)
      setReady(true)
    }
  }, [budgets, props.categoryId, ready])

  const cat = tree?.find((c) => c.id === props.categoryId)
  if (!tree || !budgets || !accounts || !expenses || !ready) return null
  if (!cat) return <p className="saisie-hint">Cette catégorie n'existe plus.</p>

  const list = expenses
    .filter((e) => e.categoryId === cat.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const spent = list.reduce((s, e) => s + e.amountCents, 0)
  const bySub = cat.subs
    .map((s) => ({ s, v: list.filter((e) => e.subcategoryId === s.id).reduce((t, e) => t + e.amountCents, 0) }))
    .filter((x) => x.v > 0)
  const changed = draft !== current

  return (
    <>
      {current ? (
        <div className="list glass">
          <Gauge category={cat} spent={spent} budget={current} />
        </div>
      ) : (
        <div className="glass card budget-total">
          <div>
            <span className="card-caption">Dépensé</span>
            <strong className="num">{formatCents(spent)}</strong>
          </div>
        </div>
      )}

      <Group footer="Budget prévu chaque mois pour cette catégorie. Laisser vide pour ne pas en avoir.">
        <MoneyRow
          label="Budget mensuel"
          cents={draft}
          placeholder="Aucun"
          onChange={(c, ok) => {
            setDraft(c)
            setDraftOk(ok)
          }}
        />
      </Group>
      {changed && (
        <button
          className="btn btn-primary btn-block"
          disabled={!draftOk}
          onClick={() => void setBudget(cat.id, draft && draft > 0 ? draft : null)}
        >
          Enregistrer le budget
        </button>
      )}

      {bySub.length > 0 && (
        <div className="sub-split">
          {bySub.map(({ s, v }) => (
            <span key={s.id} className="sub-chip" style={{ ['--cat' as string]: colorValue(cat.color) }}>
              {s.name} <strong className="num">{formatCents(v)}</strong>
            </span>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <div className="glass card empty">
          <div className="empty-icon">
            <Receipt size={26} strokeWidth={1.6} />
          </div>
          <h2>Aucune dépense ce mois</h2>
        </div>
      ) : (
        <section className="group">
          <h3 className="group-title">
            {list.length} dépense{list.length > 1 ? 's' : ''}
          </h3>
          <div className="list glass">
            {list.map((e) => (
              <ExpenseRow key={e.id} expense={e} tree={tree} accounts={accounts} onClick={() => props.openExpense(e.id)} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
