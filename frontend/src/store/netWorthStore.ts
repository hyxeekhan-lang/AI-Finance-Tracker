import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'

export type AssetCategory = 'cash' | 'bank' | 'investment' | 'property' | 'vehicle' | 'other'
export type LiabilityCategory = 'loan' | 'mortgage' | 'credit_card' | 'other'

export interface Asset {
  id: string
  name: string
  category: AssetCategory
  value: number
  createdAt: string
}

export interface Liability {
  id: string
  name: string
  category: LiabilityCategory
  amount: number
  createdAt: string
}

export const ASSET_CATEGORIES: { value: AssetCategory; label: string; icon: string; color: string }[] = [
  { value: 'cash',       label: 'Cash',        icon: '💵', color: '#10B981' },
  { value: 'bank',       label: 'Bank Account',icon: '🏦', color: '#6366F1' },
  { value: 'investment', label: 'Investments',  icon: '📈', color: '#F59E0B' },
  { value: 'property',   label: 'Property',     icon: '🏠', color: '#EC4899' },
  { value: 'vehicle',    label: 'Vehicle',      icon: '🚗', color: '#06B6D4' },
  { value: 'other',      label: 'Other',        icon: '💼', color: '#8B5CF6' },
]

export const LIABILITY_CATEGORIES: { value: LiabilityCategory; label: string; icon: string; color: string }[] = [
  { value: 'loan',        label: 'Personal Loan', icon: '💸', color: '#EF4444' },
  { value: 'mortgage',    label: 'Mortgage',      icon: '🏠', color: '#F97316' },
  { value: 'credit_card', label: 'Credit Card',   icon: '💳', color: '#EC4899' },
  { value: 'other',       label: 'Other Debt',    icon: '📋', color: '#94A3B8' },
]

interface NetWorthStore {
  assets: Asset[]
  liabilities: Liability[]
  addAsset: (data: Omit<Asset, 'id' | 'createdAt'>) => void
  updateAsset: (id: string, data: Partial<Asset>) => void
  removeAsset: (id: string) => void
  addLiability: (data: Omit<Liability, 'id' | 'createdAt'>) => void
  updateLiability: (id: string, data: Partial<Liability>) => void
  removeLiability: (id: string) => void
  reset: () => void
}

export const useNetWorthStore = create<NetWorthStore>()(
  persist(
    (set) => ({
      assets: [],
      liabilities: [],
      addAsset: (data) => set(s => ({ assets: [...s.assets, { ...data, id: nanoid(), createdAt: new Date().toISOString() }] })),
      updateAsset: (id, data) => set(s => ({ assets: s.assets.map(a => a.id === id ? { ...a, ...data } : a) })),
      removeAsset: (id) => set(s => ({ assets: s.assets.filter(a => a.id !== id) })),
      addLiability: (data) => set(s => ({ liabilities: [...s.liabilities, { ...data, id: nanoid(), createdAt: new Date().toISOString() }] })),
      updateLiability: (id, data) => set(s => ({ liabilities: s.liabilities.map(l => l.id === id ? { ...l, ...data } : l) })),
      removeLiability: (id) => set(s => ({ liabilities: s.liabilities.filter(l => l.id !== id) })),
      reset: () => set({ assets: [], liabilities: [] }),
    }),
    { name: 'net-worth-store' }
  )
)
