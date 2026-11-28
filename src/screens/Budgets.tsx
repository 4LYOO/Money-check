/**
 * Budgets (cahier des charges, section 6.6) :
 * - une jauge par catégorie (dépensé / budget du mois), normal → attention à 80 % → dépassé ;
 * - les catégories sans budget, avec leur dépensé ;
 * - Fixes & abonnements : liste, total mensuel, coût annuel ;
 * - toucher une catégorie : ses dépenses du mois (feuille).
 */
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Repeat, Wallet } from 'lucide-react'
import { Gauge } from '../components/Gauge'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { colorValue } from '../data/colors'
import { useAccounts, useBudgets, useCategoryTree, useExpensesBetween, useRecurrings } from '../data/hooks'
import { categoryIcon } from '../data/icons'
import { spentByCategory } from '../domain/month'
import { FREQUENCY_MONTHS, monthlyEquivalent } from '../domain/schedule'
import { fromIsoDate, toIsoDate, todayIso } from '../lib/dates'
import { formatCents } from '../lib/format'
import type { CalendarActions } from './Calendrier'

export interface BudgetActions extends CalendarActions {
  openCategory: (categoryId: string, month: string) => void
}

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const FREQ = { mensuelle: '/ mois', trimestrielle: '/ trimestre', annuelle: '/ an' } as const

export function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number)
  return { start: `${month}-01`, end: toIsoDate(new Date(y, m, 0, 12)) }
}

export function Budgets({ actions }: { actions: BudgetActions }) {
  const current = todayIso().slice(0, 7)
  const [month, setMonth] = useState(current)
  const { start, end } = monthRange(month)
  const tree = useCategoryTree()
  const budgets = useBudgets()
  const expenses = useExpensesBetween(start, end)
  const recurrings = useRecurrings()
  const accounts = useAccounts()

  if (!tree || !budgets || !expenses || !recurrings || !accounts) return <PageHeader title="Budgets" />

  const shift = (d: number) => {
    const [y, m] = month.split('-').map(Number)
    setMonth(toIsoDate(new Date(y, m - 1 + d, 1, 12)).slice(0, 7))
  }
  const spent = spentByCategory(expenses, start, end)
  const withBudget = tree.filter((c) => (budgets.get(c.id) ?? 0) > 0 && (!c.hidden || spent.has(c.id)))
  // Sans budget : celles qui ont des dépenses d'abord (tri stable : l'ordre des catégories est gardé)
  const without = tree
    .filter((c) => !(budgets.get(c.id) ?? 0) && (!c.hidden || spent.has(c.id)))
    .sort((a, b) => (spent.get(b.id) ?? 0) - (spent.get(a.id) ?? 0))
  const totalBudget = withBudget.reduce((s, c) => s + budgets.get(c.id)!, 0)
  const totalSpentBudgeted = withBudget.reduce((s, c) => s + (spent.get(c.id) ?? 0), 0)
  const totalSpent = [...spent.values()].reduce((s, v) => s + v, 0)
  const ratio = totalBudget ? totalSpentBudgeted / totalBudget : 0

  return (
    <>
      <PageHeader title="Budgets" />

      <div className="month-switch" data-no-swipe>
        <button className="icon-button" aria-label="Mois précédent" onClick={() => shift(-1)}>
          <ChevronLeft size={20} strokeWidth={2} />
        </button>
        <strong>{monthFmt.format(fromIsoDate(`${month}-15`))}</strong>
        <button className="icon-button" aria-label="Mois suivant" disabled={month >= current} onClick={() => shift(1)}>
          <ChevronRight size={20} strokeWidth={2} />
        </button>
      </div>

      <div className="glass card budget-total">
        <div>
          <span className="card-caption">Dépensé ce mois</span>
          <strong className="num">{formatCents(totalSpent)}</strong>
        </div>
        {totalBudget > 0 && (
          <div>
            <span className="card-caption">Catégories budgétées</span>
            <strong className={`num${ratio > 1 ? ' is-danger' : ratio >= 0.8 ? ' is-warning' : ''}`}>
              {Math.round(ratio * 100)} %
            </strong>
            <span className="card-caption num">
              {formatCents(totalSpentBudgeted)} / {formatCents(totalBudget)}
            </span>
          </div>
        )}
      </div>

      {withBudget.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Aucun budget"
          text="Touchez une catégorie ci-dessous pour lui donner un budget mensuel : sa jauge apparaîtra ici."
        />
      ) : (
        <section className="group">
          <h2 className="group-title">Par catégorie</h2>
          <div className="list glass">
            {withBudget.map((c) => (
              <Gauge
                key={c.id}
                category={c}
                spent={spent.get(c.id) ?? 0}
                budget={budgets.get(c.id)!}
                onClick={() => actions.openCategory(c.id, month)}
              />
            ))}
          </div>
        </section>
      )}

      {without.length > 0 && (
        <section className="group">
          <h2 className="group-title">Sans budget</h2>
          <div className="list glass">
            {without.map((c) => {
              const Icon = categoryIcon(c.icon)
              const v = spent.get(c.id) ?? 0
              return (
                <button key={c.id} className="row row-button" onClick={() => actions.openCategory(c.id, month)}>
                  <span className="cat-tile" style={{ ['--cat' as string]: colorValue(c.color) }}>
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <span className="row-label">{c.name}</span>
                  <span className={`row-value num${v ? '' : ' is-muted'}`}>{formatCents(v)}</span>
                  <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
                </button>
              )
            })}
          </div>
        </section>
      )}

      <FixedAndSubscriptions recurrings={recurrings} tree={tree} accounts={accounts} actions={actions} />
    </>
  )
}

function FixedAndSubscriptions(props: {
  recurrings: NonNullable<ReturnType<typeof useRecurrings>>
  tree: NonNullable<ReturnType<typeof useCategoryTree>>
  accounts: NonNullable<ReturnType<typeof useAccounts>>
  actions: CalendarActions
}) {
  const active = props.recurrings.filter((r) => r.status === 'actif')
  const yearly = (type: 'fixe' | 'abonnement') =>
    active.filter((r) => r.type === type).reduce((s, r) => s + r.amountCents * (12 / FREQUENCY_MONTHS[r.frequency]), 0)
  const monthly = active.reduce((s, r) => s + monthlyEquivalent(r), 0)
  const subsYearly = yearly('abonnement')
  const fixedYearly = yearly('fixe')

  return (
    <section className="group">
      <h2 className="group-title">Fixes & abonnements</h2>
      {props.recurrings.length === 0 ? (
        <button className="glass card manage-card row-button" onClick={props.actions.manageCharges}>
          <span className="row-icon" style={{ background: 'var(--accent-fill)' }}>
            <Repeat size={18} strokeWidth={2} />
          </span>
          <span className="row-label">
            Ajouter le loyer, les abonnements…
            <span className="row-sub">Ils seront ajoutés automatiquement chaque mois.</span>
          </span>
          <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
        </button>
      ) : (
        <>
          <div className="glass card fixed-totals">
            <div>
              <span className="card-caption">Par mois</span>
              <strong className="num">{formatCents(monthly)}</strong>
            </div>
            <div>
              <span className="card-caption">Abonnements / an</span>
              <strong className="num">{formatCents(subsYearly)}</strong>
            </div>
            <div>
              <span className="card-caption">Fixes / an</span>
              <strong className="num">{formatCents(fixedYearly)}</strong>
            </div>
          </div>
          <div className="list glass">
            {props.recurrings.map((r) => {
              const cat = props.tree.find((c) => c.id === r.categoryId)
              const Icon = categoryIcon(cat?.subs.find((s) => s.id === r.subcategoryId)?.icon ?? cat?.icon ?? 'Repeat')
              return (
                <button
                  key={r.id}
                  className={`row row-button cat-row${r.status === 'pause' ? ' is-hidden' : ''}`}
                  onClick={() => props.actions.openCharge(r.id)}
                >
                  <span className="cat-tile" style={{ ['--cat' as string]: colorValue(cat?.color ?? 'ardoise') }}>
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <span className="row-label">
                    {r.name}
                    <span className="row-sub">
                      {r.type === 'abonnement' ? 'Abonnement' : 'Fixe'}
                      {r.status === 'pause' ? ' · en pause' : ''} ·{' '}
                      {props.accounts.find((a) => a.id === r.accountId)?.name}
                    </span>
                  </span>
                  <span className="row-value num">
                    {formatCents(r.amountCents)} <span className="row-sub-inline">{FREQ[r.frequency]}</span>
                  </span>
                </button>
              )
            })}
            <button className="row row-button" onClick={props.actions.manageCharges}>
              <span className="row-label" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                Gérer les charges
              </span>
              <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
