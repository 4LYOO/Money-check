/**
 * Valeurs par défaut (cahier des charges, sections 3 et 5).
 *
 * Les catégories par défaut ont des identifiants FIXES (ex. "cat-logement") : si les deux
 * téléphones les créent chacun de leur côté, la synchro les reconnaîtra comme les mêmes.
 */
import type { SharedSettings } from './types'

export interface DefaultCategory {
  id: string
  name: string
  icon: string
  color: string
  subs?: { id: string; name: string; icon: string }[]
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  {
    id: 'cat-logement',
    name: 'Logement',
    icon: 'House',
    color: 'bleu',
    subs: [
      { id: 'cat-logement-loyer', name: 'Loyer', icon: 'Building2' },
      { id: 'cat-logement-energie', name: 'Énergie/eau', icon: 'Zap' },
      { id: 'cat-logement-internet', name: 'Internet', icon: 'Wifi' },
    ],
  },
  { id: 'cat-courses', name: 'Courses', icon: 'ShoppingCart', color: 'vert' },
  { id: 'cat-restos', name: 'Restos & sorties', icon: 'UtensilsCrossed', color: 'orange' },
  {
    id: 'cat-transport',
    name: 'Transport',
    icon: 'Car',
    color: 'cyan',
    subs: [
      { id: 'cat-transport-abonnement', name: 'Abonnement', icon: 'Train' },
      { id: 'cat-transport-ponctuel', name: 'Ponctuel', icon: 'Fuel' },
    ],
  },
  { id: 'cat-abonnements', name: 'Abonnements', icon: 'Repeat', color: 'indigo' },
  { id: 'cat-sante', name: 'Santé', icon: 'HeartPulse', color: 'rouge' },
  { id: 'cat-vetements', name: 'Vêtements', icon: 'Shirt', color: 'rose' },
  { id: 'cat-maison', name: 'Maison', icon: 'Sofa', color: 'ambre' },
  {
    id: 'cat-loisirs',
    name: 'Loisirs',
    icon: 'Gamepad2',
    color: 'violet',
    subs: [
      { id: 'cat-loisirs-jeux', name: 'Jeux', icon: 'Gamepad2' },
      { id: 'cat-loisirs-sport', name: 'Sport', icon: 'Dumbbell' },
      { id: 'cat-loisirs-culture', name: 'Culture', icon: 'BookOpen' },
    ],
  },
  { id: 'cat-cadeaux', name: 'Cadeaux', icon: 'Gift', color: 'rose' },
  { id: 'cat-imprevus', name: 'Imprévus', icon: 'TriangleAlert', color: 'orange' },
  { id: 'cat-epargne', name: 'Épargne', icon: 'PiggyBank', color: 'menthe' },
  { id: 'cat-autre', name: 'Autre', icon: 'Ellipsis', color: 'ardoise' },
]

/** Catégorie utilisée pour les versements vers les objectifs (section 4.4). */
export const SAVINGS_CATEGORY_ID = 'cat-epargne'

/** Comptes proposés au premier lancement (modifiables). */
export const DEFAULT_ACCOUNTS = [
  { name: 'La Banque Postale', bank: 'La Banque Postale' },
  { name: 'Revolut', bank: 'Revolut' },
  { name: 'CIC', bank: 'CIC' },
]

export const DEFAULT_SETTINGS: SharedSettings = {
  alertThresholdCents: 5000, // 50 €
}
