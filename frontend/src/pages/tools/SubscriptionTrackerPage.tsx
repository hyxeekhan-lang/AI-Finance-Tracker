import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, X, CreditCard, Calendar, Bell, BellOff, Trash2, Edit3,
  TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, Crown,
  Wifi, Tv, Music, Gamepad2, BookOpen, Shield, Smartphone, Globe,
  DollarSign, PieChart, Clock, Zap,
} from 'lucide-react'
import { PieChart as RechartsPie, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import toast from 'react-hot-toast'

interface Subscription {
  id: string
  name: string
  amount: number
  currency: string
  billingCycle: 'monthly' | 'yearly' | 'weekly' | 'quarterly'
  category: string
  icon: string
  startDate: string
  nextRenewal: string
  reminderEnabled: boolean
  reminderDays: number
  isActive: boolean
  notes: string
  color: string
}

const CATEGORIES = [
  { value: 'entertainment', label: 'Entertainment', icon: Tv, color: '#8B5CF6' },
  { value: 'music', label: 'Music', icon: Music, color: '#EC4899' },
  { value: 'gaming', label: 'Gaming', icon: Gamepad2, color: '#F59E0B' },
  { value: 'internet', label: 'Internet', icon: Wifi, color: '#06B6D4' },
  { value: 'software', label: 'Software', icon: Smartphone, color: '#6366F1' },
  { value: 'education', label: 'Education', icon: BookOpen, color: '#10B981' },
  { value: 'news', label: 'News', icon: Globe, color: '#EF4444' },
  { value: 'other', label: 'Other', icon: CreditCard, color: '#64748B' },
]

const BILLING_CYCLES = [
  { value: 'weekly', label: 'Weekly', multiplier: 4.33 },
  { value: 'monthly', label: 'Monthly', multiplier: 1 },
  { value: 'quarterly', label: 'Quarterly', multiplier: 0.33 },
  { value: 'yearly', label: 'Yearly', multiplier: 0.083 },
]

const COMMON_SUBSCRIPTIONS = [
  { name: 'Netflix', category: 'entertainment', icon: '🎬', color: '#E50914', avgPKR: 1200 },
  { name: 'Spotify', category: 'music', icon: '🎵', color: '#1DB954', avgPKR: 600 },
  { name: 'YouTube Premium', category: 'entertainment', icon: '▶️', color: '#FF0000', avgPKR: 500 },
  { name: 'Jazz Package', category: 'internet', icon: '📱', color: '#E4002B', avgPKR: 1500 },
  { name: 'Zong Package', category: 'internet', icon: '📱', color: '#00A651', avgPKR: 1200 },
  { name: 'Telenor Package', category: 'internet', icon: '📱', color: '#0066B3', avgPKR: 1000 },
  { name: 'PTCL', category: 'internet', icon: '🌐', color: '#0066B3', avgPKR: 2500 },
  { name: 'Adobe Creative', category: 'software', icon: '🎨', color: '#FF0000', avgPKR: 5000 },
  { name: 'Microsoft 365', category: 'software', icon: '💻', color: '#0078D4', avgPKR: 1500 },
  { name: 'Canva Pro', category: 'software', icon: '🖼️', color: '#00C4CC', avgPKR: 800 },
  { name: 'ChatGPT Plus', category: 'software', icon: '🤖', color: '#10A37F', avgPKR: 6000 },
  { name: 'Daraz Mart', category: 'other', icon: '🛒', color: '#F85606', avgPKR: 500 },
]

const COLORS = ['#8B5CF6', '#EC4899', '#F59E0B', '#06B6D4', '#6366F1', '#10B981', '#EF4444', '#64748B']

export default function SubscriptionTrackerPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(() => {
    const stored = localStorage.getItem('subscriptions')
    return stored ? JSON.parse(stored) : []
  })
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [showQuickAdd, setShowQuickAdd] = useState(false)

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('subscriptions', JSON.stringify(subscriptions))
  }, [subscriptions])

  // Calculate next renewal date
  const getNextRenewal = (startDate: string, cycle: string): string => {
    const start = new Date(startDate)
    const now = new Date()
    let next = new Date(start)

    while (next <= now) {
      switch (cycle) {
        case 'weekly': next.setDate(next.getDate() + 7); break
        case 'monthly': next.setMonth(next.getMonth() + 1); break
        case 'quarterly': next.setMonth(next.getMonth() + 3); break
        case 'yearly': next.setFullYear(next.getFullYear() + 1); break
      }
    }
    return next.toISOString().split('T')[0]
  }

  // Add subscription
  const addSubscription = (sub: Omit<Subscription, 'id' | 'nextRenewal'>) => {
    const newSub: Subscription = {
      ...sub,
      id: Date.now().toString(),
      nextRenewal: getNextRenewal(sub.startDate, sub.billingCycle),
    }
    setSubscriptions(prev => [...prev, newSub])
    toast.success(`${sub.name} added! 🎉`)
    setShowAddModal(false)
  }

  // Update subscription
  const updateSubscription = (updated: Subscription) => {
    setSubscriptions(prev => prev.map(s => s.id === updated.id ? { ...updated, nextRenewal: getNextRenewal(updated.startDate, updated.billingCycle) } : s))
    toast.success('Updated! ✅')
    setEditingSub(null)
  }

  // Delete subscription
  const deleteSubscription = (id: string) => {
    setSubscriptions(prev => prev.filter(s => s.id !== id))
    toast.success('Deleted! 🗑️')
  }

  // Toggle active status
  const toggleActive = (id: string) => {
    setSubscriptions(prev => prev.map(s => s.id === id ? { ...s, isActive: !s.isActive } : s))
  }

  // Calculations
  const activeSubscriptions = subscriptions.filter(s => s.isActive)

  const monthlyTotal = useMemo(() => {
    return activeSubscriptions.reduce((total, sub) => {
      const cycle = BILLING_CYCLES.find(c => c.value === sub.billingCycle)
      return total + (sub.amount * (cycle?.multiplier || 1))
    }, 0)
  }, [activeSubscriptions])

  const yearlyTotal = monthlyTotal * 12

  const upcomingRenewals = useMemo(() => {
    const now = new Date()
    const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    return activeSubscriptions
      .filter(s => {
        const renewal = new Date(s.nextRenewal)
        return renewal >= now && renewal <= sevenDays
      })
      .sort((a, b) => new Date(a.nextRenewal).getTime() - new Date(b.nextRenewal).getTime())
  }, [activeSubscriptions])

  const categoryBreakdown = useMemo(() => {
    const grouped: Record<string, number> = {}
    activeSubscriptions.forEach(sub => {
      const cycle = BILLING_CYCLES.find(c => c.value === sub.billingCycle)
      const monthly = sub.amount * (cycle?.multiplier || 1)
      grouped[sub.category] = (grouped[sub.category] || 0) + monthly
    })
    return Object.entries(grouped)
      .map(([category, total]) => ({
        category,
        total,
        name: CATEGORIES.find(c => c.value === category)?.label || category,
      }))
      .sort((a, b) => b.total - a.total)
  }, [activeSubscriptions])

  const daysUntilRenewal = (date: string) => {
    const now = new Date()
    const renewal = new Date(date)
    const diff = Math.ceil((renewal.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    return diff
  }

  return (
    <div className="p-4 sm:p-5 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <CreditCard size={24} className="text-primary" />
            Subscription Tracker
          </h1>
          <p className="text-white/40 text-sm mt-1">Track all your subscriptions in one place</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowQuickAdd(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/10 border border-white/10 transition-all">
            <Zap size={14} /> Quick Add
          </button>
          <button onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold btn-primary">
            <Plus size={14} /> Add Subscription
          </button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-primary to-secondary" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Monthly Cost</p>
            <p className="text-2xl font-black text-primary">₨{Math.round(monthlyTotal).toLocaleString()}</p>
            <p className="text-white/30 text-[10px] mt-1">{activeSubscriptions.length} active subs</p>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-danger to-rose-600" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Yearly Cost</p>
            <p className="text-2xl font-black text-danger">₨{Math.round(yearlyTotal).toLocaleString()}</p>
            <p className="text-white/30 text-[10px] mt-1">annual spending</p>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-warning to-amber-600" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Upcoming (7 days)</p>
            <p className="text-2xl font-black text-warning">{upcomingRenewals.length}</p>
            <p className="text-white/30 text-[10px] mt-1">renewals pending</p>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-success to-emerald-600" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Daily Cost</p>
            <p className="text-2xl font-black text-success">₨{Math.round(monthlyTotal / 30).toLocaleString()}</p>
            <p className="text-white/30 text-[10px] mt-1">per day avg</p>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-6">
        {/* Category Breakdown */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="card">
          <h2 className="font-bold text-sm mb-4">Spending by Category</h2>
          {categoryBreakdown.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <RechartsPie>
                  <Pie data={categoryBreakdown} dataKey="total" nameKey="name" cx="50%" cy="50%"
                    innerRadius={45} outerRadius={70} paddingAngle={3}>
                    {categoryBreakdown.map((entry, i) => (
                      <Cell key={i} fill={CATEGORIES.find(c => c.value === entry.category)?.color || COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `₨${Math.round(v).toLocaleString()}/mo`}
                    contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px' }} />
                </RechartsPie>
              </ResponsiveContainer>
              <div className="space-y-2 mt-3">
                {categoryBreakdown.map((cat, i) => {
                  const catInfo = CATEGORIES.find(c => c.value === cat.category)
                  return (
                    <div key={cat.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: catInfo?.color || COLORS[i] }} />
                        <span className="text-white/60">{cat.name}</span>
                      </div>
                      <span className="font-semibold">₨{Math.round(cat.total).toLocaleString()}/mo</span>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="h-44 flex items-center justify-center text-white/20 text-sm">No data yet</div>
          )}
        </motion.div>

        {/* Upcoming Renewals */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="card xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <Bell size={14} className="text-warning" />
              Upcoming Renewals
            </h2>
            <span className="text-white/30 text-xs">{upcomingRenewals.length} in next 7 days</span>
          </div>
          {upcomingRenewals.length > 0 ? (
            <div className="space-y-3">
              {upcomingRenewals.map((sub) => {
                const days = daysUntilRenewal(sub.nextRenewal)
                const catInfo = CATEGORIES.find(c => c.value === sub.category)
                return (
                  <motion.div key={sub.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-4 p-3 rounded-xl border border-white/5 hover:border-warning/30 transition-colors"
                    style={{ background: days <= 2 ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.02)' }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                      style={{ background: (catInfo?.color || '#6366F1') + '20' }}>
                      {sub.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{sub.name}</p>
                      <p className="text-white/40 text-xs">{catInfo?.label} • {sub.billingCycle}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm">₨{sub.amount.toLocaleString()}</p>
                      <p className={`text-[10px] font-semibold ${days <= 2 ? 'text-danger' : 'text-warning'}`}>
                        {days === 0 ? 'Today!' : days === 1 ? 'Tomorrow' : `${days} days`}
                      </p>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-white/20 text-sm">No upcoming renewals</div>
          )}
        </motion.div>
      </div>

      {/* All Subscriptions */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-sm">All Subscriptions ({subscriptions.length})</h2>
        </div>
        {subscriptions.length === 0 ? (
          <div className="h-40 flex flex-col items-center justify-center text-white/20 gap-3">
            <CreditCard size={32} />
            <p className="text-sm">No subscriptions yet</p>
            <button onClick={() => setShowAddModal(true)} className="text-xs text-primary hover:underline">Add your first subscription</button>
          </div>
        ) : (
          <div className="space-y-3">
            {subscriptions.map((sub, i) => {
              const catInfo = CATEGORIES.find(c => c.value === sub.category)
              const days = daysUntilRenewal(sub.nextRenewal)
              return (
                <motion.div key={sub.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className={`flex items-center gap-4 p-3 rounded-xl border transition-all ${sub.isActive ? 'border-white/5 hover:border-white/10' : 'border-white/5 opacity-50'}`}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                    style={{ background: (catInfo?.color || '#6366F1') + '20' }}>
                    {sub.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm">{sub.name}</p>
                      {!sub.isActive && <span className="text-[10px] text-white/30 bg-white/5 px-1.5 py-0.5 rounded">Paused</span>}
                    </div>
                    <p className="text-white/40 text-xs">{catInfo?.label} • {sub.billingCycle}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm">₨{sub.amount.toLocaleString()}</p>
                    <p className="text-white/30 text-[10px]">Every {sub.billingCycle}</p>
                  </div>
                  <div className="text-right hidden sm:block">
                    <p className="text-[10px] text-white/30">Next renewal</p>
                    <p className={`text-xs font-semibold ${days <= 3 ? 'text-warning' : 'text-white/60'}`}>
                      {sub.nextRenewal}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => toggleActive(sub.id)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/5 transition-colors"
                      title={sub.isActive ? 'Pause' : 'Resume'}>
                      {sub.isActive ? <BellOff size={13} className="text-white/40" /> : <Bell size={13} className="text-success" />}
                    </button>
                    <button onClick={() => setEditingSub(sub)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/5 transition-colors">
                      <Edit3 size={13} className="text-white/40" />
                    </button>
                    <button onClick={() => deleteSubscription(sub.id)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-danger/10 transition-colors">
                      <Trash2 size={13} className="text-danger/60" />
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </motion.div>

      {/* Quick Add Modal */}
      <AnimatePresence>
        {showQuickAdd && (
          <QuickAddModal
            subscriptions={COMMON_SUBSCRIPTIONS}
            onAdd={(name, category, icon, color, amount) => {
              addSubscription({
                name,
                amount,
                currency: 'PKR',
                billingCycle: 'monthly',
                category,
                icon,
                startDate: new Date().toISOString().split('T')[0],
                reminderEnabled: true,
                reminderDays: 3,
                isActive: true,
                notes: '',
                color,
              })
              setShowQuickAdd(false)
            }}
            onClose={() => setShowQuickAdd(false)}
          />
        )}
      </AnimatePresence>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {(showAddModal || editingSub) && (
          <SubscriptionModal
            subscription={editingSub}
            onSave={(sub) => {
              if (editingSub) {
                updateSubscription({ ...editingSub, ...sub })
              } else {
                addSubscription(sub as any)
              }
            }}
            onClose={() => {
              setShowAddModal(false)
              setEditingSub(null)
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

// Quick Add Modal
function QuickAddModal({ subscriptions, onAdd, onClose }: {
  subscriptions: typeof COMMON_SUBSCRIPTIONS
  onAdd: (name: string, category: string, icon: string, color: string, amount: number) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')

  const filtered = subscriptions.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }}
        className="card w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Zap size={16} className="text-warning" />
            Quick Add
          </h2>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <input type="text" placeholder="Search subscription..." value={search} onChange={e => setSearch(e.target.value)}
          className="input mb-4" />
        <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
          {filtered.map((sub, i) => (
            <motion.button key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.03 }}
              onClick={() => onAdd(sub.name, sub.category, sub.icon, sub.color, sub.avgPKR)}
              className="flex items-center gap-3 p-3 rounded-xl border border-white/5 hover:border-primary/30 transition-all text-left"
              style={{ background: 'rgba(255,255,255,0.02)' }}>
              <span className="text-xl">{sub.icon}</span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{sub.name}</p>
                <p className="text-[10px] text-white/40">₨{sub.avgPKR.toLocaleString()}/mo</p>
              </div>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}

// Subscription Modal (Add/Edit)
function SubscriptionModal({ subscription, onSave, onClose }: {
  subscription: Subscription | null
  onSave: (sub: any) => void
  onClose: () => void
}) {
  const [name, setName] = useState(subscription?.name || '')
  const [amount, setAmount] = useState(subscription?.amount?.toString() || '')
  const [billingCycle, setBillingCycle] = useState(subscription?.billingCycle || 'monthly')
  const [category, setCategory] = useState(subscription?.category || 'entertainment')
  const [icon, setIcon] = useState(subscription?.icon || '🎬')
  const [notes, setNotes] = useState(subscription?.notes || '')
  const [reminderEnabled, setReminderEnabled] = useState(subscription?.reminderEnabled ?? true)
  const [reminderDays, setReminderDays] = useState(subscription?.reminderDays ?? 3)

  const selectedCat = CATEGORIES.find(c => c.value === category)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !amount) {
      toast.error('Please fill all required fields')
      return
    }
    onSave({
      name,
      amount: parseFloat(amount),
      currency: 'PKR',
      billingCycle,
      category,
      icon: selectedCat?.icon ? '🎬' : icon,
      startDate: subscription?.startDate || new Date().toISOString().split('T')[0],
      reminderEnabled,
      reminderDays,
      isActive: subscription?.isActive ?? true,
      notes,
      color: selectedCat?.color || '#6366F1',
    })
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }}
        className="card w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold text-base">{subscription ? 'Edit' : 'Add'} Subscription</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="label">Name *</label>
            <input type="text" className="input" placeholder="Netflix, Jazz, etc." value={name}
              onChange={e => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Amount (PKR) *</label>
              <input type="number" className="input" placeholder="1200" value={amount}
                onChange={e => setAmount(e.target.value)} required min="1" />
            </div>
            <div>
              <label className="label">Billing Cycle</label>
              <select className="input" value={billingCycle} onChange={e => setBillingCycle(e.target.value as any)}>
                {BILLING_CYCLES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Category</label>
            <div className="grid grid-cols-4 gap-2">
              {CATEGORIES.map(cat => (
                <button key={cat.value} type="button" onClick={() => setCategory(cat.value)}
                  className={`p-2 rounded-xl border text-center transition-all ${category === cat.value ? 'border-primary bg-primary/10' : 'border-white/5 hover:border-white/10'}`}>
                  <cat.icon size={16} className="mx-auto mb-1" style={{ color: cat.color }} />
                  <p className="text-[10px] text-white/60">{cat.label}</p>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <input type="text" className="input" placeholder="Family plan, shared with..." value={notes}
              onChange={e => setNotes(e.target.value)} />
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl border border-white/5">
            <div className="flex items-center gap-2">
              {reminderEnabled ? <Bell size={14} className="text-warning" /> : <BellOff size={14} className="text-white/30" />}
              <span className="text-sm">Renewal Reminder</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={reminderEnabled}
                onChange={() => setReminderEnabled(!reminderEnabled)} />
              <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>
          {reminderEnabled && (
            <div>
              <label className="label">Remind me before</label>
              <select className="input" value={reminderDays} onChange={e => setReminderDays(parseInt(e.target.value))}>
                <option value={1}>1 day before</option>
                <option value={2}>2 days before</option>
                <option value={3}>3 days before</option>
                <option value={5}>5 days before</option>
                <option value={7}>7 days before</option>
              </select>
            </div>
          )}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
            <button type="submit" className="flex-1 py-2.5 text-sm rounded-xl font-semibold text-white btn-primary">
              {subscription ? 'Update' : 'Add'} Subscription
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
