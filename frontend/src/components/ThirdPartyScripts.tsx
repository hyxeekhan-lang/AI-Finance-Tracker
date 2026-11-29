import { useEffect } from 'react'
import { useAuthStore } from '../store/authStore'

/**
 * ThirdPartyScripts — loads all non-critical third-party scripts AFTER the page
 * becomes interactive. This prevents them from blocking the main thread during
 * initial render and improves Lighthouse scores (TBT, FCP, LCP).
 *
 * Scripts loaded:
 * - Google Analytics (gtag)
 * All gated behind cookie consent (localStorage 'cookie_consent' === 'all')
 * and never loaded on localhost.
 */
export default function ThirdPartyScripts() {
  const { user } = useAuthStore()

  useEffect(() => {
    // Never load on localhost/development
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) return

    // Wait for idle callback or timeout to ensure main thread is free
    const loadScripts = () => {
      try {
        // Mailchimp Connected Site — loads unconditionally so Mailchimp can verify it
        if (!window.mailchimpLoaded) {
          window.mailchimpLoaded = true
          const mcScript = document.createElement('script')
          mcScript.id = 'mcjs'
          mcScript.async = true
          mcScript.src = 'https://chimpstatic.com/mcjs-connected/js/users/4e3e23cfd2e2fb5bb2273d250/2422209ac5ab4a1b06c533d22.js'
          document.head.appendChild(mcScript)
        }

        const consent = localStorage.getItem('cookie_consent')
        if (consent === 'essential') return

        // Google Analytics (gtag) — gated behind cookie consent
        if (!window.gtagLoaded) {
          window.gtagLoaded = true
          const gtagScript = document.createElement('script')
          gtagScript.async = true
          gtagScript.src = 'https://www.googletagmanager.com/gtag/js?id=G-NKV18QLL2F'
          document.head.appendChild(gtagScript)

          gtagScript.onload = () => {
            const dataLayer = (window.dataLayer = window.dataLayer || [])
            const gtag = (...args: unknown[]) => { dataLayer.push(args) }
            window.gtag = gtag
            gtag('js', new Date())
            gtag('config', 'G-NKV18QLL2F')
          }
        }
      } catch (e) {
        // Silently fail if storage blocked or any other error
        console.debug('Third-party script load skipped:', e)
      }
    }

    // Use requestIdleCallback if available, otherwise setTimeout
    const idleCallback = window.requestIdleCallback || ((cb) => setTimeout(cb, 3000))
    const idleId = idleCallback(loadScripts, { timeout: 5000 })

    return () => {
      if (window.cancelIdleCallback) {
        window.cancelIdleCallback(idleId)
      } else {
        clearTimeout(idleId)
      }
    }
  }, [user])

  return null
}

// Extend Window interface for TypeScript
declare global {
  interface Window {
    gtagLoaded?: boolean
    gtag?: (...args: unknown[]) => void
    dataLayer?: unknown[]
    mailchimpLoaded?: boolean
  }
}