/**
 * Coque de l'application : fond vivant, pages (glissement entre onglets),
 * barre d'onglets flottante et bouton Réglages accessible partout.
 */
import { useCallback, useRef, useState } from 'react'
import { Settings } from 'lucide-react'
import { LiveBackground } from './components/ui/LiveBackground'
import { Pager } from './components/navigation/Pager'
import { TabBar } from './components/navigation/TabBar'
import { TABS } from './components/navigation/tabs'
import { Sheet } from './components/ui/Sheet'
import { MotionValue } from './lib/motion'
import { useTheme } from './lib/theme'
import { Accueil } from './screens/Accueil'
import { Saisie } from './screens/Saisie'
import { Calendrier } from './screens/Calendrier'
import { Budgets } from './screens/Budgets'
import { Objectifs } from './screens/Objectifs'
import { Stats } from './screens/Stats'
import { Reglages } from './screens/Reglages'

const PAGES = [<Accueil />, <Saisie />, <Calendrier />, <Budgets />, <Objectifs />, <Stats />]

export function App() {
  const [active, setActive] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [theme, setTheme] = useTheme()
  // Position continue des pages (ex. 2.35 pendant un glissement), partagée avec la barre.
  const pos = useRef(new MotionValue(0)).current

  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  return (
    <>
      <LiveBackground />
      <div className={`app${settingsOpen ? ' is-behind-sheet' : ''}`} inert={settingsOpen}>
        <Pager pos={pos} active={active} onActiveChange={setActive} pages={PAGES} />
        <button className="settings-button glass-float" aria-label="Réglages" onClick={() => setSettingsOpen(true)}>
          <Settings size={21} strokeWidth={1.7} />
        </button>
        <TabBar tabs={TABS} active={active} pos={pos} onSelect={setActive} />
      </div>
      <Sheet open={settingsOpen} title="Réglages" onClose={closeSettings}>
        <Reglages theme={theme} onThemeChange={setTheme} />
      </Sheet>
    </>
  )
}
