/**
 * Page d'accueil des Réglages et aiguillage vers les sous-pages.
 * Les sections Revenus récurrents, Synchro, Import CSV et Sauvegarde arriveront avec leurs étapes.
 */
import { useEffect, useState } from 'react'
import { Archive, ArchiveRestore, Banknote, FileSpreadsheet, RefreshCw, Bell, HardDrive, Info, Landmark, Moon, ShieldCheck, Smartphone, Sun, SunMoon, Tags, Users } from 'lucide-react'
import { Segmented } from '../../components/ui/Segmented'
import { Group, money, NavRow } from '../../components/ui/Form'
import { useAccounts, useCategoryTree, useCurrentPersonId, useIncomes, usePersons, useSettings } from '../../data/hooks'
import type { ThemePreference } from '../../lib/theme'
import { isStandalone, requestPersistentStorage, type PersistState } from '../../lib/pwa'
import type { Navigate, SettingsRoute } from './routes'
import { Personnes } from './Personnes'
import { Comptes } from './Comptes'
import { CompteEdit } from './CompteEdit'
import { Categories } from './Categories'
import { CategorieEdit } from './CategorieEdit'
import { Alerte } from './Alerte'
import { lazy, Suspense } from 'react'
import { syncLabel, useSyncState } from './syncState'
// Écrans chargés à la demande (liste de mots, QR code, lecteur CSV)
const Synchro = lazy(() => import('./Synchro').then((m) => ({ default: m.Synchro })))
const ImportCsv = lazy(() => import('./ImportCsv').then((m) => ({ default: m.ImportCsv })))
import { ExportBackup, lastBackupLabel, RestoreBackup, useLastBackup } from './Sauvegarde'
import { Revenus } from './Revenus'
import { IncomeForm } from '../saisie/IncomeForm'
import { RevenuEdit } from './Revenus'

interface Props {
  route: SettingsRoute
  navigate: Navigate
  back: () => void
  isBack: boolean
  theme: ThemePreference
  onThemeChange: (t: ThemePreference) => void
}

/** Affiche la page correspondant à la route courante, avec une animation selon le sens. */
export function SettingsRouter({ route, navigate, back, isBack, theme, onThemeChange }: Props) {
  let page
  switch (route.name) {
    case 'root':
      page = <ReglagesRoot navigate={navigate} theme={theme} onThemeChange={onThemeChange} />
      break
    case 'personnes':
      page = <Personnes />
      break
    case 'comptes':
      page = <Comptes navigate={navigate} />
      break
    case 'compte':
      page = <CompteEdit id={route.id} done={back} />
      break
    case 'categories':
      page = <Categories navigate={navigate} />
      break
    case 'categorie':
      page = <CategorieEdit id={route.id} done={back} />
      break
    case 'alerte':
      page = <Alerte done={back} />
      break
    case 'import':
      page = <ImportCsv />
      break
    case 'synchro':
      page = <Synchro />
      break
    case 'export':
      page = <ExportBackup />
      break
    case 'restore':
      page = <RestoreBackup />
      break
    case 'revenus':
      page = <Revenus navigate={navigate} />
      break
    case 'revenu':
      page = route.id ? <RevenuEdit id={route.id} done={back} /> : <IncomeForm onDone={back} doneAfterCreate />
      break
  }
  const key = route.name + ('id' in route ? `-${route.id}` : '')
  return (
    <div key={key} className={`sheet-page${isBack ? ' is-back' : ''}`}>
      <Suspense fallback={null}>{page}</Suspense>
    </div>
  )
}

const PERSIST_LABEL: Record<PersistState, string> = {
  persistant: 'Protégé',
  'non-persistant': 'Non garanti',
  indisponible: 'Indisponible',
}

function ReglagesRoot({
  navigate,
  theme,
  onThemeChange,
}: {
  navigate: Navigate
  theme: ThemePreference
  onThemeChange: (t: ThemePreference) => void
}) {
  const [persist, setPersist] = useState<PersistState | null>(null)
  const persons = usePersons()
  const meId = useCurrentPersonId()
  const accounts = useAccounts()
  const cats = useCategoryTree()
  const settings = useSettings()
  const incomes = useIncomes()
  const lastBackup = useLastBackup()
  const sync = useSyncState()
  const me = persons?.find((p) => p.id === meId)
  const partner = persons?.find((p) => p.id !== meId)

  useEffect(() => {
    requestPersistentStorage().then(setPersist)
  }, [])

  return (
    <>
      {me && (
        <button className="profile-card glass row-button" onClick={() => navigate({ name: 'personnes' })}>
          <span className="avatar">{me.name.charAt(0).toUpperCase()}</span>
          <span style={{ flex: 1 }}>
            <strong>{me.name}</strong>
            <span className="profile-sub">Ce téléphone{partner ? ` · en couple avec ${partner.name}` : ''}</span>
          </span>
        </button>
      )}

      <Group title="Couple">
        <NavRow icon={Users} label="Personnes et téléphone" onClick={() => navigate({ name: 'personnes' })} />
        <NavRow
          icon={Landmark}
          iconColor="#2ea4d8"
          label="Comptes"
          value={accounts?.length ?? ''}
          onClick={() => navigate({ name: 'comptes' })}
        />
        <NavRow
          icon={Tags}
          iconColor="#9b6cf0"
          label="Catégories et budgets"
          value={cats?.length ?? ''}
          onClick={() => navigate({ name: 'categories' })}
        />
        <NavRow
          icon={Banknote}
          iconColor="var(--positive)"
          label="Revenus"
          value={incomes?.length ? incomes.length : ''}
          onClick={() => navigate({ name: 'revenus' })}
        />
        <NavRow
          icon={Bell}
          iconColor="#ef8a3c"
          label="Seuil d'alerte"
          value={settings ? money(settings.alertThresholdCents) : ''}
          onClick={() => navigate({ name: 'alerte' })}
        />
      </Group>

      <Group title="Entre nos deux iPhone">
        <NavRow
          icon={RefreshCw}
          iconColor={sync?.status && !sync.status.ok ? 'var(--warning)' : 'var(--accent-fill)'}
          label="Synchro chiffrée"
          value={syncLabel(sync)}
          onClick={() => navigate({ name: 'synchro' })}
        />
      </Group>

      <Group title="Relevés bancaires" footer="La Banque Postale, Revolut, CIC ou autre : lu sur le téléphone, rien n'est envoyé.">
        <NavRow icon={FileSpreadsheet} iconColor="#2ea4d8" label="Importer un relevé CSV" onClick={() => navigate({ name: 'import' })} />
      </Group>

      <Group title="Sauvegarde" footer="Fichier chiffré par un mot de passe, à ranger où vous voulez.">
        <NavRow
          icon={Archive}
          iconColor="#22b3a0"
          label="Exporter une sauvegarde"
          sub={`Dernière : ${lastBackupLabel(lastBackup)}`}
          onClick={() => navigate({ name: 'export' })}
        />
        <NavRow icon={ArchiveRestore} iconColor="#7a869c" label="Restaurer une sauvegarde" onClick={() => navigate({ name: 'restore' })} />
      </Group>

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

      <Group
        title="Confidentialité"
        footer="Aucune donnée ne quitte le téléphone. Installée sur l'écran d'accueil, l'appli demande à iOS de ne pas effacer ses données."
      >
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
      </Group>

      <Group title="À propos">
        <div className="row">
          <span className="row-icon">
            <Info size={18} strokeWidth={2} />
          </span>
          <span className="row-label">Version</span>
          <span className="row-value num">{__APP_VERSION__}</span>
        </div>
      </Group>
    </>
  )
}
