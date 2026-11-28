/**
 * Coque de l'application : fond vivant, pages (glissement entre onglets),
 * barre d'onglets flottante, bouton « + » de saisie et bouton Réglages accessibles partout.
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import { Plus, Settings } from 'lucide-react'
import { LiveBackground } from './components/ui/LiveBackground'
import { Pager } from './components/navigation/Pager'
import { TabBar } from './components/navigation/TabBar'
import { TABS } from './components/navigation/tabs'
import { Sheet } from './components/ui/Sheet'
import { MotionValue } from './lib/motion'
import { useTheme } from './lib/theme'
import { Accueil } from './screens/Accueil'
import { Saisie, type SaisieMode, type SaisieTarget } from './screens/Saisie'
import { Segmented } from './components/ui/Segmented'
import { Calendrier } from './screens/Calendrier'
import { Budgets } from './screens/Budgets'
import { Objectifs } from './screens/Objectifs'
import { Stats } from './screens/Stats'
import { SettingsRouter } from './screens/reglages/Reglages'
import { ROUTE_TITLES, type SettingsRoute } from './screens/reglages/routes'
import { Onboarding } from './screens/onboarding/Onboarding'
import { useCurrentPersonId } from './data/hooks'


export function App() {
  const meId = useCurrentPersonId()
  // undefined = lecture de la base en cours ; null = premier lancement
  if (meId === undefined) return <LiveBackground />
  if (meId === null)
    return (
      <>
        <LiveBackground />
        <Onboarding />
      </>
    )
  return <MainApp />
}

function MainApp() {
  const [active, setActive] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [saisieOpen, setSaisieOpen] = useState(false)
  const [saisieMode, setSaisieMode] = useState<SaisieMode>('expense')
  const [saisieTarget, setSaisieTarget] = useState<SaisieTarget>(null)
  const sheetOpen = settingsOpen || saisieOpen
  const [theme, setTheme] = useTheme()
  // Position continue des pages (ex. 2.35 pendant un glissement), partagée avec la barre.
  const pos = useRef(new MotionValue(0)).current

  // Pile de pages de la feuille Réglages
  const [stack, setStack] = useState<SettingsRoute[]>([{ name: 'root' }])
  const [wentBack, setWentBack] = useState(false)
  const route = stack[stack.length - 1]
  const navigate = useCallback((r: SettingsRoute) => {
    setWentBack(false)
    setStack((s) => [...s, r])
  }, [])
  const back = useCallback(() => {
    setWentBack(true)
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
  }, [])
  const closeSettings = useCallback(() => {
    setSettingsOpen(false)
    // On revient à la racine une fois la feuille refermée
    setTimeout(() => setStack([{ name: 'root' }]), 500)
  }, [])
  const closeSaisie = useCallback(() => setSaisieOpen(false), [])
  const openNew = useCallback(() => {
    setSaisieTarget(null)
    setSaisieMode('expense')
    setSaisieOpen(true)
  }, [])
  /** Ouvre une opération existante pour la modifier ou la supprimer. */
  const openEdit = useCallback((target: NonNullable<SaisieTarget>) => {
    setSaisieTarget(target)
    setSaisieMode(target.type)
    setSaisieOpen(true)
  }, [])
  const pages = useMemo(
    () => [<Accueil onOpen={openEdit} />, <Calendrier />, <Budgets />, <Objectifs />, <Stats />],
    [openEdit],
  )

  return (
    <>
      <LiveBackground />
      <div className={`app${sheetOpen ? ' is-behind-sheet' : ''}`} inert={sheetOpen}>
        <Pager pos={pos} active={active} onActiveChange={setActive} pages={pages} />
        <button className="settings-button glass-float" aria-label="Réglages" onClick={() => setSettingsOpen(true)}>
          <Settings size={21} strokeWidth={1.7} />
        </button>
        <TabBar tabs={TABS} active={active} pos={pos} onSelect={setActive} />
        <button className="add-button glass-float" aria-label="Nouvelle saisie" onClick={openNew}>
          <Plus size={28} strokeWidth={2} />
        </button>
      </div>
      <Sheet
        open={saisieOpen}
        label={saisieTarget ? 'Modifier' : 'Nouvelle saisie'}
        title={
          saisieTarget ? (
            saisieTarget.type === 'expense' ? 'Modifier la dépense' : 'Modifier le revenu'
          ) : (
            <Segmented
              label="Type de saisie"
              value={saisieMode}
              onChange={setSaisieMode}
              options={[
                { value: 'expense', label: 'Dépense' },
                { value: 'income', label: 'Revenu' },
              ]}
            />
          )
        }
        onClose={closeSaisie}
      >
        <Saisie mode={saisieMode} target={saisieTarget} onDone={closeSaisie} />
      </Sheet>
      <Sheet
        open={settingsOpen}
        title={route.name === 'compte' && !route.id ? 'Nouveau compte' : route.name === 'categorie' && !route.id ? 'Nouvelle catégorie' : route.name === 'revenu' && !route.id ? 'Nouveau revenu' : ROUTE_TITLES[route.name]}
        onClose={closeSettings}
        onBack={stack.length > 1 ? back : undefined}
      >
        <SettingsRouter
          route={route}
          navigate={navigate}
          back={back}
          isBack={wentBack}
          theme={theme}
          onThemeChange={setTheme}
        />
      </Sheet>
    </>
  )
}
