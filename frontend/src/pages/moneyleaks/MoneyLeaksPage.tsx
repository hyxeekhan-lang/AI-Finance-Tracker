import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search, ArrowRight, ChevronRight, AlertTriangle, TrendingUp, Repeat, Target, Crown, Lock } from 'lucide-react'
import { aiAPI } from '../../services/api'
import ErrorState from '../../components/ui/ErrorState'
import { SkeletonAIInsights } from '../../components/ui/Skeleton'
import { useAuthStore } from '../../store/authStore'

const fmt = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

const RANGES = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'last_3_months', label: 'Last 3 Months' },
  { key: 'last_6_months', label: 'Last 6 Months' },
]

const SEVERITY: Record<string, { color: string; label: string }> = {
  High: { color: '#EF4444', label: 'High' },
  Moderate: { color: '#F59E0B', label: 'Moderate' },
  Low: { color: '#10B981', label: 'Low' },
}

const CAT_EMOJIS: Record<string, string> = {
  food: '🍔', transport: '🚗', shopping: '🛒', bills: '💡',
  health: '🏥', education: '🎓', entertainment: '🎮', other: '🧾',
}

const PATTERN_ICON: Record<string, any> = {
  small_frequent: AlertTriangle,
  recurring: Repeat,
  budget_overrun: Target,
}

interface MoneyLeaksResponse {
  has_data: boolean
  total?: number
  message?: string
  leaks: any[]
  patterns: any[]
}

export default function MoneyLeaksPage() {
  const nav = useNavigate()
  const [range, setRange] = useState('this_month')
  const [category, setCategory] = useState('')
  const { user } = useAuthStore()
  const isPro = user?.is_pro

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['money-leaks', range, category],
    queryFn: () => aiAPI.moneyLeaks({ range, category: category || undefined }).then(r => r.data as MoneyLeaksResponse),
  })

  const leaks: any[] = data?.leaks || []
  const patterns: any[] = data?.patterns || []

  return (
    <div className="p-5 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/25">
              <Search size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">💸</span>Money Leak Detector</h1>
              <p className="text-white/40 text-sm">A non-judgmental look at where your money quietly leaves — and what to do about it</p>
            </div>
            {!isPro && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs font-semibold">
                <Crown size={11} /> Pro Feature
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex flex-wrap gap-2">
          {RANGES.map(r => (
            <button key={r.key} onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                range === r.key
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-white/[0.03] text-white/50 border-white/8 hover:bg-white/[0.06]'
              }`}>
              {r.label}
            </button>
          ))}
        </div>
        <select
          value={category}
          onChange={e => setCategory(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs bg-white/[0.03] border border-white/8 text-white/70 outline-none focus:border-amber-500/40"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {[...new Set((data?.leaks || []).map((l: any) => l.category))].map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <SkeletonAIInsights />
      ) : error ? (
        <ErrorState type="server" title="Money Leak Analysis Unavailable"
          message="Could not analyze your spending right now. Please try again." onRetry={() => refetch()} />
      ) : !data || data.has_data === false ? (
        <div className="card p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center mb-4">
            <Search size={26} className="text-amber-400" />
          </div>
          <p className="font-bold text-base mb-1">{data?.message || 'Not enough data yet.'}</p>
          <p className="text-white/40 text-sm">Add a few more transactions and revisit to see potential leaks.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Total */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider">Total spending in this period</p>
              <p className="text-3xl font-black mt-1">{fmt(data.total ?? 0)}</p>
            </div>
            <button onClick={() => nav('/dashboard/expenses')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-accent border border-accent/30 bg-accent/[0.07] hover:bg-accent/15 transition-all">
              View Transactions <ArrowRight size={13} />
            </button>
          </motion.div>

          {/* Leaks list */}
          <div className="space-y-3">
            {leaks.map((l, i) => {
              const meta = SEVERITY[l.severity] || SEVERITY.Low
              return (
                <motion.div key={i} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i }} className="card">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true" className="text-sm leading-none">{CAT_EMOJIS[l.category] || ''}</span>
                      <p className="font-bold text-sm capitalize">{l.category}</p>
                      <span className="badge text-[10px] font-bold" style={{ background: meta.color + '1c', color: meta.color }}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-lg font-black">{fmt(l.amount)}</p>
                  </div>
                  <p className="text-white/50 text-xs leading-relaxed mb-2">{l.why}</p>
                  <p className="text-white/35 text-[11px] leading-relaxed mb-3">{l.hint}</p>
                  <div className="glass rounded-xl px-3 py-2 border border-amber-500/10 flex items-start gap-2">
                    <TrendingUp size={13} className="text-amber-400 mt-0.5 flex-shrink-0" />
                    <p className="text-amber-300/80 text-[11px]">{l.suggested_action}</p>
                  </div>
                </motion.div>
              )
            })}
          </div>

          {/* Patterns */}
          {patterns.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {patterns.map((p, i) => {
                const Icon = PATTERN_ICON[p.type] || AlertTriangle
                return (
                  <motion.div key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * i }} className="card">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon size={14} className="text-amber-400" />
                      <p className="font-bold text-sm">{p.title}</p>
                    </div>
                    <p className="text-white/50 text-xs leading-relaxed mb-1">{p.detail}</p>
                    <p className="text-white/30 text-[11px]">{p.note}</p>
                  </motion.div>
                )
              })}
            </div>
          )}

          <p className="text-white/25 text-[10px] text-center leading-relaxed">
            These are personalized spending observations and educational suggestions — not guaranteed financial advice.
            Reducing a category by 20% is a planning example, not a target you must hit.
          </p>
        </div>
      )}
    </div>
  )
}
