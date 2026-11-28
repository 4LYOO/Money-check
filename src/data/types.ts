/**
 * Modèle de données (cahier des charges, section 4).
 *
 * Règles communes :
 * - montants en centimes (entiers), jamais en nombres à virgule ;
 * - dates en ISO 8601 : "AAAA-MM-JJ" pour un jour, horodatage complet pour createdAt/updatedAt ;
 * - chaque enregistrement porte les champs de synchro (SyncFields) ;
 * - une suppression est logique : on remplit `deletedAt`, on n'efface jamais.
 */

export type Cents = number
/** Jour calendaire, ex. "2026-11-28". */
export type IsoDate = string
/** Horodatage complet, ex. "2026-11-28T10:15:00.000Z". */
export type IsoDateTime = string
export type Id = string

export interface SyncFields {
  id: Id
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
  deletedAt: IsoDateTime | null
  /** Téléphone qui a fait la dernière modification. */
  deviceId: string
}

/** Une des deux personnes du couple. */
export interface Person extends SyncFields {
  name: string
  order: number
}

export interface Account extends SyncFields {
  name: string
  bank: string
  ownerId: Id
  /** Solde connu, facultatif (saisi à la main ou par l'import CSV). */
  balanceCents: Cents | null
  balanceUpdatedAt: IsoDateTime | null
  order: number
}

/**
 * Catégorie ou sous-catégorie (une sous-catégorie a un `parentId`).
 * Enregistrements séparés : renommer une sous-catégorie ne touche pas sa catégorie.
 */
export interface Category extends SyncFields {
  name: string
  parentId: Id | null
  /** Nom d'icône du jeu d'icônes (voir icons.ts). */
  icon: string
  /** Clé de couleur d'accent (voir colors.ts). */
  color: string
  order: number
  hidden: boolean
}

export type NeedOrWant = 'besoin' | 'envie'
export type ExpenseSource = 'manuel' | 'import' | 'recurrente'
export type Bank = 'banque-postale' | 'revolut' | 'cic'

export interface Expense extends SyncFields {
  amountCents: Cents
  categoryId: Id
  subcategoryId: Id | null
  kind: NeedOrWant
  date: IsoDate
  accountId: Id
  /** Personne qui a saisi la dépense (celle du téléphone). */
  enteredBy: Id
  merchant: string | null
  note: string | null
  source: ExpenseSource
  /** Banque d'origine si importée. */
  importBank: Bank | null
  /** Charge récurrente qui a généré cette dépense. */
  recurringId: Id | null
  /** Objectif d'épargne alimenté par ce versement. */
  goalId: Id | null
}

export type Frequency = 'mensuelle' | 'trimestrielle' | 'annuelle'

export interface Recurring extends SyncFields {
  name: string
  amountCents: Cents
  frequency: Frequency
  /** Jour de prélèvement dans le mois (1 à 31). */
  dayOfMonth: number
  /** Premier prélèvement : fixe le mois de référence des charges trimestrielles/annuelles. */
  startDate: IsoDate
  accountId: Id
  categoryId: Id
  subcategoryId: Id | null
  /** Besoin ou Envie, reporté sur chaque dépense générée. */
  kind: NeedOrWant
  type: 'fixe' | 'abonnement'
  /** Fin d'engagement, facultative (information : la charge continue après). */
  commitmentEndDate: IsoDate | null
  status: 'actif' | 'pause'
  /**
   * Date à partir de laquelle les dépenses sont générées : 1er du mois de création, ou jour de
   * reprise après une pause. Évite de remplir les mois passés ou la période de pause.
   */
  activeSince: IsoDate
}

export type IncomeSource = 'salaire' | 'aide' | 'prime' | 'remboursement' | 'autre'

export interface Income extends SyncFields {
  source: IncomeSource
  label: string | null
  amountCents: Cents
  accountId: Id
  /** Date du revenu ponctuel, ou du premier versement s'il est récurrent. */
  date: IsoDate
  recurring: boolean
  /** Jour de versement si récurrent. */
  dayOfMonth: number | null
}

export interface Goal extends SyncFields {
  name: string
  targetCents: Cents
  targetDate: IsoDate | null
  /** Montant déjà épargné avant le suivi dans l'appli. Les versements sont des dépenses Épargne liées. */
  initialSavedCents: Cents
}

/** Budget mensuel d'une catégorie. Identifiant fixe : "budget-<idCatégorie>". */
export interface Budget extends SyncFields {
  categoryId: Id
  monthlyCents: Cents
}

/** Réglages partagés par les deux téléphones (synchronisés). */
export interface SharedSettings {
  /** Seuil de l'alerte « compte juste ». */
  alertThresholdCents: Cents
}

export interface SettingRecord extends SyncFields {
  value: unknown
}

/** Réglages propres à ce téléphone : jamais synchronisés. */
export interface DeviceEntry {
  key: string
  value: unknown
}

/**
 * Règle de classement apprise à l'import CSV : un libellé bancaire (clé normalisée)
 * → commerçant, catégorie, Besoin/Envie. Identifiant fixe : "rule-<clé>".
 */
export interface MerchantRule extends SyncFields {
  key: string
  merchant: string
  categoryId: Id
  subcategoryId: Id | null
  kind: NeedOrWant
}
