/** Contrôle segmenté avec une pastille de verre qui glisse vers l'option choisie. */
import type { LucideIcon } from 'lucide-react'

interface Option<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
}

interface Props<T extends string> {
  value: T
  options: Option<T>[]
  onChange: (v: T) => void
  label: string
}

export function Segmented<T extends string>({ value, options, onChange, label }: Props<T>) {
  const index = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      <div
        className="segmented-thumb"
        style={{
          width: `calc((100% - 6px) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o) => {
        const Icon = o.icon
        return (
          <button key={o.value} role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
            {Icon && <Icon size={16} strokeWidth={1.8} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
