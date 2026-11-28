/** Navigation à l'intérieur de la feuille Réglages (pile de pages). */
export type SettingsRoute =
  | { name: 'root' }
  | { name: 'personnes' }
  | { name: 'comptes' }
  | { name: 'compte'; id: string | null } // null = nouveau compte
  | { name: 'categories' }
  | { name: 'categorie'; id: string | null } // null = nouvelle catégorie
  | { name: 'alerte' }
  | { name: 'revenus' }
  | { name: 'export' }
  | { name: 'synchro' }
  | { name: 'import' }
  | { name: 'restore' }
  | { name: 'revenu'; id: string | null } // null = nouveau revenu

export const ROUTE_TITLES: Record<SettingsRoute['name'], string> = {
  root: 'Réglages',
  personnes: 'Personnes',
  comptes: 'Comptes',
  compte: 'Compte',
  categories: 'Catégories et budgets',
  categorie: 'Catégorie',
  alerte: "Seuil d'alerte",
  revenus: 'Revenus',
  export: 'Sauvegarde',
  synchro: 'Synchro',
  import: 'Import CSV',
  restore: 'Restaurer',
  revenu: 'Revenu',
}

export type Navigate = (route: SettingsRoute) => void
