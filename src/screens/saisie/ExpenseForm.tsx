/**
 * Saisie d'une dépense en 3 gestes :
 *   1. montant (pavé), 2. catégorie (+ sous-catégorie s'il y en a), 3. Besoin ou Envie → enregistré.
 * En modification, les champs sont pré-remplis et Besoin / Envie enregistre puis ferme.
 */
import { useCallback, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { AccountChips, AmountDisplay, DateRow, Disclosure, useToast } from '../../components/saisie/parts'
import { CategoryGrid } from '../../components/saisie/CategoryGrid'
import { Keypad } from '../../components/saisie/Keypad'
import { MerchantField } from '../../components/saisie/MerchantField'
import { TextRow } from '../../components/ui/Form'
import { createExpense, deleteExpense, updateExpense, type MerchantInfo } from '../../data/expenses'
import { useAccounts, useCategoryTree, useDefaultAccountId, useGoals, useMerchants } from '../../data/hooks'
import { SAVINGS_CATEGORY_ID } from '../../data/defaults'
import type { Expense, NeedOrWant } from '../../data/types'
import { relativeDayLabel, todayIso } from '../../lib/dates'
import { formatCents } from '../../lib/format'
import { haptic } from '../../lib/haptics'
import { centsToKeypad, keypadToCents, pressKey, type Key } from '../../lib/keypad'

interface Props {
  editing?: Expense
  /** Appelé après une modification ou une suppression (ferme la feuille). */
  onDone?: () => void
}

export function ExpenseForm({ editing, onDone }: Props) {
  const tree = useCategoryTree()
  const accounts = useAccounts()
  const merchants = useMerchants()
  const defaultAccountId = useDefaultAccountId()
  const goals = useGoals()

  const [text, setText] = useState(editing ? centsToKeypad(editing.amountCents) : '')
  const [categoryId, setCategoryId] = useState<string | null>(editing?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(editing?.subcategoryId ?? null)
  const [date, setDate] = useState(editing?.date ?? todayIso())
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId ?? null)
  const [merchant, setMerchant] = useState(editing?.merchant ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [goalId, setGoalId] = useState<string | null>(editing?.goalId ?? null)
  const [open, setOpen] = useState(!!editing)
  const [flash, setFlash] = useState(0)
  const [saving, setSaving] = useState(false)
  const [toast, showToast] = useToast()

  const onKey = useCallback((k: Key) => setText((t) => pressKey(t, k)), [])

  if (!tree || !accounts || defaultAccountId === undefined) return null

  const account = accountId ?? defaultAccountId
  const cents = keypadToCents(text)
  const category = tree.find((c) => c.id === categoryId)
  const needsSub = !!category && category.subs.some((s) => !s.hidden || s.id === subcategoryId)
  const missing = !cents
    ? 'Tapez le montant'
    : !category
      ? 'Choisissez une catégorie'
      : needsSub && !subcategoryId
        ? 'Choisissez une sous-catégorie'
        : !account
          ? 'Ajoutez un compte dans les réglages'
          : null

  const pickCategory = (id: string) => {
    if (id !== categoryId) {
      setSubcategoryId(null)
      setGoalId(null)
    }
    setCategoryId(id)
  }

  const pickMerchant = (m: MerchantInfo) => {
    setMerchant(m.name)
    // Suggestion : la catégorie habituelle de ce commerçant, si rien n'est encore choisi
    if (!categoryId && tree.some((c) => c.id === m.categoryId && !c.hidden)) {
      setCategoryId(m.categoryId)
      setSubcategoryId(m.subcategoryId)
    }
  }

  const reset = () => {
    setText('')
    setCategoryId(null)
    setSubcategoryId(null)
    setDate(todayIso())
    setAccountId(null)
    setMerchant('')
    setNote('')
    setGoalId(null)
    setOpen(false)
  }

  const save = async (kind: NeedOrWant) => {
    if (missing || saving || !category || !account) return
    setSaving(true)
    const input = {
      amountCents: cents,
      categoryId: category.id,
      subcategoryId: needsSub ? subcategoryId : null,
      kind,
      date,
      accountId: account,
      merchant,
      note,
      // Versement vers un objectif seulement dans la catégorie Épargne
      goalId: category.id === SAVINGS_CATEGORY_ID ? goalId : null,
    }
    try {
      if (editing) {
        await updateExpense(editing.id, input)
        onDone?.()
      } else {
        await createExpense(input)
        haptic()
        setFlash((f) => f + 1)
        showToast(`${formatCents(cents)} · ${category.name}`)
        reset()
      }
    } catch (e) {
      alert(`Enregistrement impossible : ${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!editing || !confirm('Supprimer cette dépense ?')) return
    await deleteExpense(editing.id)
    onDone?.()
  }

  const accountName = accounts.find((a) => a.id === account)?.name ?? ''
  const summary = [relativeDayLabel(date), accountName, merchant.trim()].filter(Boolean).join(' · ')

  return (
    <div className="saisie">
      {toast}
      <AmountDisplay text={text} flash={flash} />

      <CategoryGrid
        tree={tree}
        categoryId={categoryId}
        subcategoryId={subcategoryId}
        onCategory={pickCategory}
        onSubcategory={setSubcategoryId}
      />

      {categoryId === SAVINGS_CATEGORY_ID && goals && goals.length > 0 && (
        <div className="sub-chips" role="radiogroup" aria-label="Objectif d'épargne">
          {goals.map(({ goal }) => (
            <button
              key={goal.id}
              role="radio"
              aria-checked={goal.id === goalId}
              className="sub-chip"
              style={{ ['--cat' as string]: '#22b3a0' }}
              onClick={() => setGoalId(goal.id === goalId ? null : goal.id)}
            >
              {goal.name}
            </button>
          ))}
        </div>
      )}

      <Disclosure summary={summary} open={open} onToggle={() => setOpen((o) => !o)}>
        <DateRow value={date} onChange={setDate} />
        <AccountChips accounts={accounts} value={account} onChange={setAccountId} />
        <MerchantField value={merchant} merchants={merchants ?? []} onChange={setMerchant} onPick={pickMerchant} />
        <TextRow label="Note" value={note} onChange={setNote} placeholder="Facultatif" maxLength={140} />
      </Disclosure>

      <Keypad onKey={onKey} />

      <div className="kind-buttons">
        {(['besoin', 'envie'] as const).map((k) => (
          <button
            key={k}
            className={`kind-button kind-${k}${editing?.kind === k ? ' is-current' : ''}${missing ? ' is-incomplete' : ''}`}
            aria-disabled={!!missing}
            disabled={saving}
            onClick={() => (missing ? showToast(missing, true) : save(k))}
          >
            {k === 'besoin' ? 'Besoin' : 'Envie'}
          </button>
        ))}
      </div>

      {editing && (
        <button className="btn btn-danger btn-block" onClick={remove}>
          <Trash2 size={18} strokeWidth={1.8} /> Supprimer la dépense
        </button>
      )}
    </div>
  )
}
