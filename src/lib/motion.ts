/**
 * Petits outils d'animation, sans dépendance.
 * - MotionValue : une valeur observable modifiée à chaque image sans re-rendu React.
 * - animateSpring : animation à ressort (oscillateur amorti) pilotée par requestAnimationFrame.
 */

type Listener = (v: number) => void

export class MotionValue {
  private value: number
  private listeners = new Set<Listener>()

  constructor(initial: number) {
    this.value = initial
  }

  get() {
    return this.value
  }

  set(v: number) {
    this.value = v
    this.listeners.forEach((l) => l(v))
  }

  subscribe(l: Listener) {
    this.listeners.add(l)
    return () => {
      this.listeners.delete(l)
    }
  }
}

export interface SpringOptions {
  stiffness?: number // raideur
  damping?: number // amortissement
  mass?: number
}

/** Préréglages : réponse vive, sans rebond excessif (style iOS). */
export const springs = {
  page: { stiffness: 380, damping: 38, mass: 1 },
  bubble: { stiffness: 420, damping: 26, mass: 1 },
  soft: { stiffness: 220, damping: 26, mass: 1 },
} satisfies Record<string, SpringOptions>

/** Avance une simulation de ressort d'un pas dt (secondes). */
export function springStep(
  x: number,
  v: number,
  target: number,
  dt: number,
  { stiffness = 300, damping = 30, mass = 1 }: SpringOptions,
) {
  // Intégration en sous-pas pour rester stable même si une image est en retard.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    const force = -stiffness * (x - target) - damping * v
    v += (force / mass) * h
    x += v * h
  }
  return { x, v }
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Anime `value` jusqu'à `to`. `velocity` en unités par seconde.
 * Renvoie une fonction d'annulation.
 */
export function animateSpring(
  value: MotionValue,
  to: number,
  { velocity = 0, onComplete, ...opts }: SpringOptions & { velocity?: number; onComplete?: () => void } = {},
) {
  if (prefersReducedMotion()) {
    value.set(to)
    onComplete?.()
    return () => {}
  }
  let x = value.get()
  let v = velocity
  let last = performance.now()
  let raf = 0
  const tick = (now: number) => {
    const dt = Math.min(0.064, (now - last) / 1000)
    last = now
    ;({ x, v } = springStep(x, v, to, dt, opts))
    if (Math.abs(x - to) < 0.0005 && Math.abs(v) < 0.005) {
      value.set(to)
      onComplete?.()
      return
    }
    value.set(x)
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Résistance élastique au-delà des bords (comme le rebond iOS). */
export function rubberBand(overflow: number, dimension: number, c = 0.55) {
  const sign = Math.sign(overflow)
  const d = Math.abs(overflow)
  return sign * (1 - 1 / ((d * c) / dimension + 1)) * dimension
}
