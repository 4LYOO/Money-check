/**
 * Accueil, de haut en bas (cahier des charges, section 6.3) :
 * 1. reste à vivre + budget par jour (toucher : détail du calcul)
 * 2. progression du mois
 * 3. alerte, uniquement si nécessaire
 * 4. 3 prochains prélèvements
 * 5. 3 catégories les plus entamées
 * 6. 5 dernières dépenses
 */
import { useMemo, useState } from 'react'
import { Archive, ChevronDown, Receipt } from 'lucide-react'
import { snoozeBackupReminder } from '../data/backup'
import { useAnimatedNumber } from '../lib/useAnimatedNumber'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { ExpenseRow } from '../components/ExpenseRow'
import { AlertCard } from '../components/AlertCard'
import { Gauge } from '../components/Gauge'
import { colorValue } from '../data/colors'
import {
  useAccountAlerts,
  useBackupReminder,
  useAccounts,
  useBudgets,
  useCategoryTree,
  useExpensesBetween,
  useIncomes,
  useMonthSummary,
  useRecentExpenses,
  useRecurrings,
} from '../data/hooks'
import { categoryIcon } from '../data/icons'
import type { MonthSummary } from '../domain/month'
import { generatedExpenseId, plannedEvents } from '../domain/schedule'
import { addDays, relativeDayLabel } from '../lib/dates'
import { dayLabel, formatCents } from '../lib/format'
import type { SaisieTarget } from './Saisie'
import type { CalendarActions } from './Calendrier'

interface Props {
  onOpen: (t: NonNullable<SaisieTarget>) => void
  actions: CalendarActions
  onBackup: () => void
}

export function Accueil({ onOpen, actions, onBackup }: Props) {
  const data = useMonthSummary()
  const recent = useRecentExpenses(5)
  const tree = useCategoryTree()
  const accounts = useAccounts()
  const alerts = useAccountAlerts()
  const budgets = useBudgets()
  const reminder = useBackupReminder()

  return (
    <>
      <PageHeader eyebrow={dayLabel(new Date())} title="Accueil" />

      {data ? <RemainingCard s={data.summary} /> : <div className="glass card hero-skeleton" />}
      {/* Sans revenu ni dépense, la progression n'a pas de sens : on la masque */}
      {data && (data.summary.incomesCents > 0 || data.summary.variableCents > 0) && <MonthProgress s={data.summary} />}

      {alerts?.map((a) => <AlertCard key={a.accountId} alert={a} />)}

      {data && tree && accounts && <NextCharges today={data.today} tree={tree} accounts={accounts} actions={actions} />}

      {data && tree && budgets && <TopCategories spent={data.spent} budgets={budgets} tree={tree} />}

      {reminder?.show && (
        <div className="glass card reminder-card" role="status">
          <span className="row-icon" style={{ background: '#22b3a0' }}>
            <Archive size={17} strokeWidth={2} />
          </span>
          <span className="row-label">
            Pensez à sauvegarder
            <span className="row-sub">
              {reminder.lastBackupAt
                ? `Dernière sauvegarde il y a ${Math.floor((Date.now() - new Date(reminder.lastBackupAt).getTime()) / 86400000)} jours`
                : 'Aucune sauvegarde pour l’instant'}
            </span>
          </span>
          <span className="reminder-actions">
            <button className="text-button is-secondary" onClick={() => void snoozeBackupReminder()}>
              Plus tard
            </button>
            <button className="text-button" onClick={onBackup}>
              Sauvegarder
            </button>
          </span>
        </div>
      )}

      {recent &&
        tree &&
        accounts &&
        (recent.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="Aucune dépense"
            text="Touchez « + » en bas à droite : montant, catégorie, Besoin ou Envie, c'est enregistré."
          />
        ) : (
          <section className="group">
            <h2 className="group-title">Dernières dépenses</h2>
            <div className="list glass">
              {recent.map((e) => (
                <ExpenseRow
                  key={e.id}
                  expense={e}
                  tree={tree}
                  accounts={accounts}
                  onClick={() => onOpen({ type: 'expense', id: e.id })}
                />
              ))}
            </div>
          </section>
        ))}
    </>
  )
}

/** 1. Carte principale. Un toucher déplie le détail du calcul. */
function RemainingCard({ s }: { s: MonthSummary }) {
  const [open, setOpen] = useState(false)
  const shown = useAnimatedNumber(s.remainingCents)
  const shownPerDay = useAnimatedNumber(Math.max(0, s.perDayCents))
  // Aucun revenu saisi : on invite à en ajouter plutôt que d'afficher un dépassement alarmant
  const noIncome = s.incomesCents === 0
  const negative = s.remainingCents < 0 && !noIncome
  const lines: [string, number, string?][] = [
    ['Revenus du mois', s.incomesCents, 'reçus et prévus'],
    ['Charges fixes', -s.fixedCents],
    ['Abonnements', -s.subscriptionsCents],
    ['Provisions', -s.provisionsCents, 'charges trimestrielles et annuelles lissées'],
    ['Épargne prévue', -s.savingsCents, 'objectifs'],
    ['Dépenses du mois', -s.variableCents, 'hors charges et épargne'],
  ]
  return (
    <button
      className={`glass card hero row-button${negative ? ' is-negative' : ''}`}
      aria-expanded={open}
      onClick={() => setOpen((o) => !o)}
    >
      <span className="hero-head">
        <span className="hero-label">Reste à vivre ce mois</span>
        <ChevronDown className="disclosure-chevron" size={18} strokeWidth={2} style={open ? { transform: 'rotate(180deg)' } : undefined} />
      </span>
      <span className="hero-amount num">{noIncome ? '— €' : formatCents(shown)}</span>
      {negative && <span className="hero-note">Le mois est dépassé de {formatCents(-s.remainingCents)}.</span>}
      {noIncome && (
        <span className="hero-hint">Ajoutez vos revenus (bouton « + », puis Revenu) pour calculer le reste à vivre.</span>
      )}
      <span className="hero-sub">
        <span>
          Budget par jour
          <span className="hero-days">
            {s.daysLeft} jour{s.daysLeft > 1 ? 's' : ''} restant{s.daysLeft > 1 ? 's' : ''}
          </span>
        </span>
        <strong className="num">{noIncome ? '— €' : negative ? formatCents(0) : formatCents(shownPerDay)}</strong>
      </span>
      {open && (
        <span className="calc" role="table" aria-label="Détail du calcul">
          {/* Les lignes à zéro sont masquées, sauf revenus et dépenses */}
          {lines.filter(([label, v]) => v !== 0 || label === 'Revenus du mois' || label === 'Dépenses du mois').map(([label, v, hint]) => (
            <span key={label} className="calc-row" role="row">
              <span role="cell">
                {label}
                {hint && <span className="calc-hint">{hint}</span>}
              </span>
              <span role="cell" className={`num${v > 0 ? ' is-income' : ''}`}>
                {v > 0 ? '+' : v < 0 ? '−' : ''}
                {formatCents(Math.abs(v))}
              </span>
            </span>
          ))}
          <span className="calc-row calc-total" role="row">
            <span role="cell">Reste à vivre</span>
            <span role="cell" className="num">{formatCents(s.remainingCents)}</span>
          </span>
          <span className="calc-row" role="row">
            <span role="cell">÷ {s.daysLeft} jours restants (aujourd'hui inclus)</span>
            <span role="cell" className="num">
              {formatCents(Math.max(0, s.perDayCents))} / jour
            </span>
          </span>
        </span>
      )}
    </button>
  )
}

/** 2. Dépensé par rapport au prévu, avec le jour actuel marqué. */
function MonthProgress({ s }: { s: MonthSummary }) {
  const planned = Math.max(0, s.plannedVariableCents)
  const ratio = planned > 0 ? s.variableCents / planned : s.variableCents > 0 ? 1 : 0
  const ahead = ratio > s.monthProgress + 0.05
  return (
    <div className="glass card progress-card">
      <div className="card-title">
        <span>Progression du mois</span>
        <span className="card-caption num">{Math.round(ratio * 100)} %</span>
      </div>
      <div className={`progress${ratio > 1 ? ' is-over' : ahead ? ' is-ahead' : ''}`} aria-hidden="true">
        <div className="progress-fill" style={{ transform: `scaleX(${Math.min(1, ratio)})` }} />
        <div className="progress-today" style={{ left: `${s.monthProgress * 100}%` }} />
      </div>
      <p className="card-caption progress-caption">
        <span>
          Dépensé <strong className="num">{formatCents(s.variableCents)}</strong> sur {formatCents(planned)} prévus
        </span>
        <span>{ahead ? 'En avance sur le mois' : 'Dans le rythme'}</span>
      </p>
    </div>
  )
}

/** 4. Les 3 prochains prélèvements (ceux du jour déjà passés sont exclus). */
function NextCharges(props: {
  today: string
  tree: NonNullable<ReturnType<typeof useCategoryTree>>
  accounts: NonNullable<ReturnType<typeof useAccounts>>
  actions: CalendarActions
}) {
  const recurrings = useRecurrings()
  const incomes = useIncomes()
  const todayExpenses = useExpensesBetween(props.today, props.today)
  const next = useMemo(() => {
    if (!recurrings || !incomes || !todayExpenses) return null
    const done = new Set(todayExpenses.map((e) => e.id))
    return plannedEvents(recurrings, [], props.today, addDays(props.today, 400), { income: () => '' })
      .filter((e) => !done.has(generatedExpenseId(e.refId, e.date)))
      .slice(0, 3)
  }, [recurrings, incomes, todayExpenses, props.today])
  if (!next || next.length === 0) return null
  return (
    <section className="group">
      <h2 className="group-title">Prochains prélèvements</h2>
      <div className="list glass">
        {next.map((e) => {
          const cat = props.tree.find((c) => c.id === e.categoryId)
          const sub = cat?.subs.find((x) => x.id === recurrings?.find((r) => r.id === e.refId)?.subcategoryId)
          const Icon = categoryIcon(sub?.icon ?? cat?.icon ?? 'Repeat')
          return (
            <button key={`${e.refId}-${e.date}`} className="row row-button" onClick={() => props.actions.openCharge(e.refId)}>
              <span className="cat-tile" style={{ ['--cat' as string]: colorValue(cat?.color ?? 'ardoise') }}>
                <Icon size={18} strokeWidth={1.8} />
              </span>
              <span className="row-label">
                {e.name}
                <span className="row-sub">
                  {relativeDayLabel(e.date)} · {props.accounts.find((a) => a.id === e.accountId)?.name}
                </span>
              </span>
              <span className="num event-amount">−{formatCents(e.amountCents)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** 5. Les 3 catégories les plus entamées (par rapport à leur budget). */
function TopCategories(props: {
  spent: Map<string, number>
  budgets: Map<string, number>
  tree: NonNullable<ReturnType<typeof useCategoryTree>>
}) {
  const top = props.tree
    .filter((c) => (props.budgets.get(c.id) ?? 0) > 0)
    .map((c) => ({ c, spent: props.spent.get(c.id) ?? 0, budget: props.budgets.get(c.id)! }))
    .filter((x) => x.spent > 0)
    .sort((a, b) => b.spent / b.budget - a.spent / a.budget)
    .slice(0, 3)
  if (top.length === 0) return null
  return (
    <section className="group">
      <h2 className="group-title">Catégories les plus entamées</h2>
      <div className="list glass">
        {top.map(({ c, spent, budget }) => (
          <Gauge key={c.id} category={c} spent={spent} budget={budget} />
        ))}
      </div>
    </section>
  )
}
