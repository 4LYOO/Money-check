/**
 * Statistiques (cahier des charges, section 6.8) : filtre de période puis 10 graphiques.
 * Les graphiques sont interactifs (toucher pour lire une valeur) et chacun a sa vue tableau.
 */
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, ChartColumn } from 'lucide-react'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns, Donut, Heatmap, Lines, RankBars, SegmentedBar, type Slice } from '../components/charts/charts'
import { DateRow } from '../components/saisie/parts'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { colorValue } from '../data/colors'
import { db } from '../data/db'
import { useAccounts, useCategoryTree, useGoals, usePersons } from '../data/hooks'
import { categoryIcon } from '../data/icons'
import {
  byCategory,
  cumulative,
  fixedShare,
  heatmap,
  monthEndProjection,
  monthly,
  monthsOf,
  periodExpenses,
  periodFor,
  splitBy,
  topMerchants,
  type Period,
  type PeriodKind,
} from '../domain/stats'
import { addMonths } from '../domain/goals'
import { goalRhythm } from '../components/GoalCard'
import { addDays, fromIsoDate, todayIso } from '../lib/dates'
import { formatCents } from '../lib/format'

const PERIODES: { value: PeriodKind; label: string }[] = [
  { value: 'mois', label: 'Mois' },
  { value: 'trimestre', label: 'Trimestre' },
  { value: 'annee', label: 'Année' },
  { value: 'perso', label: 'Personnalisé' },
]
const VIZ = (n: number) => `var(--viz-${n})`
const shortMonth = (m: string) => new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(fromIsoDate(`${m}-15`)).replace('.', '')
const longMonth = (m: string) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(fromIsoDate(`${m}-15`))
const pct = (x: number) => `${Math.round(x * 100)} %`
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const WEEKDAYS_LONG = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

function periodLabel(kind: PeriodKind, p: Period) {
  if (kind === 'mois') return longMonth(p.start.slice(0, 7))
  if (kind === 'trimestre') return `${shortMonth(p.start.slice(0, 7))} – ${longMonth(p.end.slice(0, 7))}`
  if (kind === 'annee') return p.start.slice(0, 4)
  return ''
}

export function Stats() {
  const today = todayIso()
  const [kind, setKind] = useState<PeriodKind>('mois')
  const [offset, setOffset] = useState(0)
  const [custom, setCustom] = useState<Period>({ start: addDays(today, -89), end: today })
  const period: Period = kind === 'perso' ? custom : periodFor(kind, today, offset)

  const data = useLiveQuery(async () => {
    const [expenses, incomes, recurrings] = await Promise.all([db.expenses.toArray(), db.incomes.toArray(), db.recurrings.toArray()])
    return { expenses, incomes, recurrings }
  })
  const tree = useCategoryTree()
  const persons = usePersons()
  const accounts = useAccounts()
  const goals = useGoals()

  return (
    <>
      <PageHeader title="Stats" />
      {/* Filtre de période : une seule rangée, au-dessus de tous les graphiques */}
      <div className="chips" data-no-swipe role="radiogroup" aria-label="Période">
        {PERIODES.map((p) => (
          <button
            key={p.value}
            role="radio"
            aria-checked={p.value === kind}
            className={`chip ${p.value === kind ? 'is-active' : 'glass'}`}
            onClick={() => {
              setKind(p.value)
              setOffset(0)
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      {kind === 'perso' ? (
        <div className="list glass period-custom">
          <DateRow label="Du" value={custom.start} onChange={(v) => setCustom((c) => ({ start: v, end: v > c.end ? v : c.end }))} />
          <DateRow label="Au" value={custom.end} onChange={(v) => setCustom((c) => ({ start: v < c.start ? v : c.start, end: v }))} />
        </div>
      ) : (
        <div className="period-nav">
          <button className="icon-button" aria-label="Période précédente" onClick={() => setOffset((o) => o - 1)}>
            <ChevronLeft size={20} strokeWidth={2} />
          </button>
          <strong>{periodLabel(kind, period)}</strong>
          <button className="icon-button" aria-label="Période suivante" disabled={offset >= 0} onClick={() => setOffset((o) => o + 1)}>
            <ChevronRight size={20} strokeWidth={2} />
          </button>
        </div>
      )}

      {data && tree && persons && accounts && goals ? (
        <StatsBody key={`${period.start}-${period.end}`} period={period} today={today} data={data} tree={tree} persons={persons} accounts={accounts} goals={goals} />
      ) : null}
    </>
  )
}

type Data = { expenses: import('../data/types').Expense[]; incomes: import('../data/types').Income[]; recurrings: import('../data/types').Recurring[] }

function StatsBody(props: {
  period: Period
  today: string
  data: Data
  tree: NonNullable<ReturnType<typeof useCategoryTree>>
  persons: NonNullable<ReturnType<typeof usePersons>>
  accounts: NonNullable<ReturnType<typeof useAccounts>>
  goals: NonNullable<ReturnType<typeof useGoals>>
}) {
  const { period, today, data, tree } = props
  const list = useMemo(() => periodExpenses(data.expenses, period), [data.expenses, period])
  const months = useMemo(() => monthsOf(period, 6), [period])
  const perMonth = useMemo(() => {
    const all = monthly(data.expenses, data.incomes, months)
    // On retire les mois vides au début (avant le début de l'historique), en gardant au moins un mois
    const first = all.findIndex((m) => m.spent > 0 || m.income > 0)
    return first > 0 ? all.slice(first) : all
  }, [data.expenses, data.incomes, months])

  if (list.length === 0 && perMonth.every((m) => m.income === 0 && m.spent === 0)) {
    return (
      <EmptyState
        icon={ChartColumn}
        title="Pas encore de données"
        text="Les graphiques apparaîtront dès les premières dépenses et les premiers revenus saisis."
      />
    )
  }

  return (
    <>
      <CategoryDonut list={list} tree={tree} />
      <SpendIncome perMonth={perMonth} />
      <NeedsWants perMonth={perMonth} list={list} />
      <Cumulative expenses={data.expenses} period={period} today={today} />
      <Merchants list={list} />
      <SavingsRate perMonth={perMonth} />
      <FixedShare list={list} recurrings={data.recurrings} />
      <WeekdayHeat list={list} period={period} />
      <Projection expenses={data.expenses} today={today} goals={props.goals} />
      <WhoAndWhere list={list} persons={props.persons} accounts={props.accounts} />
    </>
  )
}

/* 1. Répartition par catégorie */
function CategoryDonut({ list, tree }: { list: Data['expenses']; tree: NonNullable<ReturnType<typeof useCategoryTree>> }) {
  const [sel, setSel] = useState<string | null>(null)
  const r = byCategory(list, 6)
  const name = (id: string) => tree.find((c) => c.id === id)?.name ?? 'Autre'
  const slices: Slice[] = r.parts.map((p) => ({
    id: p.id,
    label: name(p.id),
    value: p.v,
    color: colorValue(tree.find((c) => c.id === p.id)?.color ?? 'ardoise'),
  }))
  if (r.others > 0) slices.push({ id: '__autres', label: 'Autres', value: r.others, color: 'var(--viz-muted)' })
  const s = slices.find((x) => x.id === sel)
  const count = (id: string) => list.filter((e) => (id === '__autres' ? r.otherIds.includes(e.categoryId) : e.categoryId === id)).length
  return (
    <ChartCard
      title="Répartition par catégorie"
      subtitle="Hors épargne. Touchez une part pour le détail."
      table={{ head: ['Catégorie', 'Montant', 'Part'], rows: slices.map((x) => [x.label, formatCents(x.value), pct(x.value / (r.total || 1))]) }}
    >
      <Donut
        slices={slices}
        selected={sel}
        onSelect={setSel}
        center={
          s ? (
            <>
              <span>{s.label}</span>
              <strong className="num">{formatCents(s.value)}</strong>
              <span>
                {pct(s.value / r.total)} · {count(s.id)} dépense{count(s.id) > 1 ? 's' : ''}
              </span>
            </>
          ) : (
            <>
              <span>Total</span>
              <strong className="num">{formatCents(r.total)}</strong>
            </>
          )
        }
      />
      <div className="slice-list">
        {slices.map((x) => {
          const cat = tree.find((c) => c.id === x.id)
          const Icon = categoryIcon(cat?.icon ?? 'Ellipsis')
          return (
            <button key={x.id} className={`row row-button slice-row${sel === x.id ? ' is-selected' : ''}`} onClick={() => setSel(sel === x.id ? null : x.id)}>
              <span className="cat-tile" style={{ ['--cat' as string]: x.color }}>
                <Icon size={17} strokeWidth={1.8} />
              </span>
              <span className="row-label">{x.label}</span>
              <span className="row-value num">
                {formatCents(x.value)} <span className="row-sub-inline">{pct(x.value / (r.total || 1))}</span>
              </span>
            </button>
          )
        })}
      </div>
    </ChartCard>
  )
}

type PerMonth = ReturnType<typeof monthly>

/* 2. Dépenses et revenus mois par mois */
function SpendIncome({ perMonth }: { perMonth: PerMonth }) {
  const [sel, setSel] = useState<number | null>(null)
  const i = sel ?? perMonth.length - 1
  const m = perMonth[i]
  return (
    <ChartCard
      title="Dépenses et revenus"
      subtitle="Mois par mois, hors épargne"
      readout={
        <>
          <span className="readout-month">{longMonth(m.month)}</span>
          <span className="readout-item">
            <i className="readout-key" style={{ background: VIZ(1) }} />
            <strong>{formatCents(m.spent)}</strong> dépenses
          </span>
          <span className="readout-item">
            <i className="readout-key" style={{ background: VIZ(3) }} />
            <strong>{formatCents(m.income)}</strong> revenus
          </span>
        </>
      }
      legend={[
        { label: 'Dépenses', color: VIZ(1) },
        { label: 'Revenus', color: VIZ(3) },
      ]}
      table={{ head: ['Mois', 'Dépenses', 'Revenus'], rows: perMonth.map((x) => [longMonth(x.month), formatCents(x.spent), formatCents(x.income)]) }}
    >
      <Columns
        labels={perMonth.map((x) => shortMonth(x.month))}
        series={[
          { label: 'Dépenses', color: VIZ(1), values: perMonth.map((x) => x.spent) },
          { label: 'Revenus', color: VIZ(3), values: perMonth.map((x) => x.income) },
        ]}
        selected={sel}
        onSelect={setSel}
      />
    </ChartCard>
  )
}

/* 3. Besoins / envies et leur évolution */
function NeedsWants({ perMonth, list }: { perMonth: PerMonth; list: Data['expenses'] }) {
  const [sel, setSel] = useState<number | null>(null)
  const spend = list.filter((e) => !e.goalId && e.categoryId !== 'cat-epargne')
  const besoin = spend.filter((e) => e.kind === 'besoin').reduce((s, e) => s + e.amountCents, 0)
  const envie = spend.filter((e) => e.kind === 'envie').reduce((s, e) => s + e.amountCents, 0)
  const tot = besoin + envie || 1
  const m = sel !== null ? perMonth[sel] : null
  const mt = m ? m.besoin + m.envie || 1 : 1
  return (
    <ChartCard
      title="Besoins et envies"
      subtitle="Part sur la période, puis évolution par mois"
      readout={
        m ? (
          <>
            <span>{longMonth(m.month)}</span>
            <span className="readout-item">
              <i className="readout-key" style={{ background: VIZ(1) }} />
              <strong>{pct(m.besoin / mt)}</strong> besoins
            </span>
            <span className="readout-item">
              <i className="readout-key" style={{ background: VIZ(2) }} />
              <strong>{pct(m.envie / mt)}</strong> envies
            </span>
          </>
        ) : (
          <>
            <span className="readout-item">
              <i className="readout-key" style={{ background: VIZ(1) }} />
              <strong>{formatCents(besoin)}</strong> besoins
            </span>
            <span className="readout-item">
              <i className="readout-key" style={{ background: VIZ(2) }} />
              <strong>{formatCents(envie)}</strong> envies
            </span>
          </>
        )
      }
      legend={[
        { label: 'Besoins', color: VIZ(1) },
        { label: 'Envies', color: VIZ(2) },
      ]}
      table={{
        head: ['Mois', 'Besoins', 'Envies', 'Part envies'],
        rows: perMonth.map((x) => [longMonth(x.month), formatCents(x.besoin), formatCents(x.envie), x.besoin + x.envie ? pct(x.envie / (x.besoin + x.envie)) : '—']),
      }}
    >
      <SegmentedBar
        format={formatCents}
        parts={[
          { id: 'b', label: 'Besoins', value: besoin, color: VIZ(1) },
          { id: 'e', label: 'Envies', value: envie, color: VIZ(2) },
        ]}
      />
      <p className="chart-subtitle">Envies : {pct(envie / tot)} des dépenses de la période</p>
      <Columns
        labels={perMonth.map((x) => shortMonth(x.month))}
        series={[
          { label: 'Besoins', color: VIZ(1), values: perMonth.map((x) => x.besoin) },
          { label: 'Envies', color: VIZ(2), values: perMonth.map((x) => x.envie) },
        ]}
        selected={sel}
        onSelect={setSel}
        height={150}
      />
    </ChartCard>
  )
}

/* 4. Dépenses cumulées du mois vs mois précédent, au même jour */
function Cumulative({ expenses, period, today }: { expenses: Data['expenses']; period: Period; today: string }) {
  const month = period.end.slice(0, 7) < today.slice(0, 7) ? period.end.slice(0, 7) : today.slice(0, 7)
  const prev = addMonths(month, -1)
  const cur = cumulative(expenses, month, month === today.slice(0, 7) ? today : undefined)
  const before = cumulative(expenses, prev)
  const count = Math.max(cur.length, before.length)
  const lastDay = cur.reduce<number>((li, v, i) => (v !== null ? i : li), 0)
  const [sel, setSel] = useState<number | null>(null)
  const i = sel ?? lastDay
  const a = cur[i] ?? null
  const b = before[Math.min(i, before.length - 1)] ?? null
  const diff = a !== null && b !== null ? a - b : null
  return (
    <ChartCard
      title="Rythme du mois"
      subtitle={`Dépenses cumulées de ${longMonth(month)} comparées à ${longMonth(prev)}, au même jour`}
      readout={
        <>
          <span>Le {i + 1}</span>
          <span className="readout-item">
            <i className="readout-key" style={{ background: VIZ(1) }} />
            <strong>{a !== null ? formatCents(a) : '—'}</strong> ce mois
          </span>
          <span className="readout-item">
            <i className="readout-key" style={{ background: 'var(--viz-muted)' }} />
            {b !== null ? formatCents(b) : '—'} le mois d'avant
          </span>
          {diff !== null && (
            <span>
              {diff > 0 ? `${formatCents(diff)} de plus` : diff < 0 ? `${formatCents(-diff)} de moins` : 'Identique'}
            </span>
          )}
        </>
      }
      legend={[
        { label: longMonth(month), color: VIZ(1), shape: 'line' },
        { label: longMonth(prev), color: 'var(--viz-muted)', shape: 'line' },
      ]}
      table={{
        head: ['Jour', 'Ce mois', 'Mois précédent'],
        rows: Array.from({ length: count }, (_, d) => [String(d + 1), cur[d] != null ? formatCents(cur[d]!) : '—', before[d] != null ? formatCents(before[d]!) : '—']),
      }}
    >
      <Lines
        count={count}
        series={[
          { label: 'précédent', color: 'var(--viz-muted)', values: before, muted: true },
          { label: 'courant', color: VIZ(1), values: cur },
        ]}
        xLabel={(d) => String(d + 1)}
        selected={sel}
        onSelect={setSel}
      />
    </ChartCard>
  )
}

/* 5. Classement des commerçants */
function Merchants({ list }: { list: Data['expenses'] }) {
  const top = topMerchants(list, 8)
  return (
    <ChartCard
      title="Commerçants"
      subtitle={top.length ? 'Les plus gros montants de la période' : undefined}
      table={top.length ? { head: ['Commerçant', 'Montant', 'Achats'], rows: top.map((m) => [m.name, formatCents(m.v), m.n]) } : undefined}
    >
      {top.length ? (
        <RankBars color={VIZ(1)} format={formatCents} items={top.map((m) => ({ label: m.name, value: m.v, sub: `${m.n} achat${m.n > 1 ? 's' : ''}` }))} />
      ) : (
        <p className="chart-subtitle">Renseignez le commerçant dans les détails d'une dépense pour voir ce classement.</p>
      )}
    </ChartCard>
  )
}

/* 6. Taux d'épargne mensuel */
function SavingsRate({ perMonth }: { perMonth: PerMonth }) {
  const [sel, setSel] = useState<number | null>(null)
  const i = sel ?? perMonth.length - 1
  const m = perMonth[i]
  return (
    <ChartCard
      title="Taux d'épargne"
      subtitle="(Revenus − dépenses) ÷ revenus, chaque mois"
      readout={
        <>
          <span>{longMonth(m.month)}</span>
          <strong>{m.savingsRate === null ? '—' : pct(m.savingsRate)}</strong>
          <span>{m.savingsRate === null ? 'aucun revenu ce mois' : `${formatCents(m.income - m.spent)} mis de côté`}</span>
        </>
      }
      table={{ head: ['Mois', 'Taux', 'Épargné'], rows: perMonth.map((x) => [longMonth(x.month), x.savingsRate === null ? '—' : pct(x.savingsRate), formatCents(x.income - x.spent)]) }}
    >
      <Columns
        labels={perMonth.map((x) => shortMonth(x.month))}
        series={[{ label: 'Taux', color: VIZ(3), values: perMonth.map((x) => (x.savingsRate === null ? 0 : Math.round(x.savingsRate * 100))) }]}
        format={(v) => `${v} %`}
        selected={sel}
        onSelect={setSel}
        height={150}
      />
    </ChartCard>
  )
}

/* 7. Part des abonnements et charges fixes */
function FixedShare({ list, recurrings }: { list: Data['expenses']; recurrings: Data['recurrings'] }) {
  const f = fixedShare(list, recurrings)
  const t = f.total || 1
  return (
    <ChartCard
      title="Fixes et abonnements"
      subtitle="Leur part dans les dépenses de la période"
      readout={
        <>
          <strong>{pct((f.fixe + f.abonnement) / t)}</strong>
          <span>des dépenses sont des charges fixes ou des abonnements ({formatCents(f.fixe + f.abonnement)})</span>
        </>
      }
      legend={[
        { label: `Fixes ${formatCents(f.fixe)}`, color: VIZ(1) },
        { label: `Abonnements ${formatCents(f.abonnement)}`, color: VIZ(2) },
        { label: `Autres ${formatCents(f.autres)}`, color: 'var(--viz-muted)' },
      ]}
      table={{
        head: ['Type', 'Montant', 'Part'],
        rows: [
          ['Charges fixes', formatCents(f.fixe), pct(f.fixe / t)],
          ['Abonnements', formatCents(f.abonnement), pct(f.abonnement / t)],
          ['Autres dépenses', formatCents(f.autres), pct(f.autres / t)],
        ],
      }}
    >
      <SegmentedBar
        format={formatCents}
        parts={[
          { id: 'f', label: 'Fixes', value: f.fixe, color: VIZ(1) },
          { id: 'a', label: 'Abonnements', value: f.abonnement, color: VIZ(2) },
          { id: 'o', label: 'Autres', value: f.autres, color: 'var(--viz-muted)' },
        ]}
      />
    </ChartCard>
  )
}

/* 8. Dépenses par jour de la semaine */
function WeekdayHeat({ list, period }: { list: Data['expenses']; period: Period }) {
  const h = heatmap(list, period)
  const [sel, setSel] = useState<[number, number] | null>(null)
  const label = (key: string) =>
    h.byMonth ? shortMonth(key) : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(fromIsoDate(key)).replace('.', '')
  const best = h.totals.indexOf(Math.max(...h.totals))
  const cell = sel ? h.rows[sel[0]].cells[sel[1]] : null
  return (
    <ChartCard
      title="Jours de la semaine"
      subtitle={h.byMonth ? 'Dépenses par mois et par jour' : 'Dépenses par semaine (à partir du lundi) et par jour'}
      readout={
        sel ? (
          <>
            <span>
              {WEEKDAYS_LONG[sel[1]]} · {h.byMonth ? longMonth(h.rows[sel[0]].key) : `semaine du ${label(h.rows[sel[0]].key)}`}
            </span>
            <strong>{formatCents(cell ?? 0)}</strong>
          </>
        ) : h.max > 0 ? (
          <>
            <span>Jour le plus dépensier :</span>
            <strong>{WEEKDAYS_LONG[best]}</strong>
            <span>{formatCents(h.totals[best])}</span>
          </>
        ) : (
          <span>Aucune dépense sur la période.</span>
        )
      }
      table={{ head: ['Jour', 'Total'], rows: WEEKDAYS_LONG.map((d, i) => [d, formatCents(h.totals[i])]) }}
    >
      <Heatmap
        columns={WEEKDAYS}
        rows={h.rows.map((r) => ({ ...r, label: label(r.key) }))}
        max={h.max}
        selected={sel}
        onSelect={setSel}
      />
      <div className="heat-scale" aria-hidden="true">
        Moins
        {[1, 2, 3, 4, 5, 6].map((s) => (
          <i key={s} className={`heat-${s}`} />
        ))}
        Plus
      </div>
    </ChartCard>
  )
}

/* 9. Projection de fin de mois + date estimée des objectifs */
function Projection({ expenses, today, goals }: { expenses: Data['expenses']; today: string; goals: NonNullable<ReturnType<typeof useGoals>> }) {
  const p = monthEndProjection(expenses, today)
  return (
    <ChartCard title="Projections" subtitle={`Au rythme actuel, pour ${longMonth(today.slice(0, 7))}`}>
      <div className="stat-tiles">
        <div className="stat-tile">
          <span>Dépensé au {p.day}</span>
          <strong>{formatCents(p.spent)}</strong>
        </div>
        <div className="stat-tile">
          <span>Estimé au {p.days}</span>
          <strong>{formatCents(p.projected)}</strong>
        </div>
      </div>
      <p className="chart-subtitle">Dépenses courantes, hors charges récurrentes et épargne.</p>
      {goals.length > 0 && (
        <div className="list glass">
          {goals.map(({ goal, progress }) => (
            <div key={goal.id} className="row">
              <span className="row-label">
                {goal.name}
                <span className="row-sub">{goalRhythm(goal, progress)}</span>
              </span>
              <span className="row-value num">{pct(progress.ratio)}</span>
            </div>
          ))}
        </div>
      )}
    </ChartCard>
  )
}

/* 10. Répartition par personne et par compte */
function WhoAndWhere(props: {
  list: Data['expenses']
  persons: NonNullable<ReturnType<typeof usePersons>>
  accounts: NonNullable<ReturnType<typeof useAccounts>>
}) {
  const byPerson = splitBy(props.list, 'enteredBy')
  const byAccount = splitBy(props.list, 'accountId')
  const pParts: Slice[] = props.persons.map((p, i) => ({ id: p.id, label: p.name, value: byPerson.get(p.id) ?? 0, color: VIZ(i + 1) }))
  // Couleur fixe par compte (ordre des comptes), jamais selon le classement
  const aParts: Slice[] = props.accounts.map((a, i) => ({ id: a.id, label: a.name, value: byAccount.get(a.id) ?? 0, color: VIZ(Math.min(8, i + 1)) }))
  const pt = pParts.reduce((s, x) => s + x.value, 0) || 1
  const at = aParts.reduce((s, x) => s + x.value, 0) || 1
  return (
    <ChartCard
      title="Par personne et par compte"
      subtitle="Qui a saisi, et quel compte a payé (hors épargne)"
      table={{
        head: ['', 'Montant', 'Part'],
        rows: [...pParts.map((x) => [x.label, formatCents(x.value), pct(x.value / pt)]), ...aParts.map((x) => [x.label, formatCents(x.value), pct(x.value / at)])],
      }}
    >
      <p className="chart-subtitle">Par personne</p>
      <SegmentedBar parts={pParts} format={formatCents} />
      <ul className="chart-legend">
        {pParts.map((x) => (
          <li key={x.id}>
            <i className="legend-key legend-rect" style={{ background: x.color }} />
            {x.label} · {formatCents(x.value)}
          </li>
        ))}
      </ul>
      <p className="chart-subtitle">Par compte</p>
      <SegmentedBar parts={aParts} format={formatCents} />
      <ul className="chart-legend">
        {aParts.map((x) => (
          <li key={x.id}>
            <i className="legend-key legend-rect" style={{ background: x.color }} />
            {x.label} · {formatCents(x.value)}
          </li>
        ))}
      </ul>
    </ChartCard>
  )
}
