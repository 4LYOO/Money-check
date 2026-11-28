import { CalendarDays, ChartColumn, CirclePlus, House, Target, Wallet, type LucideIcon } from 'lucide-react'

export type TabId = 'accueil' | 'saisie' | 'calendrier' | 'budgets' | 'objectifs' | 'stats'

export interface TabDef {
  id: TabId
  label: string
  icon: LucideIcon
}

/** Les 6 onglets, dans l'ordre de la barre. */
export const TABS: TabDef[] = [
  { id: 'accueil', label: 'Accueil', icon: House },
  { id: 'saisie', label: 'Saisie', icon: CirclePlus },
  { id: 'calendrier', label: 'Calendrier', icon: CalendarDays },
  { id: 'budgets', label: 'Budgets', icon: Wallet },
  { id: 'objectifs', label: 'Objectifs', icon: Target },
  { id: 'stats', label: 'Stats', icon: ChartColumn },
]
