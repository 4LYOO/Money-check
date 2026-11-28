/**
 * Sauvegarde complète chiffrée (fichier JSON) et restauration.
 * Le fichier ne contient que du chiffré, sauf l'en-tête (format, date, paramètres de dérivation).
 */
import { db, SYNCED_TABLES, type SyncedTable } from './db'
import { mergeTables, type MergeStats } from './merge'
import { deriveKey, decryptJson, encryptJson, fromBase64, PBKDF2_ITERATIONS, randomBytes, toBase64 } from '../lib/crypto'

export const BACKUP_FORMAT = 'money-check-sauvegarde'
const LAST_BACKUP_KEY = 'lastBackupAt'
const SNOOZE_KEY = 'backupReminderSnoozedUntil'

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: 1
  createdAt: string
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  cipher: { name: 'AES-GCM'; iv: string }
  data: string
}

interface Payload {
  exportedAt: string
  appVersion: string
  tables: Record<SyncedTable, unknown[]>
}

export const MIN_PASSPHRASE = 8

/** Construit le fichier de sauvegarde chiffré (toutes les tables synchronisées, suppressions comprises). */
export async function createBackup(passphrase: string, appVersion = 'dev'): Promise<{ text: string; counts: number }> {
  if (passphrase.length < MIN_PASSPHRASE) throw new Error(`Mot de passe trop court (${MIN_PASSPHRASE} caractères minimum)`)
  const tables = {} as Record<SyncedTable, unknown[]>
  let counts = 0
  for (const t of SYNCED_TABLES) {
    tables[t] = await db[t].toArray()
    counts += tables[t].length
  }
  const payload: Payload = { exportedAt: new Date().toISOString(), appVersion, tables }
  const salt = randomBytes(16)
  const key = await deriveKey(passphrase, salt)
  const sealed = await encryptJson(key, payload)
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: 1,
    createdAt: payload.exportedAt,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: sealed.iv },
    data: sealed.data,
  }
  return { text: JSON.stringify(file), counts }
}

export function parseBackup(text: string): BackupFile {
  let f: BackupFile
  try {
    f = JSON.parse(text)
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde Money Check.")
  }
  if (f?.format !== BACKUP_FORMAT || f.version !== 1 || !f.kdf?.salt || !f.cipher?.iv || !f.data) {
    throw new Error("Ce fichier n'est pas une sauvegarde Money Check.")
  }
  if (!Number.isInteger(f.kdf.iterations) || f.kdf.iterations < 100_000 || f.kdf.iterations > 10_000_000) {
    throw new Error('Paramètres de sauvegarde invalides.')
  }
  return f
}

/** Déchiffre puis fusionne (la version la plus récente de chaque élément gagne). */
export async function restoreBackup(text: string, passphrase: string): Promise<MergeStats & { createdAt: string }> {
  const f = parseBackup(text)
  const key = await deriveKey(passphrase, fromBase64(f.kdf.salt), f.kdf.iterations)
  let payload: Payload
  try {
    payload = await decryptJson<Payload>(key, { iv: f.cipher.iv, data: f.data })
  } catch {
    throw new Error('Mot de passe incorrect, ou fichier abîmé.')
  }
  if (!payload?.tables || typeof payload.tables !== 'object') throw new Error('Sauvegarde vide ou abîmée.')
  const stats = await mergeTables(payload.tables)
  return { ...stats, createdAt: f.createdAt }
}

export const backupFileName = (date = new Date()) =>
  `money-check-sauvegarde-${date.toISOString().slice(0, 10)}.json`

/* ---------- rappel (réglage propre à ce téléphone) ---------- */

export async function markBackupDone(at = new Date().toISOString()) {
  await db.device.put({ key: LAST_BACKUP_KEY, value: at })
}

export async function snoozeBackupReminder(days = 7) {
  await db.device.put({ key: SNOOZE_KEY, value: new Date(Date.now() + days * 86400000).toISOString() })
}

/**
 * Faut-il rappeler de sauvegarder ? Oui si aucune sauvegarde depuis 30 jours
 * (ou depuis le premier lancement), et si le rappel n'a pas été repoussé.
 */
export function needsBackupReminder(input: { lastBackupAt: string | null; firstUseAt: string | null; snoozedUntil: string | null; now: Date }) {
  const { lastBackupAt, firstUseAt, snoozedUntil, now } = input
  if (snoozedUntil && new Date(snoozedUntil) > now) return false
  const ref = lastBackupAt ?? firstUseAt
  if (!ref) return false
  return now.getTime() - new Date(ref).getTime() >= 30 * 86400000
}

export const BACKUP_KEYS = { LAST_BACKUP_KEY, SNOOZE_KEY }
