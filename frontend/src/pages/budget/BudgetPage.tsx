import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Plus, Trash2, PieChart, X, AlertTriangle, CheckCircle2, Pencil, ChevronLeft, ChevronRight, Bell, BellOff, Mail, MailX, Smartphone } from 'lucide-react'
import { budgetAPI } from '../../services/api'
import { requestNotificationPermission } from '../../utils/notifications'

const CATEGORIES = [
  { value: 'food', label: 'Food & Dining', color: '#F59E0B', emoji: '🍔' },
  { value: 'transport', label: 'Transport', color: '#6366F1', emoji: '🚗' },
  { value: 'shopping', label: 'Shopping', color: '#EC4899', emoji: '🛒' },
  { value: 'bills', label: 'Bills', color: '#EF4444', emoji: '💡' },
  { value: 'health', label: 'Health', color: '#10B981', emoji: '🏥' },
  { value: 'education', label: 'Education', color: '#06B6D4', emoji: '🎓' },
  { value: 'entertainment', label: 'Entertainment', color: '#8B5CF6', emoji: '🎮' },
  { value: 'other', label: 'Other', color: '#64748B', emoji: '🧾' },
]

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function BudgetModal({
  onClose,
  budget,
  selectedMonth,
  selectedYear,
}: {
  onClose: () => void
  budget?: any
  selectedMonth: number
  selectedYear: number
}) {
  const queryClient = useQueryClient()
  const [alertThreshold, setAlertThreshold] = useState(budget?.alert_threshold ?? 80)
  const [emailAlerts, setEmailAlerts] = useState(budget?.email_alerts ?? false)
  const [pushAlerts, setPushAlerts] = useState(budget?.push_alerts ?? true)

  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: budget
      ? { category: budget.category, amount: budget.amount }
      : { category: '', amount: '' },
  })

  const isEdit = Boolean(budget)

  const mutation = useMutation({
    mutationFn: (data: any) => {
      const payload = { ...data, alert_threshold: alertThreshold, email_alerts: emailAlerts, push_alerts: pushAlerts }
      return isEdit
        ? budgetAPI.update(budget.id, payload)
        : budgetAPI.create({ ...payload, month: selectedMonth, year: selectedYear })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['budget-summary'] })
      toast.success(isEdit ? 'Budget updated!' : 'Budget created!')
      onClose()
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.non_field_errors?.[0] ||
        err?.response?.data?.amount?.[0] ||
        (isEdit ? 'Could not update budget.' : 'Budget for this category already exists!')
      )
    },
  })

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
        className="card w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-bold text-lg">{isEdit ? 'Edit Budget' : 'Set Monthly Budget'}</h2>
          <button onClick={onClose}><X size={20} className="text-white/40" /></button>
        </div>
        <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-4">
          <div>
            <label className="label">Category</label>
            <select className="input" {...register('category', { required: 'Category is required' })} disabled={isEdit}>
              <option value="">Select category</option>
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            {errors.category && <p className="text-danger text-xs mt-1">{errors.category.message as string}</p>}
          </div>
          <div>
            <label className="label">Budget Amount (PKR)</label>
            <input type="number" className="input" placeholder="20000"
              {...register('amount', { required: 'Required', min: 1 })} />
            {errors.amount && <p className="text-danger text-xs mt-1">Valid amount required</p>}
          </div>

          {/* ── Alert Settings ── */}
          <div className="border-t border-white/5 pt-4 mt-4">
            <p className="text-xs font-semibold text-white/50 mb-3 flex items-center gap-1.5">
              <Bell size={12} /> Alert Settings
            </p>

            {/* Threshold slider */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs text-white/40">Alert at spending threshold</label>
                <span className="text-xs font-bold" style={{ color: alertThreshold >= 90 ? '#EF4444' : alertThreshold >= 70 ? '#F59E0B' : '#10B981' }}>
                  {alertThreshold}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={alertThreshold}
                onChange={e => setAlertThreshold(Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #10B981 0%, #F59E0B ${alertThreshold}%, rgba(255,255,255,0.1) ${alertThreshold}%)`,
                }}
              />
              <div className="flex justify-between text-[9px] text-white/20 mt-0.5">
                <span>10%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Toggle row */}
            <div className="space-y-2">
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/5 cursor-pointer hover:bg-white/[0.05] transition-colors">
                <div className="flex items-center gap-2.5">
                  <Smartphone size={14} className={pushAlerts ? 'text-primary' : 'text-white/20'} />
                  <div>
                    <p className="text-xs font-medium">Browser Push Notification</p>
                    <p className="text-[10px] text-white/30">Get notified in browser when threshold crossed</p>
                  </div>
                </div>
                <div
                  className={`w-10 h-5 rounded-full transition-colors relative ${pushAlerts ? 'bg-primary' : 'bg-white/10'}`}
                  onClick={() => setPushAlerts(!pushAlerts)}
                >
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${pushAlerts ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </div>
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/5 cursor-pointer hover:bg-white/[0.05] transition-colors">
                <div className="flex items-center gap-2.5">
                  {emailAlerts ? <Mail size={14} className="text-success" /> : <MailX size={14} className="text-white/20" />}
                  <div>
                    <p className="text-xs font-medium">Email Alert</p>
                    <p className="text-[10px] text-white/30">Receive email when threshold crossed</p>
                  </div>
                </div>
                <div
                  className={`w-10 h-5 rounded-full transition-colors relative ${emailAlerts ? 'bg-success' : 'bg-white/10'}`}
                  onClick={() => setEmailAlerts(!emailAlerts)}
                >
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${emailAlerts ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </div>
              </label>
            </div>
          </div>

          {isEdit && (
            <p className="text-white/40 text-xs">
              Editing budget for {MONTHS[budget.month - 1]} {budget.year}.
            </p>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
              {mutation.isPending ? <div className="spinner w-4 h-4 border-2 mx-auto" /> : (isEdit ? 'Save Changes' : 'Set Budget')}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

function statusOf(budget: any): 'normal' | 'warning' | 'exceeded' {
  const pct = budget.percentage_used ?? 0
  if (budget.is_exceeded || pct >= 100) return 'exceeded'
  if (pct >= 75) return 'warning'
  return 'normal'
}

export default function BudgetPage() {
  const queryClient = useQueryClient()
  const current = new Date()
  const [selectedMonth, setSelectedMonth] = useState(current.getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(current.getFullYear())
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<any | null>(null)
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  )

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission()
    setNotifPermission(result)
    if (result === 'granted') {
      toast.success('Browser notifications enabled! 🎉')
    } else {
      toast.error('Notifications blocked. Please enable them in browser settings.')
    }
  }

  const years = Array.from({ length: 4 }, (_, i) => current.getFullYear() - 2 + i)

  const { data: budgets, isLoading } = useQuery({
    queryKey: ['budgets', selectedMonth, selectedYear],
    queryFn: () => budgetAPI.list({ month: selectedMonth, year: selectedYear }).then(r => r.data.results || r.data),
  })

  const { data: summary } = useQuery({
    queryKey: ['budget-summary', selectedMonth, selectedYear],
    queryFn: () => budgetAPI.summary({ month: selectedMonth, year: selectedYear }).then(r => r.data),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => budgetAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['budget-summary'] })
      toast.success('Budget removed')
    },
  })

  const getCatInfo = (value: string) => CATEGORIES.find(c => c.value === value) || CATEGORIES[7]

  const openCreate = () => { setEditing(null); setShowModal(true) }
  const openEdit = (b: any) => { setEditing(b); setShowModal(true) }

  // Health + Shopping are shown together inside one card. The per-category
  // design (icon, colour, status badge, progress bar, edit/delete) is kept
  // exactly as before — only the two separate cards are grouped into one box.
  const COMBINED = ['health', 'shopping']
  const budgetList = (budgets || []) as any[]
  const combinedBudgets = budgetList.filter((b: any) => COMBINED.includes(b.category))
  const otherBudgets = budgetList.filter((b: any) => !COMBINED.includes(b.category))

  // Renders the inner body of a single budget card (icon, status, progress,
  // edit/delete). Used both for standalone cards and for each entry inside the
  // combined Health + Shopping card, so the visuals stay identical.
  const renderBudgetBody = (budget: any) => {
    const catInfo = getCatInfo(budget.category)
    const status = statusOf(budget)
    const pct = budget.percentage_used ?? 0

    return (
      <div>
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
              style={{ background: catInfo.color + '20' }}>
              <span aria-hidden="true">{catInfo.emoji}</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-semibold capitalize">{budget.category}</p>
                {status === 'exceeded' ? (
                  <span className="badge badge-danger flex items-center gap-1">
                    <AlertTriangle size={10} /> Exceeded
                  </span>
                ) : status === 'warning' ? (
                  <span className="badge badge-warning flex items-center gap-1">
                    <AlertTriangle size={10} /> Near Limit
                  </span>
                ) : (
                  <span className="badge badge-success flex items-center gap-1">
                    <CheckCircle2 size={10} /> On Track
                  </span>
                )}
              </div>
              <p className="text-white/40 text-xs">
                ₨{Number(budget.spent).toLocaleString()} / ₨{Number(budget.amount).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => openEdit(budget)}
              className="text-white/20 hover:text-primary transition-colors"
              aria-label="Edit budget"
            >
              <Pencil size={16} />
            </button>
            <button
              onClick={() => { if (confirm('Remove budget?')) deleteMutation.mutate(budget.id) }}
              className="text-white/20 hover:text-danger transition-colors"
              aria-label="Delete budget"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-white/5 rounded-full h-2.5 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(pct, 100)}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="h-full rounded-full"
            style={{
              background: status === 'exceeded'
                ? '#EF4444'
                : status === 'warning'
                  ? '#F59E0B'
                  : catInfo.color
            }}
          />
        </div>

        <div className="flex items-center justify-between mt-2 text-xs text-white/40">
          <span>{pct}% used</span>
          <span>₨{Number(budget.remaining).toLocaleString()} left</span>
        </div>
      </div>
    )
  }

  const shiftMonth = (delta: number) => {
    let m = selectedMonth + delta
    let y = selectedYear
    if (m < 1) { m = 12; y -= 1 }
    if (m > 12) { m = 1; y += 1 }
    setSelectedMonth(m)
    setSelectedYear(y)
  }

  const pctUsed = summary && summary.total_budget > 0
    ? Math.round((summary.total_spent / summary.total_budget) * 100)
    : 0

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">
            <span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">📊</span>
            Budget Planning
          </h1>
          <p className="text-white/50 text-sm">
            {MONTHS[selectedMonth - 1]} {selectedYear}
          </p>
        </div>

        {/* Month selector */}
        <div className="flex items-center gap-2">
          <button onClick={() => shiftMonth(-1)} className="btn-icon" aria-label="Previous month">
            <ChevronLeft size={16} />
          </button>
          <select
            className="input !py-2 !px-3 w-auto"
            value={selectedMonth}
            onChange={e => setSelectedMonth(Number(e.target.value))}
            aria-label="Select month"
          >
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select
            className="input !py-2 !px-3 w-auto"
            value={selectedYear}
            onChange={e => setSelectedYear(Number(e.target.value))}
            aria-label="Select year"
          >
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={() => shiftMonth(1)} className="btn-icon" aria-label="Next month">
            <ChevronRight size={16} />
          </button>
          <button onClick={openCreate} className="btn-primary flex items-center gap-2 ml-1">
            <Plus size={18} /> Add Budget
          </button>
        </div>
      </div>

      {/* Notification permission banner */}
      {notifPermission === 'default' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-primary/10 to-success/10 border border-primary/20 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Bell size={18} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold">Enable Budget Alerts</p>
              <p className="text-xs text-white/40">Get browser notifications when you're nearing your budget limit</p>
            </div>
          </div>
          <button onClick={handleEnableNotifications} className="btn-primary text-sm whitespace-nowrap">
            Enable
          </button>
        </motion.div>
      )}

      {/* Budget Overview (total / spent / remaining / % used) */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Budget', value: summary.total_budget, color: 'text-primary' },
            { label: 'Total Spent', value: summary.total_spent, color: 'text-danger' },
            { label: 'Remaining', value: summary.total_remaining, color: 'text-success' },
            { label: '% Used', value: `${pctUsed}%`, color: 'text-warning', noFormat: true },
          ].map((s, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }} className="card text-center">
              <p className="text-white/50 text-xs mb-1">{s.label}</p>
              <p className={`text-xl font-bold ${s.color}`}>
                {s.noFormat ? s.value : `₨${Number(s.value).toLocaleString()}`}
              </p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Budget Progress Cards */}
      {isLoading ? (
        <div className="flex justify-center py-16"><div className="spinner" /></div>
      ) : (otherBudgets.length === 0 && combinedBudgets.length === 0) ? (
        <div className="card text-center py-12">
          <PieChart size={40} className="text-white/20 mx-auto mb-3" />
          <p className="text-white/50">No budgets set for {MONTHS[selectedMonth - 1]} {selectedYear}. Create your first budget!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Standalone cards (everything except Health + Shopping) */}
          {otherBudgets.map((budget: any, i: number) => {
            const status = statusOf(budget)

            return (
              <motion.div
                key={budget.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className={`card ${status === 'exceeded' ? 'border-danger/40' : ''}`}
              >
                {renderBudgetBody(budget)}
              </motion.div>
            )
          })}

          {/* Combined Health + Shopping card */}
          {combinedBudgets.length > 0 && (
            <motion.div
              key="health-shopping"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: otherBudgets.length * 0.08 }}
              className="card space-y-4"
            >
              {combinedBudgets.map((budget: any) => (
                <div key={budget.id}>
                  {renderBudgetBody(budget)}
                </div>
              ))}
            </motion.div>
          )}
        </div>
      )}

      <AnimatePresence>
        {showModal && (
          <BudgetModal
            onClose={() => setShowModal(false)}
            budget={editing ?? undefined}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
