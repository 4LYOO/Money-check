/** Saisie d'un revenu : même logique que la dépense, adaptée (source, ponctuel ou chaque mois). */
import { useCallback, useState } from 'react'
import { Briefcase, Ellipsis, HandCoins, RotateCcw, Sparkles, Trash2, type LucideIcon } from 'lucide-react'
import { AccountChips, AmountDisplay, DateRow, Disclosure, useToast } from '../../components/saisie/parts'
import { Keypad } from '../../components/saisie/Keypad'
import { TextRow, ToggleRow } from '../../components/ui/Form'
import { createIncome, deleteIncome, INCOME_SOURCES, incomeSourceLabel, updateIncome } from '../../data/incomes'
import { useAccounts, useDefaultAccountId } from '../../data/hooks'
import type { Income, IncomeSource } from '../../data/types'
import { relativeDayLabel, todayIso } from '../../lib/dates'
import { formatCents } from '../../lib/format'
import { haptic } from '../../lib/haptics'
import { centsToKeypad, keypadToCents, pressKey, type Key } from '../../lib/keypad'

const SOURCE_ICONS: Record<IncomeSource, LucideIcon> = {
  salaire: Briefcase,
  aide: HandCoins,
  prime: Sparkles,
  remboursement: RotateCcw,
  autre: Ellipsis,
}

interface Props {
  editing?: Income
  onDone?: () => void
  /** Si vrai, une nouvelle saisie appelle aussi onDone (au lieu de remettre à zéro). */
  doneAfterCreate?: boolean
}

export function IncomeForm({ editing, onDone, doneAfterCreate }: Props) {
  const accounts = useAccounts()
  const defaultAccountId = useDefaultAccountId()
  const [text, setText] = useState(editing ? centsToKeypad(editing.amountCents) : '')
  const [source, setSource] = useState<IncomeSource | null>(editing?.source ?? null)
  const [date, setDate] = useState(editing?.date ?? todayIso())
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId ?? null)
  const [recurring, setRecurring] = useState(editing?.recurring ?? false)
  const [label, setLabel] = useState(editing?.label ?? '')
  const [open, setOpen] = useState(!!editing)
  const [flash, setFlash] = useState(0)
  const [saving, setSaving] = useState(false)
  const [toast, showToast] = useToast()

  const onKey = useCallback((k: Key) => setText((t) => pressKey(t, k)), [])
  if (!accounts || defaultAccountId === undefined) return null

  const account = accountId ?? defaultAccountId
  const cents = keypadToCents(text)
  const missing = !cents ? 'Tapez le montant' : !source ? 'Choisissez la source' : !account ? 'Ajoutez un compte' : null

  const save = async () => {
    if (missing || saving || !source || !account) return
    setSaving(true)
    const input = { source, label, amountCents: cents, accountId: account, date, recurring }
    try {
      if (editing) {
        await updateIncome(editing.id, input)
        onDone?.()
      } else {
        await createIncome(input)
        if (doneAfterCreate) return onDone?.()
        haptic()
        setFlash((f) => f + 1)
        showToast(`+${formatCents(cents)} · ${incomeSourceLabel(source)}`)
        setText('')
        setSource(null)
        setDate(todayIso())
        setAccountId(null)
        setRecurring(false)
        setLabel('')
        setOpen(false)
      }
    } catch (e) {
      alert(`Enregistrement impossible : ${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!editing || !confirm('Supprimer ce revenu ?')) return
    await deleteIncome(editing.id)
    onDone?.()
  }

  const day = Number(date.slice(8, 10))
  const accountName = accounts.find((a) => a.id === account)?.name ?? ''
  const summary = [relativeDayLabel(date), accountName, recurring ? `chaque ${day === 1 ? '1er' : day}` : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="saisie">
      {toast}
      <AmountDisplay text={text} tone="income" flash={flash} />

      <div className="cat-grid" role="radiogroup" aria-label="Source du revenu">
        {INCOME_SOURCES.map((s) => {
          const Icon = SOURCE_ICONS[s.value]
          return (
            <button
              key={s.value}
              role="radio"
              aria-checked={s.value === source}
              className="cat-choice"
              style={{ ['--cat' as string]: 'var(--positive)' }}
              onClick={() => setSource(s.value)}
            >
              <span className="cat-choice-icon">
                <Icon size={22} strokeWidth={1.7} />
              </span>
              <span className="cat-choice-label">{s.label}</span>
            </button>
          )
        })}
      </div>

      <Disclosure summary={summary} open={open} onToggle={() => setOpen((o) => !o)}>
        <DateRow value={date} onChange={setDate} label={recurring ? 'Premier versement' : 'Date'} />
        <AccountChips accounts={accounts} value={account} onChange={setAccountId} />
        <ToggleRow label={`Chaque mois, le ${day === 1 ? '1er' : day}`} checked={recurring} onChange={setRecurring} />
        <TextRow label="Libellé" value={label} onChange={setLabel} placeholder="Facultatif" maxLength={60} />
      </Disclosure>

      <Keypad onKey={onKey} />

      <button className={`kind-button kind-income${missing ? ' is-incomplete' : ''}`} aria-disabled={!!missing} disabled={saving} onClick={() => (missing ? showToast(missing, true) : save())}>
        {editing ? 'Enregistrer' : 'Enregistrer le revenu'}
      </button>

      {editing && (
        <button className="btn btn-danger btn-block" onClick={remove}>
          <Trash2 size={18} strokeWidth={1.8} /> Supprimer le revenu
        </button>
      )}
    </div>
  )
}
