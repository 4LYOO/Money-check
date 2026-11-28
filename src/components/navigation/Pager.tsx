/**
 * Pager : affiche les onglets côte à côte et gère le glissement horizontal.
 *
 * - La position (`pos`, en nombre d'onglets, ex. 1.4) suit le doigt sans re-rendu React.
 * - Au lâcher : on change d'onglet seulement si on a dépassé la moitié, sinon retour.
 * - Le glissement est ignoré sur les zones qui défilent horizontalement
 *   (attribut `data-no-swipe` ou détection automatique) et près des bords de l'écran
 *   (pour ne pas gêner le geste « retour » d'iOS).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { animateSpring, clamp, MotionValue, rubberBand, springs } from '../../lib/motion'

interface Props {
  pos: MotionValue
  active: number
  onActiveChange: (index: number) => void
  pages: ReactNode[]
  /** Défilement vertical : true = vers le bas (on réduit la barre), false = vers le haut / en haut */
  onScrollDown?: (down: boolean) => void
  /** La page active a défilé sous son grand titre (on affiche le petit titre en haut) */
  onScrolled?: (scrolled: boolean) => void
}

const EDGE_GUARD = 20 // px ignorés sur les bords gauche et droit
const LOCK_DISTANCE = 8 // px avant de décider horizontal / vertical

/** Vrai si un élément entre `el` et `root` défile horizontalement. */
function insideHorizontalScroller(el: Element | null, root: Element) {
  while (el && el !== root) {
    if (el instanceof HTMLElement) {
      if (el.dataset.noSwipe !== undefined) return true
      const ox = getComputedStyle(el).overflowX
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true
    }
    el = el.parentElement
  }
  return false
}

export function Pager({ pos, active, onActiveChange, pages, onScrollDown, onScrolled }: Props) {
  const rootRef = useRef<HTMLElement>(null)
  const pageRefs = useRef<(HTMLDivElement | null)[]>([])
  const innerRefs = useRef<(HTMLDivElement | null)[]>([])
  const stopAnim = useRef<() => void>(() => {})
  const selfChange = useRef(false) // vrai si le changement d'onglet vient d'un glissement
  const count = pages.length
  // Onglets déjà construits : l'actif et ses voisins (pour que le glissement montre la page suivante)
  const [mounted, setMounted] = useState(() => new Set([active - 1, active, active + 1]))
  useEffect(() => {
    setMounted((m) => (m.has(active - 1) && m.has(active) && m.has(active + 1) ? m : new Set([...m, active - 1, active, active + 1])))
  }, [active])

  // Place chaque page selon la position courante (appelé à chaque image pendant un geste).
  useLayoutEffect(() => {
    const render = (p: number) => {
      const w = rootRef.current?.clientWidth ?? window.innerWidth
      pageRefs.current.forEach((el, i) => {
        if (!el) return
        const offset = i - p
        const visible = Math.abs(offset) < 1
        el.style.transform = `translate3d(${offset * w}px,0,0)`
        el.style.visibility = visible ? 'visible' : 'hidden'
        el.setAttribute('aria-hidden', String(Math.round(p) !== i))
      })
    }
    render(pos.get())
    const unsub = pos.subscribe(render)
    const onResize = () => render(pos.get())
    window.addEventListener('resize', onResize)
    return () => {
      unsub()
      window.removeEventListener('resize', onResize)
    }
  }, [pos])

  // Changement d'onglet venu de la barre (toucher) : bascule directe avec un fondu court.
  useEffect(() => {
    if (selfChange.current) {
      selfChange.current = false
      return
    }
    const from = pos.get()
    if (Math.abs(from - active) < 0.001) return
    stopAnim.current()
    pos.set(active)
    const inner = innerRefs.current[active]
    if (inner) {
      inner.classList.remove('enter-from-right', 'enter-from-left')
      void inner.offsetWidth // relance l'animation
      inner.classList.add(active > from ? 'enter-from-right' : 'enter-from-left')
    }
  }, [active, pos])

  // Sens du défilement de la page active (pour réduire la barre d'onglets)
  useEffect(() => {
    const el = pageRefs.current[active]
    if (!el || !onScrollDown) return
    let last = el.scrollTop
    onScrollDown(false)
    onScrolled?.(el.scrollTop > 56)
    const onScroll = () => {
      const y = el.scrollTop
      onScrolled?.(y > 56)
      if (y < 40) onScrollDown(false)
      else if (y > last + 6) onScrollDown(true)
      else if (y < last - 6) onScrollDown(false)
      if (Math.abs(y - last) > 6) last = y
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [active, onScrollDown, onScrolled])

  // Geste de glissement horizontal
  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    let pointerId: number | null = null
    let startX = 0
    let startY = 0
    let startPos = 0
    let mode: 'pending' | 'horizontal' | 'vertical' | 'ignored' = 'ignored'
    let samples: { t: number; x: number }[] = []

    const width = () => root.clientWidth || window.innerWidth

    const onDown = (e: PointerEvent) => {
      if (pointerId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return
      const w = width()
      if (e.clientX < EDGE_GUARD || e.clientX > w - EDGE_GUARD) return
      if (insideHorizontalScroller(e.target as Element, root)) return
      pointerId = e.pointerId
      startX = e.clientX
      startY = e.clientY
      mode = 'pending'
      samples = [{ t: e.timeStamp, x: e.clientX }]
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      const dx = e.clientX - startX
      const dy = e.clientY - startY
      if (mode === 'pending') {
        if (Math.abs(dx) < LOCK_DISTANCE && Math.abs(dy) < LOCK_DISTANCE) return
        if (Math.abs(dx) > Math.abs(dy) * 1.2) {
          mode = 'horizontal'
          stopAnim.current() // on rattrape une page en mouvement
          startPos = pos.get()
          startX = e.clientX // pas de saut au démarrage
          root.setPointerCapture(e.pointerId)
        } else {
          mode = 'vertical'
          return
        }
      }
      if (mode !== 'horizontal') return
      const w = width()
      let p = startPos - (e.clientX - startX) / w
      // Résistance élastique avant le premier et après le dernier onglet
      if (p < 0) p = -rubberBand(-p * w, w) / w
      if (p > count - 1) p = count - 1 + rubberBand((p - (count - 1)) * w, w) / w
      pos.set(p)
      samples.push({ t: e.timeStamp, x: e.clientX })
      if (samples.length > 6) samples.shift()
    }

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      pointerId = null
      if (mode !== 'horizontal') {
        mode = 'ignored'
        return
      }
      mode = 'ignored'
      // Empêche le « clic » qui suit un glissement
      const swallow = (ev: Event) => {
        ev.stopPropagation()
        ev.preventDefault()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 50)

      // Vitesse au lâcher (pages par seconde), pour un ressort qui prolonge le geste
      const first = samples[0]
      const last = samples[samples.length - 1]
      const dt = Math.max(1, last.t - first.t) / 1000
      const velocity = -((last.x - first.x) / dt) / width()

      // Règle du cahier des charges : on change d'onglet seulement au-delà de la moitié.
      const target = clamp(Math.round(pos.get()), 0, count - 1)
      if (target !== active) {
        selfChange.current = true
        onActiveChange(target)
      }
      stopAnim.current = animateSpring(pos, target, { ...springs.page, velocity })
    }

    root.addEventListener('pointerdown', onDown)
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerup', onUp)
    root.addEventListener('pointercancel', onUp)
    return () => {
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
    }
  }, [pos, count, active, onActiveChange])

  return (
    <main className="pager" ref={rootRef}>
      {pages.map((page, i) => (
        <div
          key={i}
          className="page"
          ref={(el) => {
            pageRefs.current[i] = el
          }}
          role="tabpanel"
          id={`panel-${i}`}
          aria-labelledby={`tab-${i}`}
        >
          <div
            className="page-inner"
            ref={(el) => {
              innerRefs.current[i] = el
            }}
          >
            {mounted.has(i) ? page : null}
          </div>
        </div>
      ))}
    </main>
  )
}
