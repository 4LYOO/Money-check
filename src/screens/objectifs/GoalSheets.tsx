/** Pages de la feuille Objectif : détail (historique), modification, versement. */
import { useCallback, useEffect, useState } from 'react'
import { Pencil, PiggyBank, Trash2 } from 'lucide-react'
import { goalRhythm } from '../../components/GoalCard'
import { Keypad } from '../../components/saisie/Keypad'
import { AccountChips, AmountDisplay, DateRow } from '../../components/saisie/parts'
import { Group, MoneyRow, NavRow, TextRow, ToggleRow } from '../../components/ui/Form'
import { contribute, createGoal, deleteGoal, updateGoal } from '../../data/goals'
import { useAccounts, useDefaultAccountId, useGoals } from '../../data/hooks'
import { addDays, relativeDayLabel, todayIso } from '../../lib/dates'
import { formatCents } from '../../lib/format'
import { keypadToCents, pressKey, type Key } from '../../lib/keypad'
import type { GoalRoute } from './routes'

type Nav = { push: (r: GoalRoute) => void; back: () => void; close: () => void; openExpense: (id: string) => void }

export function goalSheetTitle(route: GoalRoute, name?: string) {
  if (route.name === 'edit') return route.id ? 'Modifier l’objectif' : 'Nouvel objectif'
  if (route.name === 'verser') return `Verser${name ? ` · ${name}` : ''}`
  return name ?? 'Objectif'
}

export function GoalDetail({ id, nav }: { id: string; nav: Nav }) {
  const goals = useGoals()
  const accounts = useAccounts()
  if (!goals || !accounts) return null
  const g = goals.find((x) => x.goal.id === id)
  if (!g) return <p className="saisie-hint">Cet objectif n'existe plus.</p>
  const { goal, progress: p, contributions } = g
  return (
    <>
      <div className="glass card goal-summary">
        <span className="goal-amounts">
          <strong className="num">{formatCents(p.savedCents)}</strong>
          <span className="num"> / {formatCents(goal.targetCents)}</span>
        </span>
        <span className="goal-track">
          <span className="goal-fill" style={{ transform: `scaleX(${p.ratio})` }} />
        </span>
        <p className="card-caption">{goalRhythm(goal, p)}</p>
        {p.rateMonthlyCents > 0 && (
          <p className="card-caption">
            Rythme récent : <span className="num">{formatCents(p.rateMonthlyCents)}</span> par mois
          </p>
        )}
      </div>
      {!p.reached && (
        <button className="btn btn-primary btn-block" onClick={() => nav.push({ name: 'verser', id })}>
          <PiggyBank size={20} strokeWidth={1.8} /> Verser
        </button>
      )}
      <Group title="Versements" footer={goal.initialSavedCents ? `Dont ${formatCents(goal.initialSavedCents)} déjà épargnés au départ.` : undefined}>
        {contributions.map((e) => (
          <button key={e.id} className="row row-button" onClick={() => nav.openExpense(e.id)}>
            <span className="row-label">
              {relativeDayLabel(e.date)}
              <span className="row-sub">{accounts.find((a) => a.id === e.accountId)?.name}</span>
            </span>
            <span className="num event-amount is-income">+{formatCents(e.amountCents)}</span>
          </button>
        ))}
        {contributions.length === 0 && (
          <div className="row">
            <span className="row-label row-sub">Aucun versement pour l'instant.</span>
          </div>
        )}
      </Group>
      <Group>
        <NavRow icon={Pencil} label="Modifier l'objectif" onClick={() => nav.push({ name: 'edit', id })} />
      </Group>
    </>
  )
}

export function GoalEdit({ id, nav }: { id: string | null; nav: Nav }) {
  const goals = useGoals()
  const existing = goals?.find((x) => x.goal.id === id)?.goal
  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [target, setTarget] = useState<number | null>(null)
  const [initial, setInitial] = useState<number | null>(null)
  const [ok, setOk] = useState({ target: true, initial: true })
  const [hasDate, setHasDate] = useState(false)
  const [date, setDate] = useState(addDays(todayIso(), 365))

  useEffect(() => {
    if (loaded || !goals) return
    if (existing) {
      setName(existing.name)
      setTarget(existing.targetCents)
      setInitial(existing.initialSavedCents || null)
      setHasDate(!!existing.targetDate)
      if (existing.targetDate) setDate(existing.targetDate)
    }
    setLoaded(true)
  }, [goals, existing, loaded])

  if (!loaded) return null
  const valid = name.trim() !== '' && !!target && target > 0 && ok.target && ok.initial

  const save = async () => {
    if (!valid || !target) return
    const input = { name, targetCents: target, targetDate: hasDate ? date : null, initialSavedCents: initial ?? 0 }
    if (existing) {
      await updateGoal(existing.id, input)
      nav.back()
    } else {
      await createGoal(input)
      nav.close()
    }
  }

  return (
    <>
      <Group>
        <TextRow label="Nom" value={name} onChange={setName} placeholder="Ex. Vacances" autoFocus={!existing} />
        <MoneyRow label="Montant visé" cents={target} onChange={(c, v) => (setTarget(c), setOk((o) => ({ ...o, target: v })))} />
        <MoneyRow
          label="Déjà épargné"
          cents={initial}
          placeholder="0,00"
          onChange={(c, v) => (setInitial(c), setOk((o) => ({ ...o, initial: v })))}
        />
      </Group>
      <Group
        footer={
          hasDate
            ? "L'appli calcule combien mettre de côté chaque mois ; ce montant est réservé dans le reste à vivre."
            : "Sans date, l'appli estime quand l'objectif sera atteint au rythme des derniers versements."
        }
      >
        <ToggleRow label="Date visée" checked={hasDate} onChange={setHasDate} />
        {hasDate && <DateRow label="Atteindre avant le" value={date} onChange={setDate} />}
      </Group>
      <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
        {existing ? 'Enregistrer' : "Créer l'objectif"}
      </button>
      {existing && (
        <button
          className="btn btn-danger btn-block"
          onClick={async () => {
            if (!confirm(`Supprimer l'objectif « ${existing.name} » ? Les versements déjà faits restent dans l'historique.`)) return
            await deleteGoal(existing.id)
            nav.close()
          }}
        >
          <Trash2 size={18} strokeWidth={1.8} /> Supprimer l'objectif
        </button>
      )}
    </>
  )
}

export function GoalContribute({ id, nav }: { id: string; nav: Nav }) {
  const accounts = useAccounts()
  const defaultAccountId = useDefaultAccountId()
  const goals = useGoals()
  const [text, setText] = useState('')
  const [accountId, setAccountId] = useState<string | null>(null)
  const [date, setDate] = useState(todayIso())
  const [saving, setSaving] = useState(false)
  const onKey = useCallback((k: Key) => setText((t) => pressKey(t, k)), [])
  if (!accounts || defaultAccountId === undefined || !goals) return null
  const g = goals.find((x) => x.goal.id === id)
  if (!g) return null
  const account = accountId ?? defaultAccountId
  const cents = keypadToCents(text)

  return (
    <div className="saisie">
      <AmountDisplay text={text} flash={0} />
      <p className="card-caption" style={{ textAlign: 'center' }}>
        Reste {formatCents(g.progress.remainingCents)} à épargner
        {g.progress.requiredMonthlyCents ? ` · ${formatCents(g.progress.requiredMonthlyCents)} prévus ce mois` : ''}
      </p>
      <div className="list glass">
        <AccountChips accounts={accounts} value={account} onChange={setAccountId} />
        <DateRow value={date} onChange={setDate} />
      </div>
      <Keypad onKey={onKey} />
      <button
        className="kind-button kind-income"
        disabled={!cents || !account || saving}
        onClick={async () => {
          if (!account) return
          setSaving(true)
          try {
            await contribute(id, cents, account, date)
            nav.back()
          } catch (e) {
            alert(`Versement impossible : ${(e as Error).message}`)
            setSaving(false)
          }
        }}
      >
        Verser {cents ? formatCents(cents) : ''}
      </button>
    </div>
  )
}
