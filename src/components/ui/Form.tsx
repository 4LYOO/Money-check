/**
 * Éléments de formulaire au style iOS, posés dans des listes en verre (.list.glass).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { centsToInput, formatCents, parseEurosToCents } from '../../lib/format'

/** Ligne de texte modifiable : libellé à gauche, champ à droite. */
export function TextRow(props: {
  label: string
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  placeholder?: string
  autoFocus?: boolean
  maxLength?: number
}) {
  return (
    <label className="row">
      <span className="row-label">{props.label}</span>
      <input
        className="row-input"
        value={props.value}
        placeholder={props.placeholder}
        autoFocus={props.autoFocus}
        maxLength={props.maxLength ?? 40}
        autoComplete="off"
        autoCorrect="off"
        enterKeyHint="done"
        onChange={(e) => props.onChange(e.target.value)}
        onBlur={props.onBlur}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

/**
 * Ligne de montant en euros. Le texte saisi est gardé tel quel pendant la frappe ;
 * `onChange` reçoit des centimes (ou null si vide), et `valid` dit si la saisie est correcte.
 */
export function MoneyRow(props: {
  label: string
  cents: number | null
  onChange: (cents: number | null, valid: boolean) => void
  placeholder?: string
  allowNegative?: boolean
}) {
  const [text, setText] = useState(centsToInput(props.cents))
  // Si la valeur change de l'extérieur (ex. synchro), on met le champ à jour
  useEffect(() => {
    const parsed = text.trim() === '' ? null : parseEurosToCents(text)
    if (parsed !== props.cents) setText(centsToInput(props.cents))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.cents])

  const parsed = text.trim() === '' ? null : parseEurosToCents(text)
  const invalid = text.trim() !== '' && (parsed === null || (!props.allowNegative && parsed < 0))
  return (
    <label className="row">
      <span className="row-label">{props.label}</span>
      <input
        className={`row-input num${invalid ? ' is-invalid' : ''}`}
        inputMode="decimal"
        value={text}
        placeholder={props.placeholder ?? '0,00'}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => {
          const t = e.target.value
          setText(t)
          const p = t.trim() === '' ? null : parseEurosToCents(t)
          const ok = t.trim() === '' || (p !== null && (props.allowNegative || p >= 0))
          props.onChange(ok ? p : null, ok)
        }}
        onBlur={() => {
          if (!invalid && parsed !== null) setText(centsToInput(parsed))
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <span className="row-suffix">€</span>
    </label>
  )
}

/** Interrupteur iOS. */
export function ToggleRow(props: { label: string; checked: boolean; onChange: (v: boolean) => void; icon?: ReactNode }) {
  return (
    <label className="row">
      {props.icon}
      <span className="row-label">{props.label}</span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
    </label>
  )
}

/** Ligne cliquable qui mène à une sous-page. */
export function NavRow(props: {
  label: string
  value?: ReactNode
  icon?: LucideIcon
  iconColor?: string
  onClick: () => void
  sub?: string
}) {
  const Icon = props.icon
  return (
    <button className="row row-button" onClick={props.onClick}>
      {Icon && (
        <span className="row-icon" style={props.iconColor ? { background: props.iconColor } : undefined}>
          <Icon size={18} strokeWidth={2} />
        </span>
      )}
      <span className="row-label">
        {props.label}
        {props.sub && <span className="row-sub">{props.sub}</span>}
      </span>
      {props.value !== undefined && <span className="row-value">{props.value}</span>}
      <ChevronRight className="row-chevron" size={18} strokeWidth={2} />
    </button>
  )
}

export function Group(props: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="group">
      {props.title && <h3 className="group-title">{props.title}</h3>}
      <div className="list glass">{props.children}</div>
      {props.footer && <p className="group-footer">{props.footer}</p>}
    </section>
  )
}

export const money = (cents: number | null | undefined) => (cents === null || cents === undefined ? '—' : formatCents(cents))
