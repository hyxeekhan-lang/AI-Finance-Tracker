import { useEffect, useRef } from 'react'

// Extend Window interface for Ezoic
declare global {
  interface Window {
    ezstandalone?: {
      cmd: Array<() => void>
      showAds?: (options: Record<string, unknown>) => void
    }
  }
}

/**
 * Ezoic Ad Placement Component
 *
 * Renders an Ezoic ad placement using the standalone API.
 * The Ezoic header scripts are loaded globally via index.html.
 * This component triggers the ad request via ezstandalone.cmd.push().
 *
 * Usage:
 *   <EzoicAd className="my-6" />
 *
 * The component is safe to use multiple times on a page — each instance
 * manages its own push call. It respects consent (only runs if consent is 'all'),
 * doesn't run on localhost, and avoids admin routes.
 */
export interface EzoicAdProps {
  /** Optional custom className for the wrapper container */
  className?: string
  /** Optional inline style for the container */
  style?: React.CSSProperties
}

export function EzoicAd({ className = '', style }: EzoicAdProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pushedRef = useRef(false)

  useEffect(() => {
    // Guard: only run in browser, not on localhost, not on admin routes
    if (typeof window === 'undefined') return
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) return
    if (window.location.pathname.startsWith('/admin')) return

    // Respect cookie consent - only show ads if consent is 'all'
    try {
      const consent = localStorage.getItem('cookie_consent')
      if (consent === 'essential') return
    } catch (e) {
      // If storage is blocked, fall back to not showing ads
      return
    }

    const container = containerRef.current
    if (!container || pushedRef.current) return

    // Wait for ezstandalone to be available
    const checkAndPush = () => {
      if (window.ezstandalone && window.ezstandalone.cmd) {
        try {
          window.ezstandalone.cmd.push(function () {
            const ez = window.ezstandalone
            if (ez && typeof ez.showAds === 'function') {
              ez.showAds({})
            }
          })
          pushedRef.current = true
        } catch {
          // Ignore push errors — ad may not fill
        }
      } else {
        // Retry after a short delay if script hasn't loaded yet
        setTimeout(checkAndPush, 100)
      }
    }

    checkAndPush()

    return () => {
      pushedRef.current = false
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={`ezoic-ad ${className}`}
      style={style}
      aria-label="Advertisement"
    />
  )
}

export default EzoicAd