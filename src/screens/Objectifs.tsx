import { Target } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'

/** Objectifs d'épargne — étape 6. */
export function Objectifs() {
  return (
    <>
      <PageHeader title="Objectifs" />
      <EmptyState
        icon={Target}
        title="Objectifs d'épargne"
        text="Progression, rythme nécessaire et versements. Disponible à l'étape 6."
      />
    </>
  )
}
