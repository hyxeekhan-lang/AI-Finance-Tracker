import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Sparkles, ThumbsUp, AlertTriangle, Lightbulb, CheckCircle2, TrendingUp, ArrowRight, Calendar,
  Crown, Lock,
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts'
import { aiAPI } from '../../services/api'
import ErrorState from '../../components/ui/ErrorState'
import { SkeletonAIInsights } from '../../components/ui/Skeleton'
import { useAuthStore } from '../../store/authStore'

const fmt = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

function Delta({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="text-white/30 text-[10px]">no prior month</span>
  const up = pct > 0
  return (
    <span className={`text-[10px] font-bold ${up ? 'text-success' : 'text-danger'}`}>
      {up ? '▲' : '▼'} {Math.abs(pct).toFixed(0)}% vs last month
    </span>
  )
}

function Tip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="glass rounded-xl px-3 py-2 border border-white/10 text-xs shadow-xl">
      <p className="font-bold text-white/80 capitalize mb-1">{d.category}</p>
      <p className="text-white/60">Current: <span className="font-bold text-white">{fmt(d.current)}</span></p>
      <p className="text-white/60">Previous: <span className="font-bold text-white">{fmt(d.previous)}</span></p>
      {d.change_pct != null && (
        <p className="text-white/60">Change: <span className="font-bold text-white">{d.change_pct > 0 ? '+' : ''}{d.change_pct}%</span></p>
      )}
    </div>
  )
}

export default function MonthlyReviewPage() {
  const nav = useNavigate()
  const { user } = useAuthStore()
  const isPro = user?.is_pro

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['monthly-review'],
    queryFn: () => aiAPI.monthlyReview().then(r => r.data),
  })

  const s = data?.summary
  const ai = data?.ai
  const nextMonth = data?.next_month
  const forecast6: any[] = data?.forecast || []
  const top: any[] = s?.top_categories || []

  const stat = (label: string, cur: number, prev: number, pct: number | null, fmtFn = fmt) => (
    <div className="card">
      <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-1">{label}</p>
      <p className="text-2xl font-black">{fmtFn(cur)}</p>
      <div className="mt-1"><Delta pct={pct} /></div>
      <p className="text-white/25 text-[10px] mt-1">Last month: {fmtFn(prev)}</p>
    </div>
  )

  const chartData = top.map(c => ({ ...c }))

  return (
    <div className="p-5 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-violet-500 to-purple-500 rounded-2xl flex items-center justify-center shadow-lg shadow-violet-500/25">
              <Sparkles size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">📅</span>Monthly AI Review</h1>
              <p className="text-white/40 text-sm">
                {s?.month_label ? `${s.month_label} — how this month compares to the last` : 'How this month compares to the last'}
              </p>
            </div>
            {!isPro && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs font-semibold">
                <Crown size={11} /> Pro Feature
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {isLoading ? (
        <SkeletonAIInsights />
      ) : error ? (
        <ErrorState type="server" title="Monthly Review Unavailable"
          message="Could not build this month's review. Please try again." onRetry={() => refetch()} />
      ) : !data || data.has_data === false ? (
        <div className="card p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center mb-4">
            <Calendar size={26} className="text-violet-400" />
          </div>
          <p className="font-bold text-base mb-1">Not enough activity this month to review.</p>
          <p className="text-white/40 text-sm">Record income and expenses and revisit at the end of the month.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Headline stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stat('Income', s.income.current, s.income.previous, s.income.change_pct)}
            {stat('Expenses', s.expenses.current, s.expenses.previous, s.expenses.change_pct)}
            {stat('Savings', s.savings.current, s.savings.previous, s.savings.change_pct)}
            <div className="card">
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-1">Savings rate</p>
              <p className="text-2xl font-black">{s.savings_rate.current != null ? `${s.savings_rate.current.toFixed(0)}%` : '—'}</p>
              <div className="mt-1 text-[10px] text-white/30">
                {s.savings_rate.previous != null ? `Last month: ${s.savings_rate.previous.toFixed(0)}%` : 'no prior month'}
              </div>
            </div>
          </div>

          {/* AI summary + top categories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={15} className="text-violet-400" />
                <p className="text-xs font-bold text-violet-400 uppercase tracking-wide">AI summary</p>
                {ai?.ai_available === false && (
                  <span className="text-[9px] text-white/30 ml-auto">Estimated from your data</span>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-success uppercase tracking-wide mb-1.5">
                    <ThumbsUp size={12} /> What went well
                  </p>
                  <ul className="space-y-1">
                    {(ai?.wentWell || []).map((w: string, i: number) => (
                      <li key={i} className="text-white/55 text-xs leading-relaxed">• {w}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-warning uppercase tracking-wide mb-1.5">
                    <AlertTriangle size={12} /> Needs attention
                  </p>
                  <ul className="space-y-1">
                    {(ai?.needsAttention || []).map((w: string, i: number) => (
                      <li key={i} className="text-white/55 text-xs leading-relaxed">• {w}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-400 uppercase tracking-wide mb-1.5">
                    <Lightbulb size={12} /> Biggest opportunity
                  </p>
                  <p className="text-white/60 text-xs leading-relaxed">{ai?.opportunity || '—'}</p>
                </div>
              </div>

              {/* 3 actions */}
              <div className="mt-5">
                <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-2">3 suggested actions for next month</p>
                <div className="space-y-2">
                  {(ai?.actions || []).map((a: string, i: number) => (
                    <motion.div key={i} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + i * 0.08 }}
                      className="glass rounded-xl px-3.5 py-2.5 border border-violet-500/10 flex items-start gap-2.5">
                      <CheckCircle2 size={15} className="text-violet-400 mt-0.5 flex-shrink-0" />
                      <span className="text-white/70 text-xs leading-relaxed">{a}</span>
                    </motion.div>
                  ))}
                </div>
              </div>

              <p className="text-white/25 text-[10px] mt-4 leading-relaxed">
                These are personalized financial insights and educational suggestions — not guaranteed financial advice.
              </p>
            </motion.div>

            {/* Top 5 categories */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">Top 5 spending categories</p>
              {chartData.length === 0 ? (
                <div className="text-white/30 text-xs text-center py-10">No category data for this month.</div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="category" tick={{ fill: 'rgba(255,255,255,0.40)', fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 10 }} axisLine={false} tickLine={false}
                        tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} width={40} />
                      <Tooltip content={<Tip />} />
                      <Bar dataKey="current" radius={[5, 5, 0, 0]} maxBarSize={34}>
                        {chartData.map((c, i) => (
                          <Cell key={i} fill={c.change_pct != null && c.change_pct > 0 ? '#EF4444' : '#10B981'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="mt-2 flex items-center gap-4 text-[10px] text-white/35">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" /> Up from last month</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" /> Down / new</span>
                  </div>
                </>
              )}
            </motion.div>
          </div>

          {/* Next month forecast */}
          {nextMonth && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp size={15} className="text-violet-400" />
                  <p className="text-xs font-bold text-violet-400 uppercase tracking-wide">Next month forecast</p>
                </div>
                <button onClick={() => nav('/dashboard/ai-insights')}
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-white/50 hover:text-white transition-colors">
                  Full forecast <ArrowRight size={12} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="glass rounded-xl px-4 py-3 border border-white/6">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">Expected expenses</p>
                  <p className="text-xl font-black mt-1">{fmt(nextMonth.expected_expenses)}</p>
                </div>
                <div className="glass rounded-xl px-4 py-3 border border-white/6">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">Predicted income</p>
                  <p className="text-xl font-black mt-1">{fmt(nextMonth.predicted_income)}</p>
                </div>
                <div className="glass rounded-xl px-4 py-3 border border-white/6">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">Projected savings</p>
                  <p className="text-xl font-black mt-1 text-success">{fmt(nextMonth.predicted_savings)}</p>
                </div>
              </div>
              {forecast6.length > 0 && (
                <p className="text-white/25 text-[10px] mt-3">
                  Based on a {forecast6.length}-month projection from your transaction history.
                </p>
              )}
            </motion.div>
          )}
        </div>
      )}
    </div>
  )
}
