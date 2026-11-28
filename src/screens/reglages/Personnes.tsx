/** Prénoms du couple et choix de la personne qui utilise ce téléphone. */
import { useEffect, useState } from 'react'
import { Group, TextRow } from '../../components/ui/Form'
import { Segmented } from '../../components/ui/Segmented'
import { setCurrentPersonId } from '../../data/device'
import { useCurrentPersonId, usePersons } from '../../data/hooks'
import { renamePerson } from '../../data/people'
import type { Person } from '../../data/types'

function NameRow({ person, label }: { person: Person; label: string }) {
  const [name, setName] = useState(person.name)
  useEffect(() => setName(person.name), [person.name])
  const save = () => {
    if (name.trim() && name.trim() !== person.name) void renamePerson(person.id, name)
    else setName(person.name)
  }
  return <TextRow label={label} value={name} onChange={setName} onBlur={save} placeholder="Prénom" />
}

export function Personnes() {
  const persons = usePersons()
  const meId = useCurrentPersonId()
  if (!persons) return null
  return (
    <>
      <Group title="Prénoms" footer="Modifiés sur ce téléphone, ils le seront aussi sur l'autre après la synchro.">
        {persons.map((p, i) => (
          <NameRow key={p.id} person={p} label={`Personne ${i + 1}`} />
        ))}
      </Group>
      {persons.length === 2 && meId && (
        <section className="group">
          <h3 className="group-title">Ce téléphone est utilisé par</h3>
          <Segmented
            label="Personne du téléphone"
            value={meId}
            onChange={(id) => void setCurrentPersonId(id)}
            options={persons.map((p) => ({ value: p.id, label: p.name }))}
          />
          <p className="group-footer">
            Les dépenses saisies ici lui sont attribuées, avec son compte par défaut. Ce choix ne concerne que ce
            téléphone.
          </p>
        </section>
      )}
    </>
  )
}
