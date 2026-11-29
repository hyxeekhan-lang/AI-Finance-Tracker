import axios from 'axios'

const rawApiUrl = import.meta.env.VITE_API_URL || '/api'

const API_BASE_URL = rawApiUrl.replace(/^\uFEFF/, '').trim()

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,   // 30s — allows for a Vercel cold start
})

// Single in-flight refresh promise — prevents N concurrent 401s from spawning N refresh calls
let _refreshPromise: Promise<string> | null = null

// Request interceptor — attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor — token refresh + clear error messages
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    // Network / timeout error — no response came back from the server.
    if (!error.response) {
      const networkErr = new Error(
        error.code === 'ECONNABORTED'
          ? 'Server is starting up, please try again in a moment.'
          : 'Unable to connect to server. Check your internet connection.'
      )
      return Promise.reject(networkErr)
    }

    // A 401 from an auth endpoint means bad credentials or OTP — do NOT refresh
    // the token or redirect. Return the error unchanged so the form can show its
    // own message (otherwise the page just refreshes).
    const AUTH_PATHS = ['/auth/login/', '/auth/register/', '/auth/token/refresh/', '/auth/google/',
                        '/auth/forgot-password/', '/auth/verify-otp/', '/auth/reset-password/']
    const isAuthCall = AUTH_PATHS.some(p => (originalRequest?.url || '').includes(p))

    // 401 — token expired, try refresh (with in-flight dedup lock)
    if (error.response.status === 401 && !originalRequest._retry && !isAuthCall) {
      originalRequest._retry = true
      const refreshToken = localStorage.getItem('refresh_token')

      if (refreshToken) {
        try {
          if (!_refreshPromise) {
            _refreshPromise = axios.post(
              `${API_BASE_URL}/auth/token/refresh/`,
              { refresh: refreshToken },
              { timeout: 15000 }
            ).then(r => r.data.access).finally(() => { _refreshPromise = null })
          }
          const newAccessToken = await _refreshPromise
          localStorage.setItem('access_token', newAccessToken)
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
          return api(originalRequest)
        } catch {
          _refreshPromise = null
          localStorage.clear()
          if (window.location.pathname !== '/login') window.location.href = '/login'
        }
      } else {
        localStorage.clear()
        if (window.location.pathname !== '/login') window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  }
)

// The serverless backend sleeps — wake it as soon as the app opens so login does not hit a cold-start error.
export function warmUpBackend() {
  api.get('/health/', { timeout: 60000 }).catch(() => {})
}

// For cold starts: retry automatically on network/timeout errors (never on HTTP errors such as 401).
export async function postWithRetry(url: string, body: any, tries = 3) {
  let lastErr: any
  for (let i = 0; i < tries; i++) {
    try {
      return await api.post(url, body)
    } catch (err: any) {
      lastErr = err
      // Retry only transient errors: network/timeout or a server 5xx (cold start).
      // Throw immediately on 400/401 and similar — retrying will not fix those.
      const status = err?.response?.status
      if (status && status < 500) throw err
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
    }
  }
  throw lastErr
}

// Auth endpoints
export const authAPI = {
  register: (data: any) => api.post('/auth/register/', data),
  login: (data: any) => postWithRetry('/auth/login/', data),
  logout: (refresh: string) => api.post('/auth/logout/', { refresh }),
  profile: () => api.get('/auth/profile/'),
  updateProfile: (data: any) => api.patch('/auth/profile/', data),
  changePassword: (data: any) => api.post('/auth/change-password/', data),
  forgotPassword: (email: string) => api.post('/auth/forgot-password/', { email }),
  verifyOTP: (email: string, otp: string) => api.post('/auth/verify-otp/', { email, otp }),
  verifyEmailOtp: (email: string, otp: string) => api.post('/auth/verify-email/', { email, otp }),
  resendVerification: (email: string) => api.post('/auth/resend-verification/', { email }),
  resetPassword: (data: any) => api.post('/auth/reset-password/', data),
  verifyEmail: (token: string) => api.post('/auth/verify-email/', { token }),
  dashboardStats: () => api.get('/auth/dashboard/stats/'),
  resetData: () => api.post('/auth/reset-data/', { confirm: 'RESET' }),
  notifications: () => api.get('/auth/notifications/'),
  markAllRead: () => api.post('/auth/notifications/mark-read/'),
  markOneRead: (id: string) => api.post(`/auth/notifications/${id}/mark-read/`),
  subscriptionStatus: () => api.get('/auth/payments/subscription_status/'),
  // Referral & Wallet
  referralStats: () => api.get('/auth/referral/stats/'),
  walletBalance: () => api.get('/auth/wallet/balance/'),
  getWithdrawals: () => api.get('/auth/withdrawals/'),
  createWithdrawal: (data: any) => api.post('/auth/withdrawals/create/', data),
}

// Gamification — streaks, badges, weekly auto summary (all user-scoped)
export const gamificationAPI = {
  getStreak: () => api.get('/auth/streak/'),
  punchStreak: () => api.post('/auth/streak/'),
  weeklySummary: () => api.get('/auth/weekly-summary/'),
  badges: () => api.get('/auth/badges/'),
}

// Transaction endpoints
export const transactionAPI = {
  incomeList: (params?: any) => api.get('/transactions/income/', { params }),
  addIncome: (data: any) => api.post('/transactions/income/', data),
  updateIncome: (id: string, data: any) => api.put(`/transactions/income/${id}/`, data),
  deleteIncome: (id: string) => api.delete(`/transactions/income/${id}/`),

  expenseList: (params?: any) => api.get('/transactions/expenses/', { params }),
  addExpense: (data: any) => api.post('/transactions/expenses/', data),
  updateExpense: (id: string, data: any) => api.put(`/transactions/expenses/${id}/`, data),
  deleteExpense: (id: string) => api.delete(`/transactions/expenses/${id}/`),

  monthlyChart: () => api.get('/transactions/charts/monthly/'),
  categoryChart: (params?: any) => api.get('/transactions/charts/categories/', { params }),

  // Auto Finance Tracking
  analyze: (text: string) => api.post('/transactions/analyze/', { text }),
  checkDuplicate: (data: any) => api.post('/transactions/check-duplicate/', data),
}

// Budget endpoints
export const budgetAPI = {
  list: (params?: any) => api.get('/budgets/', { params }),
  create: (data: any) => api.post('/budgets/', data),
  update: (id: string, data: any) => api.put(`/budgets/${id}/`, data),
  delete: (id: string) => api.delete(`/budgets/${id}/`),
  summary: (params?: any) => api.get('/budgets/summary/', { params }),
}

// Savings endpoints
export const savingsAPI = {
  list: () => api.get('/savings/'),
  create: (data: any) => api.post('/savings/', data),
  update: (id: string, data: any) => api.put(`/savings/${id}/`, data),
  delete: (id: string) => api.delete(`/savings/${id}/`),
  addAmount: (id: string, amount: number) => api.post(`/savings/${id}/add/`, { amount }),
}

// AI endpoints
export const aiAPI = {
  insights: () => api.get('/ai/insights/'),
  forecast: () => api.get('/ai/forecast/'),
  financialInsights: () => api.post('/ai/financial-insights/', {}),
  financialHealth: () => api.get('/ai/financial-health/'),
  moneyLeaks: (params?: any) => api.get('/ai/money-leaks/', { params }),
  monthlyReview: () => api.get('/ai/monthly-review/'),
  spendingAnalysis: () => api.get('/ai/spending-analysis/'),
  overspending: () => api.get('/ai/overspending/'),
  recommendations: () => api.get('/ai/recommendations/'),
  predictions: () => api.get('/ai/predictions/'),
  chat: (message: string) => api.post('/ai/chat/', { message }),
  geminiAnalysis: () => api.post('/ai/gemini-analysis/', {}),
  // Settings
  get: (path: string) => api.get(path),
  put: (path: string, data: any) => api.put(path, data),
  post: (path: string, data: any) => api.post(path, data),
}

// WhatsApp endpoints
export const whatsappAPI = {
  connections: () => api.get('/whatsapp/connections/'),
  connect: (data: any) => api.post('/whatsapp/connect/', data),
  connectionDetail: (id: string) => api.get(`/whatsapp/connections/${id}/`),
  updateConnection: (id: string, data: any) => api.patch(`/whatsapp/connections/${id}/`, data),
  deleteConnection: (id: string) => api.delete(`/whatsapp/connections/${id}/`),
  messages: (params?: any) => api.get('/whatsapp/messages/', { params }),
  messageDetail: (id: string) => api.get(`/whatsapp/messages/${id}/`),
  transactions: (params?: any) => api.get('/whatsapp/transactions/', { params }),
  providers: () => api.get('/whatsapp/providers/'),
  // Quick parse & add (no WhatsApp Business needed)
  parse: (text: string) => api.post('/whatsapp/parse/', { text }),
  quickAdd: (text: string) => api.post('/whatsapp/quick-add/', { text }),
}

// Reports endpoints
export const reportAPI = {
  monthly: (params?: any) => api.get('/reports/monthly/', { params }),
  exportPDF: (params?: any) =>
    api.get('/reports/export/pdf/', { params, responseType: 'blob' }),
  exportExcel: (params?: any) =>
    api.get('/reports/export/excel/', { params, responseType: 'blob' }),
}

// Admin endpoints (staff only)
// Ledger — Committee (BC) + Loans/Udhaar
export const ledgerAPI = {
  committees: () => api.get('/ledger/committees/'),
  createCommittee: (data: any) => api.post('/ledger/committees/', data),
  updateCommittee: (id: string, data: any) => api.patch(`/ledger/committees/${id}/`, data),
  deleteCommittee: (id: string) => api.delete(`/ledger/committees/${id}/`),
  loans: () => api.get('/ledger/loans/'),
  createLoan: (data: any) => api.post('/ledger/loans/', data),
  updateLoan: (id: string, data: any) => api.patch(`/ledger/loans/${id}/`, data),
  deleteLoan: (id: string) => api.delete(`/ledger/loans/${id}/`),
  settleLoan: (id: string) => api.post(`/ledger/loans/${id}/settle/`),
}

// Tools — Zakat, Currency, etc.
export const toolsAPI = {
  // Zakat
  zakatHistory: () => api.get('/tools/zakat/'),
  saveZakat: (data: any) => api.post('/tools/zakat/', data),
  updateZakat: (id: string, data: any) => api.patch(`/tools/zakat/${id}/`, data),
  deleteZakat: (id: string) => api.delete(`/tools/zakat/${id}/`),
  latestZakat: () => api.get('/tools/zakat/latest/'),
  calculateZakat: (data: any) => api.post('/tools/zakat/calculate/', data),

  // Currency preferences
  currencyPreference: () => api.get('/tools/currency-preference/'),
  updateCurrencyPreference: (data: any) => api.put('/tools/currency-preference/', data),

  // Tool usage tracking
  trackUsage: (data: any) => api.post('/tools/tool-usage/', data),

  // Currency rates (public)
  currencyRates: () => api.get('/tools/currency/rates/'),
}

export const debtAPI = {
  list:   (params?: any) => api.get('/debts/', { params }),
  create: (data: any)    => api.post('/debts/', data),
  get:    (id: string)   => api.get(`/debts/${id}/`),
  update: (id: string, data: any) => api.put(`/debts/${id}/`, data),
  delete: (id: string)   => api.delete(`/debts/${id}/`),
  payment: (debtId: string, data: any) => api.post(`/debts/${debtId}/payments/`, data),
  summary: () => api.get('/debts/summary/'),
}

export const adminAPI = {
  stats: () => api.get('/auth/admin/stats/'),
  users: (params?: any) => api.get('/auth/admin/users/', { params }),
  toggleActive: (userId: string) => api.post(`/auth/admin/users/${userId}/toggle-active/`),
  verifyUser:   (userId: string) => api.post(`/auth/admin/users/${userId}/verify/`),
  togglePro:    (userId: string) => api.post(`/auth/admin/users/${userId}/toggle-pro/`),
  // Trial management
  startTrial: (userId: string, plan?: string) => api.post(`/auth/admin/users/${userId}/trial/start/`, { plan }),
  extendTrial: (userId: string, days?: number) => api.post(`/auth/admin/users/${userId}/trial/extend/`, { days }),
  endTrial: (userId: string) => api.post(`/auth/admin/users/${userId}/trial/end/`),
  pendingPayments: () => api.get('/auth/payments/admin_pending/'),
  approvePayment: (paymentId: string) => api.post('/auth/payments/admin_approve/', { payment_id: paymentId }),
  rejectPayment:  (paymentId: string) => api.post('/auth/payments/admin_reject/', { payment_id: paymentId }),
  // Wallet Connect controls
  walletConnectConfig: () => api.get('/auth/admin/wallet-connect/'),
  toggleWalletConnect: (enabled: boolean) => api.post('/auth/admin/wallet-connect/toggle/', { enabled }),
  walletConnectLogs: (params?: any) => api.get('/auth/admin/wallet-connect/logs/', { params }),
  // Visitor analytics (staff-only endpoints)
  analyticsStats:   (params?: any) => api.get('/analytics/admin/stats/', { params }),
  analyticsVisitors: (params?: any) => api.get('/analytics/admin/visitors/', { params }),
  analyticsTopPages: (params?: any) => api.get('/analytics/admin/top-pages/', { params }),
  analyticsEvents:  (params?: any) => api.get('/analytics/admin/events/', { params }),
  analyticsActivity: (params?: any) => api.get('/analytics/admin/activity/', { params }),
  // Withdrawal management
  withdrawals: (params?: any) => api.get('/auth/admin/withdrawals/', { params }),
  withdrawalAction: (withdrawalId: string, data: { action: string; admin_note?: string }) =>
    api.post(`/auth/admin/withdrawals/${withdrawalId}/action/`, data),
}

export default api
