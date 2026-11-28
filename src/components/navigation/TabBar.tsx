/**
 * Barre d'onglets flottante en verre, avec une bulle « goutte » qui marque l'onglet actif.
 *
 * - La bulle suit un ressort qui poursuit sa cible : la position des pages pendant un
 *   glissement de contenu, ou le doigt quand on glisse sur la barre.
 * - Elle s'étire dans le sens du mouvement selon sa vitesse (effet goutte) et grossit
 *   légèrement quand on la touche ; les icônes proches grossissent au passage.
 * - Lâcher sélectionne l'onglet sous le doigt. Un simple toucher fonctionne aussi.
 */
import { useEffect, useRef } from 'react'
import { clamp, MotionValue, prefersReducedMotion, springs, springStep } from '../../lib/motion'
import { haptic } from '../../lib/haptics'
import type { TabDef } from './tabs'

interface Props {
  tabs: TabDef[]
  active: number
  pos: MotionValue
  onSelect: (index: number) => void
  /** Barre réduite (défilement vers le bas) : seul l'onglet actif reste, dans une pastille */
  compact?: boolean
  /** Toucher la pastille réduite la rouvre */
  onExpand?: () => void
}

const PAD = 4 // marge intérieure de la barre (px), identique au CSS

export function TabBar({ tabs, active, pos, onSelect, compact = false, onExpand }: Props) {
  const compactRef = useRef(compact)
  compactRef.current = compact
  const onExpandRef = useRef(onExpand)
  onExpandRef.current = onExpand
  const barRef = useRef<HTMLDivElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const iconRefs = useRef<(HTMLSpanElement | null)[]>([])
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const activeRef = useRef(active)
  activeRef.current = active

  useEffect(() => {
    const bar = barRef.current
    const bubble = bubbleRef.current
    if (!bar || !bubble) return
    const n = tabs.length
    const reduced = prefersReducedMotion()

    let tabW = (bar.clientWidth - PAD * 2) / n
    // État de la simulation (positions en px depuis le bord gauche de la barre)
    let x = PAD + pos.get() * tabW
    let v = 0
    let press = 0 // 0 = relâché, 1 = appuyé (animé)
    let pressV = 0
    let dragging = false
    let fingerX = 0
    let raf = 0
    let last = 0

    const target = () => {
      if (dragging) return clamp(fingerX - tabW / 2, PAD, PAD + (n - 1) * tabW)
      return PAD + clamp(pos.get(), -0.3, n - 0.7) * tabW
    }

    const paint = () => {
      // Étirement façon goutte, proportionnel à la vitesse
      const speed = Math.min(Math.abs(v) / 2400, 1)
      const grow = press * 0.16
      const sx = 1 + speed * 0.32 + grow
      const sy = 1 - speed * 0.16 + grow * 0.9
      bubble.style.width = `${tabW}px`
      bubble.style.transform = `translate3d(${x}px,0,0) scale(${sx},${sy})`
      const center = x + tabW / 2
      for (let i = 0; i < n; i++) {
        const c = PAD + (i + 0.5) * tabW
        const near = Math.max(0, 1 - Math.abs(center - c) / tabW)
        itemRefs.current[i]?.style.setProperty('--hl', near.toFixed(3))
        const icon = iconRefs.current[i]
        if (icon) icon.style.transform = `scale(${1 + near * press * 0.24})`
      }
    }

    const tick = (now: number) => {
      const dt = Math.min(0.064, (now - last) / 1000)
      last = now
      const t = target()
      ;({ x, v } = springStep(x, v, t, dt, springs.bubble))
      const p = springStep(press, pressV, dragging ? 1 : 0, dt, springs.soft)
      press = p.x
      pressV = p.v
      paint()
      const settled =
        Math.abs(x - t) < 0.1 && Math.abs(v) < 1 && Math.abs(press - (dragging ? 1 : 0)) < 0.002 && Math.abs(pressV) < 0.01
      if (settled) {
        x = t
        v = 0
        press = dragging ? 1 : 0
        paint()
        raf = 0
        return
      }
      raf = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (reduced) {
        x = target()
        v = 0
        press = 0
        paint()
        return
      }
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const measure = () => {
      tabW = (bar.clientWidth - PAD * 2) / n
      x = target()
      paint()
    }

    const localX = (e: PointerEvent) => e.clientX - bar.getBoundingClientRect().left

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      // Barre réduite : un toucher la rouvre (sans changer d'onglet)
      if (compactRef.current) {
        onExpandRef.current?.()
        return
      }
      bar.setPointerCapture(e.pointerId)
      bar.classList.add('is-pressed')
      dragging = true
      fingerX = localX(e)
      wake()
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      fingerX = localX(e)
      wake()
    }
    const onUp = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      bar.classList.remove('is-pressed')
      if (e.type === 'pointerup') {
        const index = clamp(Math.floor((localX(e) - PAD) / tabW), 0, n - 1)
        if (index !== activeRef.current) haptic()
        onSelectRef.current(index)
      }
      wake()
    }

    measure()
    const unsub = pos.subscribe(wake)
    const ro = new ResizeObserver(measure)
    ro.observe(bar)
    bar.addEventListener('pointerdown', onDown)
    bar.addEventListener('pointermove', onMove)
    bar.addEventListener('pointerup', onUp)
    bar.addEventListener('pointercancel', onUp)
    return () => {
      cancelAnimationFrame(raf)
      unsub()
      ro.disconnect()
      bar.removeEventListener('pointerdown', onDown)
      bar.removeEventListener('pointermove', onMove)
      bar.removeEventListener('pointerup', onUp)
      bar.removeEventListener('pointercancel', onUp)
    }
  }, [tabs.length, pos])

  return (
    <nav aria-label="Navigation principale">
    <div className={`tabbar${compact ? ' is-compact' : ''}`} ref={barRef} role="tablist" aria-label="Onglets">
      <div className="tabbar-bubble" ref={bubbleRef} aria-hidden="true" />
      {tabs.map((tab, i) => {
        const Icon = tab.icon
        return (
          <button
            key={tab.id}
            id={`tab-${i}`}
            className="tabbar-item"
            role="tab"
            aria-selected={i === active}
            aria-controls={`panel-${i}`}
            ref={(el) => {
              itemRefs.current[i] = el
            }}
            // Le toucher est géré par la barre ; ce clic ne sert qu'au clavier.
            onClick={(e) => {
              if (e.detail === 0) onSelect(i)
            }}
          >
            <span
              className="tabbar-icon"
              ref={(el) => {
                iconRefs.current[i] = el
              }}
            >
              <Icon
                size={24}
                strokeWidth={i === active ? 2.1 : 1.7}
                fill={i === active ? 'currentColor' : 'none'}
                fillOpacity={i === active ? 0.18 : 0}
              />
            </span>
            <span className="tabbar-label">{tab.label}</span>
          </button>
        )
      })}
    </div>
    </nav>
  )
}
