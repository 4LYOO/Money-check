import { CalendarDays } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { monthLabel } from '../lib/format'

/** Calendrier — prélèvements, revenus et alertes à l'étape 3. */
export function Calendrier() {
  return (
    <>
      <PageHeader eyebrow={monthLabel()} title="Calendrier" />
      <EmptyState
        icon={CalendarDays}
        title="Prélèvements et revenus"
        text="Le calendrier du mois, les 30 prochains jours et l'alerte « compte juste » arrivent à l'étape 3."
      />
    </>
  )
}
