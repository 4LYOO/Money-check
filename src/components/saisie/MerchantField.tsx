/** Champ commerçant avec suggestions tirées de l'historique. */
import { useMemo, useState } from 'react'
import { Store } from 'lucide-react'
import { suggestMerchants, type MerchantInfo } from '../../data/expenses'

interface Props {
  value: string
  merchants: MerchantInfo[]
  onChange: (v: string) => void
  /** Appelé quand on choisit une suggestion (permet de proposer sa catégorie). */
  onPick: (m: MerchantInfo) => void
}

export function MerchantField({ value, merchants, onChange, onPick }: Props) {
  const [focused, setFocused] = useState(false)
  const suggestions = useMemo(() => suggestMerchants(merchants, value), [merchants, value])
  const show = focused && suggestions.length > 0

  return (
    <div className="merchant">
      <label className="row">
        <span className="row-icon" style={{ background: '#ef8a3c' }}>
          <Store size={17} strokeWidth={2} />
        </span>
        <span className="row-label">Commerçant</span>
        <input
          className="row-input"
          value={value}
          placeholder="Facultatif"
          maxLength={60}
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="done"
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          // Petit délai : laisse le temps au toucher sur une suggestion d'arriver
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </label>
      {show && (
        <div className="merchant-suggestions" role="listbox" aria-label="Suggestions">
          {suggestions.map((m) => (
            <button
              key={m.name}
              role="option"
              aria-selected={false}
              className="merchant-suggestion"
              onPointerDown={(e) => e.preventDefault()} // garde le focus le temps du choix
              onClick={() => {
                onPick(m)
                ;(document.activeElement as HTMLElement | null)?.blur()
              }}
            >
              {m.name}
              <span>{m.count > 1 ? `${m.count} fois` : '1 fois'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
