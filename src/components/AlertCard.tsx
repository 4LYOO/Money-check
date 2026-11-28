/** Carte d'alerte « compte juste », sobre : couleur d'attention, sans dramatiser. */
import { TriangleAlert } from 'lucide-react'
import type { AccountAlert } from '../domain/alerts'
import { fromIsoDate, todayIso } from '../lib/dates'
import { formatCents } from '../lib/format'

const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })

export function AlertCard({ alert: a }: { alert: AccountAlert }) {
  const when = a.date === todayIso() ? "dès aujourd'hui" : `le ${dayFmt.format(fromIsoDate(a.date))}`
  return (
    <div className="glass card alert-card" role="alert">
      <span className="alert-icon">
        <TriangleAlert size={20} strokeWidth={2} />
      </span>
      <div>
        <strong>
          Le compte {a.accountName} risque d'être juste {when}
        </strong>
        <p>
          Solde {formatCents(a.balanceCents)}
          {a.chargesCount > 0 &&
            ` − ${a.chargesCount} prélèvement${a.chargesCount > 1 ? 's' : ''} (${formatCents(a.chargesCents)})`}
          {a.nextIncomeDate ? ` avant le revenu du ${dayFmt.format(fromIsoDate(a.nextIncomeDate))}` : ' sur 31 jours'} :
          environ <span className="num">{formatCents(a.projectedCents)}</span>.
        </p>
      </div>
    </div>
  )
}
