/**
 * Browser push notification helper.
 * Uses the Notification API (no server-side push needed).
 */

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return await Notification.requestPermission()
}

export function sendBudgetAlert(title: string, body: string, url = '/dashboard/budget') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return

  try {
    const n = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'budget-alert',
      requireInteraction: false,
    } as NotificationOptions)
    n.onclick = () => {
      window.focus()
      window.location.href = url
      n.close()
    }
  } catch {
    // Notification API may be blocked in some contexts
  }
}

export function playAlertSound() {
  try {
    const ctx = new AudioContext()
    // Two short beeps
    const playBeep = (time: number, freq: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.value = freq
      osc.type = 'sine'
      gain.gain.setValueAtTime(0.3, ctx.currentTime + time)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + time + 0.15)
      osc.start(ctx.currentTime + time)
      osc.stop(ctx.currentTime + time + 0.15)
    }
    playBeep(0, 880)
    playBeep(0.2, 1100)
  } catch {
    // AudioContext may not be available
  }
}

/**
 * Client-side budget alert check — called after an expense is created.
 * Fetches budgets for the current month, checks if the category has crossed
 * its alert_threshold, and fires browser push notification + sound if so.
 *
 * This runs alongside the server-side check in budgets/alerts.py — the
 * server handles in-app + email, while this handles browser notifications.
 */
export async function checkClientBudgetAlert(
  category: string,
  amount: number
): Promise<void> {
  try {
    const { default: api } = await import('../services/api')
    const now = new Date()
    const month = now.getMonth() + 1
    const year = now.getFullYear()

    const res = await api.get('/api/budgets/', { params: { month, year } })
    const budgets = res.data.results || res.data
    const budget = budgets.find((b: any) => b.category === category)
    if (!budget) return

    const pct = budget.percentage_used ?? 0
    if (pct < (budget.alert_threshold ?? 80)) return

    const title = pct >= 100
      ? `🚨 ${budget.category} budget EXCEEDED!`
      : `⚠️ ${budget.category} at ${pct}%!`
    const body = pct >= 100
      ? `You've spent Rs.${budget.spent.toLocaleString()} — over your Rs.${Number(budget.amount).toLocaleString()} ${budget.category} budget!`
      : `You've spent Rs.${budget.spent.toLocaleString()} of Rs.${Number(budget.amount).toLocaleString()} ${budget.category} budget (${pct}% used).`

    sendBudgetAlert(title, body)
    playAlertSound()
  } catch {
    // Silent fail — client-side alert is best-effort
  }
}
