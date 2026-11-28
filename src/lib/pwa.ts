/**
 * Démarrage PWA : service worker (fonctionnement hors ligne) et stockage persistant.
 */
import { registerSW } from 'virtual:pwa-register'

export function registerServiceWorker() {
  if (import.meta.env.DEV) return
  // Mise à jour automatique : la nouvelle version s'applique au prochain lancement.
  registerSW({ immediate: true })
}

export type PersistState = 'persistant' | 'non-persistant' | 'indisponible'

/** Demande à iOS de ne pas effacer les données locales (IndexedDB). */
export async function requestPersistentStorage(): Promise<PersistState> {
  if (!navigator.storage?.persist) return 'indisponible'
  try {
    if (await navigator.storage.persisted()) return 'persistant'
    return (await navigator.storage.persist()) ? 'persistant' : 'non-persistant'
  } catch {
    return 'indisponible'
  }
}

/** Vrai si l'appli est lancée depuis l'écran d'accueil. */
export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}
