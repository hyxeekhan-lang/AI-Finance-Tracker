/**
 * Cookie consent state.
 *
 * Kept out of the banner component because three places need it and only one of
 * them renders the banner: the banner itself, the "Cookie Settings" link in the
 * page footers, and index.html, which decides whether to load Google's
 * advertising script before React has started.
 *
 * The stored value is read by an inline script in index.html. If the key or the
 * 'essential' value changes here, change it there too.
 */
export const CONSENT_KEY = 'cookie_consent'
const CONSENT_DATE_KEY = 'cookie_consent_date'

export type ConsentChoice = 'all' | 'essential'

/**
 * Every storage access is guarded. Safari in private mode and browsers with
 * third-party storage blocked throw on both getItem and setItem rather than
 * returning null, and an uncaught throw here would take down the whole app,
 * since the banner mounts at the top of the tree.
 */
export function getConsent(): ConsentChoice | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY)
    return value === 'all' || value === 'essential' ? value : null
  } catch {
    return null
  }
}

/** The date the current choice was made, for the record shown in the banner. */
export function getConsentDate(): string | null {
  try {
    return localStorage.getItem(CONSENT_DATE_KEY)
  } catch {
    return null
  }
}

export function setConsent(choice: ConsentChoice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice)
    localStorage.setItem(CONSENT_DATE_KEY, new Date().toISOString())
  } catch {
    // Storage blocked. The choice cannot be remembered, so the banner will ask
    // again next time — which is the safe direction to fail in: without a
    // stored 'all', index.html does not load the advertising script.
  }
}

/**
 * Reopens the banner so a visitor can change or withdraw a choice they have
 * already made. GDPR Article 7(3) requires withdrawing consent to be as easy as
 * giving it, and before this the banner never reappeared once dismissed.
 *
 * A plain DOM event rather than a store: the footers that trigger this are
 * rendered on public pages that do not otherwise subscribe to app state.
 */
const REOPEN_EVENT = 'cookie-consent:reopen'

export function openConsentBanner() {
  window.dispatchEvent(new Event(REOPEN_EVENT))
}

export function onConsentBannerOpen(handler: () => void) {
  window.addEventListener(REOPEN_EVENT, handler)
  return () => window.removeEventListener(REOPEN_EVENT, handler)
}
