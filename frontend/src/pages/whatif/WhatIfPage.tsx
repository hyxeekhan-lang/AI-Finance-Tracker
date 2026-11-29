import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { FlaskConical, RotateCcw, Target, PiggyBank, TrendingUp } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { aiAPI } from '../../services/api'
import ErrorState from '../../components/ui/ErrorState'
import { SkeletonAIInsights } from '../../components/ui/Skeleton'

const fmt = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

function Tip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3 py-2 border border-white/10 text-xs shadow-xl">
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-semibold mb-0.5" style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  )
}

function Slider({ label, value, onChange, min, max, step = 1, suffix }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix: string
}) {
  return (
    <div className="glass rounded-xl px-3.5 py-3 border border-white/6">
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs text-white/65 font-medium">{label}</label>
        <span className="text-xs font-bold text-accent">{value}{suffix}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-[#4ADE80] cursor-pointer"
        aria-label={label}
      />
    </div>
  )
}

export default function WhatIfPage() {
  const { data: fc, isLoading, error, refetch } = useQuery({
    queryKey: ['ai-forecast'],
    queryFn: () => aiAPI.forecast().then(r => r.data),
  })
  const { data: insights } = useQuery({
    queryKey: ['ai-insights'],
    queryFn: () => aiAPI.insights().then(r => r.data),
  })

  // Scenario controls (defaults = no change)
  const [incPct, setIncPct] = useState(0)          // -50 .. +100
  const [expPct, setExpPct] = useState(0)          // -50 .. +50
  const [extraSav, setExtraSav] = useState(0)      // Rs
  const [oneTime, setOneTime] = useState(0)        // Rs
  const [goalExtra, setGoalExtra] = useState(0)    // Rs to first goal

  const reset = () => { setIncPct(0); setExpPct(0); setExtraSav(0); setOneTime(0); setGoalExtra(0) }

  const analysis = insights?.spending_analysis || {}
  const hasData = fc && fc.data_state !== 'none'

  const sim = useMemo(() => {
    if (!hasData) return null
    const nm = fc.next_month || {}
    const curIncome = nm.predicted_income || analysis.monthly_income || 0
    const curExpenses = nm.expected_expenses || analysis.total_expenses || 0
    const curSavings = Math.max(curIncome - curExpenses, 0)
    const curRate = curIncome > 0 ? (curSavings / curIncome) * 100 : 0

    const simIncome = Math.max(curIncome * (1 + incPct / 100), 0)
    const simExpenses = Math.max(curExpenses * (1 + expPct / 100) + oneTime, 0)
    const simSavings = Math.max(simIncome - simExpenses + extraSav, 0)
    const simRate = simIncome > 0 ? (simSavings / simIncome) * 100 : 0

    // 6-month projected balance
    const projectedBalance = simSavings * 6

    // Goal completion
    const goal = (fc.goal_accelerator || [])[0]
    let goalInfo: { name: string; monthsCurrent: number | null; monthsSim: number | null; savedMonths: number | null } | null = null
    if (goal) {
      const remaining = Math.max((goal.target || 0) - (goal.current || 0), 0)
      const pace = goal.current_monthly || 0
      const simPace = pace + goalExtra
      const mCur = pace > 0 ? remaining / pace : null
      const mSim = simPace > 0 ? remaining / simPace : null
      goalInfo = {
        name: goal.name,
        monthsCurrent: mCur,
        monthsSim: mSim,
        savedMonths: mCur != null && mSim != null ? Math.max(mCur - mSim, 0) : null,
      }
    }

    // Emergency buffer (real savings vs avg expense)
    const avgExp = (fc.forecast || []).length ? (fc.forecast[0].predicted_expenses || curExpenses) : curExpenses
    const bufferCurrent = curIncome > 0 && avgExp > 0 ? curSavings / avgExp : null

    const impactText = (() => {
      const parts: string[] = []
      if (simRate > curRate + 1) parts.push(`Savings rate rises from ${curRate.toFixed(0)}% to ${simRate.toFixed(0)}%.`)
      else if (simRate < curRate - 1) parts.push(`Savings rate falls from ${curRate.toFixed(0)}% to ${simRate.toFixed(0)}%.`)
      if (goalInfo?.savedMonths != null && goalInfo.savedMonths > 0)
        parts.push(`You could reach "${goalInfo.name}" about ${Math.round(goalInfo.savedMonths)} month(s) earlier.`)
      if (parts.length === 0) parts.push('No material change projected under this scenario.')
      return parts.join(' ')
    })()

    return {
      cur: { income: curIncome, expenses: curExpenses, savings: curSavings, rate: curRate, balance: curSavings * 6 },
      sim: { income: simIncome, expenses: simExpenses, savings: simSavings, rate: simRate, balance: projectedBalance },
      goalInfo, bufferCurrent, avgExp, impactText,
    }
  }, [fc, analysis, incPct, expPct, extraSav, oneTime, goalExtra, hasData])

  const chartData = sim ? [
    { name: 'Income', Current: sim.cur.income, Scenario: sim.sim.income },
    { name: 'Expenses', Current: sim.cur.expenses, Scenario: sim.sim.expenses },
    { name: 'Savings', Current: sim.cur.savings, Scenario: sim.sim.savings },
  ] : []

  const resultRow = (label: string, cur: number, sn: number, fmtFn = fmt) => {
    const diff = sn - cur
    const up = diff > 0
    return (
      <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
        <span className="text-xs text-white/60">{label}</span>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-white/45">{fmtFn(cur)}</span>
          <span className="text-white/20">→</span>
          <span className="font-bold text-white">{fmtFn(sn)}</span>
          {Math.abs(diff) > 0.5 && (
            <span className={`font-bold ${up ? 'text-success' : 'text-danger'}`}>{up ? '+' : ''}{fmt(diff)}</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="p-5 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-cyan-500 to-sky-500 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <FlaskConical size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">🔮</span>What-If Simulator</h1>
              <p className="text-white/40 text-sm">Test financial scenarios on a copy of your real data — nothing is changed</p>
            </div>
          </div>
          <button onClick={reset} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-accent border border-accent/30 bg-accent/[0.07] hover:bg-accent/15 transition-all">
            <RotateCcw size={13} /> Reset Scenario
          </button>
        </div>
      </motion.div>

      {isLoading ? (
        <SkeletonAIInsights />
      ) : error ? (
        <ErrorState type="server" title="Simulator Unavailable"
          message="Could not load your financial data for simulation. Please try again." onRetry={() => refetch()} />
      ) : !hasData ? (
        <div className="card p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center mb-4">
            <FlaskConical size={26} className="text-cyan-400" />
          </div>
          <p className="font-bold text-base mb-1">Add financial data first to create a meaningful simulation.</p>
          <p className="text-white/40 text-sm">Record income and expenses, then come back to model different scenarios.</p>
        </div>
      ) : sim ? (
        <div className="space-y-5">
          {/* Controls */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
            <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">Scenario controls</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <Slider label="What if my income changes by…" value={incPct} onChange={setIncPct} min={-50} max={100} suffix="%" />
              <Slider label="What if my expenses change by…" value={expPct} onChange={setExpPct} min={-50} max={50} suffix="%" />
              <Slider label="Extra monthly savings" value={extraSav} onChange={setExtraSav} min={0} max={50000} step={500} suffix="" />
              <Slider label="One-time expense next month" value={oneTime} onChange={setOneTime} min={0} max={300000} step={5000} suffix="" />
              <Slider label="Extra contribution to first goal" value={goalExtra} onChange={setGoalExtra} min={0} max={50000} step={500} suffix="" />
            </div>
          </motion.div>

          {/* Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">Current vs Scenario</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.40)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 10 }} axisLine={false} tickLine={false}
                    tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} width={40} />
                  <Tooltip content={<Tip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Current" fill="rgba(148,163,184,0.7)" radius={[5, 5, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="Scenario" fill="#4ADE80" radius={[5, 5, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-1">Current Situation vs Simulated</p>
              <div className="flex items-center gap-3 mb-3">
                <span className="flex items-center gap-1.5 text-[10px] text-white/35"><span className="w-2.5 h-2.5 rounded-sm bg-[#94a3b3]" /> Current</span>
                <span className="flex items-center gap-1.5 text-[10px] text-white/35"><span className="w-2.5 h-2.5 rounded-sm bg-[#4ADE80]" /> Scenario</span>
              </div>
              {resultRow('Monthly income', sim.cur.income, sim.sim.income)}
              {resultRow('Monthly expenses', sim.cur.expenses, sim.sim.expenses)}
              {resultRow('Monthly savings', sim.cur.savings, sim.sim.savings)}
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-xs text-white/60">Savings rate</span>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-white/45">{sim.cur.rate.toFixed(0)}%</span>
                  <span className="text-white/20">→</span>
                  <span className="font-bold text-white">{sim.sim.rate.toFixed(0)}%</span>
                </div>
              </div>
              {resultRow('Expected balance (6 mo)', sim.cur.balance, sim.sim.balance)}
            </motion.div>
          </div>

          {/* Impact + goal + emergency */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card col-span-1 lg:col-span-2">
              <div className="flex items-center gap-2 mb-3">
                <Target size={14} className="text-emerald-400" />
                <p className="text-xs font-bold text-emerald-400 uppercase tracking-wide">Financial health impact</p>
              </div>
              <p className="text-white/65 text-sm leading-relaxed">{sim.impactText}</p>
              {sim.goalInfo?.monthsCurrent != null && (
                <div className="flex items-center gap-2 mt-3 text-xs text-white/50">
                  <PiggyBank size={13} className="text-amber-400" />
                  <span>
                    "{(sim.goalInfo as any).name}" would take ~{Math.round(sim.goalInfo.monthsCurrent)} month(s) at the current pace
                    {sim.goalInfo.monthsSim != null ? ` vs ~${Math.round(sim.goalInfo.monthsSim)} month(s) under this scenario.` : '.'}
                  </span>
                </div>
              )}
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp size={14} className="text-cyan-400" />
                <p className="text-xs font-bold text-cyan-400 uppercase tracking-wide">Emergency buffer</p>
              </div>
              {sim.bufferCurrent != null ? (
                <p className="text-white/60 text-sm leading-relaxed">
                  Your current surplus is about <span className="font-bold text-white">{sim.bufferCurrent.toFixed(1)} month(s)</span> of
                  average monthly spending — a reference point, not a rule.
                </p>
              ) : (
                <p className="text-white/40 text-sm">Not enough data to estimate a buffer.</p>
              )}
            </motion.div>
          </div>

          <p className="text-white/25 text-[10px] text-center">
            All calculations are simulations on a copy of your data. Your real transactions are never modified.
          </p>
        </div>
      ) : null}
    </div>
  )
}
