/**
 * Moteur de synchro chiffrée (cahier des charges, section 8).
 *
 * - Envoi : les enregistrements modifiés sur CE téléphone depuis le dernier envoi
 *   forment un bloc (événement du journal), chiffré en AES-GCM avec la clé du couple.
 * - Réception : les blocs postérieurs au dernier lu sont déchiffrés puis fusionnés
 *   (la modification la plus récente gagne ; les suppressions sont des marqueurs).
 * - Compaction : régulièrement, un instantané chiffré de tout l'état remplace les vieux blocs.
 * Le relais ne voit que des blocs chiffrés, l'identifiant de l'espace et un jeton dérivé.
 */
import { db, SYNCED_TABLES, type SyncedTable } from '../data/db'
import { getDeviceId } from '../data/device'
import { mergeTables } from '../data/merge'
import { onLocalChange } from '../data/records'
import type { SyncFields } from '../data/types'
import { decryptJson, encryptJson } from '../lib/crypto'
import { deriveSpace, importSpaceKey, type SpaceInfo } from './space'

const K = {
  space: 'syncSpace',
  key: 'syncKey',
  cursor: 'syncCursor',
  watermark: 'syncWatermark',
  fullPush: 'syncFullPush',
  pushes: 'syncPushesSinceSnapshot',
  status: 'syncStatus',
} as const

/** Relecture en arrière : le listage du relais peut avoir jusqu'à 60 s de retard. */
const PULL_OVERLAP_MS = 2 * 60 * 1000
/** Un instantané tous les N envois depuis ce téléphone. */
const SNAPSHOT_EVERY = 30

export interface SyncStatus {
  at: string
  ok: boolean
  error: string | null
  sent: number
  received: number
}

type Payload = { v: 1; tables: Partial<Record<SyncedTable, SyncFields[]>> }

const get = async <T>(key: string) => (await db.device.get(key))?.value as T | undefined
const set = (key: string, value: unknown) => db.device.put({ key, value })

export async function getSpace() {
  return get<SpaceInfo & { pairedAt: string }>(K.space)
}

/* ---------------------------------------------------------- appairage */

/** Range la clé (non extractible) et les informations de l'espace sur ce téléphone. */
async function store(rawKey: Uint8Array<ArrayBuffer>, relayUrl: string, fullPush: boolean) {
  const info = await deriveSpace(rawKey, relayUrl)
  const key = await importSpaceKey(rawKey)
  await db.transaction('rw', db.device, async () => {
    await set(K.space, { ...info, pairedAt: new Date().toISOString() })
    await set(K.key, key)
    await set(K.cursor, 0)
    await set(K.watermark, { at: '', ids: [] })
    await set(K.fullPush, fullPush)
    await set(K.pushes, 0)
    await db.device.delete(K.status)
  })
  return info
}

/** Vérifie que le relais répond avant de s'y fier. */
export async function checkRelay(rawKey: Uint8Array, relayUrl: string) {
  const info = await deriveSpace(rawKey, relayUrl)
  const r = await api(info, `events?since=${Date.now()}`)
  if (!r.ok) throw new Error(`Le relais répond ${r.status}.`)
}

/** Premier téléphone : crée l'espace et envoie toutes les données. */
export async function createSpace(rawKey: Uint8Array<ArrayBuffer>, relayUrl: string) {
  await checkRelay(rawKey, relayUrl)
  await store(rawKey, relayUrl, true)
  return syncNow()
}

/**
 * Second téléphone (QR code ou phrase) : récupère tout l'espace.
 * `withLocalData` : ce téléphone avait déjà des données, elles sont envoyées aussi.
 */
export async function joinSpace(rawKey: Uint8Array<ArrayBuffer>, relayUrl: string, withLocalData: boolean) {
  await checkRelay(rawKey, relayUrl)
  await store(rawKey, relayUrl, withLocalData)
  return syncNow()
}

/** Ce téléphone quitte l'espace : la clé est oubliée, les données restent sur le téléphone. */
export async function leaveSpace() {
  await db.device.bulkDelete(Object.values(K))
}

/** À appeler après une restauration : les éléments importés doivent aussi partir. */
export async function requestFullPush() {
  if (await getSpace()) await set(K.fullPush, true)
}

/* ---------------------------------------------------------- réseau */

async function api(info: SpaceInfo, path: string, init: RequestInit = {}) {
  return fetch(`${info.relayUrl}/v1/spaces/${info.spaceId}/${path}`, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${info.token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
}

/* ---------------------------------------------------------- synchro */

let running: Promise<SyncStatus | null> | null = null

/** Lance une synchro (une seule à la fois). Renvoie null si le téléphone n'est pas appairé. */
export function syncNow(): Promise<SyncStatus | null> {
  running ??= doSync().finally(() => {
    running = null
  })
  return running
}

async function collectLocalChanges(full: boolean, watermark: { at: string; ids: string[] }) {
  const me = await getDeviceId()
  const seen = new Set(watermark.ids)
  const tables: Payload['tables'] = {}
  let count = 0
  let maxAt = watermark.at
  for (const t of SYNCED_TABLES) {
    const table = db[t] as unknown as import('dexie').Table<SyncFields, string>
    const list = full
      ? await table.toArray()
      : await table
          .where('updatedAt')
          .aboveOrEqual(watermark.at)
          .filter((r) => r.deviceId === me && !(r.updatedAt === watermark.at && seen.has(`${t}:${r.id}`)))
          .toArray()
    if (list.length) {
      tables[t] = list
      count += list.length
      for (const r of list) if (r.updatedAt > maxAt) maxAt = r.updatedAt
    }
  }
  // Mémorise ce qui a été envoyé à l'instant exact du filigrane (évite les renvois)
  const ids: string[] = []
  for (const t of SYNCED_TABLES) for (const r of tables[t] ?? []) if (r.updatedAt === maxAt) ids.push(`${t}:${r.id}`)
  return { tables, count, next: { at: maxAt, ids: maxAt === watermark.at ? [...watermark.ids, ...ids] : ids } }
}

async function doSync(): Promise<SyncStatus | null> {
  const info = await getSpace()
  const key = await get<CryptoKey>(K.key)
  if (!info || !key) return null
  const status: SyncStatus = { at: new Date().toISOString(), ok: true, error: null, sent: 0, received: 0 }
  try {
    // 1. Envoi
    const full = (await get<boolean>(K.fullPush)) ?? false
    const watermark = (await get<{ at: string; ids: string[] }>(K.watermark)) ?? { at: '', ids: [] }
    const changes = await collectLocalChanges(full, watermark)
    if (changes.count > 0) {
      const sealed = await encryptJson(key, { v: 1, tables: changes.tables } satisfies Payload)
      const r = await api(info, 'events', { method: 'POST', body: JSON.stringify({ ...sealed, device: await getDeviceId() }) })
      if (!r.ok) throw new Error(`Envoi refusé par le relais (${r.status}).`)
      await set(K.watermark, changes.next)
      await set(K.fullPush, false)
      await set(K.pushes, ((await get<number>(K.pushes)) ?? 0) + 1)
      status.sent = changes.count
    }

    // 2. Réception
    let cursor = (await get<number>(K.cursor)) ?? 0
    let since = Math.max(0, cursor - PULL_OVERLAP_MS)
    let pageCursor: string | null = null
    for (let guard = 0; guard < 200; guard++) {
      const q = `events?since=${since}${pageCursor ? `&cursor=${encodeURIComponent(pageCursor)}` : ''}`
      const r = await api(info, q)
      if (!r.ok) throw new Error(`Réception refusée par le relais (${r.status}).`)
      const page = (await r.json()) as {
        events: { ts: number; iv: string; data: string }[]
        snapshot: { ts: number; iv: string; data: string } | null
        more?: boolean
        next?: number | null
        cursor?: string | null
      }
      if (page.snapshot) {
        const snap = await decryptJson<Payload>(key, page.snapshot)
        const st = await mergeTables(snap.tables)
        status.received += st.added + st.updated
      }
      for (const ev of page.events) {
        let payload: Payload
        try {
          payload = await decryptJson<Payload>(key, ev)
        } catch {
          continue // bloc illisible avec cette clé : ignoré
        }
        const st = await mergeTables(payload.tables)
        status.received += st.added + st.updated
        if (ev.ts > cursor) cursor = ev.ts
      }
      if (!page.more) break
      if (page.next) {
        since = page.next
        pageCursor = null
      } else if (page.cursor) pageCursor = page.cursor
      else break
    }
    await set(K.cursor, cursor)

    // 3. Compaction (instantané chiffré de tout l'état)
    const pushes = (await get<number>(K.pushes)) ?? 0
    if (pushes >= SNAPSHOT_EVERY && cursor > 0) {
      const tables: Payload['tables'] = {}
      for (const t of SYNCED_TABLES) tables[t] = (await db[t].toArray()) as SyncFields[]
      const sealed = await encryptJson(key, { v: 1, tables } satisfies Payload)
      const r = await api(info, 'snapshot', { method: 'PUT', body: JSON.stringify({ ...sealed, upTo: cursor }) })
      if (r.ok) await set(K.pushes, 0)
    }
  } catch (e) {
    status.ok = false
    status.error = e instanceof TypeError ? 'Relais injoignable (hors ligne ?)' : (e as Error).message
  }
  await set(K.status, status)
  return status
}

/* ---------------------------------------------------------- déclencheurs */

/**
 * Synchro automatique : à l'ouverture, après chaque saisie (regroupée sur 2 s),
 * au retour au premier plan et au retour du réseau. (iOS ne permet pas mieux pour une web app.)
 */
export function startAutoSync() {
  let timer: number | undefined
  const soon = (ms = 2000) => {
    clearTimeout(timer)
    timer = window.setTimeout(() => void syncNow(), ms)
  }
  const offChange = onLocalChange(() => soon())
  const onVisible = () => document.visibilityState === 'visible' && soon(300)
  const onOnline = () => soon(300)
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  soon(500)
  return () => {
    clearTimeout(timer)
    offChange()
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('online', onOnline)
  }
}

export const SYNC_KEYS = K
