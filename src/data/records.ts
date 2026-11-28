/**
 * Création, modification et suppression logique d'enregistrements.
 * C'est le SEUL endroit qui remplit les champs de synchro : toute écriture passe par ici.
 */
import type { Table } from 'dexie'
import { getDeviceId } from './device'
import type { SyncFields } from './types'

export type NewRecord<T extends SyncFields> = Omit<T, keyof SyncFields> & { id?: string }
export type Patch<T extends SyncFields> = Partial<Omit<T, keyof SyncFields>>

export const nowIso = () => new Date().toISOString()

/* Avis de modification locale : la synchro s'en sert pour envoyer les changements. */
type ChangeListener = () => void
const listeners = new Set<ChangeListener>()
export function onLocalChange(l: ChangeListener) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const notify = () => queueMicrotask(() => listeners.forEach((l) => l()))

/** Prépare un enregistrement complet (sans l'écrire). */
export async function stamp<T extends SyncFields>(data: NewRecord<T>): Promise<T> {
  const now = nowIso()
  const { id, ...rest } = data
  notify()
  return {
    ...rest,
    id: id ?? crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    deviceId: await getDeviceId(),
  } as unknown as T
}

export async function createRecord<T extends SyncFields>(table: Table<T, string>, data: NewRecord<T>): Promise<T> {
  const record = await stamp<T>(data)
  await table.add(record)
  return record
}

export async function updateRecord<T extends SyncFields>(table: Table<T, string>, id: string, patch: Patch<T>) {
  const deviceId = await getDeviceId()
  // Cast : Dexie type finement les chemins de mise à jour, inutile ici.
  await table.update(id, { ...patch, updatedAt: nowIso(), deviceId } as never)
  notify()
}

/** Suppression logique : l'enregistrement reste, marqué `deletedAt` (indispensable à la synchro). */
export async function softDelete<T extends SyncFields>(table: Table<T, string>, id: string) {
  const deviceId = await getDeviceId()
  const now = nowIso()
  await table.update(id, { deletedAt: now, updatedAt: now, deviceId } as never)
  notify()
}

export const isAlive = <T extends SyncFields>(r: T) => r.deletedAt === null

/**
 * Crée ou remplace un enregistrement à identifiant connu (ex. budget d'une catégorie).
 * Garde la date de création d'origine et annule une éventuelle suppression.
 */
export async function upsertRecord<T extends SyncFields>(table: Table<T, string>, id: string, data: NewRecord<T>) {
  const existing = await table.get(id)
  const record = await stamp<T>({ ...data, id })
  if (existing) record.createdAt = existing.createdAt
  await table.put(record)
  return record
}
