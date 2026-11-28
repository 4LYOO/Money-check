/** Seuil de l'alerte « compte juste » (50 € par défaut). */
import { useEffect, useState } from 'react'
import { Group, MoneyRow } from '../../components/ui/Form'
import { useSettings } from '../../data/hooks'
import { setSetting } from '../../data/settings'

export function Alerte({ done }: { done: () => void }) {
  const settings = useSettings()
  const [value, setValue] = useState<number | null>(null)
  const [ok, setOk] = useState(true)
  useEffect(() => {
    if (settings && value === null) setValue(settings.alertThresholdCents)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings])
  if (!settings) return null
  return (
    <>
      <Group footer="Vous serez prévenus si le solde d'un compte, moins les prélèvements prévus avant le prochain revenu, passe sous ce seuil.">
        <MoneyRow
          label="Seuil"
          cents={value}
          onChange={(c, valid) => {
            setValue(c)
            setOk(valid)
          }}
        />
      </Group>
      <button
        className="btn btn-primary btn-block"
        disabled={!ok || value === null}
        onClick={async () => {
          if (value === null) return
          await setSetting('alertThresholdCents', value)
          done()
        }}
      >
        Enregistrer
      </button>
    </>
  )
}
