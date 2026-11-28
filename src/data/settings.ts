/** Réglages partagés (synchronisés) : un enregistrement par clé, identifiant = nom de la clé. */
import { db } from './db'
import { DEFAULT_SETTINGS } from './defaults'
import { upsertRecord } from './records'
import type { SettingRecord, SharedSettings } from './types'

export function settingsFromRecords(records: SettingRecord[]): SharedSettings {
  const out: SharedSettings = { ...DEFAULT_SETTINGS }
  for (const r of records) {
    if (r.deletedAt === null && r.id in out) (out as unknown as Record<string, unknown>)[r.id] = r.value
  }
  return out
}

export async function getSettings() {
  return settingsFromRecords(await db.settings.toArray())
}

export async function setSetting<K extends keyof SharedSettings>(key: K, value: SharedSettings[K]) {
  await upsertRecord<SettingRecord>(db.settings, key, { value })
}
