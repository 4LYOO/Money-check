/**
 * Coque de l'application : fond vivant, pages (glissement entre onglets),
 * barre d'onglets flottante, bouton « + » de saisie et bouton Réglages accessibles partout.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { lazy, Suspense } from 'react'
// Les graphiques ne sont chargés qu'à l'ouverture de l'onglet Stats
const Stats = lazy(() => import('./screens/Stats').then((m) => ({ default: m.Stats })))
import { SettingsRouter } from './screens/reglages/Reglages'
import { ROUTE_TITLES, type SettingsRoute } from './screens/reglages/routes'
import { Onboarding } from './screens/onboarding/Onboarding'
import { useCategory, useCurrentPersonId, useGoals } from './data/hooks'
import { generateDueExpenses } from './data/recurring'
import { startAutoSync } from './sync/engine'
import { useSheetStack } from './lib/useSheetStack'
import { ChargesList } from './screens/charges/ChargesList'
import { ChargeEdit } from './screens/charges/ChargeEdit'
import type { ChargesRoute } from './screens/charges/routes'
import { CategoryDetail } from './screens/budgets/CategoryDetail'
import { GoalContribute, GoalDetail, GoalEdit, goalSheetTitle } from './screens/objectifs/GoalSheets'
import type { GoalRoute } from './screens/objectifs/routes'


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
  // Barre d'onglets réduite pendant le défilement vers le bas
  const [compact, setCompact] = useState(false)
  // Page défilée sous son grand titre : petit titre centré en haut, fond flouté
  const [scrolled, setScrolled] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [saisieOpen, setSaisieOpen] = useState(false)
  const [saisieMode, setSaisieMode] = useState<SaisieMode>('expense')
  const [saisieTarget, setSaisieTarget] = useState<SaisieTarget>(null)
  const [chargesOpen, setChargesOpen] = useState(false)
  const charges = useSheetStack<ChargesRoute>({ name: 'list' })
  // Détail d'une catégorie (onglet Budgets)
  const [categorySheet, setCategorySheet] = useState<{ id: string; month: string } | null>(null)
  const [categoryOpen, setCategoryOpen] = useState(false)
  // Objectifs : détail, modification, versement
  const [goalOpen, setGoalOpen] = useState(false)
  const goal = useSheetStack<GoalRoute>({ name: 'edit', id: null })
  const sheetOpen = settingsOpen || saisieOpen || chargesOpen || categoryOpen || goalOpen

  // Prélèvements arrivés à échéance : générés à l'ouverture et à chaque retour au premier plan
  useEffect(() => {
    const run = () => void generateDueExpenses().catch(() => {})
    run()
    const onVisible = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onVisible)
    // Synchro chiffrée : ouverture, après chaque saisie, retour au premier plan
    const stopSync = startAutoSync()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      stopSync()
    }
  }, [])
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
  /** Ouvre directement la page d'export de sauvegarde dans les Réglages. */
  const openBackup = useCallback(() => {
    setWentBack(false)
    setStack([{ name: 'root' }, { name: 'export' }])
    setSettingsOpen(true)
  }, [])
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
  const closeCharges = useCallback(() => setChargesOpen(false), [])
  const resetCharges = charges.reset
  const calendarActions = useMemo(
    () => ({
      openExpense: (id: string) => openEdit({ type: 'expense', id }),
      openIncome: (id: string) => openEdit({ type: 'income', id }),
      manageCharges: () => {
        resetCharges([{ name: 'list' }])
        setChargesOpen(true)
      },
      openCharge: (id: string) => {
        resetCharges([{ name: 'list' }, { name: 'edit', id }])
        setChargesOpen(true)
      },
      openCategory: (id: string, month: string) => {
        setCategorySheet({ id, month })
        setCategoryOpen(true)
      },
    }),
    [openEdit, resetCharges],
  )
  const resetGoal = goal.reset
  const goalActions = useMemo(
    () => ({
      openGoal: (id: string) => {
        resetGoal([{ name: 'detail', id }])
        setGoalOpen(true)
      },
      newGoal: () => {
        resetGoal([{ name: 'edit', id: null }])
        setGoalOpen(true)
      },
      contribute: (id: string) => {
        resetGoal([{ name: 'detail', id }, { name: 'verser', id }])
        setGoalOpen(true)
      },
    }),
    [resetGoal],
  )
  const closeGoal = useCallback(() => setGoalOpen(false), [])
  const pages = useMemo(
    () => [
      <Accueil onOpen={openEdit} actions={calendarActions} onBackup={openBackup} />,
      <Calendrier actions={calendarActions} />,
      <Budgets actions={calendarActions} />,
      <Objectifs actions={goalActions} />,
      <Suspense fallback={null}>
        <Stats />
      </Suspense>,
    ],
    [openEdit, calendarActions, goalActions, openBackup],
  )

  return (
    <>
      <LiveBackground />
      <div className={`app${sheetOpen ? ' is-behind-sheet' : ''}`} inert={sheetOpen}>
        <Pager
          pos={pos}
          active={active}
          onActiveChange={setActive}
          pages={pages}
          onScrollDown={setCompact}
          onScrolled={setScrolled}
        />
        <div className={`top-scrim${scrolled ? ' is-scrolled' : ''}`} aria-hidden="true" />
        <div className={`top-title${scrolled ? ' is-visible' : ''}`} aria-hidden={!scrolled}>
          {TABS[active].label}
        </div>
        <div className="bottom-scrim" aria-hidden="true" />
        <button className="settings-button glass-float" aria-label="Réglages" onClick={() => setSettingsOpen(true)}>
          <Settings size={21} strokeWidth={1.7} />
        </button>
        <TabBar tabs={TABS} active={active} pos={pos} onSelect={setActive} compact={compact} onExpand={() => setCompact(false)} />
        <button className={`add-button${compact ? ' is-compact' : ''}`} aria-label="Nouvelle saisie" onClick={openNew}>
          <Plus size={compact ? 24 : 27} strokeWidth={2.2} />
        </button>
      </div>
      <Sheet
        open={goalOpen}
        title={<GoalTitle route={goal.route} />}
        label="Objectif"
        onClose={closeGoal}
        onBack={goal.depth > 1 ? goal.back : undefined}
      >
        <div key={JSON.stringify(goal.route)} className={`sheet-page${goal.wentBack ? ' is-back' : ''}`}>
          {(() => {
            const nav = { push: goal.push, back: goal.depth > 1 ? goal.back : closeGoal, close: closeGoal, openExpense: calendarActions.openExpense }
            const r = goal.route
            if (r.name === 'detail') return <GoalDetail id={r.id} nav={nav} />
            if (r.name === 'verser') return <GoalContribute id={r.id} nav={nav} />
            return <GoalEdit id={r.id} nav={nav} />
          })()}
        </div>
      </Sheet>
      <Sheet
        open={categoryOpen}
        title={<CategoryTitle id={categorySheet?.id} />}
        label="Catégorie"
        onClose={() => setCategoryOpen(false)}
      >
        {categorySheet && (
          <div className="sheet-page">
            <CategoryDetail
              categoryId={categorySheet.id}
              month={categorySheet.month}
              openExpense={calendarActions.openExpense}
            />
          </div>
        )}
      </Sheet>
      <Sheet
        open={chargesOpen}
        title={
          charges.route.name === 'list'
            ? 'Charges récurrentes'
            : charges.route.id
              ? 'Modifier la charge'
              : 'Nouvelle charge'
        }
        onClose={closeCharges}
        onBack={charges.depth > 1 ? charges.back : undefined}
      >
        <div
          key={charges.route.name + ('id' in charges.route ? charges.route.id : '')}
          className={`sheet-page${charges.wentBack ? ' is-back' : ''}`}
        >
          {charges.route.name === 'list' ? (
            <ChargesList navigate={charges.push} />
          ) : (
            // Ouverte directement depuis le calendrier : « terminé » ferme la feuille
            <ChargeEdit id={charges.route.id} done={charges.depth > 1 ? charges.back : closeCharges} />
          )}
        </div>
      </Sheet>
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

/** Titre de la feuille d'une catégorie (nom lu en base). */
function CategoryTitle({ id }: { id?: string }) {
  const cat = useCategory(id)
  return <h2>{cat?.name ?? ''}</h2>
}

/** Titre de la feuille Objectif (avec le nom de l'objectif). */
function GoalTitle({ route }: { route: GoalRoute }) {
  const goals = useGoals()
  const name = 'id' in route && route.id ? goals?.find((g) => g.goal.id === route.id)?.goal.name : undefined
  return <h2>{goalSheetTitle(route, name)}</h2>
}
