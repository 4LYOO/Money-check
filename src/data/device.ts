/**
 * Informations propres à ce téléphone (table locale `device`, jamais synchronisée).
 */
import { db } from './db'
import type { Id } from './types'

const DEVICE_ID = 'deviceId'
const PERSON_ID = 'personId'

// On garde la promesse (et non la valeur) : des appels simultanés partagent le même identifiant.
let cachedDeviceId: Promise<string> | null = null

/** Identifiant unique de ce téléphone, créé au premier lancement. */
export function getDeviceId(): Promise<string> {
  cachedDeviceId ??= db.transaction('rw', db.device, async () => {
    const existing = await db.device.get(DEVICE_ID)
    if (existing) return existing.value as string
    const id = crypto.randomUUID()
    await db.device.add({ key: DEVICE_ID, value: id })
    return id
  })
  return cachedDeviceId
}

/** Personne qui utilise ce téléphone (null avant le premier lancement). */
export async function getCurrentPersonId(): Promise<Id | null> {
  return ((await db.device.get(PERSON_ID))?.value as Id | undefined) ?? null
}

export async function setCurrentPersonId(id: Id) {
  await db.device.put({ key: PERSON_ID, value: id })
}

export const DEVICE_KEYS = { DEVICE_ID, PERSON_ID }

/** Pour les tests : oublie l'identifiant gardé en mémoire. */
export function resetDeviceCache() {
  cachedDeviceId = null
}
