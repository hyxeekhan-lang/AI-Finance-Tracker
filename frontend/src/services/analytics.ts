/**
 * Privacy-safe, non-blocking analytics for the AI Finance site.
 *
 * - An anonymous, random visitor id is generated on first load and persisted in
 *   localStorage. It carries no personal meaning and is not an account.
 * - A valid JWT, when present, is attached so the backend can link analytics to
 *   a signed-in user — but only the user's id is derivable; no tokens or
 *   personal data are ever stored in event payloads.
 * - All requests use `fetch` with `keepalive: true` (fire-and-forget, survives
 *   page unload) and are wrapped so that any backend failure is silently
 *   swallowed — analytics can NEVER break normal page rendering.
 */

const ANALYTICS_KEY = 'aft_visitor_id'
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/^﻿/, '').trim()

function getVisitorId(): string {
  try {
    let id = localStorage.getItem(ANALYTICS_KEY)
    if (!id) {
      const buf = new Uint8Array(12)
      crypto.getRandomValues(buf)
      id = 'v_' + Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(ANALYTICS_KEY, id)
    }
    return id
  } catch {
    return 'v_anon'
  }
}

function post(path: string, body: Record<string, unknown>): void {
  try {
    if (typeof fetch === 'undefined') return
    const token = localStorage.getItem('access_token')
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    // keepalive lets the request finish even if the tab is closing (beacon-like),
    // while still letting us attach the Authorization header.
    fetch(API_BASE + path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {
      /* analytics must never surface errors to the user */
    })
  } catch {
    /* ignore entirely */
  }
}

/** Record a page view for the current route. Called centrally on route change. */
export function trackPageView(path?: string): void {
  post('/analytics/track/', {
    visitor_id: getVisitorId(),
    path: path || globalThis.location?.pathname || '/',
    referrer: document.referrer || '',
  })
}

/**
 * Record an important interaction event.
 * `metadata` must hold only lightweight, non-sensitive values.
 */
export function trackEvent(name: string, metadata: Record<string, unknown> = {}, page?: string): void {
  post('/analytics/event/', {
    visitor_id: getVisitorId(),
    event_name: name,
    page: page || globalThis.location?.pathname || '',
    event_data: metadata,
  })
}