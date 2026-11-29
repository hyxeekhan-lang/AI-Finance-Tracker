import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nanoid } from 'nanoid'

export interface RecurringTransaction {
  id: string
  type: 'income' | 'expense'
  amount: number
  description: string
  category: string
  dueDay: number
  active: boolean
  lastGenerated: string | null // 'YYYY-MM'
  createdAt: string
}

interface RecurringStore {
  transactions: RecurringTransaction[]
  add: (data: Omit<RecurringTransaction, 'id' | 'createdAt' | 'lastGenerated'>) => void
  update: (id: string, data: Partial<RecurringTransaction>) => void
  remove: (id: string) => void
  markGenerated: (id: string, month: string) => void
  toggle: (id: string) => void
  reset: () => void
}

export const useRecurringStore = create<RecurringStore>()(
  persist(
    (set) => ({
      transactions: [],
      add: (data) => set(s => ({
        transactions: [...s.transactions, { ...data, id: nanoid(), createdAt: new Date().toISOString(), lastGenerated: null }],
      })),
      update: (id, data) => set(s => ({ transactions: s.transactions.map(t => t.id === id ? { ...t, ...data } : t) })),
      remove: (id) => set(s => ({ transactions: s.transactions.filter(t => t.id !== id) })),
      markGenerated: (id, month) => set(s => ({ transactions: s.transactions.map(t => t.id === id ? { ...t, lastGenerated: month } : t) })),
      toggle: (id) => set(s => ({ transactions: s.transactions.map(t => t.id === id ? { ...t, active: !t.active } : t) })),
      reset: () => set({ transactions: [] }),
    }),
    { name: 'recurring-store' }
  )
)
