/**
 * Création ou modification d'une charge récurrente :
 * nom, montant, type, fréquence, premier prélèvement (jour + mois de référence),
 * compte, catégorie, Besoin/Envie, fin d'engagement, pause.
 */
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pause, Trash2 } from 'lucide-react'
import { CategoryGrid } from '../../components/saisie/CategoryGrid'
import { AccountChips, DateRow } from '../../components/saisie/parts'
import { Group, MoneyRow, TextRow, ToggleRow } from '../../components/ui/Form'
import { Segmented } from '../../components/ui/Segmented'
import { db } from '../../data/db'
import { useAccounts, useCategoryTree, useDefaultAccountId } from '../../data/hooks'
import { createRecurring, deleteRecurring, setRecurringPaused, updateRecurring } from '../../data/recurring'
import type { Frequency, NeedOrWant, Recurring } from '../../data/types'
import { addDays, todayIso } from '../../lib/dates'
import { monthlyEquivalent } from '../../domain/schedule'
import { formatCents } from '../../lib/format'

export function ChargeEdit({ id, done }: { id: string | null; done: () => void }) {
  const existing = useLiveQuery(async () => (id ? ((await db.recurrings.get(id)) ?? null) : null), [id])
  const tree = useCategoryTree()
  const accounts = useAccounts()
  const defaultAccountId = useDefaultAccountId()

  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [amountOk, setAmountOk] = useState(true)
  const [type, setType] = useState<Recurring['type']>('fixe')
  const [frequency, setFrequency] = useState<Frequency>('mensuelle')
  const [startDate, setStartDate] = useState(todayIso())
  const [accountId, setAccountId] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(null)
  const [kind, setKind] = useState<NeedOrWant>('besoin')
  const [hasEnd, setHasEnd] = useState(false)
  const [endDate, setEndDate] = useState(addDays(todayIso(), 365))

  useEffect(() => {
    if (loaded || existing === undefined || defaultAccountId === undefined) return
    if (existing) {
      setName(existing.name)
      setAmount(existing.amountCents)
      setType(existing.type)
      setFrequency(existing.frequency)
      setStartDate(existing.startDate)
      setAccountId(existing.accountId)
      setCategoryId(existing.categoryId)
      setSubcategoryId(existing.subcategoryId)
      setKind(existing.kind)
      setHasEnd(!!existing.commitmentEndDate)
      if (existing.commitmentEndDate) setEndDate(existing.commitmentEndDate)
    } else {
      setAccountId(defaultAccountId)
    }
    setLoaded(true)
  }, [existing, defaultAccountId, loaded])

  if (!loaded || !tree || !accounts) return null
  if (id && existing === null) return <p className="saisie-hint">Cette charge n'existe plus.</p>

  const category = tree.find((c) => c.id === categoryId)
  const needsSub = !!category && category.subs.some((s) => !s.hidden || s.id === subcategoryId)
  const valid =
    name.trim() !== '' && amountOk && !!amount && amount > 0 && !!accountId && !!category && (!needsSub || !!subcategoryId)

  const setTypeAndCategory = (t: Recurring['type']) => {
    setType(t)
    // Un abonnement va par défaut dans la catégorie Abonnements
    if (t === 'abonnement' && !categoryId && tree.some((c) => c.id === 'cat-abonnements')) setCategoryId('cat-abonnements')
  }

  const save = async () => {
    if (!valid || !category || !accountId || !amount) return
    const input = {
      name,
      amountCents: amount,
      frequency,
      startDate,
      accountId,
      categoryId: category.id,
      subcategoryId: needsSub ? subcategoryId : null,
      kind,
      type,
      commitmentEndDate: hasEnd ? endDate : null,
    }
    if (existing) await updateRecurring(existing.id, input)
    else await createRecurring(input)
    done()
  }

  const day = Number(startDate.slice(8, 10))
  const dayLabel = day === 1 ? '1er' : String(day)
  const rhythm =
    frequency === 'mensuelle'
      ? `Prélevé le ${dayLabel} de chaque mois.`
      : frequency === 'trimestrielle'
        ? `Prélevé le ${dayLabel}, tous les 3 mois à partir de cette date.`
        : `Prélevé chaque année à cette date.`
  const smoothing =
    frequency !== 'mensuelle' && amount ? ` Lissé à ${formatCents(monthlyEquivalent({ amountCents: amount, frequency }))} par mois.` : ''

  return (
    <>
      <Group>
        <TextRow label="Nom" value={name} onChange={setName} placeholder="Ex. Loyer, Netflix" autoFocus={!existing} />
        <MoneyRow
          label="Montant"
          cents={amount}
          onChange={(c, ok) => {
            setAmount(c)
            setAmountOk(ok)
          }}
        />
      </Group>

      <section className="group">
        <Segmented
          label="Type"
          value={type}
          onChange={setTypeAndCategory}
          options={[
            { value: 'fixe', label: 'Charge fixe' },
            { value: 'abonnement', label: 'Abonnement' },
          ]}
        />
        <Segmented
          label="Fréquence"
          value={frequency}
          onChange={setFrequency}
          options={[
            { value: 'mensuelle', label: 'Mensuelle' },
            { value: 'trimestrielle', label: 'Trimestrielle' },
            { value: 'annuelle', label: 'Annuelle' },
          ]}
        />
      </section>

      <Group footer={rhythm + smoothing}>
        <DateRow value={startDate} onChange={setStartDate} label={existing ? 'Prélèvement de référence' : 'Prochain prélèvement'} />
        <AccountChips accounts={accounts} value={accountId} onChange={setAccountId} />
      </Group>

      <section className="group">
        <h3 className="group-title">Catégorie</h3>
        <div className="glass card" style={{ padding: 12 }}>
          <CategoryGrid
            tree={tree}
            categoryId={categoryId}
            subcategoryId={subcategoryId}
            onCategory={(cid) => {
              if (cid !== categoryId) setSubcategoryId(null)
              setCategoryId(cid)
            }}
            onSubcategory={setSubcategoryId}
          />
        </div>
        <Segmented
          label="Besoin ou Envie"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'besoin', label: 'Besoin' },
            { value: 'envie', label: 'Envie' },
          ]}
        />
      </section>

      <Group footer="Pour se souvenir de la date à partir de laquelle on peut résilier. La charge continue ensuite.">
        <ToggleRow label="Fin d'engagement" checked={hasEnd} onChange={setHasEnd} />
        {hasEnd && <DateRow value={endDate} onChange={setEndDate} label="Engagé jusqu'au" />}
      </Group>

      <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
        {existing ? 'Enregistrer' : 'Ajouter la charge'}
      </button>

      {existing && (
        <>
          <Group footer="En pause, plus aucune dépense n'est générée. À la reprise, la période de pause n'est pas rattrapée.">
            <ToggleRow
              label="En pause"
              checked={existing.status === 'pause'}
              onChange={(p) => void setRecurringPaused(existing.id, p)}
              icon={
                <span className="row-icon" style={{ background: '#7a869c' }}>
                  <Pause size={17} strokeWidth={2} />
                </span>
              }
            />
          </Group>
          <button
            className="btn btn-danger btn-block"
            onClick={async () => {
              if (!confirm(`Supprimer « ${existing.name} » ? Les dépenses déjà passées sont conservées.`)) return
              await deleteRecurring(existing.id)
              done()
            }}
          >
            <Trash2 size={18} strokeWidth={1.8} /> Supprimer la charge
          </button>
        </>
      )}
    </>
  )
}
