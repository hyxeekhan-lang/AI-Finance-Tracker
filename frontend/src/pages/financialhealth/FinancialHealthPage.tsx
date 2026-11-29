import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Activity, TrendingUp, TrendingDown, PiggyBank, Scale, ShieldCheck, Target, Sparkles, Lightbulb,
  Crown, Lock,
} from 'lucide-react'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { aiAPI } from '../../services/api'
import ErrorState from '../../components/ui/ErrorState'
import { SkeletonAIInsights } from '../../components/ui/Skeleton'
import { useAuthStore } from '../../store/authStore'

const STATUS_META: Record<string, { color: string; label: string }> = {
  excellent: { color: '#10B981', label: 'Excellent' },
  good:      { color: '#6366F1', label: 'Good' },
  warning:   { color: '#F59E0B', label: 'Needs Attention' },
  poor:      { color: '#EF4444', label: 'Needs Work' },
  unknown:   { color: '#64748B', label: 'Not enough data' },
}

const CARD_ICON: Record<string, any> = {
  savings: PiggyBank, spending: TrendingDown, budget: Scale,
  debt: TrendingUp, emergency: ShieldCheck, goals: Target,
}

function ScoreRing({ score }: { score: number }) {
  const r = 84
  const c = 2 * Math.PI * r
  const pct = Math.min(Math.max(score, 0), 100)
  const color = pct >= 80 ? '#10B981' : pct >= 60 ? '#6366F1' : pct >= 40 ? '#F59E0B' : '#EF4444'
  return (
    <div className="relative w-52 h-52 mx-auto">
      <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
        <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" />
        <motion.circle
          cx="100" cy="100" r={r} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * pct) / 100 }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-5xl font-black">{score}</span>
        <span className="text-white/40 text-xs font-semibold uppercase tracking-wider">/ 100</span>
      </div>
    </div>
  )
}

function Tip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3 py-2 border border-white/10 text-xs shadow-xl">
      <p className="text-white/50 mb-1 font-medium">{label}</p>
      <p className="font-bold" style={{ color: '#10B981' }}>
        Health: {payload[0]?.value ?? '—'}
      </p>
    </div>
  )
}

export default function FinancialHealthPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['financial-health'],
    queryFn: () => aiAPI.financialHealth().then(r => r.data),
  })

  const overall = data?.overall
  const cards: any[] = data?.cards || []
  const trend: any[] = (data?.trend || []).filter((t: any) => t.score != null)
  const recs = data?.recommendations
  const trendData = trend.map((t: any) => ({ month: t.month, score: t.score }))

  const { user } = useAuthStore()
  const isPro = user?.is_pro

  return (
    <div className="p-5 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <Activity size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">📈</span>Financial Health</h1>
              <p className="text-white/40 text-sm">A score built from your real income, spending, budget, debt and goals</p>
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
        <ErrorState type="server" title="Financial Health Unavailable"
          message="Could not load your financial health. Please try again." onRetry={() => refetch()} />
      ) : !data || data.has_data === false ? (
        <div className="card p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mb-4">
            <Activity size={26} className="text-emerald-400" />
          </div>
          <p className="font-bold text-base mb-1">Add more financial data to calculate your Financial Health Score.</p>
          <p className="text-white/40 text-sm">Record income, expenses, budgets and goals and revisit this page.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Overall score */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="text-center">
                <ScoreRing score={overall?.score ?? 0} />
                <p className="text-white/50 text-sm mt-3">Financial Health Score</p>
                <span className="badge text-xs font-bold mt-1"
                  style={{ background: (STATUS_META[overall?.color]?.color || '#6366F1') + '22',
                           color: STATUS_META[overall?.color]?.color || '#6366F1' }}>
                  {overall?.label || '—'}
                </span>
              </div>
              <div>
                <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">Score factors</p>
                <div className="space-y-3">
                  {(overall?.breakdown || []).map((b: any, i: number) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-white/65 font-medium capitalize">{b.metric}</span>
                          <span className="text-white/40">{b.value}</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }} animate={{ width: `${(b.score / (b.max || 1)) * 100}%` }}
                            transition={{ duration: 0.8, delay: i * 0.05 }}
                            className="h-full rounded-full"
                            style={{ background: STATUS_META[b.status]?.color || '#6366F1' }}
                          />
                        </div>
                      </div>
                      <span className="text-xs font-bold text-white/70 flex-shrink-0">{b.score}/{b.max}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Breakdown cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cards.map((c, i) => {
              const Icon = CARD_ICON[c.key] || Activity
              const meta = STATUS_META[c.status] || STATUS_META.unknown
              return (
                <motion.div key={c.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i }} whileHover={{ y: -3 }} className="card relative overflow-hidden">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: meta.color + '22' }}>
                      <Icon size={15} style={{ color: meta.color }} />
                    </div>
                    <p className="font-bold text-sm flex-1">{c.title}</p>
                    {c.score != null
                      ? <span className="text-lg font-black" style={{ color: meta.color }}>{Math.round(c.score)}</span>
                      : <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/5 text-white/40">N/A</span>}
                  </div>
                  <span className="badge text-[10px] font-bold mb-2" style={{ background: meta.color + '1c', color: meta.color }}>
                    {meta.label}
                  </span>
                  <p className="text-white/50 text-xs leading-relaxed mt-2">{c.explanation}</p>
                  {c.status !== 'unknown' && (
                    <p className="text-white/35 text-[11px] leading-relaxed mt-2">{c.suggestion}</p>
                  )}
                </motion.div>
              )
            })}
          </div>

          {/* Trend + AI recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">
                Financial Health Trend <span className="normal-case text-white/20">(based on monthly savings rate)</span>
              </p>
              {trendData.length === 0 ? (
                <div className="text-white/30 text-xs text-center py-10">Not enough history to show a trend.</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="healthGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.40)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 10 }} axisLine={false} tickLine={false} width={34} />
                    <Tooltip content={<Tip />} />
                    <Area type="monotone" dataKey="score" name="Health" stroke="#10B981" strokeWidth={2} fill="url(#healthGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={14} className="text-emerald-400" />
                <p className="text-xs font-bold text-emerald-400 uppercase tracking-wide">How to improve your score</p>
                {recs?.ai_available === false && (
                  <span className="text-[9px] text-white/30 ml-auto">Estimated from your data</span>
                )}
              </div>
              <div className="space-y-2.5">
                {(recs?.items || []).map((r: any, i: number) => (
                  <motion.div key={i} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.08 }} className="glass rounded-xl px-3.5 py-3 border border-emerald-500/10">
                    <p className="text-sm font-bold text-white/85 mb-1 flex items-center gap-2">
                      <Lightbulb size={13} className="text-amber-400 flex-shrink-0" /> {r.what}
                    </p>
                    <p className="text-white/45 text-[11px] leading-relaxed mb-1">{r.why}</p>
                    <p className="text-emerald-400/80 text-[11px]">Benefit: {r.benefit}</p>
                  </motion.div>
                ))}
              </div>
              <p className="text-white/25 text-[10px] mt-3 leading-relaxed">
                These are personalized financial insights and educational suggestions — not guaranteed financial advice.
              </p>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  )
}
