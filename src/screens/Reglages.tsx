/**
 * Réglages (feuille modale). Étape 0 : apparence et état du stockage.
 * Les autres sections (personnes, comptes, catégories, synchro...) arrivent aux étapes suivantes.
 */
import { useEffect, useState } from 'react'
import { HardDrive, Info, Moon, ShieldCheck, Smartphone, Sun, SunMoon } from 'lucide-react'
import { Segmented } from '../components/ui/Segmented'
import type { ThemePreference } from '../lib/theme'
import { isStandalone, requestPersistentStorage, type PersistState } from '../lib/pwa'

interface Props {
  theme: ThemePreference
  onThemeChange: (t: ThemePreference) => void
}

const PERSIST_LABEL: Record<PersistState, string> = {
  persistant: 'Protégé',
  'non-persistant': 'Non garanti',
  indisponible: 'Indisponible',
}

export function Reglages({ theme, onThemeChange }: Props) {
  const [persist, setPersist] = useState<PersistState | null>(null)

  useEffect(() => {
    requestPersistentStorage().then(setPersist)
  }, [])

  return (
    <>
      <section className="group">
        <h3 className="group-title">Apparence</h3>
        <Segmented
          label="Apparence"
          value={theme}
          onChange={onThemeChange}
          options={[
            { value: 'auto', label: 'Auto', icon: SunMoon },
            { value: 'light', label: 'Clair', icon: Sun },
            { value: 'dark', label: 'Sombre', icon: Moon },
          ]}
        />
      </section>

      <section className="group">
        <h3 className="group-title">Confidentialité</h3>
        <div className="list glass">
          <div className="row">
            <span className="row-icon" style={{ background: 'var(--positive)' }}>
              <ShieldCheck size={18} strokeWidth={2} />
            </span>
            <span className="row-label">Données</span>
            <span className="row-value">Sur ce téléphone</span>
          </div>
          <div className="row">
            <span className="row-icon" style={{ background: '#8e7cf6' }}>
              <HardDrive size={18} strokeWidth={2} />
            </span>
            <span className="row-label">Stockage</span>
            <span className="row-value">{persist ? PERSIST_LABEL[persist] : '…'}</span>
          </div>
          <div className="row">
            <span className="row-icon" style={{ background: '#f59e0b' }}>
              <Smartphone size={18} strokeWidth={2} />
            </span>
            <span className="row-label">Mode</span>
            <span className="row-value">{isStandalone() ? 'Écran d’accueil' : 'Navigateur'}</span>
          </div>
        </div>
        <p className="group-footer">
          Aucune donnée ne quitte le téléphone. Installée sur l'écran d'accueil, l'appli demande à iOS de ne pas
          effacer ses données.
        </p>
      </section>

      <section className="group">
        <h3 className="group-title">À propos</h3>
        <div className="list glass">
          <div className="row">
            <span className="row-icon">
              <Info size={18} strokeWidth={2} />
            </span>
            <span className="row-label">Version</span>
            <span className="row-value num">{__APP_VERSION__}</span>
          </div>
        </div>
      </section>
    </>
  )
}
