/**
 * Fusion d'enregistrements venus d'ailleurs (sauvegarde, et plus tard synchro).
 * Règle : pour un même identifiant, la modification la plus récente gagne (`updatedAt`) ;
 * à égalité, le `deviceId` le plus grand départage (même résultat sur les deux téléphones).
 * Les suppressions sont des marqueurs (`deletedAt`) : elles se propagent comme une modification.
 */
import type { Table } from 'dexie'
import { db, SYNCED_TABLES, type SyncedTable } from './db'
import type { SyncFields } from './types'

export function newer(a: SyncFields, b: SyncFields) {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt
  return a.deviceId > b.deviceId
}

/** Vérifie la forme minimale d'un enregistrement reçu. */
export function isRecord(x: unknown): x is SyncFields {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    typeof r.createdAt === 'string' &&
    typeof r.updatedAt === 'string' &&
    (r.deletedAt === null || typeof r.deletedAt === 'string') &&
    typeof r.deviceId === 'string'
  )
}

export interface MergeStats {
  added: number
  updated: number
  unchanged: number
  invalid: number
}

export async function mergeTables(tables: Partial<Record<SyncedTable, unknown[]>>): Promise<MergeStats> {
  const stats: MergeStats = { added: 0, updated: 0, unchanged: 0, invalid: 0 }
  const names = SYNCED_TABLES.filter((t) => Array.isArray(tables[t]))
  await db.transaction('rw', names.map((n) => db[n]), async () => {
    for (const name of names) {
      const table = db[name] as unknown as Table<SyncFields, string>
      const incoming = tables[name]!.filter((r): r is SyncFields => {
        const ok = isRecord(r)
        if (!ok) stats.invalid++
        return ok
      })
      const existing = await table.bulkGet(incoming.map((r) => r.id))
      const toPut: SyncFields[] = []
      incoming.forEach((r, i) => {
        const cur = existing[i]
        if (!cur) {
          stats.added++
          toPut.push(r)
        } else if (newer(r, cur)) {
          stats.updated++
          toPut.push(r)
        } else stats.unchanged++
      })
      if (toPut.length) await table.bulkPut(toPut)
    }
  })
  return stats
}
