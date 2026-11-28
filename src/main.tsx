import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { applyTheme, getThemePreference } from './lib/theme'
import { registerServiceWorker, requestPersistentStorage } from './lib/pwa'
import { fixViewportHeight } from './lib/viewport'
import './styles/tokens.css'
import './styles/base.css'
import './styles/glass.css'
import './styles/app.css'
import './styles/dark.css'

// Thème appliqué avant le premier rendu (pas de flash)
applyTheme(getThemePreference())

// Plein écran correct sur iPhone (hauteur réelle de l'écran)
fixViewportHeight()

// Hors ligne + protection des données contre l'effacement par iOS
registerServiceWorker()
void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
