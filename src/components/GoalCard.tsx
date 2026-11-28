/** Carte d'un objectif : progression, montant restant, rythme nécessaire ou date estimée. */
import { PiggyBank } from 'lucide-react'
import type { Goal } from '../data/types'
import type { GoalProgress } from '../domain/goals'
import { fromIsoDate } from '../lib/dates'
import { formatCents } from '../lib/format'

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Phrase de rythme (section 4.4). */
export function goalRhythm(goal: Goal, p: GoalProgress): string {
  if (p.reached) return 'Objectif atteint.'
  if (goal.targetDate) {
    if (p.late) return `Date visée dépassée (${dateFmt.format(fromIsoDate(goal.targetDate))}).`
    return `${formatCents(p.requiredMonthlyCents ?? 0)} par mois pour y arriver d'ici ${monthFmt.format(fromIsoDate(goal.targetDate))}.`
  }
  if (p.estimatedMonth) return `Au rythme actuel, objectif atteint en ${monthFmt.format(fromIsoDate(`${p.estimatedMonth}-15`))}.`
  return 'Faites un premier versement pour estimer la date.'
}

export function GoalCard(props: { goal: Goal; progress: GoalProgress; onOpen: () => void; onContribute: () => void }) {
  const { goal, progress: p } = props
  return (
    <article className={`glass card goal-card${p.reached ? ' is-reached' : ''}`}>
      <button className="goal-main row-button" onClick={props.onOpen}>
        <span className="goal-head">
          <span className="goal-icon">
            <PiggyBank size={20} strokeWidth={1.8} />
          </span>
          <span className="goal-name">{goal.name}</span>
          <span className="goal-pct num">{Math.round(p.ratio * 100)} %</span>
        </span>
        <span className="goal-amounts">
          <strong className="num">{formatCents(p.savedCents)}</strong>
          <span className="num"> / {formatCents(goal.targetCents)}</span>
        </span>
        <span className="goal-track" role="progressbar" aria-valuenow={Math.round(p.ratio * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={goal.name}>
          <span className="goal-fill" style={{ transform: `scaleX(${p.ratio})` }} />
        </span>
        <span className="goal-foot">
          {!p.reached && <span className="num">Reste {formatCents(p.remainingCents)}</span>}
          <span className={p.late ? 'is-warning' : ''}>{goalRhythm(goal, p)}</span>
          {p.thisMonthCents > 0 && (
            <span>
              Ce mois-ci : <span className="num">{formatCents(p.thisMonthCents)}</span> versés
            </span>
          )}
        </span>
      </button>
      {!p.reached && (
        <button className="btn btn-primary goal-contribute" onClick={props.onContribute}>
          Verser
        </button>
      )}
    </article>
  )
}
