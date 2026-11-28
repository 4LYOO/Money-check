/** Liste des comptes bancaires. */
import { Landmark, Plus } from 'lucide-react'
import { Group, money, NavRow } from '../../components/ui/Form'
import { useAccounts, usePersons } from '../../data/hooks'
import type { Navigate } from './routes'

export function Comptes({ navigate }: { navigate: Navigate }) {
  const accounts = useAccounts()
  const persons = usePersons()
  const owner = (id: string) => persons?.find((p) => p.id === id)?.name ?? ''
  if (!accounts) return null
  return (
    <>
      <Group footer="Le solde, facultatif, sert à l'alerte « compte juste ». Il se met à jour à la main ou par l'import CSV.">
        {accounts.map((a) => (
          <NavRow
            key={a.id}
            icon={Landmark}
            iconColor="#2ea4d8"
            label={a.name}
            sub={[a.bank !== a.name ? a.bank : null, owner(a.ownerId)].filter(Boolean).join(' · ')}
            value={<span className="num">{money(a.balanceCents)}</span>}
            onClick={() => navigate({ name: 'compte', id: a.id })}
          />
        ))}
        <button className="row row-button" onClick={() => navigate({ name: 'compte', id: null })}>
          <span className="row-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Plus size={18} strokeWidth={2} />
          </span>
          <span className="row-label" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            Ajouter un compte
          </span>
        </button>
      </Group>
    </>
  )
}
