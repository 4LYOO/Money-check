/**
 * Graphiques SVG du design system (sans bibliothèque externe).
 * Règles : barres <= 24 px, bout arrondi 4 px et base carrée, lignes 2 px,
 * grille en filet discret, 2 px d'écart entre les parts, un seul axe.
 * Toucher (ou glisser) sélectionne une valeur ; les animations respectent
 * prefers-reduced-motion (règle globale).
 */
import { useState } from 'react'
import { indexFromPointer } from './ChartCard'

/* ------------------------------------------------------------------ outils */

/** Graduations « propres » de 0 à max (et min si négatif). */
export function niceTicks(min: number, max: number, count = 4) {
  const span = Math.max(1, max - Math.min(0, min))
  const raw = span / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw
  const lo = Math.min(0, Math.floor(min / step) * step)
  const hi = Math.max(step, Math.ceil(max / step) * step)
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return { ticks, lo, hi }
}

/** Montant d'axe compact en euros : 1 200 → "1 200", 15 000 → "15 k". */
export function axisEuros(cents: number) {
  const e = cents / 100
  if (Math.abs(e) >= 10000) return `${Math.round(e / 1000)} k`
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(e)
}

/** Chemin d'une barre verticale : bout arrondi (4 px), base carrée. */
function barPath(x: number, y0: number, y1: number, w: number) {
  const r = Math.min(4, w / 2, Math.abs(y1 - y0))
  if (Math.abs(y1 - y0) < 0.5) return ''
  if (y1 < y0) {
    // vers le haut
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
  }
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`
}

/* ---------------------------------------------------------- colonnes */

export interface Series {
  label: string
  color: string
  values: number[]
}

/**
 * Colonnes groupées (une ou plusieurs séries) sur un seul axe.
 * `format` met en forme l'axe ; `selected` / `onSelect` pilotent la lecture.
 */
export function Columns(props: {
  labels: string[]
  series: Series[]
  format?: (v: number) => string
  selected: number | null
  onSelect: (i: number | null) => void
  height?: number
}) {
  const { labels, series } = props
  const W = 340
  const H = props.height ?? 180
  const left = 40
  const bottom = 22
  const top = 8
  const n = labels.length
  const all = series.flatMap((s) => s.values)
  const { ticks, lo, hi } = niceTicks(Math.min(0, ...all), Math.max(0, ...all))
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom)
  const band = (W - left) / n
  const barW = Math.min(24, (band * 0.7) / series.length - 2)
  const groupW = series.length * barW + (series.length - 1) * 2
  const fmt = props.format ?? axisEuros

  return (
    <svg
      className="chart-svg"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      data-no-swipe
      onPointerDown={(e) => props.onSelect(indexFromPointer(e, n, left, W - left))}
      onPointerMove={(e) => e.buttons && props.onSelect(indexFromPointer(e, n, left, W - left))}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line className={t === 0 ? 'chart-baseline' : 'chart-grid'} x1={left} x2={W} y1={y(t)} y2={y(t)} />
          <text className="chart-axis" x={left - 6} y={y(t) + 4} textAnchor="end">
            {fmt(t)}
          </text>
        </g>
      ))}
      {labels.map((l, i) => {
        const gx = left + band * i + (band - groupW) / 2
        return (
          <g key={l} className={`chart-group${props.selected === i ? ' is-selected' : ''}${props.selected !== null && props.selected !== i ? ' is-dim' : ''}`}>
            {props.selected === i && <rect className="chart-hover" x={left + band * i} y={top} width={band} height={H - top - bottom} rx={6} />}
            {series.map((s, k) => (
              <path
                key={s.label}
                className="chart-bar"
                style={{ fill: s.color, animationDelay: `${i * 30}ms` }}
                d={barPath(gx + k * (barW + 2), y(0), y(s.values[i] ?? 0), barW)}
              />
            ))}
            <text className="chart-axis" x={left + band * i + band / 2} y={H - 6} textAnchor="middle">
              {l}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ---------------------------------------------------------- courbes */

/** Courbes sur un seul axe, avec réticule vertical qui suit le doigt. */
export function Lines(props: {
  count: number
  series: { label: string; color: string; values: (number | null)[]; muted?: boolean }[]
  xLabel: (i: number) => string
  selected: number | null
  onSelect: (i: number | null) => void
}) {
  const W = 340
  const H = 180
  const left = 40
  const bottom = 22
  const top = 10
  const all = props.series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const { ticks, lo, hi } = niceTicks(0, Math.max(0, ...all))
  const x = (i: number) => left + (i / Math.max(1, props.count - 1)) * (W - left - 8)
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom)
  const idx = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    return Math.max(0, Math.min(props.count - 1, Math.round(((px - left) / (W - left - 8)) * (props.count - 1))))
  }
  const xTicks = [0, Math.floor((props.count - 1) / 2), props.count - 1]

  return (
    <svg
      className="chart-svg"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      data-no-swipe
      onPointerDown={(e) => props.onSelect(idx(e))}
      onPointerMove={(e) => e.buttons && props.onSelect(idx(e))}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line className={t === 0 ? 'chart-baseline' : 'chart-grid'} x1={left} x2={W} y1={y(t)} y2={y(t)} />
          <text className="chart-axis" x={left - 6} y={y(t) + 4} textAnchor="end">
            {axisEuros(t)}
          </text>
        </g>
      ))}
      {xTicks.map((i) => (
        <text key={i} className="chart-axis" x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === props.count - 1 ? 'end' : 'middle'}>
          {props.xLabel(i)}
        </text>
      ))}
      {props.series.map((s) => {
        const pts = s.values.map((v, i) => (v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
        const d = pts.reduce<string>((acc, p, i) => (p === null ? acc : `${acc}${acc && pts[i - 1] !== null ? 'L' : 'M'}${p}`), '')
        const lastI = s.values.reduce<number>((li, v, i) => (v !== null ? i : li), -1)
        return (
          <g key={s.label}>
            <path className={`chart-line${s.muted ? ' is-muted' : ''}`} d={d} style={{ stroke: s.color }} pathLength={1} />
            {lastI >= 0 && <circle className="chart-dot" cx={x(lastI)} cy={y(s.values[lastI]!)} r={4} style={{ fill: s.color }} />}
          </g>
        )
      })}
      {props.selected !== null && (
        <g>
          <line className="chart-crosshair" x1={x(props.selected)} x2={x(props.selected)} y1={top} y2={H - bottom} />
          {props.series.map((s) =>
            s.values[props.selected!] !== null && s.values[props.selected!] !== undefined ? (
              <circle key={s.label} className="chart-dot" cx={x(props.selected!)} cy={y(s.values[props.selected!]!)} r={4.5} style={{ fill: s.color }} />
            ) : null,
          )}
        </g>
      )}
    </svg>
  )
}

/* ---------------------------------------------------------- anneau */

export interface Slice {
  id: string
  label: string
  value: number
  color: string
}

/** Anneau : parts séparées par 2 px, toucher une part la met en avant. */
export function Donut(props: { slices: Slice[]; selected: string | null; onSelect: (id: string | null) => void; center: React.ReactNode }) {
  const total = props.slices.reduce((s, x) => s + x.value, 0)
  const R = 70
  const C = 2 * Math.PI * R
  const gap = props.slices.length > 1 ? 2 : 0
  let acc = 0
  return (
    <div className="donut" data-no-swipe>
      <svg viewBox="0 0 180 180" className="donut-svg" role="img">
        <circle cx={90} cy={90} r={R} className="donut-track" />
        {total > 0 &&
          props.slices.map((s, i) => {
            const len = (s.value / total) * C
            const dash = Math.max(0, len - gap)
            const el = (
              <circle
                key={s.id}
                cx={90}
                cy={90}
                r={R}
                className={`donut-slice${props.selected === s.id ? ' is-selected' : ''}${props.selected && props.selected !== s.id ? ' is-dim' : ''}`}
                style={{ stroke: s.color, strokeDasharray: `${dash} ${C - dash}`, strokeDashoffset: -acc, animationDelay: `${i * 40}ms` }}
                onClick={() => props.onSelect(props.selected === s.id ? null : s.id)}
                aria-label={`${s.label} : ${Math.round((s.value / total) * 100)} %`}
              />
            )
            acc += len
            return el
          })}
      </svg>
      <div className="donut-center">{props.center}</div>
    </div>
  )
}

/* ---------------------------------------------------------- barre segmentée */

/** Barre segmentée (un tout découpé en parts), avec part touchée mise en avant. */
export function SegmentedBar(props: { parts: Slice[]; format: (v: number) => string }) {
  const [sel, setSel] = useState<string | null>(null)
  const total = props.parts.reduce((s, p) => s + p.value, 0)
  if (total <= 0) return <div className="segbar is-empty" />
  return (
    <div className="segbar" data-no-swipe>
      {props.parts
        .filter((p) => p.value > 0)
        .map((p) => {
          const share = p.value / total
          return (
            <button
              key={p.id}
              className={`segbar-part${sel === p.id ? ' is-selected' : ''}${/viz-[2-5]\)/.test(p.color) ? ' ink-dark-light' : ''}`}
              style={{ flexGrow: share, background: p.color }}
              aria-label={`${p.label} : ${props.format(p.value)} (${Math.round(share * 100)} %)`}
              onClick={() => setSel(sel === p.id ? null : p.id)}
            >
              {share >= 0.14 && <span>{Math.round(share * 100)} %</span>}
            </button>
          )
        })}
    </div>
  )
}

/* ---------------------------------------------------------- barres horizontales */

/** Classement en barres horizontales (une seule série, une seule couleur). */
export function RankBars(props: { items: { label: string; value: number; sub?: string }[]; color: string; format: (v: number) => string }) {
  const max = Math.max(1, ...props.items.map((i) => i.value))
  return (
    <ol className="rank">
      {props.items.map((it, i) => (
        <li key={it.label} className="rank-row">
          <span className="rank-pos num">{i + 1}</span>
          <span className="rank-body">
            <span className="rank-top">
              <span className="rank-label">{it.label}</span>
              <span className="rank-value num">{props.format(it.value)}</span>
            </span>
            <span className="rank-track">
              <span className="rank-fill" style={{ transform: `scaleX(${it.value / max})`, background: props.color, animationDelay: `${i * 40}ms` }} />
            </span>
            {it.sub && <span className="rank-sub">{it.sub}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}

/* ---------------------------------------------------------- carte de chaleur */

/** Carte de chaleur séquentielle (une teinte, du clair au foncé). */
export function Heatmap(props: {
  rows: { key: string; label: string; cells: number[] }[]
  max: number
  columns: string[]
  selected: [number, number] | null
  onSelect: (rc: [number, number] | null) => void
}) {
  return (
    <div className="heat" data-no-swipe role="grid">
      <span />
      {props.columns.map((c, i) => (
        <span key={i} className="heat-col">
          {c}
        </span>
      ))}
      {props.rows.map((r, ri) => (
        <div key={r.key} className="heat-row" role="row">
          <span className="heat-label">{r.label}</span>
          {r.cells.map((v, ci) => {
            const t = props.max > 0 ? v / props.max : 0
            // 0 → surface, sinon de l'étape claire à l'étape foncée de la rampe bleue
            const step = v === 0 ? 0 : Math.min(6, 1 + Math.floor(t * 6))
            return (
              <button
                key={ci}
                className={`heat-cell heat-${step}${props.selected?.[0] === ri && props.selected?.[1] === ci ? ' is-selected' : ''}`}
                aria-label={`${r.label}, ${props.columns[ci]}`}
                onClick={() => props.onSelect(props.selected?.[0] === ri && props.selected?.[1] === ci ? null : [ri, ci])}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}
