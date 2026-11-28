/**
 * Cadre commun des graphiques : titre, lecture de la valeur touchée, légende,
 * et vue tableau (les valeurs restent lisibles sans toucher le graphique).
 */
import { useState, type ReactNode } from 'react'
import { Table2 } from 'lucide-react'

export interface LegendItem {
  label: string
  color: string
  shape?: 'rect' | 'line'
}

interface Props {
  title: string
  subtitle?: string
  /** Lecture de la valeur sélectionnée (ou résumé par défaut). */
  readout?: ReactNode
  legend?: LegendItem[]
  table?: { head: string[]; rows: (string | number)[][] }
  children: ReactNode
}

export function ChartCard({ title, subtitle, readout, legend, table, children }: Props) {
  const [showTable, setShowTable] = useState(false)
  return (
    <section className="glass card chart-card">
      <header className="chart-head">
        <div>
          <h2 className="chart-title">{title}</h2>
          {subtitle && <p className="chart-subtitle">{subtitle}</p>}
        </div>
        {table && (
          <button
            className={`chart-table-toggle${showTable ? ' is-on' : ''}`}
            aria-pressed={showTable}
            aria-label={showTable ? 'Revenir au graphique' : 'Voir les données'}
            onClick={() => setShowTable((s) => !s)}
          >
            <Table2 size={16} strokeWidth={1.8} />
            Données
          </button>
        )}
      </header>
      {readout !== undefined && <div className="chart-readout">{readout}</div>}
      {showTable && table ? (
        <div className="chart-table-wrap" data-no-swipe>
          <table className="chart-table">
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className={j > 0 ? 'num' : undefined}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
      {legend && legend.length > 1 && !showTable && (
        <ul className="chart-legend">
          {legend.map((l) => (
            <li key={l.label}>
              <i className={`legend-key legend-${l.shape ?? 'rect'}`} style={{ background: l.color }} />
              {l.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Index de la colonne la plus proche du doigt (pour toucher ou glisser sur un graphique). */
export function indexFromPointer(e: React.PointerEvent<SVGSVGElement>, count: number, left: number, width: number) {
  const r = e.currentTarget.getBoundingClientRect()
  const x = ((e.clientX - r.left) / r.width) * e.currentTarget.viewBox.baseVal.width
  return Math.max(0, Math.min(count - 1, Math.floor(((x - left) / width) * count)))
}
