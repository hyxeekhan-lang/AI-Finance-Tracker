import { useEffect, useRef } from 'react'

// Extend Window interface for AdSense
declare global {
  interface Window {
    adsbygoogle: any[]
  }
}

export interface AdUnitProps {
  /** The ad slot ID from AdSense (e.g., "7959791159") */
  slot: string
  /** Optional custom className for styling the container */
  className?: string
  /** Optional inline style for the container */
  style?: React.CSSProperties
  /** Layout format: 'auto' for responsive, or specific formats like 'horizontal', 'vertical', etc. */
  format?: 'auto' | 'horizontal' | 'vertical' | 'rectangle' | 'fluid'
  /** Whether the ad should span full width of container */
  fullWidth?: boolean
}

/**
 * AdSense Ad Unit Component
 *
 * Renders a single AdSense ad unit. The AdSense script (adsbygoogle.js) is loaded
 * globally via index.html and consent.ts — this component only renders the <ins>
 * element and triggers the ad request via (adsbygoogle = window.adsbygoogle || []).push({}).
 *
 * Usage:
 *   <AdUnit slot="7959791159" format="auto" fullWidth />
 *
 * The component is safe to use multiple times on a page — each instance manages
 * its own <ins> element and push call.
 */
export function AdUnit({
  slot,
  className = '',
  style,
  format = 'auto',
  fullWidth = true,
}: AdUnitProps) {
  const insRef = useRef<HTMLDivElement>(null)
  const pushedRef = useRef(false)

  useEffect(() => {
    // Guard: only run in browser, not on localhost, not on admin routes
    if (typeof window === 'undefined') return
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) return
    if (window.location.pathname.startsWith('/admin')) return

    const ins = insRef.current
    if (!ins || pushedRef.current) return

    // Wait for adsbygoogle to be available (script loads async)
    const checkAndPush = () => {
      if (window.adsbygoogle) {
        try {
          ;(window.adsbygoogle = window.adsbygoogle || []).push({})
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
  }, [slot])

  const formatStyles: Record<string, React.CSSProperties> = {
    auto: { display: 'block', minHeight: '50px' },
    horizontal: { display: 'block', width: '100%', minHeight: '90px' },
    vertical: { display: 'block', width: '160px', minHeight: '600px' },
    rectangle: { display: 'inline-block', width: '300px', minHeight: '250px' },
    fluid: { display: 'block', width: '100%', minHeight: '50px' },
  }

  const containerStyle: React.CSSProperties = {
    ...(fullWidth ? { width: '100%' } : {}),
    ...style,
  }

  const insStyle: React.CSSProperties = {
    ...formatStyles[format],
    ...(fullWidth && format !== 'vertical' && format !== 'rectangle' ? { width: '100%' } : {}),
  }

  return (
    <div ref={insRef} className={`ad-unit ${className}`} style={containerStyle} aria-label="Advertisement">
      <ins
        className="adsbygoogle"
        style={insStyle}
        data-ad-client="ca-pub-5915636041613537"
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={fullWidth ? 'true' : 'false'}
      />
    </div>
  )
}

/**
 * Convenience component for the main article ad (slot 7959791159)
 * Use this in blog posts between content sections.
 */
export function ArticleMainAd({ className }: { className?: string } = {}) {
  return <AdUnit slot="7959791159" format="auto" fullWidth className={className} />
}

export default AdUnit