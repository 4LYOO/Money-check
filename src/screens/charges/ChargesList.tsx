/** Liste des charges récurrentes : fixes puis abonnements, avec totaux mensuel et annuel. */
import { ChevronRight, Pause, Plus } from 'lucide-react'
import { colorValue } from '../../data/colors'
import { useAccounts, useCategoryTree, useRecurrings } from '../../data/hooks'
import { categoryIcon } from '../../data/icons'
import type { Recurring } from '../../data/types'
import { FREQUENCY_MONTHS, monthlyEquivalent } from '../../domain/schedule'
import { formatCents } from '../../lib/format'
import type { ChargesRoute } from './routes'

const FREQ_SHORT = { mensuelle: 'par mois', trimestrielle: 'par trimestre', annuelle: 'par an' } as const

export function ChargesList({ navigate }: { navigate: (r: ChargesRoute) => void }) {
  const recurrings = useRecurrings()
  const tree = useCategoryTree()
  const accounts = useAccounts()
  if (!recurrings || !tree || !accounts) return null

  const section = (type: Recurring['type'], title: string) => {
    const list = recurrings.filter((r) => r.type === type)
    const active = list.filter((r) => r.status === 'actif')
    const monthly = active.reduce((s, r) => s + monthlyEquivalent(r), 0)
    const yearly = active.reduce((s, r) => s + r.amountCents * (12 / FREQUENCY_MONTHS[r.frequency]), 0)
    return (
      <section className="group">
        <h3 className="group-title">{title}</h3>
        <div className="list glass">
          {list.map((r) => {
            const cat = tree.find((c) => c.id === r.categoryId)
            const Icon = categoryIcon(cat?.subs.find((s) => s.id === r.subcategoryId)?.icon ?? cat?.icon ?? 'Repeat')
            const day = r.dayOfMonth === 1 ? '1er' : r.dayOfMonth
            const when =
              r.frequency === 'mensuelle'
                ? `Le ${day} de chaque mois`
                : r.frequency === 'trimestrielle'
                  ? `Le ${day}, tous les 3 mois`
                  : `Le ${new Date(r.startDate + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, chaque année`
            return (
              <button
                key={r.id}
                className={`row row-button cat-row${r.status === 'pause' ? ' is-hidden' : ''}`}
                onClick={() => navigate({ name: 'edit', id: r.id })}
              >
                <span className="cat-tile" style={{ ['--cat' as string]: colorValue(cat?.color ?? 'ardoise') }}>
                  <Icon size={18} strokeWidth={1.8} />
                </span>
                <span className="row-label">
                  {r.name}
                  <span className="row-sub">
                    {r.status === 'pause' ? 'En pause' : when} · {accounts.find((a) => a.id === r.accountId)?.name}
                  </span>
                </span>
                <span className="expense-amount">
                  <span className="num">{formatCents(r.amountCents)}</span>
                  <span className="row-sub">{FREQ_SHORT[r.frequency]}</span>
                </span>
                {r.status === 'pause' ? (
                  <Pause size={16} className="row-chevron" />
                ) : (
                  <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
                )}
              </button>
            )
          })}
          {list.length === 0 && (
            <div className="row">
              <span className="row-label row-sub">Aucun pour l'instant.</span>
            </div>
          )}
        </div>
        {active.length > 0 && (
          <p className="group-footer">
            <strong className="num">{formatCents(monthly)}</strong> par mois en moyenne ·{' '}
            <strong className="num">{formatCents(yearly)}</strong> par an
          </p>
        )}
      </section>
    )
  }

  return (
    <>
      <button className="btn btn-primary btn-block" onClick={() => navigate({ name: 'edit', id: null })}>
        <Plus size={20} strokeWidth={2} /> Ajouter une charge
      </button>
      {section('fixe', 'Charges fixes')}
      {section('abonnement', 'Abonnements')}
      <p className="group-footer">
        À la date de prélèvement, la dépense est ajoutée automatiquement. Une charge trimestrielle ou annuelle est
        lissée par mois dans le reste à vivre.
      </p>
    </>
  )
}
