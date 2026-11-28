import { CirclePlus } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState } from '../components/ui/EmptyState'

/** Saisie — la saisie en 3 gestes arrive à l'étape 2. */
export function Saisie() {
  return (
    <>
      <PageHeader title="Saisie" />
      <EmptyState
        icon={CirclePlus}
        title="Saisie en 3 gestes"
        text="Montant, catégorie, Besoin ou Envie : la dépense est enregistrée. Disponible à l'étape 2."
      />
    </>
  )
}
