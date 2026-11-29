import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import './index.css'
import { applyStoredTheme } from './store/themeStore'
import { queryClient } from './queryClient'
import { MonetagVignette } from './components/ads/MonetagAds'

applyStoredTheme()

// Stale cached HTML (or an old service worker) can request asset hashes from a
// previous build that no longer exist on the server. When that happens the lazy
// route's dynamic import fails and the screen renders blank — exactly the
// failure that stopped the dashboard from opening. Reload once to recover; the
// sessionStorage flag stops that reload from becoming a loop.
window.addEventListener('unhandledrejection', (e) => {
  const message = String((e.reason && e.reason.message) || e.reason || '')
  const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(message)
  if (!isChunkError || sessionStorage.getItem('stale-chunk-reloaded')) return
  sessionStorage.setItem('stale-chunk-reloaded', '1')
  window.location.reload()
})

// Browsers holding an old service worker can keep serving stale HTML and an
// stale bundle — that is why "Google Sign-In is not configured" kept appearing
// even after the fix was deployed. Reload once as soon as the new service worker
// takes control so the fresh build loads.
if ('serviceWorker' in navigator) {
  // Only reload when a controller already existed. controllerchange also fires
  // on first install, and reloading there would make the landing page appear to
  // refresh itself for every new visitor.
  const hadController = !!navigator.serviceWorker.controller
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return
    reloaded = true
    window.location.reload()
  })
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.update()))
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <MonetagVignette />
    </QueryClientProvider>
  </React.StrictMode>
)
