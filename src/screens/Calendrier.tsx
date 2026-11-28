/**
 * Calendrier : mois avec pastilles (prélèvements, revenus), détail du jour touché,
 * liste des 30 prochains jours, alertes « compte juste » et accès aux charges récurrentes.
 */
import { useMemo, useRef, useState } from 'react'
import { Banknote, ChevronLeft, ChevronRight, Repeat } from 'lucide-react'
import { AlertCard } from '../components/AlertCard'
import { ExpenseRow } from '../components/ExpenseRow'
import { Segmented } from '../components/ui/Segmented'
import { PageHeader } from '../components/ui/PageHeader'
import { colorValue } from '../data/colors'
import {
  useAccountAlerts,
  useAccounts,
  useCategoryTree,
  useExpensesBetween,
  useIncomes,
  useRecurrings,
} from '../data/hooks'
import { categoryIcon } from '../data/icons'
import { incomeSourceLabel } from '../data/incomes'
import type { Income } from '../data/types'
import { generatedExpenseId, monthlyEquivalent, plannedEvents, type PlannedEvent } from '../domain/schedule'
import { addDays, fromIsoDate, longDayLabel, relativeDayLabel, toIsoDate, todayIso } from '../lib/dates'
import { formatCents } from '../lib/format'

export interface CalendarActions {
  openExpense: (id: string) => void
  openIncome: (id: string) => void
  openCharge: (id: string) => void
  manageCharges: () => void
}

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const incomeName = (i: Income) => i.label ?? incomeSourceLabel(i.source)
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

export function Calendrier({ actions }: { actions: CalendarActions }) {
  const today = todayIso()
  const [view, setView] = useState<'mois' | 'avenir'>('mois')
  const [month, setMonth] = useState(() => today.slice(0, 7)) // "AAAA-MM"
  const [selected, setSelected] = useState(today)
  const recurrings = useRecurrings()
  const incomes = useIncomes()
  const accounts = useAccounts()
  const tree = useCategoryTree()
  const alerts = useAccountAlerts()

  const [y, m] = month.split('-').map(Number)
  const monthStart = `${month}-01`
  const monthEnd = toIsoDate(new Date(y, m, 0, 12))
  const expenses = useExpensesBetween(monthStart, monthEnd)
  const todayExpenses = useExpensesBetween(today, today)

  const events = useMemo(
    () => (recurrings && incomes ? plannedEvents(recurrings, incomes, monthStart, monthEnd, { income: incomeName }) : []),
    [recurrings, incomes, monthStart, monthEnd],
  )
  const upcoming = useMemo(
    () =>
      recurrings && incomes
        ? plannedEvents(recurrings, incomes, today, addDays(today, 30), { income: incomeName })
        : [],
    [recurrings, incomes, today],
  )

  if (!recurrings || !incomes || !accounts || !tree || !expenses) return <PageHeader title="Calendrier" />

  const shiftMonth = (delta: number) => {
    const d = new Date(y, m - 1 + delta, 1, 12)
    const next = toIsoDate(d).slice(0, 7)
    setMonth(next)
    setSelected(next === today.slice(0, 7) ? today : `${next}-01`)
  }

  const active = recurrings.filter((r) => r.status === 'actif')
  const monthlyTotal = active.reduce((s, r) => s + monthlyEquivalent(r), 0)

  return (
    <>
      <PageHeader eyebrow={monthFmt.format(fromIsoDate(today))} title="Calendrier" />

      {alerts?.map((a) => <AlertCard key={a.accountId} alert={a} />)}

      <Segmented
        label="Vue"
        value={view}
        onChange={setView}
        options={[
          { value: 'mois', label: 'Mois' },
          { value: 'avenir', label: '30 prochains jours' },
        ]}
      />

      {view === 'mois' ? (
        <>
          <MonthGrid
            month={month}
            today={today}
            selected={selected}
            events={events}
            onSelect={setSelected}
            onShift={shiftMonth}
          />
          <DayDetail
            day={selected}
            events={events.filter((e) => e.date === selected)}
            expenses={expenses.filter((e) => e.date === selected)}
            tree={tree}
            accounts={accounts}
            actions={actions}
          />
        </>
      ) : (
        <Upcoming
          events={upcoming}
          doneIds={new Set(todayExpenses?.map((x) => x.id))}
          tree={tree}
          accounts={accounts}
          actions={actions}
        />
      )}

      <button className="glass card manage-card row-button" onClick={actions.manageCharges}>
        <span className="row-icon" style={{ background: 'var(--accent-fill)' }}>
          <Repeat size={18} strokeWidth={2} />
        </span>
        <span className="row-label">
          Charges fixes et abonnements
          <span className="row-sub">
            {active.length
              ? `${active.length} active${active.length > 1 ? 's' : ''} · ${formatCents(monthlyTotal)} par mois`
              : 'Ajouter le loyer, les abonnements…'}
          </span>
        </span>
        <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
      </button>
    </>
  )
}

/** Grille du mois. Glisser horizontalement change de mois (et non d'onglet). */
function MonthGrid(props: {
  month: string
  today: string
  selected: string
  events: PlannedEvent[]
  onSelect: (d: string) => void
  onShift: (delta: number) => void
}) {
  const [y, m] = props.month.split('-').map(Number)
  const first = new Date(y, m - 1, 1, 12)
  const lead = (first.getDay() + 6) % 7 // lundi = 0
  const days = new Date(y, m, 0).getDate()
  const start = useRef<{ x: number; y: number } | null>(null)

  const marks = new Map<string, { charge: boolean; revenu: boolean }>()
  for (const e of props.events) {
    const mk = marks.get(e.date) ?? { charge: false, revenu: false }
    mk[e.type] = true
    marks.set(e.date, mk)
  }

  return (
    <div
      className="glass card month"
      data-no-swipe
      onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = start.current
        start.current = null
        if (!s) return
        const dx = e.clientX - s.x
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) props.onShift(dx < 0 ? 1 : -1)
      }}
    >
      <div className="month-head">
        <button className="icon-button" aria-label="Mois précédent" onClick={() => props.onShift(-1)}>
          <ChevronLeft size={20} strokeWidth={2} />
        </button>
        <strong>{monthFmt.format(first)}</strong>
        <button className="icon-button" aria-label="Mois suivant" onClick={() => props.onShift(1)}>
          <ChevronRight size={20} strokeWidth={2} />
        </button>
      </div>
      <div className="month-grid" role="grid">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="month-weekday" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const iso = `${props.month}-${String(i + 1).padStart(2, '0')}`
          const mk = marks.get(iso)
          return (
            <button
              key={iso}
              className={`month-day${iso === props.today ? ' is-today' : ''}${iso === props.selected ? ' is-selected' : ''}${iso < props.today ? ' is-past' : ''}`}
              aria-label={`${longDayLabel(iso)}${mk?.charge ? ', prélèvement' : ''}${mk?.revenu ? ', revenu' : ''}`}
              aria-pressed={iso === props.selected}
              onClick={() => props.onSelect(iso)}
            >
              <span className="num">{i + 1}</span>
              <span className="month-dots">
                {mk?.revenu && <i className="dot dot-revenu" />}
                {mk?.charge && <i className="dot dot-charge" />}
              </span>
            </button>
          )
        })}
      </div>
      <div className="month-legend">
        <span>
          <i className="dot dot-charge" /> Prélèvement
        </span>
        <span>
          <i className="dot dot-revenu" /> Revenu
        </span>
      </div>
    </div>
  )
}

type ListProps = {
  tree: ReturnType<typeof useCategoryTree> & object
  accounts: NonNullable<ReturnType<typeof useAccounts>>
  actions: CalendarActions
}

/** Ligne d'événement prévu (prélèvement ou revenu). */
function EventRow({ e, tree, accounts, actions, done }: ListProps & { e: PlannedEvent; done?: boolean }) {
  const cat = tree.find((c) => c.id === e.categoryId)
  const Icon = e.type === 'revenu' ? Banknote : categoryIcon(cat?.icon ?? 'Repeat')
  const color = e.type === 'revenu' ? 'var(--positive)' : colorValue(cat?.color ?? 'ardoise')
  const account = accounts.find((a) => a.id === e.accountId)?.name
  return (
    <button
      className="row row-button"
      onClick={() => (e.type === 'revenu' ? actions.openIncome(e.refId) : actions.openCharge(e.refId))}
    >
      <span className="cat-tile" style={{ ['--cat' as string]: color }}>
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="row-label">
        {e.name}
        <span className="row-sub">
          {[e.type === 'revenu' ? 'Revenu' : done ? 'Prélevé' : 'Prélèvement prévu', account].join(' · ')}
        </span>
      </span>
      <span className={`num event-amount ${e.type === 'revenu' ? 'is-income' : ''}`}>
        {e.type === 'revenu' ? '+' : '−'}
        {formatCents(e.amountCents)}
      </span>
    </button>
  )
}

function DayDetail(
  props: ListProps & {
    day: string
    events: PlannedEvent[]
    expenses: NonNullable<ReturnType<typeof useExpensesBetween>>
  },
) {
  const { day, events, expenses, ...rest } = props
  // Un prélèvement déjà généré apparaît comme « Prélevé » ; la dépense correspondante n'est pas répétée
  const generatedIds = new Set(events.filter((e) => e.type === 'charge').map((e) => generatedExpenseId(e.refId, day)))
  const others = expenses
    .filter((x) => !generatedIds.has(x.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const doneIds = new Set(expenses.map((x) => x.id))
  const empty = events.length === 0 && others.length === 0

  return (
    <section className="group">
      <h3 className="group-title">{relativeDayLabel(day) === "Aujourd'hui" ? "Aujourd'hui" : longDayLabel(day)}</h3>
      <div className="list glass">
        {events.map((e) => (
          <EventRow key={`${e.type}-${e.refId}`} e={e} done={doneIds.has(generatedExpenseId(e.refId, day))} {...rest} />
        ))}
        {others.map((x) => (
          <ExpenseRow
            key={x.id}
            expense={x}
            tree={rest.tree}
            accounts={rest.accounts}
            onClick={() => rest.actions.openExpense(x.id)}
          />
        ))}
        {empty && (
          <div className="row">
            <span className="row-label row-sub">Rien ce jour-là.</span>
          </div>
        )}
      </div>
    </section>
  )
}

function Upcoming(props: ListProps & { events: PlannedEvent[]; doneIds: Set<string> }) {
  const { events, doneIds, ...rest } = props
  if (events.length === 0) {
    return (
      <div className="glass card empty">
        <h2>Rien de prévu</h2>
        <p>Ajoutez vos charges fixes, abonnements et revenus récurrents pour les voir arriver ici.</p>
      </div>
    )
  }
  const days = [...new Set(events.map((e) => e.date))]
  const charges = events.filter((e) => e.type === 'charge').reduce((s, e) => s + e.amountCents, 0)
  const revenus = events.filter((e) => e.type === 'revenu').reduce((s, e) => s + e.amountCents, 0)
  return (
    <>
      <div className="upcoming-totals glass card">
        <div>
          <span>Prélèvements</span>
          <strong className="num">−{formatCents(charges)}</strong>
        </div>
        <div>
          <span>Revenus</span>
          <strong className="num is-income">+{formatCents(revenus)}</strong>
        </div>
      </div>
      {days.map((d) => (
        <section key={d} className="group">
          <h3 className="group-title">{relativeDayLabel(d).length > 8 ? longDayLabel(d) : relativeDayLabel(d)}</h3>
          <div className="list glass">
            {events
              .filter((e) => e.date === d)
              .map((e) => (
                <EventRow
                  key={`${e.type}-${e.refId}`}
                  e={e}
                  done={e.type === 'charge' && doneIds.has(generatedExpenseId(e.refId, e.date))}
                  {...rest}
                />
              ))}
          </div>
        </section>
      ))}
    </>
  )
}
