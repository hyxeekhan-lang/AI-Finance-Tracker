import { useEffect, useRef } from 'react'

/**
 * Monetag Ad Components
 * Zone IDs configured for aifinancepk.site
 */

// ─── VIGNETTE (Exit Intent) ───
// Loads once at app root, shows on tab close/navigation away
export function MonetagVignette() {
  useEffect(() => {
    const zoneId = '11679225'
    const script = document.createElement('script')
    script.dataset.zone = zoneId
    script.src = 'https://n6wxm.com/vignette.min.js'
    script.async = true
    document.body.appendChild(script)

    return () => {
      const existing = document.querySelector(`script[data-zone="${zoneId}"]`)
      if (existing) existing.remove()
    }
  }, [])

  return null
}

// ─── NATIVE IN-FEED (for transaction lists) ───
// Usage: <MonetagNative zoneId="YOUR_NATIVE_ZONE_ID" className="my-4" />
export interface MonetagNativeProps {
  zoneId: string
  className?: string
}

export function MonetagNative({ zoneId, className = '' }: MonetagNativeProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const script = document.createElement('script')
    script.dataset.zone = zoneId
    script.src = 'https://n6wxm.com/native.min.js'
    script.async = true
    containerRef.current?.appendChild(script)

    return () => {
      const existing = containerRef.current?.querySelector(`script[data-zone="${zoneId}"]`)
      if (existing) existing.remove()
    }
  }, [zoneId])

  return <div ref={containerRef} className={className} />
}

// ─── IN-PAGE PUSH (sticky on dashboard) ───
// Usage: <MonetagPush zoneId="11679233" /> (default) or custom zoneId
export interface MonetagPushProps {
  zoneId?: string
  className?: string
}

export function MonetagPush({ zoneId = '11679233', className = 'w-full' }: MonetagPushProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const script = document.createElement('script')
    script.dataset.zone = zoneId
    script.src = 'https://nap5k.com/tag.min.js'
    script.async = true
    containerRef.current?.appendChild(script)

    return () => {
      const existing = containerRef.current?.querySelector(`script[data-zone="${zoneId}"]`)
      if (existing) existing.remove()
    }
  }, [zoneId])

  return <div ref={containerRef} className={className} />
}