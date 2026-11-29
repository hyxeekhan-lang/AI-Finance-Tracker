import { useState, useMemo, useEffect, useRef, Suspense } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import RunAnalysisModal from '../../components/RunAnalysisModal'
import {
  AreaChart, Area, BarChart, Bar, RadialBarChart, RadialBar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, PieChart, Pie, Legend,
} from 'recharts'
import {
  TrendingUp, TrendingDown, Wallet, Target, Brain, PiggyBank,
  ArrowUpRight, ArrowDownRight, Plus, X, Zap,
  CheckCircle2, Clock, Activity, Shield,
  DollarSign, BarChart2, Sparkles, Bell, BellOff,
  CalendarDays, Flame, AlertTriangle, Trophy, Layers,
  Hash, Calculator, Volume2, VolumeX, ChevronDown, ChevronUp,
  FileDown, FileSpreadsheet, Lightbulb, Gauge, Crown,
  Scale, RefreshCw, FlaskConical, Search, PieChart as PieChartIcon,
  Wallet as WalletIcon, BookOpen, BarChart3, Gift, Repeat, FileText, ShieldCheck,
} from 'lucide-react'
import { authAPI, transactionAPI, budgetAPI, savingsAPI, aiAPI, reportAPI, gamificationAPI } from '../../services/api'
import { trackEvent } from '../../services/analytics'
import { checkClientBudgetAlert } from '../../utils/notifications'
import { SkeletonDashboard } from '../../components/ui/Skeleton'
import ErrorState from '../../components/ui/ErrorState'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import toast from 'react-hot-toast'
import { useRemindersStore, getDaysUntilDue, REMINDER_CATEGORIES } from '../../store/remindersStore'
import WhatsAppConnectCard from '../../components/whatsapp/WhatsAppConnectCard'

const CAT_COLORS: Record<string, string> = {
  food: '#F59E0B', transport: '#6366F1', shopping: '#EC4899',
  bills: '#EF4444', health: '#10B981', education: '#06B6D4',
  entertainment: '#8B5CF6', other: '#64748B',
}
const CAT_EMOJIS: Record<string, string> = {
  food: '🍔', transport: '🚗', shopping: '🛒',
  bills: '💡', health: '🏥', education: '🎓',
  entertainment: '🎮', other: '🧾',
}
const SOURCE_COLORS: Record<string, string> = {
  salary: '#10B981', freelance: '#6366F1', business: '#F59E0B',
  investment: '#06B6D4', gift: '#EC4899', other: '#64748B',
}
const SOURCE_EMOJIS: Record<string, string> = {
  salary: '💼', freelance: '💻', business: '🏢',
  investment: '📈', gift: '🎁', other: '💵',
}
const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899', '#64748B']

const EXPENSE_CATEGORIES = [
  { value: 'food', label: 'Food & Dining' }, { value: 'transport', label: 'Transport' },
  { value: 'shopping', label: 'Shopping' }, { value: 'bills', label: 'Bills & Utilities' },
  { value: 'health', label: 'Health' }, { value: 'education', label: 'Education' },
  { value: 'entertainment', label: 'Entertainment' }, { value: 'other', label: 'Other' },
]
const INCOME_SOURCES = [
  { value: 'salary', label: 'Salary' }, { value: 'freelance', label: 'Freelance' },
  { value: 'business', label: 'Business' }, { value: 'investment', label: 'Investment' },
  { value: 'gift', label: 'Gift' }, { value: 'other', label: 'Other' },
]

const stripEmojis = (s?: string | null) => (s || '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '')

const downloadBlob = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
}

function QuickAddModal({ type, onClose }: { type: 'income' | 'expense'; onClose: () => void }) {
  const qc = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<Record<string, any>>({
    defaultValues: { date: new Date().toISOString().split('T')[0] },
  })
  const mutation = useMutation({
    mutationFn: (data: any) => {
      const req = type === 'income' ? transactionAPI.addIncome(data) : transactionAPI.addExpense(data)
      return req.then((res: any) => ({ res, formData: data }))
    },
    onSuccess: ({ formData }: any) => {
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] })
      qc.invalidateQueries({ queryKey: ['recent-transactions'], exact: false })
      qc.invalidateQueries({ queryKey: ['monthly-chart'] })
      qc.invalidateQueries({ queryKey: ['category-chart'] })
      qc.invalidateQueries({ queryKey: ['month-expenses'], exact: false })
      qc.invalidateQueries({ queryKey: ['month-incomes'], exact: false })
      qc.invalidateQueries({ queryKey: ['top-expenses'], exact: false })
      qc.invalidateQueries({ queryKey: ['streak'] })
      qc.invalidateQueries({ queryKey: ['weekly-summary'] })
      qc.invalidateQueries({ queryKey: ['budgets'], exact: false })
      qc.invalidateQueries({ queryKey: ['budget-summary'] })
      toast.success(type === 'income' ? 'Income added! 💰' : 'Expense recorded! 📝')
      if (type === 'expense' && formData?.category) {
        checkClientBudgetAlert(formData.category, Number(formData.amount) || 0)
      }
      onClose()
    },
    onError: () => toast.error('Failed to save'),
  })
  const isIncome = type === 'income'
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }}
        className="card w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isIncome ? 'bg-gradient-to-br from-success to-emerald-600' : 'bg-gradient-to-br from-danger to-rose-600'}`}>
              {isIncome ? <TrendingUp size={16} className="text-white" /> : <TrendingDown size={16} className="text-white" />}
            </div>
            <h2 className="font-bold text-base">{isIncome ? 'Add Income' : 'Add Expense'}</h2>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-3.5">
          <div>
            <label className="label">Amount (PKR)</label>
            <input type="number" step="0.01" className="input" placeholder={isIncome ? '50,000' : '5,000'}
              {...register('amount', { required: 'Required', min: { value: 1, message: 'Must be > 0' } })} />
            {errors.amount && <p className="text-danger text-xs mt-1">{errors.amount.message as string}</p>}
          </div>
          <div>
            <label className="label">{isIncome ? 'Source' : 'Category'}</label>
            <select className="input" {...register(isIncome ? 'source' : 'category', { required: 'Required' })}>
              <option value="">Select {isIncome ? 'source' : 'category'}</option>
              {(isIncome ? INCOME_SOURCES : EXPENSE_CATEGORIES).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Description (Optional)</label>
            <input className="input" placeholder={isIncome ? 'Monthly salary...' : 'Lunch, bills...'}
              {...register('description')} />
          </div>
          <div>
            <label className="label">Date</label>
            <input type="date" className="input" {...register('date', { required: true })} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
            <button type="submit" disabled={mutation.isPending}
              className={`flex-1 py-2.5 text-sm rounded-xl font-semibold text-white transition-all ${isIncome ? 'bg-gradient-to-r from-success to-emerald-600' : 'bg-gradient-to-r from-danger to-rose-600'}`}>
              {mutation.isPending ? <div className="spinner w-4 h-4 border-2 mx-auto" /> : `Add ${isIncome ? 'Income' : 'Expense'}`}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

function Tip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3.5 py-2.5 border border-white/10 text-xs shadow-xl">
      <p className="text-white/45 mb-1.5">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-semibold mb-0.5" style={{ color: p.color }}>
          {p.name}: ₨{Number(p.value).toLocaleString()}
        </p>
      ))}
    </div>
  )
}

function HealthScore({ income, expenses, budgetRate }: { income: number; expenses: number; budgetRate: number }) {
  const savingsRate = income > 0 ? Math.max(((income - expenses) / income) * 100, 0) : 0
  const score = Math.min(Math.round((savingsRate * 0.5) + (budgetRate * 0.5)), 100)
  const color = score >= 70 ? '#10B981' : score >= 40 ? '#F59E0B' : '#EF4444'
  const label = score >= 70 ? 'Excellent' : score >= 40 ? 'Good' : 'Needs Work'
  const data = [{ name: 'score', value: score, fill: color }]
  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <RadialBarChart width={100} height={100} cx="50%" cy="50%" innerRadius="70%" outerRadius="100%"
          data={data} startAngle={180} endAngle={0}>
          <RadialBar dataKey="value" cornerRadius={8} background={{ fill: 'rgba(255,255,255,0.04)' }} />
        </RadialBarChart>
        <div className="absolute inset-0 flex flex-col items-center justify-center mt-4">
          <span className="text-2xl font-black" style={{ color }}>{score}</span>
          <span className="text-[10px] text-white/40">/100</span>
        </div>
      </div>
      <span className="text-xs font-semibold mt-1" style={{ color }}>{label}</span>
      <span className="text-[10px] text-white/30 mt-0.5">Savings: {savingsRate.toFixed(0)}%</span>
    </div>
  )
}

export default function DashboardPage() {
  // Analytics (non-blocking, fire-and-forget): dashboard opened.
  useEffect(() => {
    trackEvent('dashboard_opened')
  }, [])
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const { reminders: allReminders } = useRemindersStore()
  const [quickAdd, setQuickAdd] = useState<'income' | 'expense' | null>(null)
  const [showRunAnalysis, setShowRunAnalysis] = useState(false)
  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Stagger the 4 expensive Gemini-backed queries so they don't all slam the
  // AI backend at mount. The 18 cheap queries paint instantly; the heavy ones
  // stream in one at a time (1.2s apart) to avoid backend contention/timeouts.
  const [aiPhase, setAiPhase] = useState(0)
  useEffect(() => {
    const timers = [0, 1, 2, 3].map((i) => setTimeout(() => setAiPhase(i + 1), i * 1200))
    return () => timers.forEach(clearTimeout)
  }, [])

  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useQuery({ queryKey: ['dashboard-stats'], queryFn: () => authAPI.dashboardStats().then(r => r.data) })
  const { data: monthlyData } = useQuery({ queryKey: ['monthly-chart'], queryFn: () => transactionAPI.monthlyChart().then(r => r.data) })
  const { data: categoryData } = useQuery({ queryKey: ['category-chart'], queryFn: () => transactionAPI.categoryChart().then(r => r.data) })
  const { data: recentExpenses } = useQuery({ queryKey: ['recent-transactions', 'expenses'], queryFn: () => transactionAPI.expenseList().then(r => (r.data.results || r.data).slice(0, 5)) })
  const { data: recentIncomes } = useQuery({ queryKey: ['recent-transactions', 'income'], queryFn: () => transactionAPI.incomeList().then(r => (r.data.results || r.data).slice(0, 5)) })
  const { data: budgets } = useQuery({
    queryKey: ['budgets-dashboard'],
    queryFn: () => budgetAPI.list({ month: currentMonth, year: currentYear }).then(r => (r.data.results || r.data).slice(0, 4)),
  })
  const { data: budgetSummary } = useQuery({ queryKey: ['budget-summary'], queryFn: () => budgetAPI.summary().then(r => r.data) })
  const { data: savings } = useQuery({ queryKey: ['savings-dashboard'], queryFn: () => savingsAPI.list().then(r => (r.data.results || r.data).slice(0, 3)) })
  const { data: allSavings } = useQuery({ queryKey: ['all-savings-goals'], queryFn: () => savingsAPI.list().then(r => r.data.results || r.data) })
  const { data: aiInsights } = useQuery({ queryKey: ['ai-insights-quick'], queryFn: () => aiAPI.spendingAnalysis().then(r => r.data), enabled: aiPhase >= 1, staleTime: 1000 * 60 * 10, retry: false })
  const { data: notifications, refetch: refetchNotifs } = useQuery({
    queryKey: ['dashboard-notifications'],
    queryFn: () => authAPI.notifications().then(r => r.data.results || r.data),
    refetchInterval: 60_000,
  })
  const { data: topExpenses } = useQuery({
    queryKey: ['top-expenses', currentMonth, currentYear],
    queryFn: () => transactionAPI.expenseList({ month: currentMonth, year: currentYear, ordering: '-amount' }).then(r => (r.data.results || r.data).slice(0, 5)),
  })
  const { data: monthExpenses } = useQuery({
    queryKey: ['month-expenses', currentMonth, currentYear],
    queryFn: () => transactionAPI.expenseList({ month: currentMonth, year: currentYear }).then(r => r.data.results || r.data),
  })
  const { data: monthIncomes } = useQuery({
    queryKey: ['month-incomes', currentMonth, currentYear],
    queryFn: () => transactionAPI.incomeList({ month: currentMonth, year: currentYear }).then(r => r.data.results || r.data),
  })
  const markAllReadMutation = useMutation({ mutationFn: () => authAPI.markAllRead(), onSuccess: () => refetchNotifs() })

  // ── Gamification: streak + badges ─────────────────────────────────────────
  const { data: streakData, refetch: refetchStreak } = useQuery({
    queryKey: ['streak'],
    queryFn: () => gamificationAPI.getStreak().then(r => r.data),
  })
  const { data: weeklySummary } = useQuery({
    queryKey: ['weekly-summary'],
    queryFn: () => gamificationAPI.weeklySummary().then(r => r.data),
  })
  const punchStreakMutation = useMutation({
    mutationFn: () => gamificationAPI.punchStreak(),
    onSuccess: () => refetchStreak(),
  })

  // ── Smart Forecast + AI Recommendations ──────────────────────────────────
  const { data: forecastData } = useQuery({
    queryKey: ['smart-forecast'],
    queryFn: () => aiAPI.forecast().then(r => r.data),
    enabled: aiPhase >= 2,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })
  const { data: recs } = useQuery({
    queryKey: ['ai-recommendations'],
    queryFn: () => aiAPI.recommendations().then(r => r.data?.recommendations || []),
    enabled: aiPhase >= 3,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })

  // ── Net Worth ──────────────────────────────────────────────────────
  const { data: netWorthData } = useQuery({
    queryKey: ['net-worth-dashboard'],
    queryFn: () => aiAPI.financialInsights().then(r => r.data),
    staleTime: 1000 * 60 * 10,
    retry: false,
  })

  // ── Financial Health (6-factor) ────────────────────────────────────
  const { data: finHealthData } = useQuery({
    queryKey: ['financial-health-dashboard'],
    queryFn: () => aiAPI.financialHealth().then(r => r.data),
    enabled: aiPhase >= 2,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })

  // ── Money Leaks ────────────────────────────────────────────────────
  const { data: moneyLeaksData } = useQuery({
    queryKey: ['money-leaks-dashboard'],
    queryFn: () => aiAPI.moneyLeaks({ range: 'this_month' }).then(r => r.data),
    enabled: aiPhase >= 2,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })

  // ── Monthly AI Review ──────────────────────────────────────────────
  const { data: monthlyReviewData } = useQuery({
    queryKey: ['monthly-review-dashboard'],
    queryFn: () => aiAPI.monthlyReview().then(r => r.data),
    enabled: aiPhase >= 3,
    staleTime: 1000 * 60 * 10,
    retry: false,
  })

  // ── Quick Export (PDF / Excel) ────────────────────────────────────────────
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null)
  const exportReport = async (type: 'pdf' | 'excel') => {
    if (exporting) return
    setExporting(type)
    try {
      const params = { month: currentMonth, year: currentYear }
      const res = type === 'pdf' ? await reportAPI.exportPDF(params) : await reportAPI.exportExcel(params)
      const monthName = new Date().toLocaleString('default', { month: 'long' })
      downloadBlob(res.data as Blob, `AI-Finance-${monthName}-${currentYear}.${type === 'pdf' ? 'pdf' : 'xlsx'}`)
      trackEvent(type === 'pdf' ? 'export_pdf' : 'export_excel')
      toast.success(`${type.toUpperCase()} report downloaded! 📥`)
    } catch {
      toast.error('Export failed — try again')
    } finally {
      setExporting(null)
    }
  }

  // ── Overspending alarm ────────────────────────────────────────────────────
  const [alertDismissed, setAlertDismissed] = useState(false)
  const [alertExpanded, setAlertExpanded]   = useState(true)
  const [soundEnabled,  setSoundEnabled]    = useState(true)
  const alarmPlayedRef = useRef(false)

  const { data: overspendData } = useQuery({
    queryKey: ['dashboard-overspend'],
    queryFn: () => aiAPI.overspending().then(r => r.data),
    enabled: aiPhase >= 4,
    retry: false,
    staleTime: 1000 * 60 * 5,
  })

  const overspendAlerts: string[] = (overspendData?.alerts || []).filter(
    (a: string) => !a.includes('✅') && !a.toLowerCase().includes('stable')
  )
  const hasOverspend = overspendAlerts.length > 0

  // Web Audio alarm — plays once per session when overspend detected
  useEffect(() => {
    if (!hasOverspend || !soundEnabled || alarmPlayedRef.current) return
    alarmPlayedRef.current = true
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      const beep = (freq: number, start: number, dur: number) => {
        const osc  = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.type = 'square'
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.12, ctx.currentTime + start)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur)
        osc.start(ctx.currentTime + start)
        osc.stop(ctx.currentTime + start + dur + 0.01)
      }
      beep(880, 0.0, 0.12)
      beep(660, 0.18, 0.12)
      beep(880, 0.36, 0.12)
      beep(440, 0.55, 0.25)
    } catch { /* audio blocked — ignore */ }
  }, [hasOverspend, soundEnabled])

  // Weekly spending
  const weeklyData = useMemo(() => {
    if (!monthExpenses) return { thisWeek: 0, lastWeek: 0, change: 0 }
    const today = new Date()
    const fmt = (d: Date) => d.toISOString().split('T')[0]
    const d7 = fmt(new Date(today.getTime() - 7 * 86400000))
    const d14 = fmt(new Date(today.getTime() - 14 * 86400000))
    const todayStr = fmt(today)
    const thisWeek = (monthExpenses as any[]).filter(e => e.date >= d7 && e.date <= todayStr).reduce((s, e) => s + parseFloat(e.amount || 0), 0)
    const lastWeek = (monthExpenses as any[]).filter(e => e.date >= d14 && e.date < d7).reduce((s, e) => s + parseFloat(e.amount || 0), 0)
    const change = lastWeek > 0 ? ((thisWeek - lastWeek) / lastWeek) * 100 : 0
    return { thisWeek, lastWeek, change }
  }, [monthExpenses])

  // Income by source
  const incomeBySource = useMemo(() => {
    if (!monthIncomes || !(monthIncomes as any[]).length) return []
    const grouped: Record<string, number> = {}
    ;(monthIncomes as any[]).forEach((inc: any) => { grouped[inc.source] = (grouped[inc.source] || 0) + parseFloat(inc.amount || 0) })
    return Object.entries(grouped).map(([source, total]) => ({ source, total })).sort((a, b) => b.total - a.total)
  }, [monthIncomes])

  // Goals close to deadline (within 30 days)
  const urgentGoals = useMemo(() => {
    if (!allSavings) return []
    return (allSavings as any[]).filter(g => {
      if (!g.target_date || g.is_completed) return false
      const daysLeft = Math.ceil((new Date(g.target_date).getTime() - Date.now()) / 86400000)
      return daysLeft >= 0 && daysLeft <= 30
    })
  }, [allSavings])

  // Quick stats (include wallet transactions from localStorage)
  const storedWalletTxns = localStorage.getItem('wallet_transactions')
  const walletTxns = storedWalletTxns ? JSON.parse(storedWalletTxns) : []
  const txCount = ((monthExpenses as any[])?.length || 0) + ((monthIncomes as any[])?.length || 0) + walletTxns.length
  const avgExpense = (monthExpenses as any[])?.length
    ? (stats?.monthly_expenses || 0) / (monthExpenses as any[]).length
    : 0
  const netWorth = (stats?.current_balance || 0) + (stats?.total_savings || 0)

  const recentTxns = [
    ...(recentExpenses || []).map((e: any) => ({ ...e, txType: 'expense' })),
    ...(recentIncomes || []).map((i: any) => ({ ...i, txType: 'income' })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6)

  // ── Wallet Connect widget ──────────────────────────────────────────────
  const [walletTransactions, setWalletTransactions] = useState<any[]>([])
  const { data: walletStats } = useQuery({
    queryKey: ['wallet-stats'],
    queryFn: async () => {
      // Read from localStorage where WalletConnect stores transactions
      const stored = localStorage.getItem('wallet_transactions')
      if (stored) {
        const transactions: any[] = JSON.parse(stored)
        setWalletTransactions(transactions)
        const income = transactions.filter((t: any) => t.type === 'income').reduce((s: number, t: any) => s + t.amount, 0)
        const expense = transactions.filter((t: any) => t.type === 'expense').reduce((s: number, t: any) => s + t.amount, 0)
        const balance = income - expense
        return { balance, transactions }
      }
      return { balance: 0, transactions: [] }
    },
    staleTime: 1000 * 60 * 5, // 5 min
  })
  const walletBalance = walletStats?.balance || 0
  const lastWalletTransactions = walletStats?.transactions?.slice(0, 3) || []

  const last2Months = (monthlyData || []).slice(-2)
  const comparisonData = last2Months.length === 2
    ? [
        { name: 'Income', lastMonth: last2Months[0].income, thisMonth: last2Months[1].income },
        { name: 'Expenses', lastMonth: last2Months[0].expenses, thisMonth: last2Months[1].expenses },
        { name: 'Savings', lastMonth: Math.max(last2Months[0].savings, 0), thisMonth: Math.max(last2Months[1].savings, 0) },
      ] : []

  const getGreeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.07 } } }
  const fadeUp = { hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4 } } }

  if (statsLoading) return <div className="p-5 md:p-6 max-w-7xl mx-auto"><SkeletonDashboard /></div>
  if (statsError) return <div className="p-5 md:p-6 max-w-7xl mx-auto"><ErrorState type="network" onRetry={() => refetchStats()} /></div>

  return (
    <div className="p-4 sm:p-5 md:p-6 max-w-7xl mx-auto">

      {/* ── 🚨 Overspending Alert Banner ── */}
      <AnimatePresence>
        {hasOverspend && !alertDismissed && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0,   scale: 1    }}
            exit   ={{ opacity: 0, y: -16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 140, damping: 18 }}
            className="mb-5 rounded-2xl overflow-hidden border-2 border-danger/60"
            style={{ background: 'linear-gradient(135deg, rgba(239,68,68,0.13) 0%, rgba(220,38,38,0.08) 100%)' }}
          >
            {/* Top bar */}
            <div className="flex items-center justify-between px-4 py-3"
              style={{ background: 'linear-gradient(90deg, rgba(239,68,68,0.25), rgba(239,68,68,0.10))' }}>
              <div className="flex items-center gap-2.5">
                <div className="relative flex-shrink-0">
                  <div className="w-9 h-9 rounded-xl bg-danger/20 flex items-center justify-center">
                    <AlertTriangle size={18} className="text-danger" />
                  </div>
                  {/* Pulsing ring */}
                  <span className="absolute inset-0 rounded-xl border-2 border-danger/50 animate-ping" />
                </div>
                <div>
                  <p className="font-black text-danger text-sm tracking-wide">OVERSPENDING DETECTED</p>
                  <p className="text-danger/60 text-[10px] font-medium">{overspendAlerts.length} category{overspendAlerts.length > 1 ? 'ies' : 'y'} over last month</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {/* Mute toggle */}
                <button
                  onClick={() => setSoundEnabled(v => !v)}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                  title={soundEnabled ? 'Mute alarm' : 'Unmute alarm'}
                >
                  {soundEnabled ? <Volume2 size={13} className="text-white/50" /> : <VolumeX size={13} className="text-white/30" />}
                </button>
                {/* Collapse toggle */}
                <button
                  onClick={() => setAlertExpanded(v => !v)}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                >
                  {alertExpanded ? <ChevronUp size={13} className="text-white/50" /> : <ChevronDown size={13} className="text-white/50" />}
                </button>
                {/* Dismiss */}
                <button
                  onClick={() => setAlertDismissed(true)}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-danger/20 flex items-center justify-center transition-colors"
                  title="Dismiss"
                >
                  <X size={13} className="text-white/50 hover:text-danger" />
                </button>
              </div>
            </div>

            {/* Expandable alerts list */}
            <AnimatePresence>
              {alertExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit   ={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 py-3 space-y-2">
                    {overspendAlerts.map((alert: string, i: number) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.07 }}
                        className="flex items-start gap-2.5 glass px-3 py-2.5 rounded-xl border border-danger/20"
                      >
                        <AlertTriangle size={12} className="text-danger flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-white/80 leading-relaxed">{alert}</p>
                      </motion.div>
                    ))}

                    <div className="flex items-center justify-between pt-1">
                      <p className="text-[10px] text-white/25">Compared to last month · AI-powered detection</p>
                      <Link to="/dashboard/ai-insights"
                        className="text-xs text-danger/80 hover:text-danger font-semibold flex items-center gap-1 transition-colors">
                        Full Analysis <ArrowUpRight size={11} />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Hero Card ── */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-5">
        <div className="relative rounded-2xl overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(74,222,128,0.10) 0%, rgba(99,102,241,0.08) 50%, rgba(234,179,8,0.06) 100%)', border: '1px solid rgba(255,255,255,0.08)' }}>
          {/* Shimmer top line */}
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/40 to-transparent" />

          <div className="p-5 md:p-6">
            {/* Top row: Greeting + Action buttons */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-5">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                    {getGreeting()}, <span className="gradient-text">{user?.first_name}!</span>
                  </h1>
                  <motion.span
                    animate={{ rotate: [0, 14, -8, 0] }}
                    transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 3 }}
                    className="text-2xl"
                  >👋</motion.span>
                </div>
                <p className="text-white/35 text-sm font-medium flex items-center gap-2">
                  <CalendarDays size={13} className="text-white/25" />
                  {new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  <span className="text-white/15">·</span>
                  <span className="text-[#4ADE80]/60 text-xs">Month {new Date().getMonth() + 1} of 12</span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => setQuickAdd('income')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-success to-emerald-600 hover:shadow-lg hover:shadow-success/25 transition-all hover:-translate-y-0.5">
                  <Plus size={14} /> Income
                </button>
                <button onClick={() => setQuickAdd('expense')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-danger to-rose-600 hover:shadow-lg hover:shadow-danger/25 transition-all hover:-translate-y-0.5">
                  <Plus size={14} /> Expense
                </button>
                <Link to="/dashboard/ai-insights"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold btn-primary">
                  <Sparkles size={13} /> AI Insights
                </Link>
                <div className="relative group">
                  <button className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/70 bg-white/[0.06] hover:bg-white/10 border border-white/10 transition-all">
                    <FileDown size={14} /> Export
                  </button>
                  <div className="absolute top-full right-0 mt-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                    <div className="bg-[#111] border border-white/10 rounded-xl p-1.5 shadow-xl min-w-[120px]">
                      <button onClick={() => exportReport('pdf')} disabled={!!exporting}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50">
                        <FileDown size={13} /> {exporting === 'pdf' ? 'Exporting…' : 'PDF Report'}
                      </button>
                      <button onClick={() => exportReport('excel')} disabled={!!exporting}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50">
                        <FileSpreadsheet size={13} /> {exporting === 'excel' ? 'Exporting…' : 'Excel Sheet'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Stats Row */}
            {stats && (stats.monthly_income > 0 || stats.monthly_expenses > 0) && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Balance', value: stats.current_balance || 0, icon: Wallet, color: 'text-[#6366F1]', bg: 'rgba(99,102,241,0.10)', change: stats.balance_change },
                  { label: 'Income', value: stats.monthly_income || 0, icon: TrendingUp, color: 'text-[#10B981]', bg: 'rgba(16,185,129,0.10)', change: stats.income_change },
                  { label: 'Expenses', value: stats.monthly_expenses || 0, icon: TrendingDown, color: 'text-[#EF4444]', bg: 'rgba(239,68,68,0.10)', change: stats.expense_change },
                  { label: 'Savings', value: stats.total_savings || 0, icon: Target, color: 'text-[#F59E0B]', bg: 'rgba(245,158,11,0.10)' },
                ].map((item, i) => (
                  <motion.div key={item.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.06 }}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/5"
                    style={{ background: 'rgba(255,255,255,0.025)' }}
                  >
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: item.bg }}>
                      <item.icon size={16} className={item.color} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-white/35 font-medium uppercase tracking-wider">{item.label}</p>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-black text-white/90 truncate">₨{(item.value || 0).toLocaleString()}</p>
                        {item.change !== undefined && item.change !== null && (
                          <span className={`text-[9px] font-bold flex items-center ${item.change >= 0 ? 'text-success' : 'text-danger'}`}>
                            {item.change >= 0 ? <ArrowUpRight size={9} /> : <ArrowDownRight size={9} />}
                            {Math.abs(item.change).toFixed(0)}%
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* ── Your Week Card ── */}
      {(() => {
        const w = weeklySummary || null
        const hasWeekly = w && (w.this_week?.expense || w.this_week?.income || w.last_week?.expense)
        const badges: any[] = streakData?.badges || []
        const currentStreak = streakData?.current_streak || 0
        const longestStreak = streakData?.longest_streak || 0
        const daysActive = streakData?.week_active_days || 0
        const streakUp = currentStreak >= 3
        return (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-5 rounded-2xl border border-white/10 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(245,158,11,0.08) 0%, rgba(99,102,241,0.06) 100%)' }}>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-white/[0.03] border-b border-white/5">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${streakUp ? 'bg-gradient-to-br from-warning to-amber-600' : 'bg-white/5'}`}>
                  <Flame size={15} className={streakUp ? 'text-white' : 'text-white/40'} />
                </div>
                <div>
                  <p className="font-black text-sm text-white">🔥 Your Week</p>
                  <p className="text-white/40 text-[10px] font-medium">Streak · badges · weekly auto-summary</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* Check in button */}
                {!streakUp && !punchStreakMutation.isPending && (
                  <button onClick={() => punchStreakMutation.mutate()} title="Mark today active"
                    className="text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white/70 border border-white/10 transition-colors flex items-center gap-1.5">
                    <Flame size={12} /> Check in
                  </button>
                )}
                {/* Streak count */}
                <div className="text-right">
                  <p className="font-black text-base leading-none" style={{ color: streakUp ? '#F59E0B' : '#94A3B8' }}>
                    🔥 {currentStreak} day{currentStreak !== 1 ? 's' : ''} · best {longestStreak}
                  </p>
                </div>
                {/* Active days */}
                <div className="text-right pl-3 border-l border-white/10">
                  <p className="font-bold text-sm leading-none text-white/80">
                    {daysActive}<span className="text-white/30">/7</span> <span className="text-white/40 text-[10px] font-medium">active days</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Weekly Summary Stats - 4 Even Columns */}
            {hasWeekly && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 divide-x divide-white/5">
                {/* Column 1: Income */}
                <div className="px-5 py-4 text-center">
                  <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider mb-1">Income</p>
                  <p className="text-xl font-black text-success">₨{Math.round(w.this_week.income).toLocaleString()}</p>
                </div>
                {/* Column 2: Expenses */}
                <div className="px-5 py-4 text-center">
                  <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider mb-1">Expenses</p>
                  <p className="text-xl font-black text-danger">₨{Math.round(w.this_week.expense).toLocaleString()}</p>
                </div>
                {/* Column 3: Net */}
                <div className="px-5 py-4 text-center">
                  <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider mb-1">Net</p>
                  <p className={`text-xl font-black ${w.this_week.net >= 0 ? 'text-success' : 'text-danger'}`}>
                    {w.this_week.net >= 0 ? '+' : ''}₨{Math.round(Math.abs(w.this_week.net)).toLocaleString()}
                  </p>
                </div>
                {/* Column 4: vs Last Week */}
                <div className="px-5 py-4 text-center">
                  <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider mb-1">vs Last Week</p>
                  <p className={`text-xl font-black ${w.expense_change_pct >= 0 ? 'text-danger' : 'text-success'}`}>
                    {w.expense_change_pct >= 0 ? '▲' : '▼'} {Math.abs(Math.round(w.expense_change_pct))}%
                  </p>
                  {w.top_category && (
                    <p className="text-white/35 text-[10px] mt-0.5">Top: {CAT_EMOJIS[w.top_category] || '🧾'} {w.top_category}</p>
                  )}
                </div>
              </div>
            )}

            {/* Badges Strip */}
            {badges.length > 0 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-white/5 bg-white/[0.02]">
                <div className="flex items-center gap-2 flex-wrap">
                  {badges.slice(0, 8).map((b: any) => (
                    <div key={b.badge_key} title={`${b.title}${b.desc ? ' — ' + b.desc : ''}`}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-xs">
                      <span className="text-sm leading-none">{b.emoji}</span>
                      <span className="text-white/70 font-medium hidden sm:inline">{b.title}</span>
                    </div>
                  ))}
                </div>
                <span className="text-[10px] text-white/35 font-medium whitespace-nowrap ml-3">
                  {streakData?.badges_earned}/{streakData?.badges_total} earned · keep going!
                </span>
              </div>
            )}
          </motion.div>
        )
      })()}

      {/* ── Quick Access Bar ── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="mb-5 flex flex-wrap gap-2">
        {[
          { to: '/dashboard/net-worth', icon: Scale, label: 'Net Worth', color: '#10B981' },
          { to: '/dashboard/calendar', icon: CalendarDays, label: 'Calendar', color: '#EC4899' },
          { to: '/dashboard/recurring', icon: RefreshCw, label: 'Recurring', color: '#06B6D4' },
          { to: '/dashboard/transactions', icon: BarChart3, label: 'Transactions', color: '#6366F1' },
          { to: '/dashboard/financial-health', icon: Activity, label: 'Health', color: '#10B981' },
          { to: '/dashboard/money-leaks', icon: Search, label: 'Money Leaks', color: '#F59E0B' },
          { to: '/dashboard/monthly-review', icon: Sparkles, label: 'AI Review', color: '#8B5CF6' },
          { to: '/dashboard/reports', icon: FileText, label: 'Reports', color: '#EC4899' },
          { to: '/dashboard/what-if', icon: FlaskConical, label: 'What-If', color: '#06B6D4' },
          { to: '/dashboard/comparative-analytics', icon: BarChart2, label: 'Compare', color: '#6366F1' },
        ].map((item, i) => (
          <Link key={item.to} to={item.to}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] hover:border-white/[0.12] transition-all group">
            <item.icon size={14} style={{ color: item.color }} />
            <span className="text-xs font-medium text-white/65 group-hover:text-white/90 transition-colors">{item.label}</span>
          </Link>
        ))}
      </motion.div>

      {/* ── Consolidated Alerts & Reminders ── */}
      {(() => {
        // ── Warnings ──
        const warnings: { level: 'danger' | 'warning'; icon: string; text: string; to?: string }[] = []
        overspendAlerts.forEach((a) => warnings.push({ level: 'danger', icon: '🚨', text: a, to: '/dashboard/ai-insights' }))
        ;(budgets || []).forEach((b: any) => {
          if (b.is_exceeded) warnings.push({
            level: 'danger', icon: '📉',
            text: `"${b.category}" budget exceeded — you're over your ₨${Number(b.amount).toLocaleString()} limit.`,
            to: '/dashboard/budget',
          })
        })
        urgentGoals.forEach((g: any) => {
          const daysLeft = Math.max(Math.ceil((new Date(g.target_date).getTime() - Date.now()) / 86400000), 0)
          warnings.push({
            level: 'warning', icon: '⏳',
            text: `"${g.name}" savings goal is due in ${daysLeft}d — ₨${Math.max(parseFloat(g.target_amount) - parseFloat(g.current_amount), 0).toLocaleString()} to go.`,
            to: '/dashboard/savings',
          })
        })
        // Spending pace over budget
        {
          const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
          const daysPassed = now.getDate()
          const dailyAvg = daysPassed > 0 ? (stats?.monthly_expenses || 0) / daysPassed : 0
          const projected = dailyAvg * totalDays
          const budget = budgetSummary?.total_budget || 0
          if (budget > 0 && projected > budget) warnings.push({
            level: 'warning', icon: '🔥',
            text: `On pace to spend ₨${Math.round(projected).toLocaleString()} this month — above your ₨${Number(budget).toLocaleString()} budget.`,
            to: '/dashboard/budget',
          })
        }

        // ── Reminders (upcoming bills due soon) ──
        const activeReminders = (allReminders || []).filter((r: any) => r.active)
        const reminders = [...activeReminders]
          .map((r: any) => ({ r, days: getDaysUntilDue(r.dueDay) }))
          .filter((x) => x.days <= 7)
          .sort((a, b) => a.days - b.days)
          .slice(0, 4)

        const total = warnings.length + reminders.length
        if (total === 0) return null

        return (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-5 rounded-2xl border border-white/10 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.10) 0%, rgba(139,92,246,0.06) 100%)' }}>
            {/* Top bar */}
            <div className="flex items-center justify-between px-4 py-3 bg-white/[0.03] border-b border-white/5">
              <div className="flex items-center gap-2.5">
                <div className="relative flex-shrink-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-warning to-danger flex items-center justify-center">
                    <AlertTriangle size={17} className="text-white" />
                  </div>
                  {warnings.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-danger text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none">
                      {warnings.length}
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-black text-sm text-white">Alerts &amp; Reminders</p>
                  <p className="text-white/40 text-[10px] font-medium">
                    {warnings.length} warning{warnings.length !== 1 ? 's' : ''} · {reminders.length} reminder{reminders.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>
              <Link to="/dashboard/reminders" className="text-xs text-white/50 hover:text-white transition-colors font-medium flex items-center gap-1">
                Manage <ArrowUpRight size={12} />
              </Link>
            </div>

            <div className="px-4 py-3 space-y-2.5">
              {/* Warnings */}
              {warnings.map((w, i) => (
                <Link key={`w-${i}`} to={w.to || '#'}
                  className={`flex items-start gap-2.5 glass px-3 py-2.5 rounded-xl border transition-colors ${
                    w.level === 'danger' ? 'border-danger/30 hover:border-danger/60' : 'border-warning/30 hover:border-warning/60'
                  }`}>
                  <span className="text-sm leading-none mt-0.5 flex-shrink-0">{w.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-semibold ${w.level === 'danger' ? 'text-danger' : 'text-warning'}`}>
                      {w.level === 'danger' ? 'Warning' : 'Notice'}
                    </p>
                    <p className="text-xs text-white/75 leading-relaxed">{w.text}</p>
                  </div>
                  <ArrowUpRight size={12} className={`flex-shrink-0 mt-1 ${w.level === 'danger' ? 'text-danger/60' : 'text-warning/60'}`} />
                </Link>
              ))}

              {/* Reminders */}
              {reminders.length > 0 && (
                <div className="pt-2 border-t border-white/5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/35 mb-2 flex items-center gap-1.5">
                    <Bell size={11} /> Upcoming Bills ({reminders.length})
                  </p>
                  <div className="space-y-1.5">
                    {reminders.map(({ r, days }) => {
                      const cat = REMINDER_CATEGORIES.find((c) => c.value === r.category)
                      const urgent = days <= 3
                      return (
                        <Link key={r.id} to="/dashboard/reminders"
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.04] transition-colors">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs flex-shrink-0" style={{ background: r.color + '20' }}>
                            {cat?.label.split(' ')[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-white/80 truncate">{r.name}</p>
                            <p className="text-[10px] text-white/35">₨{r.amount.toLocaleString()} • {r.dueDay}th</p>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0 ${urgent ? 'bg-warning/20 text-warning' : 'bg-white/5 text-white/45'}`}>
                            {days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days}d`}
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )
      })()}

      {/* Goal Deadline Alert */}
      {urgentGoals.length > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-5 rounded-2xl p-4 border border-warning/30"
          style={{ background: 'rgba(245,158,11,0.08)' }}>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-warning/20 flex items-center justify-center flex-shrink-0 mt-0.5">
              <AlertTriangle size={15} className="text-warning" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-warning mb-1">Savings Goal Deadline Near!</p>
              <div className="flex flex-wrap gap-2">
                {urgentGoals.map((g: any) => {
                  const daysLeft = Math.ceil((new Date(g.target_date).getTime() - Date.now()) / 86400000)
                  const remaining = parseFloat(g.target_amount) - parseFloat(g.current_amount)
                  return (
                    <span key={g.id} className="text-xs bg-warning/10 text-warning/80 px-2.5 py-1 rounded-lg border border-warning/20">
                      {g.icon || '🎯'} {g.name} — {daysLeft}d left · ₨{Math.max(remaining, 0).toLocaleString()} to go
                    </span>
                  )
                })}
              </div>
            </div>
            <Link to="/dashboard/savings" className="text-warning text-xs hover:underline flex-shrink-0">View</Link>
          </div>
        </motion.div>
      )}

      {/* ── Net Worth & Financial Health Row ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        {/* Net Worth Card */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-success to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-success/25"><Scale size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Net Worth</h2><p className="text-white/35 text-xs">Assets vs liabilities</p></div>
            </div>
            <Link to="/dashboard/net-worth" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          {(() => {
            const assets = (netWorthData?.assets || []).reduce((s: number, a: any) => s + (Number(a.value) || 0), 0)
            const liabilities = (netWorthData?.liabilities || []).reduce((s: number, l: any) => s + (Number(l.value) || 0), 0)
            const netWorth = assets - liabilities
            const pct = assets > 0 ? Math.max(Math.min((assets - liabilities) / Math.max(assets, 1) * 100, 100), 0) : 0
            return (
              <>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="glass p-3 rounded-xl text-center border border-white/5">
                    <p className="text-white/35 text-[10px] mb-1">Assets</p>
                    <p className="text-base font-black text-success">₨{Math.round(assets).toLocaleString()}</p>
                  </div>
                  <div className="glass p-3 rounded-xl text-center border border-white/5">
                    <p className="text-white/35 text-[10px] mb-1">Liabilities</p>
                    <p className="text-base font-black text-danger">₨{Math.round(liabilities).toLocaleString()}</p>
                  </div>
                  <div className="glass p-3 rounded-xl text-center border border-white/5">
                    <p className="text-white/35 text-[10px] mb-1">Net Worth</p>
                    <p className="text-base font-black" style={{ color: netWorth >= 0 ? '#10B981' : '#EF4444' }}>₨{Math.round(netWorth).toLocaleString()}</p>
                  </div>
                </div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-success to-emerald-400" />
                </div>
                <p className="text-[10px] text-white/25 mt-1.5">{pct.toFixed(0)}% of assets are equity</p>
              </>
            )
          })()}
        </motion.div>

        {/* Financial Health 6-Factor */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/25"><Activity size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Financial Health</h2><p className="text-white/35 text-xs">6-factor score</p></div>
            </div>
            <Link to="/dashboard/financial-health" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">Full Report <ArrowUpRight size={11} /></Link>
          </div>
          {(() => {
            const factors = finHealthData?.factors || []
            const overallScore = finHealthData?.score || finHealthData?.financial_health_score || 0
            const factorLabels: Record<string, string> = {
              savings: 'Savings', spending: 'Spending Control', budget: 'Budget Adherence',
              debt: 'Debt Management', emergency: 'Emergency Fund', goals: 'Goal Progress',
            }
            const factorIcons: Record<string, any> = {
              savings: PiggyBank, spending: TrendingDown, budget: Scale,
              debt: TrendingUp, emergency: ShieldCheck, goals: Target,
            }
            const factorColors: Record<string, string> = {
              savings: '#10B981', spending: '#EF4444', budget: '#F59E0B',
              debt: '#6366F1', emergency: '#06B6D4', goals: '#EC4899',
            }
            return (
              <>
                <div className="flex items-center gap-4 mb-4">
                  <div className="relative w-24 h-24 flex-shrink-0">
                    <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
                      <circle cx="100" cy="100" r={84} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" />
                      <motion.circle
                        cx="100" cy="100" r={84} fill="none"
                        stroke={overallScore >= 70 ? '#10B981' : overallScore >= 40 ? '#F59E0B' : '#EF4444'}
                        strokeWidth="14" strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 84}
                        initial={{ strokeDashoffset: 2 * Math.PI * 84 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 84 - (2 * Math.PI * 84 * overallScore) / 100 }}
                        transition={{ duration: 1, ease: 'easeOut' }} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-black">{overallScore}</span>
                      <span className="text-[9px] text-white/30">/100</span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-1.5">
                    {factors.slice(0, 4).map((f: any, i: number) => {
                      const name = factorLabels[f.factor_key || f.key] || f.factor_key || f.key || 'Unknown'
                      const val = f.score || f.value || 0
                      const color = factorColors[name.toLowerCase()] || '#64748B'
                      const Icon = factorIcons[name.toLowerCase()] || Target
                      return (
                        <div key={i} className="flex items-center gap-2">
                          <Icon size={12} style={{ color }} />
                          <span className="text-[10px] text-white/50 flex-1">{name}</span>
                          <span className="text-[10px] font-bold" style={{ color }}>{val}</span>
                          <div className="w-12 h-1 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${val}%`, background: color }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
                {factors.length > 4 && (
                  <div className="flex flex-wrap gap-1">
                    {factors.slice(4).map((f: any, i: number) => {
                      const name = factorLabels[f.factor_key || f.key] || f.factor_key || f.key || 'Unknown'
                      const val = f.score || f.value || 0
                      const color = factorColors[name.toLowerCase()] || '#64748B'
                      return (
                        <div key={i} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.03] border border-white/5">
                          <span className="text-[9px] text-white/40">{name}</span>
                          <span className="text-[9px] font-bold" style={{ color }}>{val}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )
          })()}
        </motion.div>
      </div>

      {/* Admin Banner */}
      {user?.is_staff && (
        <motion.div onClick={() => navigate('/admin')} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }} whileHover={{ scale: 1.01 }}
          className="flex items-center justify-between px-4 sm:px-5 py-3.5 rounded-2xl mb-5 cursor-pointer group relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.2) 0%, rgba(139,92,246,0.15) 100%)', border: '1px solid rgba(99,102,241,0.35)' }}>
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center gap-3 relative z-10 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
              <Shield size={17} className="text-white" />
            </div>
            <div>
              <p className="font-bold text-sm text-white">Admin Panel</p>
              <p className="text-white/45 text-xs">Manage users, view platform stats, activate/deactivate accounts</p>
            </div>
          </div>
          <div className="flex items-center gap-2 relative z-10 flex-shrink-0">
            <span className="badge badge-primary text-[10px] py-0.5">Staff Access</span>
            <ArrowUpRight size={16} className="text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </div>
        </motion.div>
      )}

      {/* Stat Cards */}
      <motion.div variants={stagger} initial="hidden" animate="visible" className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-4">
        {[
          { title: 'Current Balance', emoji: '💳', value: stats?.current_balance || 0, icon: Wallet, grad: 'from-primary to-secondary', change: stats?.balance_change },
          { title: 'Monthly Income', emoji: '💵', value: stats?.monthly_income || 0, icon: TrendingUp, grad: 'from-success to-emerald-600', change: stats?.income_change },
          { title: 'Monthly Expenses', emoji: '💸', value: stats?.monthly_expenses || 0, icon: TrendingDown, grad: 'from-danger to-rose-600', change: stats?.expense_change },
          { title: 'Total Savings', emoji: '💰', value: stats?.total_savings || 0, icon: Target, grad: 'from-warning to-amber-600', change: undefined },
        ].map((s, i) => (
          <motion.div key={i} variants={fadeUp} whileHover={{ y: -3, scale: 1.015 }} className="card relative overflow-hidden min-w-0">
            <div className={`absolute inset-0 opacity-[0.05] bg-gradient-to-br ${s.grad}`} />
            <div className="relative">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="text-white/40 text-xs mb-1"><span aria-hidden="true" className="mr-1 text-[14px] leading-none align-middle">{s.emoji}</span>{s.title}</p>
                  <p className="text-xl md:text-2xl font-black">₨{Number(s.value).toLocaleString()}</p>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${s.grad} shadow-lg flex-shrink-0`}>
                  <s.icon size={18} className="text-white" />
                </div>
              </div>
              {s.change !== undefined && (
                <div className={`flex items-center gap-1 text-xs font-medium ${s.change >= 0 ? 'text-success' : 'text-danger'}`}>
                  {s.change >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                  <span>{Math.abs(s.change)}% vs last month</span>
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Quick Stats Strip */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}
        className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mb-5">
        {[
          { icon: Hash, label: 'Transactions', value: txCount, unit: 'this month', color: '#6366F1' },
          { icon: Calculator, label: 'Avg Expense', value: `₨${Math.round(avgExpense).toLocaleString()}`, unit: 'per transaction', color: '#F59E0B' },
          { icon: TrendingUp, label: 'Net Worth', value: `₨${Math.round(netWorth / 1000)}k`, unit: 'balance + savings', color: '#10B981' },
          { icon: TrendingDown, label: 'Net Cash Flow', value: `${stats?.monthly_income > stats?.monthly_expenses ? '+' : ''}₨${Math.abs((stats?.monthly_income || 0) - (stats?.monthly_expenses || 0)).toLocaleString()}`, unit: 'income − expenses', color: (stats?.monthly_income || 0) >= (stats?.monthly_expenses || 0) ? '#10B981' : '#EF4444' },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.04 }}
            className="glass rounded-xl px-3.5 py-3 border border-white/5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: s.color + '20' }}>
              <s.icon size={15} style={{ color: s.color }} />
            </div>
            <div className="min-w-0">
              <p className="text-white/35 text-[10px] truncate">{s.label}</p>
              <p className="font-black text-sm" style={{ color: s.color }}>{s.value}</p>
              <p className="text-white/20 text-[9px]">{s.unit}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* ── Smart Forecast ── */}
      {(() => {
        const fc: any = forecastData
        if (!fc || fc.data_state === 'none') return null
        const nm: any = fc.next_month || {}
        const conf: string = fc.confidence || 'low'
        const confColor = conf === 'high' ? '#10B981' : conf === 'medium' ? '#F59E0B' : '#EF4444'
        const confLabel = conf === 'high' ? 'High Confidence' : conf === 'medium' ? 'Medium Confidence' : 'Low Confidence'
        const budgetStatus: string = fc.budget?.status || ''
        const budgetColor = budgetStatus === 'SAFE' ? '#10B981' : budgetStatus === 'WATCH' ? '#F59E0B' : '#EF4444'
        const chartData = (fc.forecast || []).map((f: any) => ({ ...f, label: String(f.month || '').split(' ')[0] }))
        return (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="card mb-5 relative overflow-hidden">
            <div className="absolute inset-0 opacity-[0.06] bg-gradient-to-br from-primary to-secondary pointer-events-none" />
            <div className="relative">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                    <Gauge size={16} className="text-white" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm">Smart Forecast</h2>
                    <p className="text-white/35 text-xs">Next month prediction from your history</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {fc.data_state === 'limited' && (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-md" style={{ background: 'rgba(245,158,11,0.15)', color: '#F59E0B' }}>Limited data</span>
                  )}
                  <span className="text-[10px] font-bold px-2 py-1 rounded-md" style={{ background: confColor + '1A', color: confColor }}>{confLabel}</span>
                  <Link to="/dashboard/ai-insights" className="text-primary text-xs hover:text-secondary transition-colors flex items-center gap-1 font-medium">Full Analysis <ArrowUpRight size={12} /></Link>
                </div>
              </div>

              {/* Next month summary */}
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mb-5">
                {[
                  { label: 'Expected Expenses', value: nm.expected_expenses, sub: nm.expenses_low != null ? `₨${Number(nm.expenses_low).toLocaleString()} – ₨${Number(nm.expenses_high).toLocaleString()}` : 'range', color: '#EF4444' },
                  { label: 'Predicted Income', value: nm.predicted_income, sub: 'next month', color: '#10B981' },
                  { label: 'Predicted Savings', value: nm.predicted_savings, sub: nm.savings_rate != null ? `${nm.savings_rate}% savings rate` : '', color: '#06B6D4' },
                  { label: 'Budget Status', value: budgetStatus || '—', sub: fc.budget?.basis || '', color: budgetColor },
                ].map((k, i) => (
                  <div key={i} className="glass rounded-xl px-3.5 py-3 border border-white/5 min-w-0">
                    <p className="text-white/35 text-[10px] mb-1">{k.label}</p>
                    <p className="font-black text-base" style={{ color: k.color }}>
                      {typeof k.value === 'number' ? `₨${Number(k.value).toLocaleString()}` : k.value}
                    </p>
                    <p className="text-white/25 text-[10px] truncate">{k.sub}</p>
                  </div>
                ))}
              </div>

              {/* 6-month projection */}
              {chartData.length > 0 && (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-semibold text-white/40">6-Month Projection</h3>
                    {fc.six_month_savings_total != null && (
                      <span className="text-[10px] text-success/80 font-medium">₨{Number(fc.six_month_savings_total).toLocaleString()} total savings</span>
                    )}
                  </div>
                  <ResponsiveContainer width="100%" height={150}>
                    <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="label" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                      <Tooltip content={<Tip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="predicted_income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="predicted_expenses" name="Expenses" fill="#EF4444" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </>
              )}

              {/* Next actions */}
              {fc.next_actions?.length > 0 && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {fc.next_actions.slice(0, 3).map((a: string, i: number) => (
                    <div key={i} className="glass rounded-xl px-3 py-2.5 border border-primary/12 flex items-start gap-2">
                      <span aria-hidden="true" className="text-xs leading-none mt-0.5 flex-shrink-0">{['⚡', '💡', '🎯'][i]}</span>
                      <p className="text-[11px] text-white/65 leading-relaxed">{stripEmojis(a)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )
      })()}

      {/* Area Chart + Health */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-5 h-fit">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div><h2 className="font-bold text-sm">Income vs Expenses</h2><p className="text-white/35 text-xs">6-month trend</p></div>
            <span className="badge badge-primary text-[10px]">Last 6 Months</span>
          </div>
          <div className="h-[300px] md:h-[400px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyData || []} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="incG" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10B981" stopOpacity={0.25} /><stop offset="95%" stopColor="#10B981" stopOpacity={0} /></linearGradient>
                <linearGradient id="expG" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#EF4444" stopOpacity={0.25} /><stop offset="95%" stopColor="#EF4444" stopOpacity={0} /></linearGradient>
                <linearGradient id="savG" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#06B6D4" stopOpacity={0.2} /><stop offset="95%" stopColor="#06B6D4" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
              <Tooltip content={<Tip />} />
              <Legend wrapperStyle={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', paddingTop: '8px' }} />
              <Area type="monotone" dataKey="income" name="Income" stroke="#10B981" fill="url(#incG)" strokeWidth={2} dot={{ fill: '#10B981', r: 3, strokeWidth: 0 }} />
              <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#EF4444" fill="url(#expG)" strokeWidth={2} dot={{ fill: '#EF4444', r: 3, strokeWidth: 0 }} />
              <Area type="monotone" dataKey="savings" name="Savings" stroke="#06B6D4" fill="url(#savG)" strokeWidth={1.5} dot={{ fill: '#06B6D4', r: 2, strokeWidth: 0 }} />
            </AreaChart>
          </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="card flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div><h2 className="font-bold text-sm">Financial Health</h2><p className="text-white/35 text-xs">Based on savings & budget</p></div>
            <Activity size={14} className="text-white/25" />
          </div>
          <div className="flex items-center gap-4 mb-4 pb-4 border-b border-white/5">
            <HealthScore income={stats?.monthly_income || 0} expenses={stats?.monthly_expenses || 0} budgetRate={budgetSummary?.success_rate || 0} />
            <div className="flex-1 space-y-2">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-white/40">Savings Rate</span>
                  <span className="text-success font-medium">{stats?.monthly_income > 0 ? `${Math.max(((stats.monthly_income - stats.monthly_expenses) / stats.monthly_income) * 100, 0).toFixed(0)}%` : '—'}</span>
                </div>
                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-success rounded-full" style={{ width: `${stats?.monthly_income > 0 ? Math.min(((stats.monthly_income - stats.monthly_expenses) / stats.monthly_income) * 100, 100) : 0}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-white/40">Budget Adherence</span>
                  <span className="text-primary font-medium">{budgetSummary?.success_rate || 0}%</span>
                </div>
                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${budgetSummary?.success_rate || 0}%` }} />
                </div>
              </div>
            </div>
          </div>
          <h3 className="text-xs font-semibold text-white/40 mb-2">Spending by Category</h3>
          {categoryData?.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={110}>
                <PieChart>
                  <Pie data={categoryData} cx="50%" cy="50%" innerRadius={28} outerRadius={50} paddingAngle={3} dataKey="total">
                    {categoryData.map((e: any, i: number) => <Cell key={i} fill={CAT_COLORS[e.category] || COLORS[i % COLORS.length]} stroke="transparent" />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => `₨${Number(v).toLocaleString()}`}
                    contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1">
                {categoryData.slice(0, 4).map((c: any, i: number) => (
                  <div key={i} className="flex items-center gap-1.5 text-[10px]">
                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: CAT_COLORS[c.category] || COLORS[i] }} />
                    <span className="text-white/45 capitalize truncate">{c.category}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <div className="flex-1 flex items-center justify-center text-white/20 text-xs">No data this month</div>}
        </motion.div>
      </div>

      {/* Monthly Comparison + Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div><h2 className="font-bold text-sm">Monthly Comparison</h2><p className="text-white/35 text-xs">{last2Months.length === 2 ? `${last2Months[0].month} vs ${last2Months[1].month}` : 'This month vs last month'}</p></div>
            <BarChart2 size={15} className="text-white/20" />
          </div>
          {comparisonData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={comparisonData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<Tip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', paddingTop: '8px' }} />
                  <Bar dataKey="lastMonth" name={last2Months[0]?.month || 'Last Month'} fill="rgba(255,255,255,0.12)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="thisMonth" name={last2Months[1]?.month || 'This Month'} fill="#6366F1" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
              {last2Months.length === 2 && (
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {[
                    { label: 'Income', curr: last2Months[1].income, prev: last2Months[0].income, good: true },
                    { label: 'Expenses', curr: last2Months[1].expenses, prev: last2Months[0].expenses, good: false },
                    { label: 'Savings', curr: Math.max(last2Months[1].savings, 0), prev: Math.max(last2Months[0].savings, 0), good: true },
                  ].map((item, i) => {
                    const pct = item.prev > 0 ? ((item.curr - item.prev) / item.prev) * 100 : 0
                    const isPositive = item.good ? pct >= 0 : pct <= 0
                    return (
                      <div key={i} className="glass p-2 rounded-lg border border-white/5 text-center">
                        <p className="text-white/30 text-[9px] mb-0.5">{item.label}</p>
                        <p className={`text-xs font-bold ${isPositive ? 'text-success' : 'text-danger'}`}>{pct >= 0 ? '+' : ''}{pct.toFixed(0)}%</p>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          ) : <div className="h-44 flex items-center justify-center text-white/20 text-sm">Not enough data for comparison</div>}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div><h2 className="font-bold text-sm">Recent Transactions</h2><p className="text-white/35 text-xs">Latest income & expenses</p></div>
            <div className="flex gap-2">
              <Link to="/dashboard/income" className="text-[10px] text-white/30 hover:text-success transition-colors">Income</Link>
              <span className="text-white/15">·</span>
              <Link to="/dashboard/expenses" className="text-[10px] text-white/30 hover:text-danger transition-colors">Expenses</Link>
            </div>
          </div>
          {recentTxns.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-white/20 gap-2"><Clock size={28} /><p className="text-sm">No transactions yet</p></div>
          ) : (
            <div className="space-y-2">
              {recentTxns.map((tx: any, i: number) => {
                const isInc = tx.txType === 'income'
                const catColor = CAT_COLORS[tx.category] || '#6366F1'
                return (
                  <motion.div key={`${tx.txType}-${tx.id}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                    className="flex items-center gap-3 py-2 px-3 rounded-xl hover:bg-white/[0.03] transition-colors border border-transparent hover:border-white/5">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
                      style={{ background: isInc ? 'rgba(16,185,129,0.15)' : catColor + '20' }}>
                      {isInc ? SOURCE_EMOJIS[tx.source] || '💵' : CAT_EMOJIS[tx.category] || '🍽️'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white/80 truncate">{tx.description || (isInc ? tx.source : tx.category)}</p>
                      <p className="text-[10px] text-white/30">{tx.date}</p>
                    </div>
                    <span className={`text-sm font-bold flex-shrink-0 ${isInc ? 'text-success' : 'text-danger'}`}>
                      {isInc ? '+' : '-'}₨{Number(tx.amount).toLocaleString()}
                    </span>
                  </motion.div>
                )
              })}
            </div>
          )}
          <div className="flex gap-2 mt-4 pt-3 border-t border-white/5">
            <button onClick={() => setQuickAdd('income')} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs text-success hover:bg-success/10 transition-colors border border-success/20">
              <Plus size={12} /> Add Income
            </button>
            <button onClick={() => setQuickAdd('expense')} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs text-danger hover:bg-danger/10 transition-colors border border-danger/20">
              <Plus size={12} /> Add Expense
            </button>
          </div>
        </motion.div>
      </div>

      {/* Budget + Savings */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div><h2 className="font-bold text-sm">Budget Progress</h2><p className="text-white/35 text-xs">{new Date().toLocaleString('default', { month: 'long' })} {new Date().getFullYear()}</p></div>
            <Link to="/dashboard/budget" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          {!budgets || budgets.length === 0 ? (
            <div className="h-32 flex flex-col items-center justify-center text-white/20 gap-2">
              <DollarSign size={24} /><p className="text-xs text-center">No budgets set. <Link to="/dashboard/budget" className="text-primary">Add budget</Link></p>
            </div>
          ) : (
            <div className="space-y-4">
              {budgets.map((b: any, i: number) => {
                const pct = Math.min(b.percentage_used || 0, 100)
                const exceeded = b.is_exceeded
                const barColor = exceeded ? '#EF4444' : pct >= 80 ? '#F59E0B' : CAT_COLORS[b.category] || '#6366F1'
                return (
                  <div key={b.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{CAT_EMOJIS[b.category] || ''}</span>
                        <span className="text-sm font-medium capitalize">{b.category}</span>
                        {exceeded && <span className="badge badge-danger text-[9px] py-0 px-1.5">Over!</span>}
                        {!exceeded && pct >= 80 && <span className="badge badge-warning text-[9px] py-0 px-1.5">Near</span>}
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-semibold" style={{ color: barColor }}>{pct.toFixed(0)}%</span>
                        <span className="text-white/25 text-[10px] ml-1">₨{Number(b.spent).toLocaleString()} / ₨{Number(b.amount).toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.1 + i * 0.1, ease: 'easeOut' }}
                        className="h-full rounded-full" style={{ background: barColor }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {budgetSummary && (
            <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/5 text-xs text-center">
              <div><p className="text-white/30">Total Budget</p><p className="font-bold text-white/70">₨{Number(budgetSummary.total_budget || 0).toLocaleString()}</p></div>
              <div><p className="text-white/30">Spent</p><p className="font-bold text-danger">₨{Number(budgetSummary.total_spent || 0).toLocaleString()}</p></div>
              <div><p className="text-white/30">Remaining</p><p className="font-bold text-success">₨{Number(budgetSummary.total_remaining || 0).toLocaleString()}</p></div>
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div><h2 className="font-bold text-sm">Savings Goals</h2><p className="text-white/35 text-xs">Your financial milestones</p></div>
            <Link to="/dashboard/savings" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          {!savings || savings.length === 0 ? (
            <div className="h-32 flex flex-col items-center justify-center text-white/20 gap-2">
              <Target size={24} /><p className="text-xs text-center">No goals yet. <Link to="/dashboard/savings" className="text-primary">Create goal</Link></p>
            </div>
          ) : (
            <div className="space-y-4">
              {savings.map((g: any, i: number) => {
                const pct = Math.min(g.progress_percentage || 0, 100)
                return (
                  <div key={g.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{g.icon || '🎯'}</span>
                        <div>
                          <span className="text-sm font-medium">{g.name}</span>
                          {g.is_completed && <CheckCircle2 size={12} className="inline ml-1.5 text-success" />}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-success">{pct.toFixed(0)}%</p>
                        <p className="text-[10px] text-white/25">₨{Number(g.current_amount).toLocaleString()} / ₨{Number(g.target_amount).toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, delay: 0.2 + i * 0.1, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-r from-success to-emerald-400" />
                    </div>
                    {g.target_date && <p className="text-[10px] text-white/25 mt-0.5">Target: {g.target_date}</p>}
                  </div>
                )
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* Spending Pace + Notifications */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        {(() => {
          const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
          const daysPassed = now.getDate()
          const daysLeft = totalDays - daysPassed
          const dailyAvg = daysPassed > 0 ? (stats?.monthly_expenses || 0) / daysPassed : 0
          const projected = dailyAvg * totalDays
          const budget = budgetSummary?.total_budget || 0
          const onTrack = budget > 0 ? projected <= budget : true
          const paceColor = onTrack ? '#10B981' : '#EF4444'
          const monthProgress = Math.round((daysPassed / totalDays) * 100)
          const spendProgress = budget > 0 ? Math.min(Math.round(((stats?.monthly_expenses || 0) / budget) * 100), 100) : 0
          return (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.48 }} className="card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-gradient-to-br from-warning to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-warning/25"><Flame size={16} className="text-white" /></div>
                  <div><h2 className="font-bold text-sm">Spending Pace</h2><p className="text-white/35 text-xs">{daysLeft} days left this month</p></div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg" style={{ background: onTrack ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)', color: paceColor }}>
                  {onTrack ? 'On Track' : 'Over Pace'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="glass p-3 rounded-xl"><p className="text-white/35 text-[10px] mb-1">Daily Average</p><p className="text-base font-black">₨{Math.round(dailyAvg).toLocaleString()}</p><p className="text-white/30 text-[10px]">per day so far</p></div>
                <div className="glass p-3 rounded-xl"><p className="text-white/35 text-[10px] mb-1">Projected Total</p><p className="text-base font-black" style={{ color: paceColor }}>₨{Math.round(projected).toLocaleString()}</p><p className="text-white/30 text-[10px]">by month end</p></div>
              </div>
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-[10px] text-white/35 mb-1">
                    <span className="flex items-center gap-1"><CalendarDays size={10} /> Month Progress</span>
                    <span>{daysPassed}/{totalDays} days ({monthProgress}%)</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-white/20 rounded-full" style={{ width: `${monthProgress}%` }} /></div>
                </div>
                {budget > 0 && (
                  <div>
                    <div className="flex justify-between text-[10px] text-white/35 mb-1">
                      <span>Budget Used</span>
                      <span style={{ color: paceColor }}>₨{Number(stats?.monthly_expenses || 0).toLocaleString()} / ₨{Number(budget).toLocaleString()}</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${spendProgress}%` }} transition={{ duration: 0.9, ease: 'easeOut' }}
                        className="h-full rounded-full" style={{ background: paceColor }} />
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )
        })()}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/25"><Bell size={16} className="text-white" /></div>
                {(notifications?.filter((n: any) => !n.is_read)?.length || 0) > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-danger text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none">
                    {notifications.filter((n: any) => !n.is_read).length}
                  </span>
                )}
              </div>
              <div><h2 className="font-bold text-sm">Notifications</h2><p className="text-white/35 text-xs">Alerts & reminders</p></div>
            </div>
            {notifications?.some((n: any) => !n.is_read) && (
              <button onClick={() => markAllReadMutation.mutate()} disabled={markAllReadMutation.isPending} className="text-[10px] text-primary hover:text-secondary transition-colors font-medium">Mark all read</button>
            )}
          </div>
          {!notifications || notifications.length === 0 ? (
            <div className="h-32 flex flex-col items-center justify-center text-white/20 gap-2"><BellOff size={24} /><p className="text-xs">No notifications yet</p></div>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {notifications.slice(0, 6).map((n: any, i: number) => {
                const typeColors: Record<string, string> = { budget_exceeded: '#EF4444', goal_completed: '#10B981', info: '#6366F1' }
                const typeIcons: Record<string, any> = { budget_exceeded: AlertTriangle, goal_completed: CheckCircle2, info: Bell }
                const IconComp = typeIcons[n.notification_type] || Bell
                const color = typeColors[n.notification_type] || '#6366F1'
                return (
                  <motion.div key={n.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                    className={`flex items-start gap-3 p-2.5 rounded-xl border transition-colors ${n.is_read ? 'border-transparent opacity-50' : 'border-white/6 bg-white/[0.025]'}`}>
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: color + '20' }}>
                      <IconComp size={13} style={{ color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white/80 leading-tight">{n.title}</p>
                      <p className="text-[10px] text-white/40 mt-0.5 leading-relaxed">{n.message}</p>
                      <p className="text-[9px] text-white/20 mt-1">{new Date(n.created_at).toLocaleDateString('en-PK', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    {!n.is_read && <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1.5" />}
                  </motion.div>
                )
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* Top 5 Expenses + Weekly Spending */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.52 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-danger to-rose-600 rounded-xl flex items-center justify-center shadow-lg shadow-danger/25"><Trophy size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Top 5 Expenses</h2><p className="text-white/35 text-xs">Biggest spends this month</p></div>
            </div>
            <Link to="/dashboard/expenses" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          {!topExpenses || topExpenses.length === 0 ? (
            <div className="h-32 flex flex-col items-center justify-center text-white/20 gap-2"><DollarSign size={24} /><p className="text-xs">No expenses this month</p></div>
          ) : (
            <div className="space-y-2.5">
              {topExpenses.map((exp: any, i: number) => {
                const maxAmt = parseFloat(topExpenses[0]?.amount || 1)
                const pct = (parseFloat(exp.amount) / maxAmt) * 100
                const color = CAT_COLORS[exp.category] || '#6366F1'
                return (
                  <motion.div key={exp.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.55 + i * 0.05 }}>
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-white/30 text-xs font-bold w-4 text-center">#{i + 1}</span>
                      <span className="text-base w-6 text-center">{CAT_EMOJIS[exp.category] || ''}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-white/75 truncate">{exp.description || exp.category}</p>
                        <p className="text-[10px] text-white/30">{exp.date} · <span className="capitalize">{exp.category}</span></p>
                      </div>
                      <span className="text-sm font-bold text-danger flex-shrink-0">₨{Number(exp.amount).toLocaleString()}</span>
                    </div>
                    <div className="ml-13 pl-9 h-1 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, delay: 0.6 + i * 0.05, ease: 'easeOut' }}
                        className="h-full rounded-full" style={{ background: color }} />
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.54 }} className="card h-fit">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-secondary to-primary rounded-xl flex items-center justify-center shadow-lg shadow-secondary/25"><CalendarDays size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Weekly Spending</h2><p className="text-white/35 text-xs">This week vs last week</p></div>
            </div>
            {weeklyData.change !== 0 && (
              <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${weeklyData.change <= 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                {weeklyData.change >= 0 ? '+' : ''}{weeklyData.change.toFixed(0)}%
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 mb-5">
            <div className="glass p-4 rounded-xl text-center border border-white/5">
              <p className="text-white/35 text-[10px] mb-1.5"><span aria-hidden="true">📅</span> This Week</p>
              <p className="text-xl font-black text-danger">₨{Math.round(weeklyData.thisWeek).toLocaleString()}</p>
              <p className="text-white/25 text-[10px] mt-1">Last 7 days</p>
            </div>
            <div className="glass p-4 rounded-xl text-center border border-white/5">
              <p className="text-white/35 text-[10px] mb-1.5"><span aria-hidden="true">🕘</span> Last Week</p>
              <p className="text-xl font-black text-white/60">₨{Math.round(weeklyData.lastWeek).toLocaleString()}</p>
              <p className="text-white/25 text-[10px] mt-1">7–14 days ago</p>
            </div>
          </div>
          <div className="h-[220px] md:h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[
              { name: 'Last Week', value: weeklyData.lastWeek },
              { name: 'This Week', value: weeklyData.thisWeek },
            ]} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: any) => [`₨${Number(v).toLocaleString()}`, 'Spent']}
                contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px' }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                <Cell fill="rgba(255,255,255,0.15)" />
                <Cell fill={weeklyData.change <= 0 ? '#10B981' : '#EF4444'} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          </div>
          <p className="text-[10px] text-white/20 mt-3 text-center">
            {weeklyData.change <= 0 ? `✓ Spending down ${Math.abs(weeklyData.change).toFixed(0)}% vs last week` : `↑ Spending up ${weeklyData.change.toFixed(0)}% vs last week`}
          </p>
        </motion.div>
      </div>

      {/* ── Money Leaks + Monthly AI Review ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        {/* Money Leak Detector */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-warning to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-warning/25"><Search size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Money Leaks</h2><p className="text-white/35 text-xs">AI-detected patterns</p></div>
            </div>
            <Link to="/dashboard/money-leaks" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          {(() => {
            const leaks = (moneyLeaksData?.leaks || []).slice(0, 3)
            const patterns = (moneyLeaksData?.patterns || []).slice(0, 2)
            if (leaks.length === 0 && patterns.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-6 text-white/20 gap-2">
                  <CheckCircle2 size={24} /> <p className="text-xs">No leaks detected this month ✅</p>
                </div>
              )
            }
            return (
              <div className="space-y-2.5">
                {leaks.map((leak: any, i: number) => (
                  <div key={i} className="flex items-start gap-2.5 glass px-3 py-2.5 rounded-xl border border-warning/20">
                    <AlertTriangle size={13} className="text-warning flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white/80">{leak.category || 'Unknown'}</p>
                      <p className="text-[10px] text-white/40 leading-relaxed">
                        {leak.reason || leak.message || `₨${Math.round(leak.amount || 0).toLocaleString()} detected`}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-warning flex-shrink-0">₨{(leak.amount || 0).toLocaleString()}</span>
                  </div>
                ))}
                {patterns.map((p: any, i: number) => (
                  <div key={i} className="flex items-start gap-2.5 glass px-3 py-2.5 rounded-xl border border-white/5">
                    <Repeat size={13} className="text-primary flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white/80 capitalize">{p.pattern_type || p.type || 'Pattern'}</p>
                      <p className="text-[10px] text-white/40 leading-relaxed">{p.description || p.message || 'Recurring expense detected'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )
          })()}
        </motion.div>

        {/* Monthly AI Review */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.57 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-secondary to-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/25"><BookOpen size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Monthly AI Review</h2><p className="text-white/35 text-xs">Summary & insights</p></div>
            </div>
            <Link to="/dashboard/monthly-review" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">Full Review <ArrowUpRight size={11} /></Link>
          </div>
          {(() => {
            const review = monthlyReviewData
            if (!review || review.message === 'No data yet') {
              return (
                <div className="flex flex-col items-center justify-center py-6 text-white/20 gap-2">
                  <Sparkles size={24} /> <p className="text-xs">Complete more transactions for AI review</p>
                </div>
              )
            }
            const whatWentWell = review.what_went_well || review.what_well || []
            const needsAttention = review.needs_attention || review.needs_attention_list || []
            const opportunity = review.opportunity || review.savings_opportunity || ''
            return (
              <div className="space-y-3">
                {whatWentWell.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-success flex items-center gap-1">
                      <CheckCircle2 size={11} /> What Went Well
                    </p>
                    {whatWentWell.slice(0, 2).map((item: string, i: number) => (
                      <p key={i} className="text-xs text-white/65 leading-relaxed">✓ {item}</p>
                    ))}
                  </div>
                )}
                {needsAttention.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-danger flex items-center gap-1">
                      <AlertTriangle size={11} /> Needs Attention
                    </p>
                    {needsAttention.slice(0, 2).map((item: string, i: number) => (
                      <p key={i} className="text-xs text-white/65 leading-relaxed">⚠ {item}</p>
                    ))}
                  </div>
                )}
                {opportunity && (
                  <div className="glass p-3 rounded-xl border border-primary/20">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary flex items-center gap-1 mb-1">
                      <Lightbulb size={11} /> Opportunity
                    </p>
                    <p className="text-xs text-white/65 leading-relaxed">{opportunity}</p>
                  </div>
                )}
                {review.savings_tip && (
                  <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-success/5 border border-success/10">
                    <Lightbulb size={13} className="text-success flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-white/65 leading-relaxed">{review.savings_tip}</p>
                  </div>
                )}
              </div>
            )
          })()}
        </motion.div>
      </div>

      {/* Income Sources Breakdown */}
      {incomeBySource.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.56 }} className="card mb-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-success to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-success/25"><Layers size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Income Sources</h2><p className="text-white/35 text-xs">Where your money comes from this month</p></div>
            </div>
            <Link to="/dashboard/income" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-center h-fit">
            <div className="h-[220px] md:h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeBySource} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="source" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} width={72} tickFormatter={(s: string) => `${SOURCE_EMOJIS[s] || ''} ${s}`} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => [`₨${Number(v).toLocaleString()}`, 'Income']}
                  contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '11px' }} />
                <Bar dataKey="total" radius={[0, 6, 6, 0]} maxBarSize={22}>
                  {incomeBySource.map((entry, i) => <Cell key={i} fill={SOURCE_COLORS[entry.source] || COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              {incomeBySource.map((src, i) => {
                const total = incomeBySource.reduce((s, x) => s + x.total, 0)
                const pct = total > 0 ? ((src.total / total) * 100).toFixed(1) : '0'
                const color = SOURCE_COLORS[src.source] || COLORS[i % COLORS.length]
                return (
                  <motion.div key={src.source} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 + i * 0.07 }}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{SOURCE_EMOJIS[src.source] || ''}</span>
                        <span className="text-xs font-medium capitalize text-white/75">{src.source}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold">₨{Number(src.total).toLocaleString()}</span>
                        <span className="text-[10px] text-white/30 w-10 text-right">{pct}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.65 + i * 0.07, ease: 'easeOut' }}
                        className="h-full rounded-full" style={{ background: color }} />
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── What-If Simulator + Reports ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        {/* What-If Simulator */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.59 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/25"><Calculator size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">What-If Simulator</h2><p className="text-white/35 text-xs">Test scenarios instantly</p></div>
            </div>
            <Link to="/dashboard/what-if" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">Try It <ArrowUpRight size={11} /></Link>
          </div>
          <div className="space-y-2.5">
            <div className="glass p-3 rounded-xl border border-purple-500/15">
              <p className="text-xs font-semibold text-white/80 mb-1">💰 Income Change</p>
              <p className="text-[10px] text-white/40 leading-relaxed">See how a salary increase or side hustle affects your savings rate and net worth trajectory.</p>
            </div>
            <div className="glass p-3 rounded-xl border border-purple-500/15">
              <p className="text-xs font-semibold text-white/80 mb-1">📉 Expense Cut</p>
              <p className="text-[10px] text-white/40 leading-relaxed">Model cutting a category — instantly see impact on monthly cash flow and goals.</p>
            </div>
            <div className="glass p-3 rounded-xl border border-purple-500/15">
              <p className="text-xs font-semibold text-white/80 mb-1">📈 Investment Growth</p>
              <p className="text-[10px] text-white/40 leading-relaxed">Project wealth over time with different return rates and contribution levels.</p>
            </div>
          </div>
        </motion.div>

        {/* Reports */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.61 }} className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/25"><FileDown size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">Reports</h2><p className="text-white/35 text-xs">Export & download</p></div>
            </div>
            <Link to="/dashboard/reports" className="text-[10px] text-primary hover:text-secondary transition-colors flex items-center gap-1">View All <ArrowUpRight size={11} /></Link>
          </div>
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 glass p-3 rounded-xl border border-emerald-500/15 hover:border-emerald-500/30 transition-colors cursor-pointer">
              <div className="w-9 h-9 rounded-lg bg-danger/10 flex items-center justify-center flex-shrink-0"><FileDown size={16} className="text-danger" /></div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white/80">Export as PDF</p>
                <p className="text-[10px] text-white/40">Full financial report with charts</p>
              </div>
            </div>
            <div className="flex items-center gap-3 glass p-3 rounded-xl border border-emerald-500/15 hover:border-emerald-500/30 transition-colors cursor-pointer">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><FileSpreadsheet size={16} className="text-primary" /></div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white/80">Export as Excel</p>
                <p className="text-[10px] text-white/40">Spreadsheet for detailed analysis</p>
              </div>
            </div>
            <div className="flex items-center gap-3 glass p-3 rounded-xl border border-emerald-500/15 hover:border-emerald-500/30 transition-colors cursor-pointer">
              <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0"><BarChart3 size={16} className="text-success" /></div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white/80">Category Breakdown</p>
                <p className="text-[10px] text-white/40">Spending by category this month</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── Monthly Performance Scorecard ── */}
      {(() => {
        const savingsRatePct = (stats?.monthly_income || 0) > 0
          ? Math.max(Math.round((((stats?.monthly_income || 0) - (stats?.monthly_expenses || 0)) / (stats?.monthly_income || 1)) * 100), 0)
          : 0
        const budgetsOnTrack = ((budgets as any[]) || []).filter((b: any) => !b.is_exceeded).length
        const budgetsTotal   = ((budgets as any[]) || []).length
        const netFlow        = (stats?.monthly_income || 0) - (stats?.monthly_expenses || 0)
        const isPositive     = netFlow >= 0

        const grade = savingsRatePct >= 20 && (budgetsTotal === 0 || budgetsOnTrack === budgetsTotal) ? 'A'
          : savingsRatePct >= 15 ? 'B'
          : savingsRatePct >= 8  ? 'C' : 'D'
        const gradeColor = grade === 'A' ? '#10B981' : grade === 'B' ? '#6366F1' : grade === 'C' ? '#F59E0B' : '#EF4444'
        const gradeBg    = grade === 'A' ? 'border-success/30 bg-success/8 text-success'
          : grade === 'B' ? 'border-primary/30 bg-primary/8 text-primary'
          : grade === 'C' ? 'border-warning/30 bg-warning/8 text-warning'
          : 'border-danger/30 bg-danger/8 text-danger'

        const quickTip = savingsRatePct < 10
          ? 'Aim to save at least 10% of your income every month — start small, grow consistently.'
          : budgetsTotal > 0 && budgetsOnTrack < budgetsTotal
          ? `${budgetsTotal - budgetsOnTrack} budget(s) exceeded this month — review your spending categories.`
          : weeklyData.change > 15
          ? 'Your spending is up this week — check your recent expenses to stay on track.'
          : 'Great job! Your finances look healthy this month. Keep it up!'

        const kpis = [
          {
            label: 'Savings Rate', value: `${savingsRatePct}%`, sub: 'of income saved',
            emoji: '💰',
            icon: PiggyBank,
            color: savingsRatePct >= 20 ? '#10B981' : savingsRatePct >= 10 ? '#F59E0B' : '#EF4444',
            grad: savingsRatePct >= 20 ? 'from-success to-emerald-600' : savingsRatePct >= 10 ? 'from-warning to-amber-600' : 'from-danger to-rose-600',
            bar: Math.min((savingsRatePct / 25) * 100, 100),
            badge: savingsRatePct >= 20 ? 'Target Met' : savingsRatePct >= 10 ? 'Improving' : 'Low',
          },
          {
            label: 'Budget Status',
            value: budgetsTotal > 0 ? `${budgetsOnTrack}/${budgetsTotal}` : '—',
            sub: budgetsTotal > 0 ? 'budgets on track' : 'no budgets set',
            emoji: '🎯',
            icon: Target,
            color: budgetsTotal === 0 ? '#64748B' : budgetsOnTrack === budgetsTotal ? '#10B981' : budgetsOnTrack >= budgetsTotal / 2 ? '#F59E0B' : '#EF4444',
            grad: 'from-primary to-secondary',
            bar: budgetsTotal > 0 ? (budgetsOnTrack / budgetsTotal) * 100 : 0,
            badge: budgetsTotal === 0 ? 'Add budgets' : budgetsOnTrack === budgetsTotal ? 'All good' : `${budgetsTotal - budgetsOnTrack} exceeded`,
          },
          {
            label: 'Weekly Change', value: `${weeklyData.change >= 0 ? '+' : ''}${weeklyData.change.toFixed(0)}%`,
            sub: weeklyData.change <= 0 ? 'spending decreased' : 'spending increased',
            emoji: '📊',
            icon: weeklyData.change <= 0 ? TrendingDown : TrendingUp,
            color: weeklyData.change <= 0 ? '#10B981' : weeklyData.change > 20 ? '#EF4444' : '#F59E0B',
            grad: weeklyData.change <= 0 ? 'from-success to-emerald-600' : 'from-danger to-rose-600',
            bar: Math.min(Math.abs(weeklyData.change) / 40 * 100, 100),
            badge: weeklyData.change <= 0 ? 'Good trend' : 'Watch spend',
          },
          {
            label: 'Net Cash Flow', value: `${isPositive ? '+' : '-'}₨${Math.abs(netFlow / 1000).toFixed(1)}k`,
            sub: isPositive ? 'surplus this month' : 'deficit this month',
            emoji: '💵',
            icon: isPositive ? ArrowUpRight : ArrowDownRight,
            color: isPositive ? '#6366F1' : '#EF4444',
            grad: isPositive ? 'from-primary to-secondary' : 'from-danger to-rose-600',
            bar: (stats?.monthly_income || 0) > 0 ? Math.min(Math.abs(netFlow) / (stats?.monthly_income || 1) * 100, 100) : 0,
            badge: isPositive ? 'Positive' : 'Negative',
          },
        ]

        return (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.58 }}
            className="card mb-5 relative overflow-hidden">
            <div className="absolute inset-0 opacity-[0.025] bg-gradient-to-br from-primary to-secondary" />
            <div className="relative">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/25">
                    <Sparkles size={16} className="text-white" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm">Monthly Performance</h2>
                    <p className="text-white/35 text-xs">{new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border font-bold text-sm ${gradeBg}`}>
                  <span>Grade</span>
                  <span className="text-xl font-black" style={{ color: gradeColor }}>{grade}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {kpis.map((k, i) => (
                  <motion.div key={i}
                    initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.62 + i * 0.06 }}
                    whileHover={{ y: -3 }}
                    className="glass rounded-2xl p-4 border border-white/6 relative overflow-hidden group"
                  >
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-[0.05] bg-gradient-to-br transition-opacity"
                      style={{ backgroundImage: `linear-gradient(135deg, ${k.color}, transparent)` }} />
                    <span aria-hidden="true" className="absolute top-2.5 right-3 text-sm leading-none opacity-70 select-none">{k.emoji}</span>
                    <div className="relative">
                      <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${k.grad} flex items-center justify-center mb-3 shadow-lg`}
                        style={{ boxShadow: `0 4px 12px ${k.color}40` }}>
                        <k.icon size={15} className="text-white" />
                      </div>
                      <p className="text-white/35 text-[10px] mb-0.5">{k.label}</p>
                      <p className="text-xl font-black mb-0.5" style={{ color: k.color }}>{k.value}</p>
                      <p className="text-white/30 text-[9px] mb-2.5">{k.sub}</p>
                      <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${k.bar}%` }}
                          transition={{ duration: 0.9, delay: 0.7 + i * 0.07, ease: 'easeOut' }}
                          className="h-full rounded-full"
                          style={{ background: k.color, boxShadow: `0 0 8px ${k.color}60` }}
                        />
                      </div>
                      <p className="text-[9px] mt-1.5 font-semibold" style={{ color: k.color + 'cc' }}>{k.badge}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Quick tip strip */}
              <div className="mt-4 pt-4 border-t border-white/5 flex items-center gap-3">
                <span aria-hidden="true" className="text-base leading-none shrink-0">💡</span>
                <div className="flex-1 text-xs text-white/45 leading-relaxed">{quickTip}</div>
                <Link to="/dashboard/ai-insights"
                  className="text-primary text-xs hover:text-secondary transition-colors flex items-center gap-1 flex-shrink-0 font-semibold">
                  Full Analysis <ArrowUpRight size={11} />
                </Link>
              </div>
            </div>
          </motion.div>
        )
      })()}

      {/* ── Upcoming Bill Reminders ── */}
      {(() => {
        const active = allReminders.filter((r: any) => r.active)
        if (active.length === 0) return null
        const upcoming = [...active]
          .sort((a, b) => getDaysUntilDue(a.dueDay) - getDaysUntilDue(b.dueDay))
          .slice(0, 3)
        return (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg shadow-warning/20"
                  style={{ background: 'linear-gradient(135deg,#F59E0B,#F97316)' }}>
                  <Bell size={15} className="text-white" />
                </div>
                <div>
                  <h2 className="font-bold text-sm">Upcoming Bills</h2>
                  <p className="text-white/35 text-xs">{active.length} active reminders</p>
                </div>
              </div>
              <Link to="/dashboard/reminders" className="text-warning text-xs hover:text-orange-400 transition-colors flex items-center gap-1 font-medium">
                All Bills <ArrowUpRight size={12} />
              </Link>
            </div>
            <div className="space-y-2.5">
              {upcoming.map((r) => {
                const days = getDaysUntilDue(r.dueDay)
                const cat  = REMINDER_CATEGORIES.find(c => c.value === r.category)
                const urgent = days <= 3
                return (
                  <div key={r.id} className={`flex items-center gap-3 glass px-3.5 py-2.5 rounded-xl border ${urgent ? 'border-warning/30' : 'border-white/6'} transition-all`}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0"
                      style={{ background: r.color + '20' }}>
                      {cat?.label.split(' ')[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{r.name}</div>
                      <div className="text-xs text-white/40">₨{r.amount.toLocaleString()} • {r.dueDay}th</div>
                    </div>
                    <div className={`text-xs font-bold px-2.5 py-1 rounded-lg ${urgent ? 'bg-warning/20 text-warning' : 'bg-white/5 text-white/40'}`}>
                      {days === 0 ? 'Today' : `${days}d`}
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>
        )
      })()}

      {/* WhatsApp Finance Card */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.58 }}
        className="card mb-5">
        <div className="p-1">
          <WhatsAppConnectCard />
        </div>
      </motion.div>

      {/* AI Quick Insights */}
      {aiInsights?.insights?.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="card">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-secondary to-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20"><Brain size={16} className="text-white" /></div>
              <div><h2 className="font-bold text-sm">AI Quick Insights</h2><p className="text-white/35 text-xs">Based on your spending patterns</p></div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setShowRunAnalysis(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-primary to-secondary text-white text-xs font-bold hover:shadow-lg hover:shadow-primary/25 transition-all">
                <Sparkles size={11} /> Run Analysis
              </button>
              <Link to="/dashboard/ai-insights" className="text-primary text-xs hover:text-secondary transition-colors flex items-center gap-1 font-medium">
                Full Analysis <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {aiInsights.insights.slice(0, 4).map((insight: string, i: number) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.65 + i * 0.06 }}
                className="glass p-3.5 rounded-xl border border-primary/12 hover:border-primary/25 transition-colors">
                <span aria-hidden="true" className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-primary/10 border border-primary/20 text-[13px] leading-none mb-2 select-none">
                  {['🤖', '💡', '🔮', '📈'][i % 4]}
                </span>
                <p className="text-xs text-white/65 leading-relaxed">{stripEmojis(insight)}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* AI Recommendations */}
      {recs?.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62 }} className="card mt-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-br from-success to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-success/20">
                <Lightbulb size={16} className="text-white" />
              </div>
              <div><h2 className="font-bold text-sm">AI Recommendations</h2><p className="text-white/35 text-xs">Ways to save more</p></div>
            </div>
            <Link to="/dashboard/ai-insights" className="text-primary text-xs hover:text-secondary transition-colors flex items-center gap-1 font-medium">All Tips <ArrowUpRight size={12} /></Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recs.slice(0, 6).map((r: string, i: number) => (
              <div key={i} className="glass rounded-xl px-3 py-2.5 border border-success/12 flex items-start gap-2">
                <span aria-hidden="true" className="text-xs leading-none mt-0.5 flex-shrink-0">{['💡', '💰', '📊', '🎯', '🛠️', '✨'][i % 6]}</span>
                <p className="text-xs text-white/65 leading-relaxed">{stripEmojis(r)}</p>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Empty State */}
      {!stats?.monthly_income && !stats?.monthly_expenses && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="card text-center py-12 mt-5">
          <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-primary/20"><Zap size={28} className="text-primary" /></div>
          <h3 className="font-bold text-lg mb-2">Get Started!</h3>
          <p className="text-white/40 text-sm mb-6 max-w-sm mx-auto">Add your first income or expense to unlock all dashboard features, charts, and AI insights.</p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => setQuickAdd('income')} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-success to-emerald-600"><Plus size={15} /> Add Income</button>
            <button onClick={() => setQuickAdd('expense')} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-danger to-rose-600"><Plus size={15} /> Add Expense</button>
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {quickAdd && <QuickAddModal type={quickAdd} onClose={() => setQuickAdd(null)} />}
      </AnimatePresence>

      {/* ── Run Analysis Modal ── */}
      <AnimatePresence>
        {showRunAnalysis && <RunAnalysisModal onClose={() => setShowRunAnalysis(false)} />}
      </AnimatePresence>
    </div>
  )
}
