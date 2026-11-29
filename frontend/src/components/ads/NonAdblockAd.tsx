import { useEffect, useRef } from 'react'

/**
 * NonAdblock Ad Unit Component
 *
 * Renders a native ad from the data527.click ad network. Unlike the
 * AdSense AdUnit (which waits for the global adsbygoogle array), this
 * network's tag is self-contained: the <ins> element plus its inline
 * <script> are enough to render the ad once the external
 * js/responsive.js has loaded.
 *
 * The script is loaded once globally from index.html (consent-gated),
 * so this component only needs to render the <ins> marker and ensure
 * it is re-initialised by pushing it back into the network's queue.
 *
 * Usage:
 *   <NonAdblockAd className="my-6" />
 */
export interface NonAdblockAdProps {
  /** Optional custom className for the wrapper container */
  className?: string
}

export function NonAdblockAd({ className = '' }: NonAdblockAdProps) {
  const insRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Guard: only run in browser, not on localhost, not on admin routes
    if (typeof window === 'undefined') return
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) return
    if (window.location.pathname.startsWith('/admin')) return

    // The data527.click network doesn't expose a global push array like
    // AdSense does. Instead, it auto-detects <ins class="j7aaf4dc8f9">
    // elements on the page and fills them. No manual push is needed.
    // This effect is reserved for future re-initialisation if the network
    // adds a push API.
  }, [])

  return (
    <div
      ref={insRef}
      className={`nonadblock-ad ${className}`}
      style={{ clear: 'both' }}
      aria-label="Advertisement"
    >
      <ins
        style={{ width: '728px', height: '90px', display: 'inline-block', verticalAlign: 'top' }}
        data-width="728"
        data-height="90"
        className="j7aaf4dc8f9"
        data-domain="//data527.click"
        data-affquery="/3a25628b3a4832b253ea/7aaf4dc8f9/?placementName=defNonadult"
      />
    </div>
  )
}

export default NonAdblockAd
