/** Création ou modification d'un compte : nom, banque, titulaire, solde. */
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Group, MoneyRow, TextRow } from '../../components/ui/Form'
import { Segmented } from '../../components/ui/Segmented'
import { db } from '../../data/db'
import { useCurrentPersonId, usePersons } from '../../data/hooks'
import { createAccount, deleteAccount, updateAccount } from '../../data/people'

export function CompteEdit({ id, done }: { id: string | null; done: () => void }) {
  const account = useLiveQuery(async () => (id ? ((await db.accounts.get(id)) ?? null) : null), [id])
  const persons = usePersons()
  const meId = useCurrentPersonId()
  const [name, setName] = useState('')
  const [bank, setBank] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [balance, setBalance] = useState<number | null>(null)
  const [balanceOk, setBalanceOk] = useState(true)
  const [loaded, setLoaded] = useState(false)

  // Remplit le formulaire une seule fois, à l'ouverture
  useEffect(() => {
    if (loaded || account === undefined || !persons || meId === undefined) return
    if (account) {
      setName(account.name)
      setBank(account.bank)
      setOwnerId(account.ownerId)
      setBalance(account.balanceCents)
    } else {
      setOwnerId(meId ?? persons[0]?.id ?? '')
    }
    setLoaded(true)
  }, [account, persons, meId, loaded])

  if (!loaded || !persons) return null
  const valid = name.trim() !== '' && ownerId !== '' && balanceOk

  const save = async () => {
    if (!valid) return
    const data = { name, bank: bank.trim() || name, ownerId, balanceCents: balance }
    if (account) await updateAccount(account.id, data)
    else await createAccount(data)
    done()
  }

  const remove = async () => {
    if (!account) return
    if (!confirm(`Supprimer le compte « ${account.name} » ? Les dépenses déjà saisies sont conservées.`)) return
    await deleteAccount(account.id)
    done()
  }

  return (
    <>
      <Group>
        <TextRow label="Nom" value={name} onChange={setName} placeholder="Ex. Compte joint" autoFocus={!account} />
        <TextRow label="Banque" value={bank} onChange={setBank} placeholder="Ex. CIC" />
      </Group>
      <section className="group">
        <h3 className="group-title">Titulaire</h3>
        <Segmented
          label="Titulaire"
          value={ownerId}
          onChange={setOwnerId}
          options={persons.map((p) => ({ value: p.id, label: p.name }))}
        />
      </section>
      <Group
        title="Solde"
        footer={
          account?.balanceUpdatedAt
            ? `Mis à jour le ${new Date(account.balanceUpdatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`
            : 'Facultatif. Utile pour être prévenu quand le compte risque d’être juste.'
        }
      >
        <MoneyRow
          label="Solde actuel"
          cents={balance}
          placeholder="Facultatif"
          allowNegative
          onChange={(c, ok) => {
            setBalance(c)
            setBalanceOk(ok)
          }}
        />
      </Group>
      <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
        {account ? 'Enregistrer' : 'Ajouter le compte'}
      </button>
      {account && (
        <button className="btn btn-danger btn-block" onClick={remove}>
          Supprimer le compte
        </button>
      )}
    </>
  )
}
