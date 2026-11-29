import { create } from 'zustand'
import { authAPI, postWithRetry } from '../services/api'
import { useRemindersStore } from './remindersStore'
import { useRecurringStore } from './recurringStore'
import { useNetWorthStore } from './netWorthStore'
import { queryClient } from '../queryClient'

const clearUserLocalStorage = () => {
  useRemindersStore.getState().reset?.()
  useRecurringStore.getState().reset?.()
  useNetWorthStore.getState().reset?.()
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('bill-reminders')
  localStorage.removeItem('recurring-store')
  localStorage.removeItem('net-worth-store')
}

interface User {
  id: string
  email: string
  first_name: string
  last_name: string
  full_name: string
  avatar?: string
  phone?: string
  currency: string
  is_verified: boolean
  is_staff: boolean
  is_pro: boolean
  is_active?: boolean
  pro_since?: string
  created_at?: string
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: any) => Promise<any>
  setSession: (data: any) => void
  loginWithGoogle: (referralCode?: string) => Promise<void>
  logout: () => void
  loadUser: () => Promise<void>
  updateUser: (user: User) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem('access_token'),
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true })
    try {
      const { data } = await authAPI.login({ email, password })
      queryClient.clear()
      clearUserLocalStorage()
      localStorage.setItem('access_token', data.access)
      localStorage.setItem('refresh_token', data.refresh)
      set({ user: data.user, isAuthenticated: true, isLoading: false })
    } catch (err) {
      set({ isLoading: false })
      throw err
    }
  },

  register: async (formData) => {
    set({ isLoading: true })
    try {
      // Register no longer returns tokens — the email must be verified first.
      const { data } = await authAPI.register(formData)
      set({ isLoading: false })
      return data
    } catch (err) {
      set({ isLoading: false })
      throw err
    }
  },

  setSession: (data) => {
    queryClient.clear()
    clearUserLocalStorage()
    localStorage.setItem('access_token', data.access)
    localStorage.setItem('refresh_token', data.refresh)
    set({ user: data.user, isAuthenticated: true, isLoading: false })
  },

  loginWithGoogle: async (referralCode?: string) => {
    set({ isLoading: true })
    try {
      const { googleSignInPopup, googleSignInRedirect } = await import('../services/firebase')

      let result
      try {
        result = await googleSignInPopup()
      } catch (popupErr: any) {
        const code = popupErr?.code || ''

        // Network failure, domain not authorized, or any popup-based failure
        // → fall back to redirect which may succeed where popup cannot.
        // This catches: auth/network-request-failed, auth/unauthorized-domain,
        // auth/request-not-supported, reCAPTCHA failures, etc.
        if (
          code === 'auth/network-request-failed' ||
          code === 'auth/unauthorized-domain' ||
          code === 'auth/request-not-supported' ||
          code === 'auth/operation-not-allowed' ||
          popupErr?.message?.includes('requested action is invalid') ||
          popupErr?.message?.includes('popup') ||
          popupErr?.message?.includes('reCAPTCHA')
        ) {
          set({ isLoading: false })
          await googleSignInRedirect()
          // Never reaches here — page navigates away
          return
        }
        throw popupErr
      }

      const { idToken, displayName, photoURL } = result
      const payload: Record<string, string> = {
        id_token: idToken,
        display_name: displayName,
        photo_url: photoURL,
      }
      if (referralCode) payload.referral_code = referralCode
      const { data } = await postWithRetry('/auth/google/', payload)
      queryClient.clear()
      clearUserLocalStorage()
      localStorage.setItem('access_token', data.tokens.access)
      localStorage.setItem('refresh_token', data.tokens.refresh)
      set({ user: data.user, isAuthenticated: true, isLoading: false })
    } catch (err) {
      set({ isLoading: false })
      throw err
    }
  },

  logout: () => {
    const refresh = localStorage.getItem('refresh_token')
    if (refresh) authAPI.logout(refresh).catch(() => {})
    import('../services/firebase').then(({ firebaseSignOut }) => firebaseSignOut()).catch(() => {})
    queryClient.clear()
    clearUserLocalStorage()
    set({ user: null, isAuthenticated: false, isLoading: false })
  },

  loadUser: async () => {
    if (!localStorage.getItem('access_token')) return
    set({ isLoading: true })
    try {
      const { data } = await authAPI.profile()
      set({ user: data, isAuthenticated: true, isLoading: false })
    } catch {
      clearUserLocalStorage()
      set({ user: null, isAuthenticated: false, isLoading: false })
    }
  },

  updateUser: (user) => set({ user }),
}))
