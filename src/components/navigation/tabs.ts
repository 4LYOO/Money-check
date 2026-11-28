import { CalendarDays, ChartColumn, House, Target, Wallet, type LucideIcon } from 'lucide-react'

export type TabId = 'accueil' | 'calendrier' | 'budgets' | 'objectifs' | 'stats'

export interface TabDef {
  id: TabId
  label: string
  icon: LucideIcon
}

/**
 * Les 5 onglets, dans l'ordre de la barre.
 * La saisie n'est pas un onglet : elle s'ouvre avec le bouton « + » à droite de la barre.
 */
export const TABS: TabDef[] = [
  { id: 'accueil', label: 'Accueil', icon: House },
  { id: 'calendrier', label: 'Calendrier', icon: CalendarDays },
  { id: 'budgets', label: 'Budgets', icon: Wallet },
  { id: 'objectifs', label: 'Objectifs', icon: Target },
  { id: 'stats', label: 'Stats', icon: ChartColumn },
]
