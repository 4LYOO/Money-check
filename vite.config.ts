import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'

// Chemin de base : "/" en local, "/<nom-du-dépôt>/" sur GitHub Pages (défini par le workflow).
const base = process.env.BASE_PATH ?? '/'

// Politique de sécurité du contenu, ajoutée uniquement au build (le mode dev de Vite
// a besoin de scripts en ligne). Rien ne peut être chargé depuis un domaine externe.
// Relais de synchro autorisé : l'origine de VITE_RELAY_URL si définie, sinon tout *.workers.dev.
const relayOrigins = (() => {
  const url = process.env.VITE_RELAY_URL
  try {
    return url ? new URL(url).origin : 'https://*.workers.dev'
  } catch {
    return 'https://*.workers.dev'
  }
})()

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${relayOrigins}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

const cspPlugin = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
  ],
})

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  plugins: [
    react(),
    cspPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // enregistrement fait à la main dans src/lib/pwa.ts
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        name: 'Money Check',
        short_name: 'Money Check',
        description: 'Le budget du couple, privé et hors ligne.',
        lang: 'fr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b1020',
        theme_color: '#0b1020',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tout le code est pré-mis en cache : l'appli fonctionne entièrement hors ligne.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
