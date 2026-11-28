/**
 * Hauteur réelle de l'écran pour l'appli installée sur iPhone.
 *
 * iOS 26 (bug WebKit 301108) : une web app installée avec `viewport-fit=cover` et la barre
 * d'état translucide reçoit une fenêtre plus courte que l'écran (environ la hauteur de la
 * barre d'état) : une bande vide apparaît en bas et la barre d'onglets remonte.
 * Parade : la coque de l'appli prend la hauteur de l'écran (--app-h).
 *  - en CSS : min(100lvh, 100 % + marge du haut), méthode éprouvée par la communauté ;
 *  - en JavaScript : si l'appli est installée et que la fenêtre est plus courte que l'écran,
 *    on prend directement la hauteur de l'écran.
 */
import { isStandalone } from './pwa'

export function fixViewportHeight() {
  const apply = () => {
    const root = document.documentElement
    const portrait = window.innerHeight >= window.innerWidth
    const screenH = portrait ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width)
    const gap = screenH - window.innerHeight
    // Fenêtre plus courte que l'écran d'une hauteur de barre d'état (20 à 70 px) : bug iOS
    if (isStandalone() && /iPhone|iPod/.test(navigator.userAgent) && gap > 15 && gap < 80) {
      root.style.setProperty('--app-h', `${screenH}px`)
    } else {
      root.style.removeProperty('--app-h')
    }
  }
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', () => setTimeout(apply, 300))
}
