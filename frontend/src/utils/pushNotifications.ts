/**
 * Browser Push Notification utilities.
 * 100% free — uses the native Push API + VAPID keys.
 */

const API_BASE = import.meta.env.VITE_API_URL || 'https://aifinancepk.site/api'

/** Convert a base64url string to Uint8Array (for VAPID key) */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

/** Check if push notifications are supported in this browser */
export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** Get the current notification permission state */
export function getPermissionState(): NotificationPermission {
  if (!isPushSupported()) return 'denied'
  return Notification.permission
}

/** Get the VAPID public key from the backend */
async function getVapidKey(): Promise<string> {
  const res = await fetch(`${API_BASE}/transactions/push/vapid-key/`)
  const data = await res.json()
  if (!res.ok || !data.public_key) {
    throw new Error('VAPID key not configured on server')
  }
  return data.public_key
}

/** Subscribe to push notifications */
export async function subscribeToPush(): Promise<boolean> {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported in this browser')
  }

  // Request permission
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('Notification permission denied')
  }

  // Register service worker if not already registered
  const registration = await navigator.serviceWorker.ready

  // Get VAPID key
  const vapidKey = await getVapidKey()

  // Subscribe to push
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidKey).buffer as ArrayBuffer,
  })

  const sub = subscription.toJSON()
  const keys = sub.keys as { p256dh: string; auth: string }

  // Send subscription to backend
  const token = localStorage.getItem('access_token')
  const res = await fetch(`${API_BASE}/transactions/push/subscribe/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      endpoint: sub.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: navigator.userAgent,
    }),
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error || 'Failed to save subscription')
  }

  return true
}

/** Unsubscribe from push notifications */
export async function unsubscribeFromPush(): Promise<boolean> {
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()

  if (subscription) {
    const endpoint = subscription.endpoint
    await subscription.unsubscribe()

    // Notify backend
    const token = localStorage.getItem('access_token')
    await fetch(`${API_BASE}/transactions/push/unsubscribe/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ endpoint }),
    })
  }

  return true
}

/** Check if user is currently subscribed */
export async function isSubscribed(): Promise<boolean> {
  if (!isPushSupported()) return false

  try {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()
    return !!subscription
  } catch {
    return false
  }
}

/** Send a test push notification */
export async function sendTestPush(): Promise<boolean> {
  const token = localStorage.getItem('access_token')
  const res = await fetch(`${API_BASE}/transactions/push/test/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error || 'Failed to send test notification')
  }

  return true
}

/** Check subscription status from backend */
export async function getSubscriptionStatus(): Promise<{ subscribed: boolean; active_subscriptions: number }> {
  const token = localStorage.getItem('access_token')
  const res = await fetch(`${API_BASE}/transactions/push/status/`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await res.json()
  return {
    subscribed: data.subscribed || false,
    active_subscriptions: data.active_subscriptions || 0,
  }
}
