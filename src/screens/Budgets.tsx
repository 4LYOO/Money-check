import { Wallet } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { monthLabel } from '../lib/format'

/** Budgets — jauges par catégorie à l'étape 5. */
export function Budgets() {
  return (
    <>
      <PageHeader eyebrow={monthLabel()} title="Budgets" />
      <EmptyState
        icon={Wallet}
        title="Budgets par catégorie"
        text="Une jauge par catégorie, les fixes et les abonnements avec leur coût annuel. Disponible à l'étape 5."
      />
    </>
  )
}
