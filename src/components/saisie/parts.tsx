/** Petits éléments partagés par les formulaires de saisie. */
import { useState, type ReactNode } from 'react'
import { ChevronDown, CircleAlert, CircleCheck } from 'lucide-react'
import type { Account } from '../../data/types'
import { displayKeypad } from '../../lib/keypad'

/** Grand montant affiché pendant la frappe. */
export function AmountDisplay({ text, tone, flash }: { text: string; tone?: 'income'; flash: number }) {
  return (
    <div className={`amount-display${text ? '' : ' is-empty'}${tone === 'income' ? ' is-income' : ''}`}>
      <span className="amount-value num" aria-live="polite">
        {tone === 'income' && text ? '+' : ''}
        {displayKeypad(text)}
      </span>
      <span className="amount-currency">€</span>
      {/* Coche de confirmation, rejouée à chaque enregistrement (clé `flash`) */}
      {flash > 0 && (
        <span key={flash} className="amount-check" aria-hidden="true">
          <CircleCheck size={30} strokeWidth={2} />
        </span>
      )}
    </div>
  )
}

/** Zone dépliable, fermée par défaut, avec un résumé quand elle est fermée. */
export function Disclosure(props: { summary: string; children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className={`disclosure glass${props.open ? ' is-open' : ''}`}>
      <button className="disclosure-head" aria-expanded={props.open} onClick={props.onToggle}>
        <span className="disclosure-title">Détails</span>
        <span className="disclosure-summary">{props.summary}</span>
        <ChevronDown className="disclosure-chevron" size={18} strokeWidth={2} />
      </button>
      {props.open && <div className="disclosure-body">{props.children}</div>}
    </div>
  )
}

/** Choix du compte en pastilles. */
export function AccountChips(props: { accounts: Account[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <div className="row account-row">
      <span className="row-label">Compte</span>
      <div className="account-chips" role="radiogroup" aria-label="Compte">
        {props.accounts.map((a) => (
          <button key={a.id} role="radio" aria-checked={a.id === props.value} onClick={() => props.onChange(a.id)}>
            {a.name}
          </button>
        ))}
      </div>
    </div>
  )
}

export function DateRow(props: { value: string; onChange: (iso: string) => void; label?: string }) {
  return (
    <label className="row">
      <span className="row-label">{props.label ?? 'Date'}</span>
      <input
        type="date"
        className="row-input date-input"
        value={props.value}
        required
        onChange={(e) => e.target.value && props.onChange(e.target.value)}
      />
    </label>
  )
}

/** Message éphémère de confirmation. */
export function useToast() {
  const [toast, setToast] = useState<{ id: number; text: string; warn: boolean } | null>(null)
  const show = (text: string, warn = false) => {
    const id = Date.now()
    setToast({ id, text, warn })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 1800)
  }
  const node = toast && (
    <div key={toast.id} className={`toast glass-float${toast.warn ? ' is-warning' : ''}`} role="status">
      {toast.warn ? <CircleAlert size={18} strokeWidth={2} /> : <CircleCheck size={18} strokeWidth={2} />}
      {toast.text}
    </div>
  )
  return [node, show] as const
}
