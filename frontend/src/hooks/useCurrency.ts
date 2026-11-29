import { useAuthStore } from '../store/authStore'

const SYMBOLS: Record<string, string> = {
  PKR: '₨',
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  AED: 'AED',
  SAR: 'SAR',
  CAD: 'C$',
  AUD: 'A$',
}

export function useCurrency() {
  const user = useAuthStore(s => s.user)
  const code = (user?.currency as string) || 'PKR'
  const symbol = SYMBOLS[code] ?? code

  return {
    code,
    symbol,
    fmt: (amount: number) =>
      `${symbol}${Math.round(amount).toLocaleString()}`,
    fmtK: (amount: number) =>
      amount >= 1000
        ? `${symbol}${(amount / 1000).toFixed(1)}k`
        : `${symbol}${Math.round(amount).toLocaleString()}`,
  }
}
