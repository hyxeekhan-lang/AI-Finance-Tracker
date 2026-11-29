import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { SkeletonAIInsights } from '../../components/ui/Skeleton'
import ErrorState from '../../components/ui/ErrorState'
import AISettingsComponent from '../../components/AISettingsComponent'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  PieChart, Pie, ComposedChart,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, ReferenceLine, Legend, Label,
} from 'recharts'
import {
  Brain, TrendingUp, TrendingDown, AlertTriangle,
  Lightbulb, Target, BarChart2, Sparkles,
  ArrowUpRight, ArrowDownRight, Wallet, ChevronRight,
  ShieldCheck, Calendar, Activity, PiggyBank, Zap,
  Coffee, ShoppingBag, Car, Utensils, CheckCircle, RefreshCw,
  Trash2, X, Settings, FlaskConical, Search, Crown, Lock,
} from 'lucide-react'
import { aiAPI, transactionAPI, authAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'

// ── Colors ───────────────────────────────────────────────────────────────────
const CAT_COLORS: Record<string, string> = {
  food: '#F59E0B', transport: '#6366F1', shopping: '#EC4899',
  bills: '#EF4444', health: '#10B981', education: '#06B6D4',
  entertainment: '#8B5CF6', other: '#64748B',
}
const HEALTH_COLORS: Record<string, string> = {
  success: '#10B981', primary: '#6366F1', warning: '#F59E0B', danger: '#EF4444',
}

// ── Smart Forecast helpers ───────────────────────────────────────────────────
const fmtK = (v: number) => v >= 1000 ? `₨${(v / 1000).toFixed(1)}k` : `₨${Math.round(v || 0).toLocaleString()}`
const fmtFull = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

// ── Emoji-free text: strip all emoji pictographs from AI-generated content ──
const stripEmojis = (s?: string | null) => (s || '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '')

const BUDGET_STYLES: Record<string, { color: string; label: string }> = {
  'SAFE':        { color: '#10B981', label: 'Safe' },
  'WATCH':       { color: '#F59E0B', label: 'Watch' },
  'AT RISK':     { color: '#FB923C', label: 'At Risk' },
  'OVER BUDGET': { color: '#EF4444', label: 'Over' },
}

const FC_LOADING_MSGS = [
  'Analyzing your financial history...',
  'Building 6-month forecast...',
  'Analyzing spending categories...',
  'Generating personalized saving insights...',
]

function ForecastLoadingState() {
  const [msgIdx, setMsgIdx] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setMsgIdx(i => (i + 1) % FC_LOADING_MSGS.length), 1400)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="py-6">
      <div className="flex items-center justify-center gap-2.5 mb-5">
        <RefreshCw size={14} className="text-accent animate-spin" />
        <p key={msgIdx} className="text-white/45 text-xs font-medium animate-fade-up">
          {FC_LOADING_MSGS[msgIdx]}
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map(i => (
          <div key={i} className="glass rounded-2xl p-4 border border-white/5">
            <div className="h-3 w-24 bg-white/5 rounded animate-pulse mb-3" />
            <div className="h-8 w-32 bg-white/8 rounded animate-pulse mb-2" />
            <div className="h-2 w-20 bg-white/5 rounded animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Tooltips ─────────────────────────────────────────────────────────────────
function Tip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3.5 py-3 border border-white/10 text-xs shadow-xl">
      <p className="text-white/50 mb-2 font-medium">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-semibold mb-0.5" style={{ color: p.color }}>
          {p.name}: ₨{Number(p.value).toLocaleString()}
        </p>
      ))}
    </div>
  )
}

function PieTip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="glass rounded-xl px-3 py-2 border border-white/10 text-xs shadow-xl">
      <p className="font-bold capitalize" style={{ color: d.payload.fill || '#fff' }}>
        {d.name}
      </p>
      <p className="text-white/60 mt-0.5">₨{Number(d.value).toLocaleString()}</p>
      <p className="text-white/40">{d.payload.percentage}% of spending</p>
    </div>
  )
}

function RadarTip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3 py-2 border border-white/10 text-xs shadow-xl">
      <p className="font-bold text-white/70 capitalize">{payload[0]?.payload?.category}</p>
      <p className="text-primary">₨{Number(payload[0]?.value || 0).toLocaleString()}</p>
    </div>
  )
}

function BarTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3.5 py-3 border border-white/10 text-xs shadow-xl">
      <p className="text-white/50 mb-1.5 font-medium">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-semibold mb-0.5" style={{ color: p.color }}>
          {p.name}: ₨{Number(p.value).toLocaleString()}
        </p>
      ))}
    </div>
  )
}

// ── Mini stat card ────────────────────────────────────────────────────────────
function MiniStat({ label, value, sub, color, icon: Icon, trend }: {
  label: string; value: string; sub?: string; color: string
  icon: any; trend?: 'up' | 'down' | null
}) {
  return (
    <div className="card relative overflow-hidden transition-transform hover:-translate-y-1">
      <div className={`absolute inset-0 opacity-[0.05] bg-gradient-to-br ${color}`} />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg`}>
            <Icon size={16} className="text-white" />
          </div>
          {trend && (
            <div className={`flex items-center gap-0.5 text-xs font-semibold ${trend === 'up' ? 'text-success' : 'text-danger'}`}>
              {trend === 'up' ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            </div>
          )}
        </div>
        <p className="text-white/40 text-xs mb-0.5">{label}</p>
        <p className="text-xl font-black text-white">{value}</p>
        {sub && <p className="text-white/30 text-[10px] mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

// ── Section wrapper ───────────────────────────────────────────────────────────
function Section({ title, subtitle, icon: Icon, color = 'from-primary to-secondary', badge, emoji, children }: {
  title: string; subtitle: string; icon: any; color?: string; badge?: string; emoji?: string; children: React.ReactNode
}) {
  return (
    <div className="card animate-fade-up">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center shadow-md`}>
            <Icon size={17} className="text-white" />
          </div>
          <div>
            <h2 className="font-bold text-sm">{emoji && <span aria-hidden="true" className="mr-1 text-sm leading-none align-middle">{emoji}</span>}{title}</h2>
            <p className="text-white/35 text-xs">{subtitle}</p>
          </div>
        </div>
        {badge && <span className="badge badge-primary text-[10px]">{badge}</span>}
      </div>
      {children}
    </div>
  )
}

// ── AI Command Center — helper components ────────────────────────────────────
function NavButton({ label, icon: Icon, to, onClick, tone = 'accent', className = '' }: {
  label: string; icon: any; to?: string; onClick?: () => void; tone?: 'accent'|'primary'|'secondary'|'success'|'warning'|'danger'; className?: string
}) {
  const nav = useNavigate()
  const styles: Record<string, string> = {
    accent:    'text-accent border-accent/30 bg-accent/[0.07] hover:bg-accent/15',
    primary:   'text-primary border-primary/30 bg-primary/[0.07] hover:bg-primary/15',
    secondary: 'text-secondary border-secondary/30 bg-secondary/[0.07] hover:bg-secondary/15',
    success:   'text-success border-success/30 bg-success/[0.07] hover:bg-success/15',
    warning:   'text-warning border-warning/30 bg-warning/[0.07] hover:bg-warning/15',
    danger:    'text-danger border-danger/30 bg-danger/[0.07] hover:bg-danger/15',
  }
  return (
    <button
      onClick={() => { if (onClick) onClick(); else if (to) nav(to) }}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${styles[tone]} ${className}`}
    >
      {Icon && <Icon size={13} />}{label}
    </button>
  )
}

function OverviewMetric({ label, value, sub, icon: Icon, color, tone = 'neutral' }: {
  label: string; value: string; sub?: string; icon: any; color: string; tone?: 'up'|'down'|'neutral'
}) {
  return (
    <div className="glass rounded-2xl p-4 border border-white/6 relative overflow-hidden">
      <div className={`absolute inset-0 opacity-[0.05] bg-gradient-to-br ${color}`} />
      <div className="relative">
        <div className="flex items-center justify-between mb-2.5">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg`}>
            <Icon size={16} className="text-white" />
          </div>
          <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${tone === 'up' ? 'bg-success/15 text-success' : tone === 'down' ? 'bg-danger/15 text-danger' : 'bg-white/8 text-white/55'}`}>
            {value}
          </span>
        </div>
        <p className="text-white/40 text-xs mb-0.5">{label}</p>
        {sub && <p className="text-white/30 text-[10px] mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

const INSIGHT_COLORS: Record<string, string> = {
  positive: 'from-success to-emerald-500',
  warning:  'from-warning to-amber-500',
  negative: 'from-danger to-rose-500',
  info:     'from-accent to-primary',
}
const INSIGHT_BORDERS: Record<string, string> = {
  positive: 'border-success/25',
  warning:  'border-warning/25',
  negative: 'border-danger/25',
  info:     'border-accent/25',
}

function InsightCard({ insight, index }: { insight: any; index: number }) {
  const tone = insight.tone || 'info'
  return (
    <div className={`glass rounded-2xl p-4 border ${INSIGHT_BORDERS[tone]} relative overflow-hidden animate-fade-up`} style={{ animationDelay: `${index * 80}ms` }}>
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${INSIGHT_COLORS[tone]} flex items-center justify-center flex-shrink-0 shadow-lg`}>
          <insight.icon size={18} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="font-bold text-sm">{insight.title}</p>
            {insight.badge && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase text-white/50 bg-white/8 flex-shrink-0">{insight.badge}</span>
            )}
          </div>
          <p className="text-white/70 text-xs leading-relaxed">{insight.desc}</p>
          {insight.why && (
            <div className="mt-2.5 pt-2.5 border-t border-white/5">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wide mb-0.5">Why</p>
              <p className="text-white/55 text-xs leading-relaxed">{insight.why}</p>
            </div>
          )}
          {insight.impact && (
            <div className="mt-2">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wide mb-0.5">Potential impact</p>
              <p className="text-white/55 text-xs leading-relaxed">{insight.impact}</p>
            </div>
          )}
          {insight.actionLabel && (
            <div className="mt-3">
              <NavButton label={insight.actionLabel} icon={ChevronRight} to={insight.actionRoute} tone="primary" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function QuickToolCard({ title, desc, icon: Icon, to, color, delay = 0 }: {
  title: string; desc: string; icon: any; to: string; color: string; delay?: number
}) {
  const nav = useNavigate()
  return (
    <button
      onClick={() => nav(to)}
      className={`glass rounded-2xl p-4 border border-white/6 text-left relative overflow-hidden group hover:border-white/12 transition-all animate-fade-up`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-[0.05] bg-gradient-to-br ${color} transition-opacity`} />
      <div className="relative flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center flex-shrink-0 shadow-lg`}>
          <Icon size={18} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm">{title}</p>
          <p className="text-white/40 text-[11px] leading-snug">{desc}</p>
        </div>
        <ChevronRight size={16} className="text-white/25 flex-shrink-0 group-hover:text-white/60 transition-colors" />
      </div>
    </button>
  )
}

// ── Savings Tip Card ─────────────────────────────────────────────────────────
function SavingTip({ icon: Icon, title, amount, desc, color, delay = 0 }: {
  icon: any; title: string; amount?: string; desc: string; color: string; delay?: number
}) {
  return (
    <div className={`glass rounded-2xl p-4 border border-white/6 relative overflow-hidden group animate-fade-up`} style={{ animationDelay: `${delay}ms` }}>
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-[0.04] bg-gradient-to-br ${color} transition-opacity`} />
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center flex-shrink-0 shadow-lg`}>
          <Icon size={18} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="font-bold text-sm">{title}</p>
            {amount && <span className="text-success font-bold text-sm flex-shrink-0">{amount}</span>}
          </div>
          <p className="text-white/50 text-xs leading-relaxed">{desc}</p>
        </div>
      </div>
    </div>
  )
}

// ── 50/30/20 Rule Card ────────────────────────────────────────────────────────
function BudgetRuleBar({ label, pct, amount, color, target }: {
  label: string; pct: number; amount: number; color: string; target: string
}) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
          <span className="text-white/70 font-medium">{label}</span>
          <span className="text-white/30">({target})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-white/40">{pct.toFixed(0)}%</span>
          <span className="font-bold">₨{Math.round(amount).toLocaleString()}</span>
        </div>
      </div>
      <div className="w-full h-2.5 rounded-full bg-white/5 overflow-hidden">
        <div
          className="h-full rounded-full animate-progress"
          style={{ background: color, '--progress-width': `${Math.min(pct, 100)}%` } as React.CSSProperties}
        />
      </div>
    </div>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
// ── Analysis steps definition ────────────────────────────────────────────────
const ANALYSIS_STEPS = [
  { label: 'Loading your transactions',        icon: '', detail: 'Fetching income & expenses from database...' },
  { label: 'Analyzing spending categories',    icon: '', detail: 'Grouping expenses by food, transport, bills...' },
  { label: 'Running Polynomial Regression',    icon: '', detail: 'Training ML model on your historical data...' },
  { label: 'Generating 3-month forecast',      icon: '', detail: 'Predicting expenses for next 3 months...' },
  { label: 'Calculating financial health',     icon: '', detail: 'Computing savings rate, budget compliance...' },
  { label: 'Detecting overspending patterns',  icon: '', detail: 'Comparing current vs previous month...' },
  { label: 'Building personalized tips',       icon: '', detail: 'Generating recommendations for your data...' },
  { label: 'Analysis complete!',               icon: '', detail: 'All insights ready.' },
]

// ── Analysis Overlay Component ────────────────────────────────────────────────
function AnalysisOverlay({ onDone, insights, historicalData, geminiAnalysis, geminiLoading }: {
  onDone: () => void
  insights: any
  historicalData: any[]
  geminiAnalysis?: any
  geminiLoading?: boolean
}) {
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    // Step through steps; last step = done state
    if (step >= ANALYSIS_STEPS.length - 1) {
      setDone(true)
      return
    }
    const delays = [500, 700, 900, 750, 600, 650, 700]
    const t = setTimeout(() => setStep(s => s + 1), delays[step] ?? 600)
    return () => clearTimeout(t)
  }, [step])

  // Keyboard support: Esc to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  const analysis   = insights?.spending_analysis
  const expPred    = insights?.predictions
  const healthData = insights?.health_score
  const totalExp   = analysis?.total_expenses || 0
  const monthlyInc = analysis?.monthly_income  || 0
  const catBreak   = analysis?.category_breakdown || []

  const summaryStats = [
    { label: 'Months Analyzed',   value: `${historicalData.length}`,                                          color: 'text-accent',   icon: '' },
    { label: 'Total Expenses',    value: totalExp   > 0 ? `₨${(totalExp   / 1000).toFixed(1)}k` : '—',        color: 'text-danger',   icon: '' },
    { label: 'Monthly Income',    value: monthlyInc > 0 ? `₨${(monthlyInc / 1000).toFixed(1)}k` : '—',        color: 'text-success',  icon: '' },
    { label: 'Next Month Pred.',  value: expPred?.prediction > 0 ? `₨${(expPred.prediction / 1000).toFixed(1)}k` : '—', color: 'text-primary', icon: '' },
    { label: 'Health Score',      value: healthData?.score != null ? `${healthData.score}/100` : '—',          color: 'text-warning',  icon: '' },
    { label: 'Savings Rate',      value: analysis?.savings_rate != null ? `${Math.round(analysis.savings_rate)}%` : '—', color: 'text-emerald-400', icon: '' },
    { label: 'Categories Found',  value: `${catBreak.length}`,                                                 color: 'text-secondary', icon: '' },
    { label: 'Top Category',      value: catBreak[0]?.category ? catBreak[0].category.charAt(0).toUpperCase() + catBreak[0].category.slice(1) : '—', color: 'text-orange-400', icon: '' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 animate-fade-up"
      style={{ background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(10px)' }}>
      <div className="w-full max-w-lg rounded-2xl border border-primary/30 overflow-hidden shadow-2xl flex flex-col animate-scale-in"
        style={{ background: 'linear-gradient(135deg, #0c0c1e 0%, #080812 100%)', maxHeight: '90vh' }}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/6 flex-shrink-0"
          style={{ background: 'linear-gradient(90deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
              <Brain size={20} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-base text-white">
                {geminiLoading ? 'Gemini AI Analysis' : done && geminiAnalysis?.ai_available ? 'Gemini AI Analysis Complete' : 'AI Analysis Running'}
              </p>
              <p className="text-white/35 text-xs">
                {geminiLoading ? 'Google Gemini · Deep Financial Analysis' : done && geminiAnalysis?.ai_available ? 'Google Gemini · Personalized Insights' : 'Scikit-Learn · Polynomial Regression · Pandas'}
              </p>
            </div>
            {done && (
              <span className="badge badge-success text-xs font-bold animate-scale-in">
                Complete
              </span>
            )}
            <button
              onClick={onDone}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white/30 hover:text-white hover:bg-white/10 transition-all flex-shrink-0"
              title="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">

          {/* Steps list */}
          <div className="space-y-2">
            {ANALYSIS_STEPS.map((s, i) => {
              const isActive  = i === step
              const isPast    = i < step
              const isFuture  = i > step
              return (
                <div key={i} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all animate-fade-right ${
                  isActive ? 'border border-primary/40' : 'border border-transparent'
                }`} style={{ animationDelay: `${i * 40}ms`, opacity: isFuture ? 0.3 : 1, background: isActive ? 'rgba(99,102,241,0.08)' : '' }}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-sm transition-all ${
                    isPast   ? 'bg-success/20'  :
                    isActive ? 'bg-primary/25 shadow-md shadow-primary/20' :
                               'bg-white/5'
                  }`}>
                    {isPast ? '✓' : s.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-semibold transition-colors ${
                      isPast ? 'text-white/50' : isActive ? 'text-white' : 'text-white/25'
                    }`}>{s.label}</p>
                    {isActive && (
                      <p className="text-[10px] text-white/35 mt-0.5 animate-fade-up">{s.detail}</p>
                    )}
                  </div>
                  {isActive && !done && (
                    <div className="flex gap-0.5 flex-shrink-0">
                      {[0,1,2].map(j => (
                        <div key={j} className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: `${j * 200}ms` }} />
                      ))}
                    </div>
                  )}
                  {isPast && (
                    <span className="text-success text-xs flex-shrink-0">✓</span>
                  )}
                </div>
              )
            })}
          </div>

          {/* Progress bar */}
          <div className="mt-2">
            <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full animate-progress"
                style={{ background: 'linear-gradient(90deg, #6366F1, #8B5CF6, #06B6D4)', '--progress-width': `${((step + 1) / ANALYSIS_STEPS.length) * 100}%` } as React.CSSProperties}
              />
            </div>
            <p className="text-center text-white/20 text-[10px] mt-2">
              {step + 1}/{ANALYSIS_STEPS.length} steps
            </p>
          </div>

          {/* Summary — shown once analysis completes */}
          {done && !geminiAnalysis?.ai_available && (
            <div className="animate-fade-up">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">Analysis Results</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                {summaryStats.map((s, i) => (
                  <div key={i} className="glass rounded-xl p-2.5 border border-white/5 text-center animate-scale-in" style={{ animationDelay: `${50 + i * 30}ms` }}>
                    <div className="text-base mb-1">{s.icon}</div>
                    <p className={`text-sm font-black ${s.color}`}>{s.value}</p>
                    <p className="text-white/25 text-[9px] mt-0.5 leading-tight">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gemini AI Deep Analysis — shown when available */}
          {done && geminiAnalysis?.ai_available && geminiAnalysis?.analysis && (
            <div className="space-y-4 animate-fade-up">
              {/* Overview */}
              <div className="glass rounded-xl p-4 border border-primary/20">
                <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">AI Overview</p>
                <p className="text-sm text-white/80 leading-relaxed">{geminiAnalysis.analysis.overview}</p>
              </div>

              {/* Risk Assessment */}
              {geminiAnalysis.analysis.riskAssessment && (
                <div className={`glass rounded-xl p-4 border ${
                  geminiAnalysis.analysis.riskAssessment.level === 'high' ? 'border-red-500/30' :
                  geminiAnalysis.analysis.riskAssessment.level === 'medium' ? 'border-amber-500/30' :
                  'border-green-500/30'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck size={14} className={
                      geminiAnalysis.analysis.riskAssessment.level === 'high' ? 'text-red-400' :
                      geminiAnalysis.analysis.riskAssessment.level === 'medium' ? 'text-amber-400' :
                      'text-green-400'
                    } />
                    <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">
                      Risk: {geminiAnalysis.analysis.riskAssessment.level.toUpperCase()}
                    </p>
                  </div>
                  {geminiAnalysis.analysis.riskAssessment.reasons?.map((r: string, i: number) => (
                    <p key={i} className="text-xs text-white/60 mb-1">• {r}</p>
                  ))}
                  {geminiAnalysis.analysis.riskAssessment.mitigations?.map((m: string, i: number) => (
                    <p key={i} className="text-xs text-green-400/70 mt-1">✓ {m}</p>
                  ))}
                </div>
              )}

              {/* Category Analysis */}
              {geminiAnalysis.analysis.categoryAnalysis?.length > 0 && (
                <div className="glass rounded-xl p-4 border border-white/8">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">Category Breakdown</p>
                  <div className="space-y-2">
                    {geminiAnalysis.analysis.categoryAnalysis.map((cat: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${
                            cat.assessment === 'critical' ? 'bg-red-400' :
                            cat.assessment === 'warning' ? 'bg-amber-400' : 'bg-green-400'
                          }`} />
                          <span className="text-white/70 font-medium">{cat.category}</span>
                          <span className="text-white/30">₨{cat.amount?.toLocaleString()}</span>
                        </div>
                        <span className="text-white/40">{cat.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Spending Patterns */}
              {geminiAnalysis.analysis.spendingPatterns?.length > 0 && (
                <div className="glass rounded-xl p-4 border border-white/8">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">Spending Patterns</p>
                  {geminiAnalysis.analysis.spendingPatterns.map((p: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 py-1.5">
                      <TrendingUp size={12} className="text-cyan-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-white/60">{p}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Savings Opportunities */}
              {geminiAnalysis.analysis.savingsOpportunities?.length > 0 && (
                <div className="glass rounded-xl p-4 border border-green-500/15">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">💰 Savings Opportunities</p>
                  <div className="space-y-2">
                    {geminiAnalysis.analysis.savingsOpportunities.map((o: any, i: number) => (
                      <div key={i} className="flex items-start gap-2 py-1.5">
                        <PiggyBank size={12} className="text-green-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-white/70 font-medium">{o.area}</p>
                          <p className="text-[10px] text-green-400/70">{o.potentialSaving} • {o.difficulty}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Personalized Tips */}
              {geminiAnalysis.analysis.personalizedTips?.length > 0 && (
                <div className="glass rounded-xl p-4 border border-amber-500/15">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">💡 Personalized Tips</p>
                  {geminiAnalysis.analysis.personalizedTips.map((tip: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 py-1.5">
                      <Lightbulb size={12} className="text-amber-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-white/60">{tip}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Plan */}
              {geminiAnalysis.analysis.actionPlan?.length > 0 && (
                <div className="glass rounded-xl p-4 border border-primary/20">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">🎯 Action Plan</p>
                  <div className="space-y-2">
                    {geminiAnalysis.analysis.actionPlan.map((a: any, i: number) => (
                      <div key={i} className={`flex items-start gap-2 py-1.5 px-2 rounded-lg ${
                        a.priority === 'high' ? 'bg-red-500/5' :
                        a.priority === 'medium' ? 'bg-amber-500/5' : 'bg-white/3'
                      }`}>
                        <Target size={12} className={`mt-0.5 flex-shrink-0 ${
                          a.priority === 'high' ? 'text-red-400' :
                          a.priority === 'medium' ? 'text-amber-400' : 'text-blue-400'
                        }`} />
                        <div className="flex-1">
                          <p className="text-xs text-white/70">{a.action}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[9px] text-white/30">{a.deadline}</span>
                            <span className="text-[9px] text-green-400/60">{a.expectedImpact}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Month Comparison */}
              {geminiAnalysis.analysis.monthComparison && (
                <div className="glass rounded-xl p-4 border border-white/8">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-1">Month-over-Month</p>
                  <p className={`text-sm font-bold ${
                    geminiAnalysis.analysis.monthComparison.trend === 'improving' ? 'text-green-400' :
                    geminiAnalysis.analysis.monthComparison.trend === 'declining' ? 'text-red-400' :
                    'text-amber-400'
                  }`}>
                    {geminiAnalysis.analysis.monthComparison.trend === 'improving' ? '↑ Improving' :
                     geminiAnalysis.analysis.monthComparison.trend === 'declining' ? '↓ Declining' :
                     '→ Stable'}
                  </p>
                  <p className="text-xs text-white/50 mt-1">{geminiAnalysis.analysis.monthComparison.details}</p>
                </div>
              )}
            </div>
          )}

          {/* Recommendations — shown once analysis completes (fallback) */}
          {done && !geminiAnalysis?.ai_available && (
            <div className="animate-fade-up">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">Top Recommendations</p>
              <div className="space-y-2 mt-2">
                {(insights?.recommendations || []).slice(0, 4).map((rec: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 glass px-3 py-2 rounded-xl border border-warning/15 animate-fade-right" style={{ animationDelay: `${50 + i * 30}ms` }}>
                    <p className="text-xs text-white/60 leading-relaxed">{stripEmojis(rec)}</p>
                  </div>
                ))}

                <button onClick={onDone} className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 mt-3 animate-scale-in" style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 6px 20px rgba(99,102,241,0.4)' }}>
                  View Full Report →
                </button>
              </div>
            </div>
          )}

          {/* Close button for Gemini analysis */}
          {done && geminiAnalysis?.ai_available && (
            <button onClick={onDone} className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 animate-scale-in" style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 6px 20px rgba(99,102,241,0.4)' }}>
              Done
            </button>
          )}

        </div>
      </div>
    </div>
  )
}

// ── Reset Data Modal ──────────────────────────────────────────────────────────
function ResetDataModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [text, setText]       = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone]       = useState(false)
  const confirmed              = text === 'RESET'

  const handleReset = async () => {
    if (!confirmed || loading) return
    setLoading(true)
    try {
      await authAPI.resetData()
      setDone(true)
      setTimeout(onSuccess, 1800)
    } catch (err: any) {
      setLoading(false)
      const msg = err?.response?.data?.error || err?.message || 'Reset failed. Try again.'
      alert(msg)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 animate-fade-up"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget && !loading) onClose() }}>
      <div className="glass-card p-6 w-full max-w-sm relative animate-scale-in">
        {!done ? (
          <>
            <button onClick={onClose} disabled={loading}
              className="absolute top-4 right-4 text-white/30 hover:text-white/70 transition-colors">
              <X size={18} />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-danger/15 border border-danger/30 flex items-center justify-center mb-4">
              <Trash2 size={22} className="text-danger" />
            </div>

            <h3 className="text-lg font-black mb-1">Reset All Data</h3>
            <p className="text-white/50 text-sm mb-4 leading-relaxed">
              This will <span className="text-danger font-semibold">permanently</span> delete all your:
              expenses, income, budgets, savings goals, and notifications.
            </p>

            <div className="glass rounded-xl p-3 border border-white/8 mb-4 space-y-1.5 text-xs text-white/50">
              {['All Expenses', 'All Income Records', 'All Budgets', 'All Savings Goals', 'All Notifications'].map(item => (
                <div key={item} className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-danger/60 flex-shrink-0" />
                  {item}
                </div>
              ))}
            </div>

            <label className="text-xs text-white/40 mb-1.5 block font-semibold uppercase tracking-wide">
              Type "RESET" to confirm
            </label>
            <input
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder='Type RESET here'
              autoFocus
              className="w-full glass rounded-xl px-3.5 py-2.5 text-sm border border-white/10 focus:border-danger/50 outline-none bg-transparent mb-4 placeholder:text-white/20 font-mono tracking-widest"
            />

            <div className="flex gap-2.5">
              <button onClick={onClose} disabled={loading}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold glass border border-white/10 text-white/60 hover:text-white transition-colors">
                Cancel
              </button>
              <button
                onClick={handleReset}
                disabled={!confirmed || loading}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={confirmed ? { background: 'linear-gradient(135deg,#EF4444,#DC2626)', boxShadow: '0 4px 14px rgba(239,68,68,0.4)' } : { background: 'rgba(239,68,68,0.15)' }}
              >
                {loading ? <><RefreshCw size={13} className="animate-spin" /> Deleting...</> : <><Trash2 size={13} /> Reset Data</>}
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center py-4 text-center gap-3 animate-scale-in">
            <div className="w-14 h-14 rounded-2xl bg-success/15 border border-success/30 flex items-center justify-center">
              <CheckCircle size={28} className="text-success" />
            </div>
            <div>
              <p className="font-black text-lg">Data Reset Complete!</p>
              <p className="text-white/40 text-sm mt-0.5">All your data has been deleted</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function AIInsightsPage() {

  const [lastRunAt, setLastRunAt]       = useState<Date | null>(null)
  const [showOverlay, setShowOverlay]   = useState(false)
  const [showReset, setShowReset]       = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const initialLoadDone                 = useRef(false)
  const queryClient                     = useQueryClient()
  const [geminiAnalysis, setGeminiAnalysis] = useState<any>(null)
  const [geminiAnalysisLoading, setGeminiAnalysisLoading] = useState(false)

  // Check Pro status for upgrade prompts
  const { user } = useAuthStore()
  const isPro = user?.is_pro

  const { data: insights, isLoading: insightsLoading, error: insightsError, refetch: refetchInsights, isFetching: insightsFetching, dataUpdatedAt } = useQuery({
    queryKey: ['ai-insights'],
    queryFn: () => aiAPI.insights().then(r => r.data),
    retry: (failureCount, error: any) => {
      // Don't retry on 4xx errors (auth, Pro required, etc.) — only retry on
      // network/timeout/cold-start (5xx) issues.
      const status = error?.response?.status
      if (status && status < 500) return false
      return failureCount < 2
    },
  })

  // Derived error type for targeted messaging
  const insightsErrorStatus = insightsError ? (insightsError as any).response?.status : null
  const isProRequired = insightsErrorStatus === 402
  const isMlUnavailable = insightsErrorStatus === 503
  const isColdStart = !insightsErrorStatus

  // Set lastRunAt on first successful load
  useEffect(() => {
    if (dataUpdatedAt > 0 && !initialLoadDone.current) {
      initialLoadDone.current = true
      setLastRunAt(new Date(dataUpdatedAt))
    }
  }, [dataUpdatedAt])

  const handleRunAnalysis = async () => {
    setLastRunAt(new Date())
    setShowOverlay(true)
    setGeminiAnalysisLoading(true)
    setGeminiAnalysis(null)
    try {
      const res = await aiAPI.geminiAnalysis()
      setGeminiAnalysis(res.data)
    } catch {
      // Fallback to ML insights if Gemini fails
      refetchInsights()
    } finally {
      setGeminiAnalysisLoading(false)
    }
  }

  const { data: monthlyHistory, isLoading: historyLoading } = useQuery({
    queryKey: ['monthly-chart'],
    queryFn: () => transactionAPI.monthlyChart().then(r => r.data),
  })

  // ── Smart forecast (deterministic backend engine) ──
  const { data: fc, isLoading: fcLoading, isError: fcError, refetch: refetchForecast } = useQuery({
    queryKey: ['ai-forecast'],
    queryFn: () => aiAPI.forecast().then(r => r.data),
  })

  // ── Gemini structured insights (never blocks the numbers) ──
  const { data: geminiRes, isLoading: geminiLoading } = useQuery({
    queryKey: ['ai-financial-insights'],
    queryFn: () => aiAPI.financialInsights().then(r => r.data),
    enabled: !!fc && fc.data_state !== 'none',
    staleTime: 10 * 60 * 1000,
    retry: 0,
  })

  const [showWhy, setShowWhy] = useState(false)

  const isLoading = insightsLoading || historyLoading

  const analysis   = insights?.spending_analysis
  const overspend  = insights?.overspending
  const recs       = insights?.recommendations as string[] | undefined
  const expPred    = insights?.predictions
  const savPred    = insights?.savings_predictions
  const healthData = insights?.health_score

  // ── Build historical chart data ───────────────────────────────────────────
  const historicalData: any[] = (monthlyHistory || []).map((m: any) => ({
    month: m.month,
    expenses: m.expenses,
    income: m.income,
    savings: Math.max(m.savings, 0),
  }))

  const savingsTimeline: any[] = [
    ...historicalData.map(m => ({
      month: m.month,
      actualSavings: m.savings,
      predictedSavings: null,
      cumulativePredicted: null,
    })),
    ...(savPred?.predictions || []).map((p: any) => ({
      month: p.month,
      actualSavings: null,
      predictedSavings: p.predicted_savings,
      cumulativePredicted: p.cumulative_savings,
    })),
  ]

  // 3-month expense forecast timeline
  const expenseTimeline: any[] = [
    ...historicalData.map(m => ({ month: m.month, actual: m.expenses, predicted: null })),
    ...(expPred?.monthly_predictions || []).map((p: any) => ({
      month: p.month,
      actual: null,
      predicted: p.predicted,
    })),
  ]

  const lastActualSavings = historicalData.length > 0 ? historicalData[historicalData.length - 1].savings : 0
  const totalHistoricalExpenses = historicalData.reduce((s, m) => s + m.expenses, 0)
  const avgMonthlyExpense = historicalData.length > 0 ? totalHistoricalExpenses / historicalData.length : 0
  const currentMonthSavings = historicalData.length > 0 ? historicalData[historicalData.length - 1].savings : 0

  // Radar data: category spending vs average
  const radarData = (analysis?.category_breakdown || []).map((c: any) => ({
    category: c.category,
    amount: c.amount,
    avgAmount: avgMonthlyExpense > 0 ? (c.amount / analysis.total_expenses) * avgMonthlyExpense : 0,
  }))

  // Monthly income vs expenses bar chart (last 6 months)
  const monthlyBarData = historicalData.slice(-6).map((m: any) => ({
    month: m.month,
    income: m.income,
    expenses: m.expenses,
    savings: Math.max(m.savings, 0),
  }))

  // 50/30/20 rule
  const monthlyIncome = analysis?.monthly_income || 0
  const needsTarget   = monthlyIncome * 0.50
  const wantsTarget   = monthlyIncome * 0.30
  const savingsTarget = monthlyIncome * 0.20
  const totalExp      = analysis?.total_expenses || 0
  const catBreak      = analysis?.category_breakdown || []
  const needsCats     = ['food', 'transport', 'health', 'bills', 'education']
  const needsAmt      = catBreak.filter((c: any) => needsCats.includes(c.category)).reduce((s: number, c: any) => s + c.amount, 0)
  const wantsAmt      = catBreak.filter((c: any) => !needsCats.includes(c.category)).reduce((s: number, c: any) => s + c.amount, 0)
  const actualSavings = Math.max(monthlyIncome - totalExp, 0)

  // Personalized saving tips
  const savingTips = (() => {
    const tips: Array<{ icon: any; title: string; amount?: string; desc: string; color: string }> = []
    const food = catBreak.find((c: any) => c.category === 'food')
    if (food && food.amount > 8000)
      tips.push({ icon: Utensils, title: 'Cook at Home More', amount: `+₨${Math.round(food.amount * 0.15).toLocaleString()}/mo`, desc: `Reducing restaurant visits by 15% could save ₨${Math.round(food.amount * 0.15).toLocaleString()} monthly. Meal prep on Sundays helps!`, color: 'from-orange-500 to-amber-400' })
    const transport = catBreak.find((c: any) => c.category === 'transport')
    if (transport && transport.amount > 6000)
      tips.push({ icon: Car, title: 'Use Public Transport', amount: `+₨${Math.round(transport.amount * 0.35).toLocaleString()}/mo`, desc: `Carpooling or bus on 3 days/week could cut your ₨${Math.round(transport.amount).toLocaleString()} transport bill by 35%.`, color: 'from-blue-500 to-cyan-400' })
    const shopping = catBreak.find((c: any) => c.category === 'shopping')
    if (shopping && shopping.amount > 5000)
      tips.push({ icon: ShoppingBag, title: '24-Hour Purchase Rule', amount: `+₨${Math.round(shopping.amount * 0.25).toLocaleString()}/mo`, desc: 'Wait 24 hours before any non-essential purchase. Eliminates impulse buying — could save 25% of shopping spend.', color: 'from-pink-500 to-rose-400' })
    const entertainment = catBreak.find((c: any) => c.category === 'entertainment')
    if (entertainment && entertainment.amount > 3000)
      tips.push({ icon: Coffee, title: 'Cut Entertainment', amount: `+₨${Math.round(entertainment.amount * 0.3).toLocaleString()}/mo`, desc: 'Switch cinema to streaming services. A Netflix subscription saves vs multiple cinema trips per month.', color: 'from-purple-500 to-violet-400' })
    if (actualSavings > 0)
      tips.push({ icon: PiggyBank, title: 'Automate Your Savings', amount: `₨${Math.round(actualSavings).toLocaleString()}/mo`, desc: 'Set up an auto-transfer of your monthly surplus on salary day. Saved money you never see gets spent on goals.', color: 'from-green-500 to-emerald-400' })
    if (monthlyIncome > 0 && actualSavings / monthlyIncome >= 0.15)
      tips.push({ icon: Zap, title: 'Invest Your Surplus', amount: '', desc: 'With 15%+ savings rate, consider putting extra funds in savings accounts, mutual funds, or government bonds for passive returns.', color: 'from-yellow-500 to-amber-400' })
    if (tips.length === 0)
      tips.push({ icon: Lightbulb, title: 'Track All Expenses', amount: '', desc: 'Add more expense transactions so AI can generate personalized saving tips for your exact spending patterns.', color: 'from-primary to-secondary' })
    return tips.slice(0, 6)
  })()

  // ── Prediction-center derived data ─────────────────────────────────────
  const currentCatMap: Record<string, number> = {}
  catBreak.forEach((c: any) => { currentCatMap[c.category] = c.amount })

  const predTotal   = expPred?.prediction || 0
  const predTrendPct = predTotal > 0 && analysis?.total_expenses > 0
    ? ((predTotal - analysis.total_expenses) / analysis.total_expenses) * 100
    : 0

  const catPredictions: Array<{
    category: string; current: number; predicted: number; changePct: number
  }> = (expPred?.predictions_by_category || []).map((c: any) => {
    const cur = currentCatMap[c.category] || 0
    const chg = cur > 0 ? ((c.predicted_amount - cur) / cur) * 100 : 0
    return { category: c.category, current: cur, predicted: c.predicted_amount, changePct: chg }
  })

  const predAlerts = catPredictions
    .filter(c => c.current > 0 && c.changePct > 15)
    .sort((a, b) => b.changePct - a.changePct)
    .slice(0, 4)

  const monthlyIncomePred = savPred?.monthly_income || monthlyIncome
  const predSurplus = monthlyIncomePred - predTotal
  const predOverBudget = monthlyIncomePred > 0 && predTotal > monthlyIncomePred

  // Pie chart data for category breakdown
  const pieData = (analysis?.category_breakdown || []).map((c: any) => ({
    name: c.category,
    value: c.amount,
    percentage: c.percentage,
    fill: CAT_COLORS[c.category] || '#6366F1',
  }))

  // Radial data for health score gauge
  const healthScore = healthData?.score || 0
  const healthColor = HEALTH_COLORS[healthData?.color || 'warning']
  const gaugeData = [
    { name: 'Score', value: healthScore, fill: healthColor },
    { name: 'Remaining', value: 100 - healthScore, fill: 'rgba(255,255,255,0.05)' },
  ]

  // Savings rate donut
  const savingsRate = analysis?.savings_rate || 0
  const savingsDonut = [
    { name: 'Saved', value: Math.max(savingsRate, 0), fill: '#10B981' },
    { name: 'Spent', value: Math.max(100 - savingsRate, 0), fill: 'rgba(255,255,255,0.05)' },
  ]

  const handleResetSuccess = () => {
    queryClient.clear()
    setShowReset(false)
    window.location.href = '/dashboard'
  }

  const nav = useNavigate()
  const scrollTo = (id: string) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // ── AI Command Center — derived overview (real data only) ───────────────
  const hasData = !!fc && fc.data_state !== 'none'

  const histLast2 = historicalData.slice(-2)
  const prevExp2 = histLast2.length >= 2 ? histLast2[0].expenses : 0
  const curExp2  = histLast2.length ? histLast2[histLast2.length - 1].expenses : 0
  const prevSav2 = histLast2.length >= 2 ? histLast2[0].savings : 0
  const curSav2  = histLast2.length ? histLast2[histLast2.length - 1].savings : 0
  const expDelta = prevExp2 > 0 ? ((curExp2 - prevExp2) / prevExp2) * 100 : null
  const savDelta = prevSav2 > 0 ? ((curSav2 - prevSav2) / prevSav2) * 100 : null

  const spendTrend2 = fc?.explanation?.spending_trend || 'stable'
  const budgetStatus2 = fc?.budget?.status || 'SAFE'
  const risingCats2: any[] = (fc?.category_predictions || []).filter((c: any) => c.change_pct > 15)
  const riskCats2: any[] = (fc?.category_predictions || []).filter((c: any) => c.risk === 'high')

  // financial trend
  let finTrend: 'Positive' | 'Stable' | 'Negative' = 'Stable'
  if (hasData) {
    if (spendTrend2 === 'falling' || (savDelta != null && savDelta > 0) || savingsRate >= 20) finTrend = 'Positive'
    else if (spendTrend2 === 'rising' && ((savDelta != null && savDelta < 0) || budgetStatus2 === 'OVER BUDGET')) finTrend = 'Negative'
  }

  // forecast risk
  let fRisk: 'Low' | 'Moderate' | 'High' | 'Not enough data' = 'Not enough data'
  if (hasData) {
    if (budgetStatus2 === 'OVER BUDGET' || riskCats2.length >= 2) fRisk = 'High'
    else if (budgetStatus2 === 'AT RISK' || budgetStatus2 === 'WATCH' || riskCats2.length >= 1 || risingCats2.length >= 1) fRisk = 'Moderate'
    else fRisk = 'Low'
  }

  const savText = savDelta == null ? (hasData ? '—' : 'Not enough data') : `${savDelta >= 0 ? '↑' : '↓'} ${Math.abs(savDelta).toFixed(0)}%`
  const expText = expDelta == null ? (hasData ? '—' : 'Not enough data') : `${expDelta >= 0 ? '↑' : '↓'} ${Math.abs(expDelta).toFixed(0)}%`

  // overview state + subtitle
  let ovState: 'Improving' | 'Stable' | 'Needs Attention' | 'At Risk' = 'Stable'
  let ovSubtitle = ''
  if (!hasData) {
    ovState = 'Stable'
    ovSubtitle = 'Add more income and expense activity to unlock your personalized financial overview.'
  } else if (budgetStatus2 === 'OVER BUDGET' || finTrend === 'Negative') {
    ovState = 'At Risk'
    ovSubtitle = "Expenses are growing faster than income — next month's expected savings may decrease."
  } else if (budgetStatus2 === 'AT RISK' || budgetStatus2 === 'WATCH' || risingCats2.length > 0) {
    ovState = 'Needs Attention'
    const rc = risingCats2.map((c: any) => c.category).join(', ')
    ovSubtitle = `Some categories${rc ? ` (${rc})` : ''} are rising faster than your income this period.`
  } else if (finTrend === 'Positive' || (savDelta != null && savDelta > 0)) {
    ovState = 'Improving'
    ovSubtitle = `Your savings are trending up${savDelta != null ? ` (${savText})` : ''} and spending is ${spendTrend2}.`
  } else {
    ovState = 'Stable'
    ovSubtitle = `Your income and spending have stayed steady across ${fc?.months_analyzed || 0} month${(fc?.months_analyzed || 0) !== 1 ? 's' : ''} of data.`
  }

  const ovColors: Record<string, string> = {
    Improving: 'from-success to-emerald-500',
    Stable: 'from-primary to-secondary',
    'Needs Attention': 'from-warning to-amber-500',
    'At Risk': 'from-danger to-rose-500',
  }

  // ── Top AI Insights (real data backed) ────────────────────────────────
  const insightList: any[] = []
  const topOpp = (fc?.saving_opportunities || [])[0]
  if (topOpp && topOpp.monthly_saving > 0) {
    insightList.push({
      tone: 'info', icon: Lightbulb, title: 'Savings Opportunity', badge: 'Opportunity',
      desc: `${topOpp.category.charAt(0).toUpperCase() + topOpp.category.slice(1)} — you may be able to save about ₨${Math.round(topOpp.monthly_saving).toLocaleString()}/month.`,
      why: topOpp.reason,
      impact: `Trimming ${topOpp.category} could potentially free ~₨${Math.round(topOpp.six_month_saving).toLocaleString()} over the next six months.`,
      actionLabel: 'View Analysis', actionRoute: '/dashboard/money-leaks',
    })
  }
  const riser = (fc?.category_predictions || []).find((c: any) => c.change_pct > 15)
  if (riser) {
    insightList.push({
      tone: 'warning', icon: TrendingUp, title: 'Spending Alert', badge: 'Rising',
      desc: `${riser.category.charAt(0).toUpperCase() + riser.category.slice(1)} spending is up ${riser.change_pct.toFixed(0)}% vs its recent average.`,
      why: `More ${riser.category} transactions were recorded than in the previous period.`,
      impact: `If this continues, next month's expected savings could be lower than planned.`,
      actionLabel: 'Understand Why', actionRoute: '/dashboard/monthly-review',
    })
  }
  if (savDelta != null && savDelta > 0) {
    insightList.push({
      tone: 'positive', icon: ArrowUpRight, title: 'Positive Trend', badge: 'Improving',
      desc: `Your savings improved ${savText} compared with the previous month.`,
      why: 'Income and spending moved in a healthier direction this period.',
      impact: 'Sustaining this keeps your savings rate moving toward your goal.',
      actionLabel: 'See Progress', actionRoute: '/dashboard/financial-health',
    })
  }
  if (budgetStatus2 === 'OVER BUDGET' || budgetStatus2 === 'AT RISK') {
    insightList.push({
      tone: 'negative', icon: AlertTriangle, title: 'Budget Alert', badge: budgetStatus2,
      desc: `Predicted spending is ${Math.round(fc?.budget?.usage_pct || 0)}% of your ${fc?.budget?.basis || 'income'}.`,
      why: 'Current spending patterns point to exceeding your planned budget.',
      impact: 'Setting category budgets could help keep next month on track.',
      actionLabel: 'Understand Risk', actionRoute: '/dashboard/money-leaks',
    })
  }

  // ── Spending Patterns rows ─────────────────────────────────────────────
  const spendRows = catBreak.slice(0, 6).map((c: any) => {
    const cmp = overspend?.comparison?.find((x: any) => x.category === c.category)
    const chg = cmp ? cmp.change_percentage : null
    return {
      category: c.category,
      amount: c.amount,
      pct: c.percentage,
      change: chg,
      dir: chg == null ? 'flat' : chg > 1 ? 'up' : chg < -1 ? 'down' : 'flat',
      changeText: chg == null ? '—' : `${chg > 0 ? '+' : ''}${Math.round(chg)}%`,
    }
  })

  // ── Financial Risk ─────────────────────────────────────────────────────
  let riskLevel: 'High' | 'Moderate' | 'None' = 'None'
  let riskReason = ''
  let riskImpact = ''
  if (fRisk === 'High' || fRisk === 'Moderate') {
    riskLevel = fRisk
    if (budgetStatus2 === 'OVER BUDGET') {
      riskReason = `Predicted spending is ${Math.round(fc?.budget?.usage_pct || 0)}% of your ${fc?.budget?.basis || 'income'}.`
      riskImpact = 'Expected monthly savings may decrease or turn into a deficit.'
    } else if (risingCats2.length > 0) {
      riskReason = `${risingCats2.map((c: any) => c.category).join(', ')} spending is growing faster than income.`
      riskImpact = 'Expected monthly savings may decrease.'
    } else {
      riskReason = "Spending growth may reduce next month's expected savings."
      riskImpact = 'Your projected savings could be lower than recent months.'
    }
  } else {
    riskReason = `Your spending is within income and ${fc?.budget?.has_budgets ? 'budget' : 'recent averages'}.`
    riskImpact = 'No immediate action needed — keep tracking.'
  }

  const goalTop = (fc?.goal_accelerator || [])[0]

  return (
    <div className="p-5 md:p-6 max-w-7xl mx-auto">

      {/* ── Reset Modal ── */}
      {showReset && (
        <ResetDataModal
          onClose={() => setShowReset(false)}
          onSuccess={handleResetSuccess}
        />
      )}

      {/* ── AI Settings Modal ── */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 p-4 animate-fade-up"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => e.target === e.currentTarget && setShowSettings(false)}>
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-primary/30 shadow-2xl animate-scale-in"
            style={{ background: 'linear-gradient(135deg, #0c0c1e 0%, #080812 100%)' }}>
            <div className="px-6 py-4 border-b border-white/6 flex items-center justify-between sticky top-0"
              style={{ background: 'linear-gradient(90deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))' }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg">
                  <Settings size={18} className="text-white" />
                </div>
                <div>
                  <p className="font-black text-base text-white">AI Analysis Settings</p>
                  <p className="text-white/35 text-xs">Configure your AI analysis preferences</p>
                </div>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white hover:bg-white/10 transition-all"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6">
              <AISettingsComponent />
            </div>
          </div>
        </div>
      )}

      {/* ── Analysis Overlay ── */}
      {showOverlay && (
        <AnalysisOverlay
          onDone={() => setShowOverlay(false)}
          insights={insights}
          historicalData={historicalData}
          geminiAnalysis={geminiAnalysis}
          geminiLoading={geminiAnalysisLoading}
        />
      )}

      {/* ── Header ── */}
      <div className="mb-7 animate-fade-up">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-secondary to-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/25">
              <Brain size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black">AI Insights</h1>
              <p className="text-white/40 text-sm">Polynomial Regression · Pandas · Scikit-Learn</p>
            </div>
            {!isPro && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs font-semibold">
                <Crown size={11} /> Pro Feature
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Data quality badge */}
            {expPred?.months_analyzed != null && (
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold
                ${expPred.months_analyzed >= 4
                  ? 'border-success/30 text-success bg-success/[0.07]'
                  : expPred.months_analyzed >= 2
                  ? 'border-warning/30 text-warning bg-warning/[0.07]'
                  : 'border-danger/30 text-danger bg-danger/[0.07]'}`}>
                <Activity size={11} />
                {expPred.months_analyzed} months data
                {expPred.months_analyzed < 3 && ' — add more for accuracy'}
              </div>
            )}
            {lastRunAt && (
              <div className="flex items-center gap-1.5 glass px-3 py-1.5 rounded-xl border border-white/10">
                <Calendar size={12} className="text-white/30" />
                <span className="text-[11px] text-white/40 font-medium uppercase tracking-wide">
                  Last Run: {lastRunAt.toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </span>
              </div>
            )}
            <button
              onClick={() => setShowSettings(true)}
              title="AI Settings"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-accent border border-accent/30 bg-accent/[0.07] hover:bg-accent/15 transition-all"
            >
              <Settings size={13} /> Settings
            </button>
            <button
              onClick={() => setShowReset(true)}
              title="Reset all data"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-danger border border-danger/30 bg-danger/[0.07] hover:bg-danger/15 transition-all"
            >
              <Trash2 size={13} /> Reset
            </button>
            <button
              onClick={handleRunAnalysis}
              disabled={insightsFetching}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}
            >
              {insightsFetching
                ? <><RefreshCw size={14} className="animate-spin" /> Running...</>
                : <>Run Analysis</>
              }
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <SkeletonAIInsights />
      ) : insightsError ? (
        isProRequired ? (
          <div className="rounded-2xl border border-amber-500/25 p-8 text-center animate-fade-up"
            style={{ background: 'linear-gradient(135deg, rgba(234,179,8,0.07), rgba(139,92,246,0.05))' }}>
            <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-amber-500/15 border border-amber-500/30">
              <Crown size={26} className="text-amber-400" />
            </div>
            <h3 className="font-black text-lg mb-2">AI Insights is a Pro Feature</h3>
            <p className="text-white/45 text-sm max-w-sm mx-auto leading-relaxed mb-2">
              Your personalized spending analysis, ML forecasts, and money-leak detection are unlocked with a Pro subscription.
            </p>
            <div className="flex items-center justify-center gap-1.5 mb-6 text-amber-400/80 text-xs font-semibold">
              <Sparkles size={12} /> Pro · Rs499/month
            </div>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <button
                onClick={() => nav('/pricing')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90"
                style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}
              >
                View Pricing <ChevronRight size={14} />
              </button>
              <button
                onClick={() => refetchInsights()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white/70 glass border border-white/10 hover:text-white transition-all"
              >
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          </div>
        ) : isMlUnavailable ? (
          <div className="card border border-danger/20 animate-fade-up">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-danger/15 flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={24} className="text-danger" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-danger mb-1">ML Service Unavailable (503)</h3>
                <p className="text-white/55 text-sm mb-3 leading-relaxed">
                  The prediction engine requires Python ML libraries that are not installed on this server.
                </p>
                <div className="glass p-3 rounded-xl border border-white/8 font-mono text-xs text-accent leading-relaxed">
                  venv\Scripts\python.exe -m pip install pandas numpy scikit-learn
                </div>
                <p className="text-white/30 text-xs mt-2">Then restart the Django server — predictions will work immediately.</p>
              </div>
            </div>
          </div>
        ) : isColdStart ? (
          <ErrorState
            type="network"
            title="Connection Issue"
            message="Cannot reach the AI engine. The backend may be starting up (cold start on free tier takes ~30 seconds). Please try again in a moment."
            onRetry={() => refetchInsights()}
          />
        ) : (
          <ErrorState
            type="server"
            title="AI Analysis Unavailable"
            message="Could not load your AI insights. Please try again."
            onRetry={() => refetchInsights()}
          />
        )
      ) : (
        <div className="space-y-5">

          {/* ════════════════════════════════════════════════════════════
              AI COMMAND CENTER  —  high-level financial intelligence
          ════════════════════════════════════════════════════════════ */}

          {fcLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map(i => (
                <div key={i} className="glass rounded-2xl p-4 border border-white/5">
                  <div className="h-3 w-24 bg-white/5 rounded animate-pulse mb-3" />
                  <div className="h-8 w-32 bg-white/8 rounded animate-pulse mb-2" />
                  <div className="h-2 w-20 bg-white/5 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
          <>
          {/* ── 1. AI Financial Overview ── */}
          <div className="rounded-2xl border border-white/8 overflow-hidden animate-fade-up"
            style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.06), rgba(139,92,246,0.04))' }}>
            <div className="px-5 py-4 border-b border-white/6 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${ovColors[ovState]} flex items-center justify-center shadow-lg`}>
                  <Brain size={17} className="text-white" />
                </div>
                <div>
                  <p className="font-black text-base"><span aria-hidden="true" className="mr-1 text-sm leading-none align-middle">🧠</span>AI Financial Overview</p>
                  <p className="text-white/40 text-xs max-w-xl leading-relaxed">{ovSubtitle}</p>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-lg uppercase tracking-wide flex-shrink-0 ${
                ovState === 'Improving' ? 'bg-success/15 text-success'
                : ovState === 'Stable' ? 'bg-white/8 text-white/60'
                : ovState === 'Needs Attention' ? 'bg-warning/15 text-warning'
                : 'bg-danger/15 text-danger'}`}>
                {ovState}
              </span>
            </div>
            <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <OverviewMetric label="Financial Trend" value={hasData ? finTrend : 'Not enough data'} sub={`Spending ${spendTrend2}`} icon={Activity} color="from-primary to-secondary" tone={finTrend === 'Positive' ? 'up' : finTrend === 'Negative' ? 'down' : 'neutral'} />
              <OverviewMetric label="Savings" value={savText} sub={savDelta == null && hasData ? 'Need 2 months of data' : 'vs previous month'} icon={PiggyBank} color="from-success to-emerald-500" tone={savDelta != null && savDelta > 0 ? 'up' : savDelta != null && savDelta < 0 ? 'down' : 'neutral'} />
              <OverviewMetric label="Spending" value={expText} sub={expDelta == null && hasData ? 'Need 2 months of data' : 'vs previous month'} icon={TrendingDown} color="from-danger to-rose-500" tone={expDelta != null && expDelta > 0 ? 'down' : expDelta != null && expDelta < 0 ? 'up' : 'neutral'} />
              <OverviewMetric label="Forecast Risk" value={fRisk} sub={hasData ? `Budget ${budgetStatus2.toLowerCase().replace(/_/g, ' ')}` : 'Insufficient data'} icon={ShieldCheck} color="from-warning to-amber-500" tone={fRisk === 'High' ? 'down' : fRisk === 'Low' ? 'up' : 'neutral'} />
            </div>
          </div>

          {/* ── 2. Top AI Insights ── */}
          <Section title="Top AI Insights" subtitle="Your most important personalized signals" icon={Sparkles} color="from-primary to-secondary" emoji="✨">
            {insightList.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {insightList.slice(0, 4).map((ins, i) => <InsightCard key={i} insight={ins} index={i} />)}
              </div>
            ) : (
              <p className="text-white/35 text-xs text-center py-6">Add more income and expense activity to generate personalized AI insights.</p>
            )}
          </Section>

          {/* ── 3. Spending Patterns ── */}
          <Section title="Spending Patterns" subtitle="Where your money goes and how it changed" icon={BarChart2} color="from-warning to-amber-500" badge={catBreak.length ? `${catBreak.length} categories` : undefined} emoji="📈">
            {spendRows.length > 0 ? (
              <>
                <div className="space-y-3">
                  {spendRows.map((r: any, i: number) => {
                    const color = CAT_COLORS[r.category] || '#6366F1'
                    return (
                      <div key={i} className="flex items-center gap-3 animate-fade-right" style={{ animationDelay: `${i * 50}ms` }}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <span className="text-white/70 capitalize font-medium">{r.category}</span>
                            <div className="flex items-center gap-2.5 flex-shrink-0">
                              <span className="text-white/35">{r.pct}%</span>
                              <span className="text-white/70 font-bold">₨{Math.round(r.amount).toLocaleString()}</span>
                              <span className={`text-[10px] font-bold w-11 text-right ${r.dir === 'up' ? 'text-danger' : r.dir === 'down' ? 'text-success' : 'text-white/35'}`}>
                                {r.dir === 'up' ? '↑' : r.dir === 'down' ? '↓' : '→'} {r.changeText === '—' ? '—' : r.changeText}
                              </span>
                            </div>
                          </div>
                          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full rounded-full animate-progress" style={{ background: color, '--progress-width': `${Math.min(r.pct, 100)}%` } as React.CSSProperties} />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-4 flex justify-end">
                  <NavButton label="View Full Analysis" icon={ChevronRight} to="/dashboard/money-leaks" tone="primary" />
                </div>
              </>
            ) : (
              <p className="text-white/35 text-xs text-center py-8">Add expenses to see your spending patterns.</p>
            )}
          </Section>

          {/* ── 4. AI Forecast ── */}
          {hasData && fc?.next_month && (
            <Section title="AI Forecast" subtitle="Next month projection from your real history" icon={Target} color="from-accent to-cyan-500" badge={`${(fc.confidence || 'low').toUpperCase()} confidence`} emoji="🔮">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                <OverviewMetric label="Expected Expenses" value={fmtFull(fc.next_month.expected_expenses || 0)} sub={fc.next_month.expenses_low != null ? `${fmtK(fc.next_month.expenses_low)} – ${fmtK(fc.next_month.expenses_high)}` : ''} icon={TrendingUp} color="from-danger to-rose-500" tone={(fc.next_month.vs_avg_pct || 0) > 0 ? 'down' : 'up'} />
                <OverviewMetric label="Expected Savings" value={fmtFull(fc.next_month.predicted_savings || 0)} sub={`${Math.round(fc.next_month.savings_rate || 0)}% savings rate`} icon={PiggyBank} color="from-success to-emerald-500" tone="up" />
                <OverviewMetric label="6-Month Savings" value={fmtFull(fc.six_month_savings_total || 0)} sub="projected total" icon={Wallet} color="from-primary to-secondary" tone="neutral" />
                <OverviewMetric label="Forecast Risk" value={fRisk} sub={`Budget ${budgetStatus2.toLowerCase().replace(/_/g, ' ')}`} icon={ShieldCheck} color="from-warning to-amber-500" tone={fRisk === 'High' ? 'down' : fRisk === 'Low' ? 'up' : 'neutral'} />
              </div>
              <div className="glass rounded-2xl p-4 border border-white/6">
                <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">6-Month Projection</p>
                <ResponsiveContainer width="100%" height={150}>
                  <BarChart data={(fc.forecast || []).map((m: any) => ({ month: m.month, expenses: m.predicted_expenses, savings: m.predicted_savings }))} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="ccExp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#06B6D4" stopOpacity={0.9} /><stop offset="100%" stopColor="#6366F1" stopOpacity={0.7} /></linearGradient>
                      <linearGradient id="ccSav" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.85} /><stop offset="100%" stopColor="#10B981" stopOpacity={0.5} /></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.40)', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₨${(v / 1000).toFixed(0)}k`} width={34} />
                    <Tooltip content={<BarTip />} />
                    <Bar dataKey="expenses" name="Expenses" fill="url(#ccExp)" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="savings" name="Savings" fill="url(#ccSav)" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 flex justify-end">
                <NavButton label="View Forecast" icon={ChevronRight} onClick={() => scrollTo('ai-forecast-detail')} tone="accent" />
              </div>
            </Section>
          )}

          {/* ── 5. Saving Opportunities ── */}
          <Section title="Saving Opportunities" subtitle="Top realistic cuts based on your spending" icon={Lightbulb} color="from-success to-emerald-500" emoji="💡">
            {(fc?.saving_opportunities || []).slice(0, 3).length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(fc?.saving_opportunities || []).slice(0, 3).map((o: any, i: number) => (
                    <div key={i} className="glass rounded-2xl p-4 border border-white/6 animate-fade-up" style={{ animationDelay: `${i * 80}ms` }}>
                      <div className="flex items-center gap-2 mb-2">
                        <p className="text-xs font-bold capitalize text-white/75">{o.category}</p>
                      </div>
                      <p className="text-success font-black text-lg mb-1">~₨{Math.round(o.monthly_saving).toLocaleString()}/mo</p>
                      <p className="text-white/40 text-[11px] leading-relaxed">{o.reason}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-white/30">₨{Math.round(o.current).toLocaleString()} → ₨{Math.round(o.recommended).toLocaleString()}</span>
                        <span className={`text-[8px] font-bold px-1.5 py-px rounded uppercase ${o.difficulty === 'Easy' ? 'bg-success/15 text-success' : o.difficulty === 'Medium' ? 'bg-warning/15 text-warning' : 'bg-danger/15 text-danger'}`}>{o.difficulty}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex justify-end">
                  <NavButton label="See All Opportunities" icon={ChevronRight} to="/dashboard/money-leaks" tone="success" />
                </div>
              </>
            ) : (
              <p className="text-white/35 text-xs text-center py-8">No realistic cuts found — your spending already looks lean.</p>
            )}
          </Section>

          {/* ── 6. Financial Risk ── */}
          <Section title="Financial Risk" subtitle="What could impact your savings" icon={AlertTriangle} color="from-danger to-rose-500" badge={riskLevel} emoji="⚠️">
            {riskLevel === 'None' ? (
              <div className="flex items-start gap-3 glass p-4 rounded-2xl border border-success/20">
                <div className="w-9 h-9 rounded-xl bg-success/15 border border-success/25 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck size={17} className="text-success" />
                </div>
                <div>
                  <p className="text-xs font-bold text-success mb-1">No major financial risks detected.</p>
                  <p className="text-white/55 text-xs leading-relaxed">{riskReason}</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-start gap-3 glass p-4 rounded-2xl border border-warning/20 md:col-span-2">
                  <div className="w-9 h-9 rounded-xl bg-warning/15 border border-warning/25 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle size={17} className="text-warning" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-warning mb-1">Reason</p>
                    <p className="text-white/60 text-xs leading-relaxed">{riskReason}</p>
                  </div>
                </div>
                <div className="glass p-4 rounded-2xl border border-white/6">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wide mb-1">Potential impact</p>
                  <p className="text-white/60 text-xs leading-relaxed">{riskImpact}</p>
                </div>
                <div className="glass p-4 rounded-2xl border border-white/6">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wide mb-1">Suggested action</p>
                  <p className="text-white/60 text-xs leading-relaxed">{riskLevel === 'High' ? 'Review the categories driving spending up before they compound.' : "Look into the rising categories to protect next month's savings."}</p>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <NavButton label="Understand Risk" icon={ChevronRight} to="/dashboard/money-leaks" tone="danger" />
                </div>
              </div>
            )}
          </Section>

          {/* ── 7. Goal Intelligence ── */}
          <Section title="Goal Intelligence" subtitle="AI-level view of your savings goals" icon={Target} color="from-secondary to-purple-500" emoji="🎯">
            {goalTop ? (
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-secondary to-primary flex items-center justify-center flex-shrink-0 shadow-lg text-lg">{goalTop.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <p className="font-bold text-sm truncate">{goalTop.name}</p>
                    <span className="text-xs font-bold text-secondary flex-shrink-0">{Math.min((goalTop.current / Math.max(goalTop.target, 1)) * 100, 100).toFixed(0)}% complete</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden mb-1.5">
                    <div className="h-full rounded-full bg-gradient-to-r from-secondary to-primary animate-progress" style={{ '--progress-width': `${Math.min((goalTop.current / Math.max(goalTop.target, 1)) * 100, 100)}%` } as React.CSSProperties} />
                  </div>
                  <p className="text-white/30 text-[10px] mb-2">₨{Math.round(goalTop.current).toLocaleString()} of ₨{Math.round(goalTop.target).toLocaleString()}</p>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div className="glass p-3 rounded-xl border border-white/6">
                      <p className="text-white/30 text-[10px] mb-0.5">Current pace</p>
                      <p className="font-bold text-white/75">{goalTop.months_current ? `~${Math.ceil(goalTop.months_current)} months` : 'no contributions yet'}</p>
                      {goalTop.current_monthly > 0 && <p className="text-white/30 text-[9px]">₨{Math.round(goalTop.current_monthly).toLocaleString()}/mo</p>}
                    </div>
                    <div className="glass p-3 rounded-xl border border-secondary/15">
                      <p className="text-white/30 text-[10px] mb-0.5">With extra funding</p>
                      <p className="font-bold text-secondary">{goalTop.months_optimized ? `~${Math.ceil(goalTop.months_optimized)} months` : '—'}</p>
                      {goalTop.recommended_monthly > 0 && <p className="text-white/30 text-[9px]">₨{Math.round(goalTop.recommended_monthly).toLocaleString()}/mo</p>}
                    </div>
                  </div>
                  <div className="mt-3">
                    <NavButton label="View Goal" icon={ChevronRight} to="/dashboard/savings" tone="secondary" />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-white/35 text-xs text-center py-6">No active goals — create a savings goal to get an AI acceleration plan.</p>
            )}
          </Section>

          {/* ── 8. Quick AI Tools ── */}
          <Section title="Quick AI Tools" subtitle="Explore your full AI intelligence suite" icon={Zap} color="from-accent to-cyan-500" emoji="🧰">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <QuickToolCard title="Financial Health" desc="How healthy am I?" icon={Activity} to="/dashboard/financial-health" color="from-success to-emerald-500" delay={0} />
              <QuickToolCard title="What-If Simulator" desc="What could happen?" icon={FlaskConical} to="/dashboard/what-if" color="from-accent to-cyan-500" delay={0.06} />
              <QuickToolCard title="Money Leak Detector" desc="Where am I losing money?" icon={Search} to="/dashboard/money-leaks" color="from-warning to-amber-500" delay={0.12} />
              <QuickToolCard title="Monthly AI Review" desc="What happened this month?" icon={Sparkles} to="/dashboard/monthly-review" color="from-secondary to-purple-500" delay={0.18} />
            </div>
          </Section>
          </>
          )}

          {/* ── Detailed Analysis divider ── */}
          <div className="pt-2 pb-1 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/6" />
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/25">Detailed Analysis</p>
            <div className="h-px flex-1 bg-white/6" />
          </div>

          {/* ── Overview Cards ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-fade-up">
            <MiniStat label="Total Expenses" value={`₨${Math.round(totalHistoricalExpenses / 1000)}k`} sub="All recorded" color="from-danger to-rose-600" icon={TrendingDown} />
            <MiniStat label="Avg Monthly" value={`₨${Math.round(avgMonthlyExpense / 1000)}k`} sub="Per month" color="from-warning to-amber-500" icon={BarChart2} />
            <MiniStat label="Current Savings" value={`₨${Math.round(currentMonthSavings / 1000)}k`} sub="This month" color="from-success to-emerald-600" icon={Wallet} trend={currentMonthSavings > 0 ? 'up' : 'down'} />
            <MiniStat label="Next Month Forecast" value={expPred?.prediction > 0 ? `₨${Math.round(expPred.prediction / 1000)}k` : avgMonthlyExpense > 0 ? `₨${Math.round(avgMonthlyExpense / 1000)}k` : '—'} sub={expPred?.confidence ? `${expPred.confidence} confidence` : avgMonthlyExpense > 0 ? 'trend estimate' : 'Need data'} color="from-accent to-cyan-600" icon={Target} trend="up" />
          </div>

          {/* ════════════════════════════════════════════════════════════════
              AI FINANCIAL INSIGHTS  —  Smart Predictions, upgraded
          ════════════════════════════════════════════════════════════════ */}
          <div
            id="ai-forecast-detail"
            className="animate-fade-up rounded-2xl border border-accent/30 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(6,182,212,0.09) 0%, rgba(99,102,241,0.07) 50%, rgba(139,92,246,0.06) 100%)', boxShadow: '0 0 48px rgba(6,182,212,0.07)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/6 flex-wrap gap-2"
              style={{ background: 'linear-gradient(90deg, rgba(6,182,212,0.14), rgba(99,102,241,0.10), rgba(139,92,246,0.07))' }}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent to-primary flex items-center justify-center shadow-lg shadow-accent/30">
                  <Sparkles size={15} className="text-white" />
                </div>
                <div>
                  <p className="font-black text-sm"><span aria-hidden="true" className="mr-1 text-sm leading-none align-middle">✨</span>AI Financial Insights</p>
                  <p className="text-white/35 text-[10px]">
                    {fcLoading
                      ? 'Analyzing your financial history...'
                      : !fc || fc.data_state === 'none'
                      ? 'Waiting for transaction data'
                      : fc.data_state === 'limited'
                      ? `Limited history — based on ${fc.months_analyzed} month${fc.months_analyzed !== 1 ? 's' : ''} of data`
                      : `6-Month Forecast · Based on ${fc.months_analyzed} months of history`}
                  </p>
                </div>
              </div>
              {fc && fc.data_state !== 'none' && !fcLoading && (
                <div className="flex items-center gap-2">
                  <span className={`badge text-[10px] font-bold ${fc.confidence === 'high' ? 'badge-success' : fc.confidence === 'medium' ? 'badge-warning' : 'badge-danger'}`}>
                    {(fc.confidence || 'low').toUpperCase()} CONFIDENCE
                  </span>
                  {fc.budget?.status === 'OVER BUDGET' && (
                    <span className="badge badge-danger text-[10px] animate-pulse">OVER BUDGET</span>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 space-y-5">

              {/* ── Loading state ── */}
              {fcLoading && <ForecastLoadingState />}

              {/* ── Error state ── */}
              {!fcLoading && fcError && (
                <div className="text-center py-8">
                  <p className="text-white/50 text-sm mb-3">AI insights temporarily unavailable. Your other data is unaffected.</p>
                  <button onClick={() => refetchForecast()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-accent border border-accent/30 bg-accent/[0.07] hover:bg-accent/15 transition-all">
                    <RefreshCw size={12} className="inline mr-1.5" />Retry
                  </button>
                </div>
              )}

              {/* ── No data state ── */}
              {!fcLoading && !fcError && fc && fc.data_state === 'none' && (
                <div className="text-center py-10">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-accent/10 border border-accent/25 flex items-center justify-center mb-3">
                    <Sparkles size={22} className="text-accent" />
                  </div>
                  <p className="font-bold text-sm mb-1">Add transactions to unlock personalized AI predictions.</p>
                  <p className="text-white/35 text-xs">Record your income and expenses — the AI engine builds a real 6-month forecast from them.</p>
                </div>
              )}

              {/* ── Main content ── */}
              {!fcLoading && !fcError && fc && fc.data_state !== 'none' && (() => {
                const nm = fc.next_month || {}
                const budget = fc.budget || {}
                const forecast6: any[] = fc.forecast || []
                const catPreds: any[] = fc.category_predictions || []
                const opps: any[] = fc.saving_opportunities || []
                const goals: any[] = fc.goal_accelerator || []
                const actions: string[] = fc.next_actions || []
                const gem = geminiRes?.insights
                const bs = BUDGET_STYLES[budget.status] || BUDGET_STYLES['SAFE']
                const usagePct = Math.min(budget.usage_pct || 0, 999)
                const chartData = forecast6.map((m: any) => ({
                  month: m.month,
                  expenses: m.predicted_expenses,
                  savings: m.predicted_savings,
                }))
                return (
                  <>
                    {/* ── Row 1: 3 stat cards (same design, real values) ── */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                      {/* Next month expenses */}
                      <div className="glass rounded-2xl p-4 border border-accent/20 relative overflow-hidden animate-fade-up" style={{ animationDelay: '100ms' }}>
                        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/60 to-transparent" />
                        <div className="flex items-center gap-2 mb-3">
                          <TrendingUp size={13} className="text-accent" />
                          <p className="text-white/40 text-xs font-semibold uppercase tracking-wide">Next Month Expenses</p>
                        </div>
                        <p className="text-3xl font-black mb-1"
                          style={{ background: 'linear-gradient(135deg,#06B6D4,#6366F1)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                          {fmtK(nm.expected_expenses || 0)}
                        </p>
                        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold ${(nm.vs_avg_pct || 0) > 0 ? 'bg-danger/15 text-danger' : 'bg-success/15 text-success'}`}>
                          {(nm.vs_avg_pct || 0) > 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                          {Math.abs(nm.vs_avg_pct || 0).toFixed(1)}% vs average
                        </div>
                        {nm.expenses_low != null && nm.expenses_high != null && nm.expenses_high > 0 && (
                          <p className="text-white/30 text-[10px] mt-1.5">Likely range: {fmtFull(nm.expenses_low)} – {fmtFull(nm.expenses_high)}</p>
                        )}
                        <div className="mt-2 h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full rounded-full animate-progress" style={{ background: budget.status === 'OVER BUDGET' ? '#EF4444' : '#06B6D4', '--progress-width': nm.pct_of_income != null ? `${Math.min(nm.pct_of_income, 100)}%` : '0%' } as React.CSSProperties} />
                        </div>
                        <p className="text-white/25 text-[9px] mt-1">
                          {nm.pct_of_income != null ? `${Math.min(Math.round(nm.pct_of_income), 999)}% of income` : 'Add income for % calc'}
                        </p>
                      </div>

                      {/* Predicted savings */}
                      <div className="glass rounded-2xl p-4 border border-success/20 relative overflow-hidden animate-fade-up" style={{ animationDelay: '180ms' }}>
                        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-success/60 to-transparent" />
                        <div className="flex items-center gap-2 mb-3">
                          <PiggyBank size={13} className="text-success" />
                          <p className="text-white/40 text-xs font-semibold uppercase tracking-wide">Predicted Savings</p>
                        </div>
                        <p className="text-3xl font-black text-success mb-1">{fmtK(nm.predicted_savings || 0)}</p>
                        <p className="text-white/35 text-xs">
                          {nm.savings_rate != null && nm.predicted_income > 0 ? `${Math.round(nm.savings_rate)}% estimated savings rate` : 'per month (estimated)'}
                        </p>
                        <div className="mt-2 h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-success animate-progress" style={{ '--progress-width': `${Math.min(Math.max(nm.savings_rate || 0, 0), 100)}%` } as React.CSSProperties} />
                        </div>
                        <p className="text-white/25 text-[9px] mt-1">6-mo projection: {fmtK(fc.six_month_savings_total || 0)}</p>
                      </div>

                      {/* Budget status */}
                      <div className="glass rounded-2xl p-4 relative overflow-hidden border animate-fade-up" style={{ animationDelay: '260ms', borderColor: `${bs.color}4D` }}>
                        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${bs.color}99, transparent)` }} />
                        <div className="flex items-center gap-2 mb-3">
                          <ShieldCheck size={13} style={{ color: bs.color }} />
                          <p className="text-white/40 text-xs font-semibold uppercase tracking-wide">Budget Status</p>
                        </div>
                        <p className="text-3xl font-black mb-1" style={{ color: bs.color }}>{bs.label}</p>
                        <p className="text-white/35 text-xs">
                          {budget.surplus >= 0
                            ? `${fmtFull(budget.surplus)} surplus predicted`
                            : `${fmtFull(Math.abs(budget.surplus))} deficit predicted`}
                          {budget.has_budgets ? ' vs your budgets' : ''}
                        </p>
                        <div className="mt-3 flex gap-1">
                          {[20, 40, 60, 80, 100].map(v => (
                            <div key={v} className="flex-1 h-2 rounded-sm"
                              style={{ background: usagePct >= v ? (usagePct > 100 ? '#EF4444' : usagePct > 80 ? '#F59E0B' : '#10B981') : 'rgba(255,255,255,0.08)' }} />
                          ))}
                        </div>
                        <p className="text-white/20 text-[9px] mt-1">
                          {usagePct > 0 ? `${Math.round(usagePct)}% of ${budget.basis || 'income'} used` : ''}
                        </p>
                      </div>
                    </div>

                    {/* ── Row 2: 6-month forecast chart + category predictions ── */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                      {/* 6-month bar chart */}
                      <div>
                        <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">
                          6-Month Financial Forecast
                        </p>
                        <ResponsiveContainer width="100%" height={160}>
                          <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                            <defs>
                              <linearGradient id="predExpGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.9} />
                                <stop offset="100%" stopColor="#6366F1" stopOpacity={0.7} />
                              </linearGradient>
                              <linearGradient id="predSavGrad2" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10B981" stopOpacity={0.85} />
                                <stop offset="100%" stopColor="#10B981" stopOpacity={0.5} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                            <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.40)', fontSize: 9 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} width={38} />
                            <Tooltip content={<BarTip />} />
                            <Bar dataKey="expenses" name="Expenses" fill="url(#predExpGrad)" radius={[5, 5, 0, 0]} maxBarSize={30} />
                            <Bar dataKey="savings" name="Savings" fill="url(#predSavGrad2)" radius={[5, 5, 0, 0]} maxBarSize={30} />
                          </BarChart>
                        </ResponsiveContainer>
                        <div className="flex items-center gap-4 mt-2">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: '#06B6D4' }} />
                            <span className="text-[10px] text-white/35">Expenses</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-sm bg-success" />
                            <span className="text-[10px] text-white/35">Savings</span>
                          </div>
                          <span className="text-[9px] text-white/20 ml-auto">• Projected from your history</span>
                        </div>
                      </div>

                      {/* Category predictions */}
                      <div>
                        <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">
                          Category Predictions
                        </p>
                        <div className="space-y-2">
                          {catPreds.slice(0, 5).map((c: any, i: number) => {
                            const color = CAT_COLORS[c.category] || '#6366F1'
                            const isUp = c.change_pct > 5
                            const isDown = c.change_pct < -5
                            return (
                              <div
                                key={i}
                                className="flex items-center gap-3 glass px-3 py-2 rounded-xl border border-white/5 animate-fade-right"
                                style={{ animationDelay: `${100 + i * 70}ms` }}
                              >
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs text-white/70 capitalize font-medium">{c.category}</span>
                                      <span className={`text-[8px] font-bold px-1.5 py-px rounded uppercase ${c.risk === 'high' ? 'bg-danger/15 text-danger' : c.risk === 'medium' ? 'bg-warning/15 text-warning' : 'bg-success/10 text-success/80'}`}>
                                        {c.risk} risk
                                      </span>
                                    </div>
                                    <div className={`flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md
                                      ${isUp ? 'bg-danger/15 text-danger' : isDown ? 'bg-success/15 text-success' : 'bg-white/8 text-white/40'}`}>
                                      {isUp ? <ArrowUpRight size={10} /> : isDown ? <ArrowDownRight size={10} /> : null}
                                      {Math.abs(c.change_pct).toFixed(0)}%
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 text-[10px]">
                                    <span className="text-white/30">{fmtK(c.current_avg)}</span>
                                    <span className="text-white/20">→</span>
                                    <span className="font-bold" style={{ color }}>{fmtK(c.predicted)}</span>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                          {catPreds.length === 0 && (
                            <div className="text-white/25 text-xs text-center py-6">Add expenses to see category predictions</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ── Row 3: Save more + Goal accelerator + Next actions ── */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

                      {/* How can I save more? */}
                      <div className="glass rounded-2xl p-4 border border-warning/15">
                        <div className="flex items-center gap-2 mb-3">
                          <Lightbulb size={14} className="text-warning" />
                          <p className="text-xs font-bold text-warning uppercase tracking-wide">How Can I Save More?</p>
                        </div>
                        <div className="space-y-2.5">
                          {opps.slice(0, 3).map((o: any, i: number) => (
                            <div key={i} className="glass rounded-xl px-3 py-2.5 border border-white/5">
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-semibold capitalize text-white/75">{o.category}</span>
                                </div>
                                <span className={`text-[8px] font-bold px-1.5 py-px rounded uppercase ${o.difficulty === 'Easy' ? 'bg-success/15 text-success' : o.difficulty === 'Medium' ? 'bg-warning/15 text-warning' : 'bg-danger/15 text-danger'}`}>
                                  {o.difficulty}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] mb-1">
                                <span className="text-white/35">{fmtK(o.current)}</span>
                                <span className="text-white/20">→</span>
                                <span className="text-white/60 font-semibold">{fmtK(o.recommended)}</span>
                                <span className="ml-auto text-success font-bold">+{fmtK(o.monthly_saving)}/mo</span>
                              </div>
                              <p className="text-white/35 text-[10px] leading-relaxed">{o.action}</p>
                              <p className="text-white/25 text-[9px] mt-0.5">6-month potential: {fmtK(o.six_month_saving)}</p>
                            </div>
                          ))}
                          {opps.length === 0 && (
                            <p className="text-white/25 text-xs text-center py-4">No realistic cuts found — your spending already looks lean.</p>
                          )}
                        </div>
                      </div>

                      {/* Goal accelerator */}
                      <div className="glass rounded-2xl p-4 border border-secondary/15">
                        <div className="flex items-center gap-2 mb-3">
                          <Target size={14} className="text-secondary" />
                          <p className="text-xs font-bold text-secondary uppercase tracking-wide">Goal Accelerator</p>
                        </div>
                        <div className="space-y-2.5">
                          {goals.slice(0, 2).map((g: any, i: number) => (
                            <div key={i} className="glass rounded-xl px-3 py-2.5 border border-white/5">
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-xs font-semibold text-white/80">{g.icon} {g.name}</span>
                                <span className="text-[9px] text-white/35">{fmtK(g.current)} / {fmtK(g.target)}</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden mb-2">
                                <div className="h-full rounded-full bg-gradient-to-r from-secondary to-primary"
                                  style={{ width: `${Math.min((g.current / Math.max(g.target, 1)) * 100, 100)}%` }} />
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-[10px]">
                                <div>
                                  <p className="text-white/30">Current pace</p>
                                  <p className="font-bold text-white/70">{g.current_monthly > 0 ? `${fmtK(g.current_monthly)}/mo` : '—'}</p>
                                  <p className="text-white/25 text-[9px]">{g.months_current ? `~${Math.ceil(g.months_current)} months left` : 'no contributions yet'}</p>
                                </div>
                                <div>
                                  <p className="text-white/30">Recommended</p>
                                  <p className="font-bold text-secondary">{g.recommended_monthly > 0 ? `${fmtK(g.recommended_monthly)}/mo` : '—'}</p>
                                  <p className="text-white/25 text-[9px]">{g.months_optimized ? `~${Math.ceil(g.months_optimized)} months left` : ''}</p>
                                </div>
                              </div>
                              {g.funding_sources?.length > 0 && (
                                <p className="text-white/30 text-[9px] mt-1.5">
                                  Fund it from: {g.funding_sources.map((f: any) => `${f.category} ${fmtK(f.amount)}`).join(' · ')}
                                </p>
                              )}
                            </div>
                          ))}
                          {goals.length === 0 && (
                            <p className="text-white/25 text-xs text-center py-4">No active goals — create a savings goal to get an acceleration plan.</p>
                          )}
                        </div>
                      </div>

                      {/* Next 3 actions */}
                      <div className="glass rounded-2xl p-4 border border-primary/15">
                        <div className="flex items-center gap-2 mb-3">
                          <Zap size={14} className="text-primary" />
                          <p className="text-xs font-bold text-primary uppercase tracking-wide">Your Next 3 Actions</p>
                        </div>
                        <div className="space-y-2">
                          {actions.map((a: string, i: number) => (
                            <div
                              key={i}
                              className="flex items-start gap-2.5 glass px-3 py-2.5 rounded-xl border border-white/5 animate-fade-right"
                              style={{ animationDelay: `${150 + i * 80}ms` }}
                            >
                              <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black flex-shrink-0 ${i === 0 ? 'bg-primary/20 text-primary' : i === 1 ? 'bg-secondary/20 text-secondary' : 'bg-accent/20 text-accent'}`}>
                                {i + 1}
                              </div>
                              <p className="text-[11px] text-white/65 leading-relaxed">{a}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* ── Gemini AI insights ── */}
                    <div className="glass rounded-2xl p-4 border border-accent/15">
                      <div className="flex items-center gap-2 mb-3 flex-wrap">
                        <Brain size={14} className="text-accent" />
                        <p className="text-xs font-bold text-accent uppercase tracking-wide">Gemini AI Insights</p>
                        {geminiRes && !geminiRes.ai_available && (
                          <span className="text-[9px] text-white/30 ml-auto">AI insights temporarily unavailable — showing forecast-based guidance.</span>
                        )}
                      </div>
                      {geminiLoading ? (
                        <div className="flex items-center gap-2.5 py-3">
                          <RefreshCw size={13} className="text-accent animate-spin" />
                          <p className="text-white/40 text-xs">Generating personalized saving insights...</p>
                        </div>
                      ) : gem ? (
                        <div className="space-y-3">
                          <p className="text-white/60 text-xs leading-relaxed">{stripEmojis(gem.summary)}</p>
                          {gem.keyInsights?.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {gem.keyInsights.map((k: string, i: number) => (
                                <div key={i} className="flex items-start gap-2 glass px-3 py-2 rounded-xl border border-white/5">
                                  <Lightbulb size={11} className="text-warning mt-0.5 flex-shrink-0" />
                                  <p className="text-[11px] text-white/55 leading-relaxed">{stripEmojis(k)}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          {gem.warnings?.length > 0 && (
                            <div className="space-y-1.5">
                              {gem.warnings.map((w: string, i: number) => (
                                <div key={i} className="flex items-start gap-2 glass px-3 py-2 rounded-xl border border-warning/15">
                                  <AlertTriangle size={11} className="text-warning mt-0.5 flex-shrink-0" />
                                  <p className="text-[11px] text-white/55 leading-relaxed">{stripEmojis(w)}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-white/35 text-xs">AI insights temporarily unavailable. Your financial forecast is still available.</p>
                      )}
                    </div>

                    {/* ── Footer: confidence + why this prediction ── */}
                    <div className="pt-1 border-t border-white/5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ background: fc.confidence === 'high' ? '#10B981' : fc.confidence === 'medium' ? '#F59E0B' : '#EF4444' }} />
                        <p className="text-[10px] text-white/30">
                          {fc.months_analyzed} month{fc.months_analyzed !== 1 ? 's' : ''} analyzed · weighted average + trend forecast · {fc.confidence} confidence
                        </p>
                        {fc.data_state === 'limited' && (
                          <span className="text-[10px] text-warning font-semibold">Limited history — predictions will improve as more transactions are recorded.</span>
                        )}
                        <button
                          onClick={() => setShowWhy(v => !v)}
                          className="ml-auto text-[10px] font-semibold text-accent hover:text-accent/80 transition-colors flex items-center gap-1"
                        >
                          <ChevronRight size={11} className={`transition-transform ${showWhy ? 'rotate-90' : ''}`} />
                          Why this prediction?
                        </button>
                      </div>
                      {showWhy && fc.explanation && (
                          <div className="animate-fade-up overflow-hidden">
                            <div className="mt-3 glass rounded-xl p-4 border border-white/6 space-y-2.5">
                              <p className="text-white/55 text-xs leading-relaxed">{fc.explanation.summary}</p>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[10px]">
                                <div><span className="text-white/25">History: </span><span className="text-white/55 font-medium">{fc.explanation.months_analyzed} months</span></div>
                                <div><span className="text-white/25">Spending trend: </span><span className="text-white/55 font-medium capitalize">{fc.explanation.spending_trend}</span></div>
                                <div><span className="text-white/25">Income trend: </span><span className="text-white/55 font-medium capitalize">{fc.explanation.income_trend}</span></div>
                                <div><span className="text-white/25">Recurring: </span><span className="text-white/55 font-medium capitalize">{(fc.explanation.recurring_categories || []).join(', ') || '—'}</span></div>
                              </div>
                              <p className="text-white/30 text-[10px]">{fc.explanation.method}</p>
                              <div className="space-y-1">
                                {(fc.explanation.assumptions || []).map((a: string, i: number) => (
                                  <p key={i} className="text-white/30 text-[10px]">• {a}</p>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                    </div>
                  </>
                )
              })()}
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              AI PREDICTION CENTER  —  MAIN FEATURE
          ════════════════════════════════════════════════════════════════ */}
          {expPred && predTotal > 0 && (
            <div className="animate-fade-up rounded-2xl border border-primary/30 overflow-hidden"
              style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.08) 0%, rgba(139,92,246,0.06) 50%, rgba(6,182,212,0.05) 100%)' }}
            >
              {/* ── Header bar ── */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/6"
                style={{ background: 'linear-gradient(90deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))' }}>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
                    <Sparkles size={15} className="text-white" />
                  </div>
                  <div>
                    <p className="font-black text-sm">AI Prediction Center</p>
                    <p className="text-white/35 text-[10px]">Polynomial Regression · {expPred.months_analyzed || 0} months analyzed</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge text-[10px] font-bold ${expPred.confidence === 'high' ? 'badge-success' : expPred.confidence === 'medium' ? 'badge-warning' : 'badge-danger'}`}>
                    {(expPred.confidence || 'low').toUpperCase()} CONFIDENCE
                  </span>
                  {predOverBudget && (
                    <span className="badge badge-danger text-[10px] animate-pulse">OVER BUDGET</span>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-5">

                {/* ── Hero: next-month big number ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">

                  {/* Left: big prediction */}
                  <div className="text-center md:text-left">
                    <p className="text-white/35 text-xs font-semibold uppercase tracking-widest mb-2">Next Month Predicted Expenses</p>
                    <div className="flex items-end gap-3 justify-center md:justify-start flex-wrap">
                      <p
                        className="text-5xl font-black animate-scale-in"
                        style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6, #06B6D4)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', animationDelay: '200ms' }}
                      >
                        ₨{predTotal >= 1000 ? `${(predTotal / 1000).toFixed(1)}k` : predTotal.toLocaleString()}
                      </p>
                      <div className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold mb-1 ${predTrendPct > 0 ? 'bg-danger/15 text-danger' : 'bg-success/15 text-success'}`}>
                        {predTrendPct > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                        {Math.abs(predTrendPct).toFixed(1)}% vs now
                      </div>
                    </div>
                    <p className="text-white/30 text-xs mt-2">{stripEmojis(expPred.message)}</p>

                    {/* Budget surplus / deficit */}
                    {monthlyIncomePred > 0 && (
                      <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border ${predOverBudget ? 'border-danger/30 bg-danger/10 text-danger' : 'border-success/30 bg-success/10 text-success'}`}>
                        {predOverBudget ? <AlertTriangle size={12} /> : <ShieldCheck size={12} />}
                        {predOverBudget
                          ? `Deficit: ₨${Math.abs(predSurplus).toLocaleString()} over income`
                          : `Surplus: ₨${predSurplus.toLocaleString()} predicted savings`}
                      </div>
                    )}
                  </div>

                  {/* Right: 3-month timeline cards */}
                  <div className="space-y-2">
                    <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider">3-Month Forecast</p>
                    {(expPred.monthly_predictions || []).map((mp: any, i: number) => {
                      const prev = i === 0 ? predTotal : expPred.monthly_predictions[i - 1].predicted
                      const diff = prev > 0 ? ((mp.predicted - prev) / prev) * 100 : 0
                      return (
                        <div
                          key={i}
                          className="flex items-center justify-between glass px-3.5 py-2.5 rounded-xl border border-white/6 animate-fade-right"
                          style={{ animationDelay: `${100 + i * 100}ms` }}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black ${i === 0 ? 'bg-primary/20 text-primary' : i === 1 ? 'bg-secondary/20 text-secondary' : 'bg-accent/20 text-accent'}`}>
                              {i + 1}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-white/80">{mp.month}</p>
                              <p className="text-[10px] text-white/30">{i === 0 ? 'Next month' : i === 1 ? '2 months ahead' : '3 months ahead'}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-sm text-white">₨{(mp.predicted / 1000).toFixed(1)}k</p>
                            <div className={`flex items-center justify-end gap-0.5 text-[10px] font-semibold ${diff > 0 ? 'text-danger' : 'text-success'}`}>
                              {diff > 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                              {Math.abs(diff).toFixed(1)}%
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* ── Category Prediction Grid ── */}
                {catPredictions.length > 0 && (
                  <div>
                    <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">Category-by-Category Forecast</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {catPredictions.map((c, i) => {
                        const color = CAT_COLORS[c.category] || '#6366F1'
                        const isUp   = c.changePct > 5
                        const isDown = c.changePct < -5
                        return (
                          <div
                            key={i}
                            className="glass rounded-xl p-3 border border-white/5 relative overflow-hidden animate-scale-in hover:-translate-y-1 hover:scale-[1.02] transition-transform duration-300"
                            style={{ animationDelay: `${i * 50}ms` }}
                          >
                            <div className="absolute inset-0 opacity-[0.04]" style={{ background: `linear-gradient(135deg, ${color}, transparent)` }} />
                            <div className="relative">
                              <div className="flex items-center justify-between mb-2">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isUp ? 'bg-danger/20 text-danger' : isDown ? 'bg-success/20 text-success' : 'bg-white/10 text-white/40'}`}>
                                  {isUp ? '↑' : isDown ? '↓' : '→'} {Math.abs(c.changePct).toFixed(0)}%
                                </span>
                              </div>
                              <p className="text-white/45 text-[9px] capitalize mb-0.5">{c.category}</p>
                              <p className="font-black text-sm" style={{ color }}>₨{(c.predicted / 1000).toFixed(1)}k</p>
                              {c.current > 0 && (
                                <p className="text-white/25 text-[9px] mt-0.5">was ₨{(c.current / 1000).toFixed(1)}k</p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* ── Smart Prediction Alerts ── */}
                {predAlerts.length > 0 && (
                  <div className="glass rounded-xl p-4 border border-warning/20">
                    <div className="flex items-center gap-2 mb-3">
                      <AlertTriangle size={14} className="text-warning" />
                      <p className="text-xs font-bold text-warning">Smart Alerts — Categories Predicted to Rise</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {predAlerts.map((a, i) => (
                        <div key={i} className="flex items-center justify-between text-xs glass px-3 py-2 rounded-lg border border-white/5">
                          <div className="flex items-center gap-2">
                            <span className="text-white/65 capitalize">{a.category}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-white/30">₨{(a.current / 1000).toFixed(1)}k</span>
                            <ArrowUpRight size={11} className="text-danger" />
                            <span className="font-bold text-white/80">₨{(a.predicted / 1000).toFixed(1)}k</span>
                            <span className="badge badge-danger text-[9px] py-0.5">+{a.changePct.toFixed(0)}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Model info footer ── */}
                <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-white/5">
                  {[
                    { label: 'Model', val: `Polynomial Regression (deg ${(expPred.months_analyzed || 0) >= 4 ? '2' : '1'})` },
                    { label: 'Training Data', val: `${expPred.months_analyzed || 0} months` },
                    { label: 'Confidence', val: (expPred.confidence || 'low').charAt(0).toUpperCase() + (expPred.confidence || 'low').slice(1) },
                    { label: 'Categories', val: `${catPredictions.length} tracked` },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-[10px]">
                      <span className="text-white/25">{item.label}:</span>
                      <span className="text-white/55 font-medium">{item.val}</span>
                    </div>
                  ))}
                </div>

              </div>
            </div>
          )}

          {/* ── Financial Health Score + Savings Rate Donut ── */}
          {healthData && (
            <Section title="Financial Health Score" subtitle="AI-calculated score based on savings, spending & data richness" icon={ShieldCheck} color="from-primary to-secondary" badge={`Grade ${healthData.grade}`}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">

                {/* Health Score Gauge */}
                <div className="flex flex-col items-center">
                  <p className="text-white/35 text-xs mb-2 font-semibold uppercase tracking-wider">Overall Score</p>
                  <div className="relative">
                    <PieChart width={180} height={180}>
                      <Pie data={gaugeData} cx={85} cy={85} innerRadius={62} outerRadius={82}
                        startAngle={90} endAngle={-270} dataKey="value" strokeWidth={0} paddingAngle={2}>
                        {gaugeData.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                        <Label
                          content={() => (
                            <text x={85} y={85} textAnchor="middle" dominantBaseline="middle">
                              <tspan x={85} dy="-8" fontSize="30" fontWeight="900" fill="white">{healthScore}</tspan>
                              <tspan x={85} dy="22" fontSize="11" fill="rgba(255,255,255,0.4)">/100</tspan>
                            </text>
                          )}
                        />
                      </Pie>
                    </PieChart>
                  </div>
                  <div className="text-center -mt-2">
                    <p className="font-black text-lg" style={{ color: healthColor }}>{healthData.label}</p>
                    <p className="text-white/30 text-xs">Grade {healthData.grade}</p>
                  </div>
                </div>

                {/* Score Breakdown */}
                <div className="space-y-2.5 col-span-1 md:col-span-1">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">Score Breakdown</p>
                  {(healthData.breakdown || []).map((b: any, i: number) => (
                    <div key={i}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-white/60">{b.metric}</span>
                        <span className="font-bold" style={{ color: b.status === 'good' || b.status === 'excellent' ? '#10B981' : b.status === 'warning' ? '#F59E0B' : '#EF4444' }}>
                          {b.score}/{b.max}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full animate-progress"
                          style={{
                            background: b.status === 'good' || b.status === 'excellent' ? '#10B981' : b.status === 'warning' ? '#F59E0B' : '#EF4444',
                            '--progress-width': `${(b.score / b.max) * 100}%`,
                            animationDelay: `${i * 100}ms`
                          } as React.CSSProperties}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Savings Rate Donut */}
                <div className="flex flex-col items-center">
                  <p className="text-white/35 text-xs mb-2 font-semibold uppercase tracking-wider">Savings Rate</p>
                  <div className="relative">
                    <PieChart width={180} height={180}>
                      <Pie data={savingsDonut} cx={85} cy={85} innerRadius={62} outerRadius={82}
                        startAngle={90} endAngle={-270} dataKey="value" strokeWidth={0} paddingAngle={2}>
                        {savingsDonut.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                        <Label
                          content={() => (
                            <text x={85} y={85} textAnchor="middle" dominantBaseline="middle">
                              <tspan x={85} dy="-8" fontSize="28" fontWeight="900" fill="white">{savingsRate > 0 ? Math.round(savingsRate) : 0}%</tspan>
                              <tspan x={85} dy="22" fontSize="10" fill="rgba(255,255,255,0.4)">saved</tspan>
                            </text>
                          )}
                        />
                      </Pie>
                    </PieChart>
                  </div>
                  <div className="text-center -mt-2">
                    <p className="font-black text-lg text-success">{savingsRate >= 20 ? 'On Target' : savingsRate >= 10 ? 'Below Target' : 'Critical'}</p>
                    <p className="text-white/30 text-xs">Target: 20%+ savings</p>
                  </div>
                </div>
              </div>
            </Section>
          )}

          {/* ── Chart 1: Historical Trend ── */}
          {historicalData.length > 0 && (
            <Section title="Historical Expense & Savings Trend" subtitle="Actual recorded data — Area Chart" icon={TrendingDown} color="from-primary to-secondary" badge="History">
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={historicalData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="savGradH" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<Tip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: 'rgba(255,255,255,0.45)', paddingTop: '12px' }} />
                  <Area type="monotone" dataKey="income" name="Income" stroke="#10B981" fill="url(#incGrad)" strokeWidth={2} dot={{ fill: '#10B981', r: 3, strokeWidth: 0 }} />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#EF4444" fill="url(#expGrad)" strokeWidth={2} dot={{ fill: '#EF4444', r: 3, strokeWidth: 0 }} />
                  <Area type="monotone" dataKey="savings" name="Savings" stroke="#06B6D4" fill="url(#savGradH)" strokeWidth={2} dot={{ fill: '#06B6D4', r: 3, strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            </Section>
          )}

          {/* ── Category Breakdown: Pie + Progress Bars ── */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

            {/* Pie Chart */}
            <Section title="Spending Distribution" subtitle="Category pie chart — current month" icon={Activity} color="from-warning to-amber-500" badge="Pie Chart">
              {pieData.length > 0 ? (
                <div className="flex flex-col md:flex-row items-center gap-4">
                  <ResponsiveContainer width={220} height={220}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx={105}
                        cy={105}
                        innerRadius={55}
                        outerRadius={95}
                        dataKey="value"
                        nameKey="name"
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {pieData.map((entry: any, i: number) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip content={<PieTip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2 w-full">
                    {pieData.map((c: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: c.fill }} />
                          <span className="text-white/65 capitalize">{c.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-white/40">{c.percentage}%</span>
                          <span className="font-bold text-white/80">₨{Number(c.value).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-44 flex flex-col items-center justify-center text-white/20 gap-2">
                  <Activity size={28} />
                  <p className="text-sm">No expenses this month</p>
                </div>
              )}
            </Section>

            {/* Category Progress Bars */}
            <Section title="This Month — Category Amounts" subtitle="Progress bars showing spending weight" icon={BarChart2} color="from-accent to-cyan-600">
              {analysis?.category_breakdown?.length > 0 ? (
                <div className="space-y-3">
                  {analysis.category_breakdown.map((c: any, i: number) => (
                    <div key={i} className="animate-fade-right" style={{ animationDelay: `${i * 60}ms` }}>
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-white/70 capitalize font-medium">{c.category}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-white/40 text-xs">{c.percentage}%</span>
                          <span className="font-bold text-white/90">₨{Number(c.amount).toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className="h-full rounded-full animate-progress"
                          style={{
                            background: CAT_COLORS[c.category] || '#6366F1',
                            '--progress-width': `${c.percentage}%`,
                            animationDelay: `${200 + i * 70}ms`
                          } as React.CSSProperties}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="mt-3 pt-3 border-t border-white/5 flex justify-between text-xs">
                    <span className="text-white/35">Total this month</span>
                    <span className="font-bold text-white">₨{Number(analysis.total_expenses).toLocaleString()}</span>
                  </div>
                </div>
              ) : (
                <div className="h-36 flex flex-col items-center justify-center text-white/20 gap-2">
                  <BarChart2 size={28} />
                  <p className="text-sm">No expenses this month</p>
                </div>
              )}
            </Section>
          </div>

          {/* ── 3-Month Expense Forecast (Line Chart + Table) ── */}
          {expenseTimeline.length > 1 && (
            <Section title="3-Month Expense Forecast" subtitle="Historical actual + AI predicted next 3 months — Line Chart" icon={Sparkles} color="from-accent to-cyan-600" badge="ML Forecast">
              <ResponsiveContainer width="100%" height={230}>
                <LineChart data={expenseTimeline} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<Tip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: 'rgba(255,255,255,0.45)', paddingTop: '12px' }} />
                  {expPred?.monthly_predictions?.length > 0 && (
                    <ReferenceLine x={expPred.monthly_predictions[0].month} stroke="rgba(99,102,241,0.4)" strokeDasharray="4 4"
                      label={{ value: 'Forecast →', fill: 'rgba(99,102,241,0.7)', fontSize: 10, position: 'top' }} />
                  )}
                  <Line type="monotone" dataKey="actual" name="Actual Expenses" stroke="#EF4444" strokeWidth={2.5}
                    dot={{ fill: '#EF4444', r: 4, strokeWidth: 0 }} connectNulls={false} />
                  <Line type="monotone" dataKey="predicted" name="Predicted Expenses" stroke="#06B6D4" strokeWidth={2.5}
                    strokeDasharray="6 4" dot={{ fill: '#06B6D4', r: 5, strokeWidth: 2, stroke: '#fff' }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>

              {/* 3-Month Prediction Table */}
              {expPred?.monthly_predictions?.length > 0 && (
                <div className="mt-5">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">Month-by-Month Forecast Table</p>
                  <div className="grid grid-cols-3 gap-3">
                    {expPred.monthly_predictions.map((mp: any, i: number) => (
                      <div
                        key={i}
                        className="glass p-3.5 rounded-xl border border-accent/20 text-center animate-fade-up"
                        style={{ animationDelay: `${i * 120}ms` }}
                      >
                        <div className="flex items-center justify-center gap-1.5 mb-2">
                          <Calendar size={11} className="text-accent" />
                          <p className="text-white/45 text-[10px] font-semibold">{mp.month}</p>
                        </div>
                        <p className="text-lg font-black text-accent">₨{Math.round(mp.predicted / 1000)}k</p>
                        <p className="text-white/25 text-[9px] mt-1">₨{Number(mp.predicted).toLocaleString()}</p>
                        <span className={`badge text-[9px] mt-2 ${expPred.confidence === 'high' ? 'badge-success' : 'badge-warning'}`}>
                          {expPred.confidence} conf.
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-white/20 text-[10px] mt-3 text-center">
                    {stripEmojis(expPred.message)} • Polynomial Regression (degree {expPred.months_analyzed >= 4 ? '2' : '1'})
                  </p>
                </div>
              )}
            </Section>
          )}

          {/* ── Predicted by Category (Bar Chart) ── */}
          {expPred?.predictions_by_category?.length > 0 && (
            <Section title="Next Month — Predicted by Category" subtitle="ML regression per category — Bar Chart" icon={Target} color="from-secondary to-purple-600">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={expPred.predictions_by_category.slice(0, 8)} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="category" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<Tip />} />
                  <Bar dataKey="predicted_amount" name="Predicted" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {expPred.predictions_by_category.map((e: any, i: number) => (
                      <Cell key={i} fill={CAT_COLORS[e.category] || '#6366F1'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                {expPred.predictions_by_category.slice(0, 4).map((item: any, i: number) => (
                  <div key={i} className="glass px-3 py-2 rounded-lg border border-white/5 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: CAT_COLORS[item.category] || '#6366F1' }} />
                    <div className="min-w-0">
                      <p className="text-white/40 text-[10px] capitalize truncate">{item.category}</p>
                      <p className="text-white/80 text-xs font-bold">₨{Number(item.predicted_amount).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* ── Savings Forecast ── */}
          {savingsTimeline.length > 0 && (
            <Section title="Savings Forecast" subtitle="Historical savings + 6-month AI prediction — Area Chart" icon={TrendingUp} color="from-success to-emerald-600" badge="6-Month Outlook">
              {savPred && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                  {[
                    { label: 'Monthly Income', value: savPred.monthly_income, color: 'text-success', border: 'border-success/20' },
                    { label: 'Predicted Expenses', value: savPred.predicted_expenses, color: 'text-danger', border: 'border-danger/20' },
                    { label: 'Monthly Savings', value: savPred.predicted_savings, color: 'text-accent', border: 'border-accent/20' },
                    { label: '6-Month Total', value: (savPred.predicted_savings || 0) * 6, color: 'text-primary', border: 'border-primary/20' },
                  ].map((s, i) => (
                    <div key={i} className={`glass p-3 rounded-xl border ${s.border} text-center`}>
                      <p className="text-white/35 text-[10px] mb-1">{s.label}</p>
                      <p className={`text-base font-bold ${s.color}`}>₨{Number(s.value || 0).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={savingsTimeline} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="actSavGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="predSavGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<Tip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', paddingTop: '10px' }} />
                  {lastActualSavings > 0 && historicalData.length > 0 && (
                    <ReferenceLine x={historicalData[historicalData.length - 1].month} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4"
                      label={{ value: 'Now', fill: 'rgba(255,255,255,0.3)', fontSize: 10, position: 'top' }} />
                  )}
                  <Area type="monotone" dataKey="actualSavings" name="Actual Savings" stroke="#10B981" fill="url(#actSavGrad)" strokeWidth={2.5} dot={{ fill: '#10B981', r: 4, strokeWidth: 0 }} connectNulls={false} />
                  <Area type="monotone" dataKey="predictedSavings" name="Predicted Monthly" stroke="#06B6D4" fill="url(#predSavGrad)" strokeWidth={2.5} strokeDasharray="6 4" dot={{ fill: '#06B6D4', r: 4, strokeWidth: 0 }} connectNulls={false} />
                  <Area type="monotone" dataKey="cumulativePredicted" name="Cumulative Forecast" stroke="#8B5CF6" fill="url(#cumGrad)" strokeWidth={2} strokeDasharray="4 3" dot={{ fill: '#8B5CF6', r: 3, strokeWidth: 0 }} connectNulls={false} />
                </AreaChart>
              </ResponsiveContainer>
            </Section>
          )}

          {/* ── Overspending + Recommendations ── */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Section title="Overspending Detection" subtitle="Current month vs previous month comparison" icon={AlertTriangle} color="from-danger to-rose-600">
              {overspend?.alerts?.length > 0 && !overspend.alerts[0].includes('stable') ? (
                <div className="space-y-2 mb-4">
                  {overspend.alerts.map((alert: string, i: number) => (
                    <div key={i} className="flex items-start gap-2.5 glass p-3 rounded-xl border border-danger/20">
                      <AlertTriangle size={13} className="text-danger flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-white/75 leading-relaxed">{stripEmojis(alert)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2.5 glass p-3 rounded-xl border border-success/20 mb-4">
                  <p className="text-xs text-success">Spending stable compared to last month!</p>
                </div>
              )}
              {overspend?.comparison?.length > 0 && (
                <div className="space-y-2">
                  {overspend.comparison.slice(0, 5).map((c: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs glass p-2.5 rounded-lg border border-white/5">
                      <div className="flex items-center gap-2">
                        <span className="text-white/60 capitalize">{c.category}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-white/30">₨{Number(c.previous).toLocaleString()}</span>
                        <ChevronRight size={11} className="text-white/20" />
                        <span className="text-white/70 font-medium">₨{Number(c.current).toLocaleString()}</span>
                        <span className={`badge text-[10px] py-0.5 px-1.5 ${c.change_percentage > 0 ? 'badge-danger' : 'badge-success'}`}>
                          {c.change_percentage > 0 ? '+' : ''}{c.change_percentage}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>

            <Section title="AI Recommendations" subtitle="Personalized tips based on your spending data" icon={Lightbulb} color="from-warning to-amber-500">
              <div className="space-y-3">
                {(recs || ['Add more transactions to get personalized recommendations.']).map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 glass p-3.5 rounded-xl border border-warning/12 hover:border-warning/25 transition-colors animate-fade-right" style={{ animationDelay: `${100 + i * 80}ms` }}>
                    <div className="w-6 h-6 rounded-full bg-warning/20 flex items-center justify-center text-warning text-xs font-bold flex-shrink-0 mt-0.5">
                      {i + 1}
                    </div>
                    <p className="text-sm text-white/70 leading-relaxed">{stripEmojis(rec)}</p>
                  </div>
                ))}
              </div>
            </Section>
          </div>

          {/* ── Written AI Analysis Report ── */}
          {analysis?.insights?.length > 0 && (
            <Section title="AI Financial Analysis Report" subtitle="Written insights based on your complete financial data" icon={Brain} color="from-secondary to-purple-600" badge="AI Report">
              <div className="space-y-3">
                <div className="glass p-4 rounded-xl border border-primary/15">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">This Month's Findings</p>
                  <div className="space-y-2">
                    {analysis.insights.map((ins: string, i: number) => (
                      <div key={i} className="flex items-start gap-2.5 text-sm text-white/70 leading-relaxed animate-fade-right" style={{ animationDelay: `${i * 100}ms` }}>
                        <span>{stripEmojis(ins)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {analysis.monthly_income > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <div className="glass p-3 rounded-xl border border-success/20 text-center">
                      <p className="text-white/30 text-[10px] mb-1">Monthly Income</p>
                      <p className="text-success font-bold">₨{Number(analysis.monthly_income).toLocaleString()}</p>
                    </div>
                    <div className="glass p-3 rounded-xl border border-danger/20 text-center">
                      <p className="text-white/30 text-[10px] mb-1">Monthly Expenses</p>
                      <p className="text-danger font-bold">₨{Number(analysis.total_expenses).toLocaleString()}</p>
                    </div>
                    <div className={`glass p-3 rounded-xl border ${savingsRate >= 20 ? 'border-success/20' : 'border-warning/20'} text-center`}>
                      <p className="text-white/30 text-[10px] mb-1">Net Savings</p>
                      <p className={`font-bold ${savingsRate >= 20 ? 'text-success' : 'text-warning'}`}>
                        ₨{Math.max(Number(analysis.monthly_income) - Number(analysis.total_expenses), 0).toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}

                <div className="glass p-3.5 rounded-xl border border-white/5 text-xs leading-relaxed">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-primary font-semibold">Prediction Accuracy</span>
                    <span className={`badge text-[9px] font-bold ${
                      expPred?.confidence === 'high' ? 'badge-success' :
                      expPred?.confidence === 'medium' ? 'badge-warning' : 'badge-danger'
                    }`}>{(expPred?.confidence || 'low').toUpperCase()}</span>
                  </div>
                  <p className="text-white/35">
                    Model: Polynomial Regression (deg {(expPred?.months_analyzed || 0) >= 4 ? '2' : '1'}) · Trained on {expPred?.months_analyzed || 0} months.
                    {(expPred?.months_analyzed || 0) < 3
                      ? ' Add 3+ months of expenses for high-confidence predictions.'
                      : ' Accuracy improves as you log more months.'}
                  </p>
                  <p className="text-white/25 mt-1">Savings rate: 10% = Fair · 20% = Good · 30%+ = Excellent</p>
                </div>
              </div>
            </Section>
          )}

          {/* ── 503 / ML Not Available Error ── */}
          {insightsError && (
            <div className="card border border-danger/20 animate-fade-up">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-danger/15 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={24} className="text-danger" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-danger mb-1">ML Service Unavailable (503)</h3>
                  <p className="text-white/55 text-sm mb-3 leading-relaxed">
                    The AI prediction engine requires Python ML libraries. Run the following in your backend venv to fix:
                  </p>
                  <div className="glass p-3 rounded-xl border border-white/8 font-mono text-xs text-accent leading-relaxed">
                    venv\Scripts\python.exe -m pip install pandas numpy scikit-learn
                  </div>
                  <p className="text-white/30 text-xs mt-2">Then restart the Django server — predictions will work immediately.</p>
                </div>
              </div>
            </div>
          )}

          {/* ── Radar Chart: Spending Pattern ── */}
          {radarData.length > 0 && (() => {
            // Merge current + predicted into one radar dataset
            const radarChartData = radarData.map((r: any) => {
              const pred = catPredictions.find((c: any) => c.category === r.category)
              return {
                category: r.category,
                current: r.amount,
                predicted: pred ? pred.predicted : r.amount,
              }
            })
            const topCategory = radarChartData.reduce((a: any, b: any) => a.current > b.current ? a : b, radarChartData[0])

            return (
              <Section
                title="Spending Pattern Radar"
                subtitle="Current spending vs next-month prediction — Spider Chart"
                icon={Activity}
                color="from-secondary to-purple-600"
                badge="Radar"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">

                  {/* Chart */}
                  <div className="md:col-span-2 relative">
                    {/* Glow behind chart */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-48 h-48 rounded-full blur-3xl opacity-20"
                        style={{ background: 'radial-gradient(circle, #6366F1 0%, #8B5CF6 50%, transparent 70%)' }} />
                    </div>
                    <ResponsiveContainer width="100%" height={320}>
                      <RadarChart data={radarChartData} margin={{ top: 14, right: 28, bottom: 14, left: 28 }}>
                        <defs>
                          <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#6366F1" stopOpacity={0.15} />
                            <stop offset="100%" stopColor="#6366F1" stopOpacity={0} />
                          </radialGradient>
                        </defs>
                        <PolarGrid
                          stroke="rgba(255,255,255,0.08)"
                          strokeDasharray="3 3"
                        />
                        <PolarAngleAxis
                          dataKey="category"
                          tick={{ fill: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: 500 }}
                          tickFormatter={(v: string) => v}
                        />
                        <PolarRadiusAxis
                          angle={90}
                          tick={{ fill: 'rgba(255,255,255,0.20)', fontSize: 9 }}
                          tickFormatter={(v: number) => `₨${(v / 1000).toFixed(0)}k`}
                          stroke="rgba(255,255,255,0.06)"
                        />
                        {/* Current spending */}
                        <Radar
                          name="Current Spending"
                          dataKey="current"
                          stroke="#6366F1"
                          fill="#6366F1"
                          fillOpacity={0.22}
                          strokeWidth={2.5}
                          dot={{ fill: '#6366F1', r: 5, strokeWidth: 2, stroke: 'rgba(99,102,241,0.4)' }}
                        />
                        {/* Predicted — only if predictions exist */}
                        {catPredictions.length > 0 && (
                          <Radar
                            name="Predicted (Next Month)"
                            dataKey="predicted"
                            stroke="#06B6D4"
                            fill="#06B6D4"
                            fillOpacity={0.12}
                            strokeWidth={2}
                            strokeDasharray="5 3"
                            dot={{ fill: '#06B6D4', r: 4, strokeWidth: 0 }}
                          />
                        )}
                        <Tooltip content={({ active, payload }: any) => {
                          if (!active || !payload?.length) return null
                          const cat = payload[0]?.payload?.category
                          return (
                            <div className="glass rounded-xl px-3.5 py-3 border border-white/10 text-xs shadow-xl">
                              <p className="font-bold text-white/80 mb-2 capitalize">
                                {cat}
                              </p>
                              {payload.map((p: any, i: number) => (
                                <p key={i} className="mb-0.5 font-semibold" style={{ color: p.color }}>
                                  {p.name}: ₨{Number(p.value).toLocaleString()}
                                </p>
                              ))}
                            </div>
                          )
                        }} />
                        <Legend
                          wrapperStyle={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)', paddingTop: '10px' }}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Category summary cards */}
                  <div className="space-y-2">
                    <p className="text-white/25 text-[10px] font-semibold uppercase tracking-wider mb-3">
                      Category Breakdown
                    </p>
                    {radarChartData.map((d: any, i: number) => {
                      const color = CAT_COLORS[d.category] || '#6366F1'
                      const pct = analysis?.total_expenses > 0
                        ? Math.round((d.current / analysis.total_expenses) * 100)
                        : 0
                      const isTop = d.category === topCategory?.category
                      return (
                        <div
                          key={i}
                          className={`glass rounded-xl px-3 py-2.5 border transition-all ${isTop ? 'border-primary/30' : 'border-white/5'} animate-fade-right`}
                          style={{ animationDelay: `${i * 60}ms` }}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-white/70 capitalize font-medium">{d.category}</span>
                              {isTop && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                                  style={{ background: 'rgba(99,102,241,0.2)', color: '#818CF8' }}>TOP</span>
                              )}
                            </div>
                            <span className="text-[10px] text-white/40">{pct}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full animate-progress"
                              style={{
                                background: color,
                                '--progress-width': `${pct}%`,
                                animationDelay: `${200 + i * 60}ms`
                              } as React.CSSProperties}
                            />
                          </div>
                          <div className="flex justify-between mt-1">
                            <span className="text-[10px] font-bold" style={{ color }}>
                              ₨{(d.current / 1000).toFixed(1)}k
                            </span>
                            {catPredictions.length > 0 && d.predicted !== d.current && (
                              <span className={`text-[9px] font-semibold ${d.predicted > d.current ? 'text-danger' : 'text-success'}`}>
                                → ₨{(d.predicted / 1000).toFixed(1)}k
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                </div>

                {/* Insight strip */}
                {topCategory && (
                  <div className="mt-5 flex items-center gap-3 glass px-4 py-3 rounded-xl border border-secondary/20">
                    <p className="text-xs text-white/60 leading-relaxed">
                      <span className="text-white font-bold capitalize">{topCategory.category}</span> is your biggest spending category at{' '}
                      <span className="text-primary font-bold">₨{Number(topCategory.current).toLocaleString()}</span>
                      {catPredictions.length > 0 && topCategory.predicted > topCategory.current
                        ? <span className="text-danger"> — predicted to rise to ₨{(topCategory.predicted / 1000).toFixed(1)}k next month.</span>
                        : '.'}
                    </p>
                  </div>
                )}
              </Section>
            )
          })()}

          {/* ── Composed Chart: Monthly Income vs Expenses ── */}
          {monthlyBarData.length > 0 && (
            <Section title="Monthly Income vs Expenses" subtitle="Side-by-side bars + savings line — Composed Chart" icon={BarChart2} color="from-accent to-cyan-600" badge="Composed">
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={monthlyBarData} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="incBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#10B981" stopOpacity={0.5} />
                    </linearGradient>
                    <linearGradient id="expBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#EF4444" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#EF4444" stopOpacity={0.5} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<BarTip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: 'rgba(255,255,255,0.45)', paddingTop: '12px' }} />
                  <Bar dataKey="income" name="Income" fill="url(#incBarGrad)" radius={[5, 5, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expenses" name="Expenses" fill="url(#expBarGrad)" radius={[5, 5, 0, 0]} maxBarSize={36} />
                  <Line type="monotone" dataKey="savings" name="Savings" stroke="#06B6D4" strokeWidth={2.5}
                    dot={{ fill: '#06B6D4', r: 4, strokeWidth: 2, stroke: '#fff' }} />
                </ComposedChart>
              </ResponsiveContainer>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  { label: 'Avg Income', val: monthlyBarData.reduce((s: number, m: any) => s + m.income, 0) / (monthlyBarData.length || 1), color: 'text-success', border: 'border-success/20' },
                  { label: 'Avg Expenses', val: monthlyBarData.reduce((s: number, m: any) => s + m.expenses, 0) / (monthlyBarData.length || 1), color: 'text-danger', border: 'border-danger/20' },
                  { label: 'Avg Savings', val: monthlyBarData.reduce((s: number, m: any) => s + m.savings, 0) / (monthlyBarData.length || 1), color: 'text-accent', border: 'border-accent/20' },
                ].map((s, i) => (
                  <div key={i} className={`glass p-3 rounded-xl border ${s.border} text-center`}>
                    <p className="text-white/30 text-[10px] mb-1">{s.label}</p>
                    <p className={`text-sm font-bold ${s.color}`}>₨{Math.round(s.val).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* ── How to Save Money ── */}
          <Section title="How to Save Money" subtitle="Personalized AI tips based on your spending patterns" icon={PiggyBank} color="from-green-500 to-emerald-500" badge="AI Tips">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {savingTips.map((tip, i) => (
                <SavingTip key={i} {...tip} delay={i * 0.08} />
              ))}
            </div>
            {monthlyIncome > 0 && (
              <div className="mt-4 glass p-4 rounded-xl border border-success/15">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle size={15} className="text-success" />
                  <p className="text-xs font-semibold text-success">Your Savings Potential</p>
                </div>
                <p className="text-white/55 text-xs leading-relaxed">
                  If you follow the tips above you could potentially save an extra{' '}
                  <span className="text-success font-bold">₨{Math.round(monthlyIncome * 0.15).toLocaleString()}/month</span>{' '}
                  — that's <span className="text-success font-bold">₨{Math.round(monthlyIncome * 1.8).toLocaleString()}/year</span> toward your financial goals.
                </p>
              </div>
            )}
          </Section>

          {/* ── 50/30/20 Budget Rule ── */}
          {monthlyIncome > 0 && (
            <Section title="50/30/20 Budget Rule" subtitle="Where your money should go vs where it actually goes" icon={Target} color="from-warning to-amber-500" badge="Budget Planner">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-4">Your Current Allocation</p>
                  <BudgetRuleBar
                    label="Needs (Housing, Food, Transport)"
                    pct={monthlyIncome > 0 ? (needsAmt / monthlyIncome) * 100 : 0}
                    amount={needsAmt}
                    color="#6366F1"
                    target="50% target"
                  />
                  <BudgetRuleBar
                    label="Wants (Shopping, Entertainment)"
                    pct={monthlyIncome > 0 ? (wantsAmt / monthlyIncome) * 100 : 0}
                    amount={wantsAmt}
                    color="#EC4899"
                    target="30% target"
                  />
                  <BudgetRuleBar
                    label="Savings & Investments"
                    pct={monthlyIncome > 0 ? (actualSavings / monthlyIncome) * 100 : 0}
                    amount={actualSavings}
                    color="#10B981"
                    target="20% target"
                  />
                </div>
                <div>
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-4">Ideal Allocation (₨{monthlyIncome.toLocaleString()} income)</p>
                  <BudgetRuleBar label="Needs" pct={50} amount={needsTarget} color="#6366F1" target="50% — ₨" />
                  <BudgetRuleBar label="Wants" pct={30} amount={wantsTarget} color="#EC4899" target="30% — ₨" />
                  <BudgetRuleBar label="Savings" pct={20} amount={savingsTarget} color="#10B981" target="20% — ₨" />
                  <div className="mt-4 glass p-3 rounded-xl border border-warning/15">
                    <p className="text-[10px] text-warning font-semibold mb-1">Rule of Thumb</p>
                    <p className="text-white/45 text-xs leading-relaxed">
                      Needs: rent, groceries, transport, utilities. Wants: dining out, subscriptions, hobbies. Savings: emergency fund, investments, debt payoff.
                    </p>
                  </div>
                </div>
              </div>
            </Section>
          )}

          {/* ── Empty State ── */}
          {!historicalData.some(m => m.expenses > 0) && !analysis?.category_breakdown?.length && (
            <div className="card text-center py-14 animate-fade-up">
              <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-primary/20">
                <Brain size={28} className="text-primary" />
              </div>
              <h3 className="font-bold text-lg mb-2">No Data to Analyze Yet</h3>
              <p className="text-white/40 text-sm max-w-sm mx-auto mb-6">
                The ML model needs your real transaction data to generate accurate predictions. Follow these steps:
              </p>
              <div className="flex flex-col gap-3 max-w-xs mx-auto text-left">
                {[
                  { step: '1', label: 'Add your monthly income', sub: 'Go to Income page → Add Income' },
                  { step: '2', label: 'Log your expenses', sub: 'Go to Expenses page → add food, transport, bills…' },
                  { step: '3', label: 'Add at least 2–3 months of data', sub: 'More months = higher confidence predictions' },
                  { step: '4', label: 'Click "Run Analysis"', sub: 'AI will generate forecasts, health score & tips' },
                ].map(({ step, label, sub }) => (
                  <div key={step} className="flex items-start gap-3 glass p-3 rounded-xl border border-white/6">
                    <div className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-black flex items-center justify-center flex-shrink-0 mt-0.5">{step}</div>
                    <div>
                      <p className="text-sm font-semibold text-white/80">{label}</p>
                      <p className="text-white/35 text-xs mt-0.5">{sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  )
}
