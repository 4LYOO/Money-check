/**
 * Apparence : clair / sombre / automatique.
 * Préférence propre à chaque téléphone, gardée dans localStorage (aucune donnée sensible).
 */
import { useEffect, useState } from 'react'

export type ThemePreference = 'auto' | 'light' | 'dark'
const KEY = 'mc.theme'
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getThemePreference(): ThemePreference {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'auto'
}

function resolve(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'auto') return darkQuery().matches ? 'dark' : 'light'
  return pref
}

export function applyTheme(pref: ThemePreference) {
  const theme = resolve(pref)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1020' : '#eef1f8')
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePreference>(getThemePreference)

  useEffect(() => {
    applyTheme(pref)
    localStorage.setItem(KEY, pref)
    if (pref !== 'auto') return
    const mq = darkQuery()
    const onChange = () => applyTheme('auto')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [pref])

  return [pref, setPref] as const
}
