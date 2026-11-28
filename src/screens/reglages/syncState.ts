/** État de la synchro (lecture seule), pour la page Réglages sans charger tout l'écran Synchro. */
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { SYNC_KEYS, type SyncStatus } from '../../sync/engine'
import type { SpaceInfo } from '../../sync/space'

export function useSyncState() {
  return useLiveQuery(async () => {
    const [space, status] = await Promise.all([db.device.get(SYNC_KEYS.space), db.device.get(SYNC_KEYS.status)])
    return {
      space: (space?.value as (SpaceInfo & { pairedAt: string }) | undefined) ?? null,
      status: (status?.value as SyncStatus | undefined) ?? null,
    }
  })
}

export function syncLabel(s: { space: unknown; status: SyncStatus | null } | undefined) {
  if (!s?.space) return 'Désactivée'
  if (!s.status) return 'En attente'
  if (!s.status.ok) return 'Erreur'
  return relTime(s.status.at)
}

export function relTime(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return "À l'instant"
  if (min < 60) return `Il y a ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `Il y a ${h} h`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

