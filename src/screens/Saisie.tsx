import { CirclePlus } from 'lucide-react'
import { EmptyState } from '../components/ui/EmptyState'

/**
 * Saisie — ouverte en feuille par le bouton « + » à droite de la barre d'onglets.
 * La saisie en 3 gestes arrive à l'étape 2.
 */
export function Saisie() {
  return (
    <EmptyState
      icon={CirclePlus}
      title="Saisie en 3 gestes"
      text="Montant, catégorie, Besoin ou Envie : la dépense est enregistrée. Disponible à l'étape 2."
    />
  )
}
