import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Edit2, Trash2, X, RefreshCw, ToggleLeft, ToggleRight, Zap, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'
import { useRecurringStore, type RecurringTransaction } from '../../store/recurringStore'
import { transactionAPI } from '../../services/api'

const EXPENSE_CATS = ['food','transport','shopping','bills','health','education','entertainment','other']
const INCOME_SRCS  = ['salary','freelance','business','investment','gift','other']

const CAT_COLORS: Record<string, string> = {
  food:'#F59E0B', transport:'#6366F1', shopping:'#EC4899', bills:'#EF4444',
  health:'#10B981', education:'#06B6D4', entertainment:'#8B5CF6', other:'#64748B',
  salary:'#10B981', freelance:'#6366F1', business:'#F59E0B', investment:'#EC4899',
  gift:'#06B6D4',
}

function RecurringModal({ data, onClose }: { data?: RecurringTransaction; onClose: () => void }) {
  const { add, update } = useRecurringStore()
  const [form, setForm] = useState({
    type:        data?.type        ?? 'expense' as 'income' | 'expense',
    amount:      data?.amount      ?? '' as any,
    description: data?.description ?? '',
    category:    data?.category    ?? 'salary',
    dueDay:      data?.dueDay      ?? 1,
    active:      data?.active      ?? true,
  })

  const categories = form.type === 'expense' ? EXPENSE_CATS : INCOME_SRCS

  const handle = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.description.trim() || !form.amount || Number(form.amount) <= 0) return toast.error('Fill all fields')
    const payload = { ...form, amount: Number(form.amount) }
    data ? update(data.id, payload) : add(payload)
    toast.success(data ? 'Updated!' : 'Recurring transaction added!')
    onClose()
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.93, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.93, y: 20 }}
        className="glass-card w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold">{data ? 'Edit Recurring' : 'Add Recurring Transaction'}</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <form onSubmit={handle} className="space-y-4">
          {/* Type toggle */}
          <div className="flex rounded-xl overflow-hidden border border-white/10 p-1 gap-1">
            {(['expense', 'income'] as const).map(t => (
              <button key={t} type="button" onClick={() => setForm(f => ({ ...f, type: t, category: t === 'expense' ? 'food' : 'salary' }))}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${form.type === t ? (t === 'expense' ? 'bg-danger text-white' : 'bg-success text-white') : 'text-white/40 hover:text-white'}`}>
                {t === 'expense' ? '📤 Expense' : '📥 Income'}
              </button>
            ))}
          </div>

          <div>
            <label className="label">Description</label>
            <input className="input" placeholder="e.g. Monthly Salary" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Amount (₨)</label>
              <input type="number" className="input" placeholder="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required min={1} />
            </div>
            <div>
              <label className="label">Day of Month</label>
              <input type="number" className="input" min={1} max={28} value={form.dueDay} onChange={e => setForm(f => ({ ...f, dueDay: Math.min(28, Math.max(1, Number(e.target.value))) }))} />
            </div>
          </div>

          <div>
            <label className="label">{form.type === 'expense' ? 'Category' : 'Source'}</label>
            <div className="grid grid-cols-4 gap-1.5">
              {categories.map(c => (
                <button key={c} type="button" onClick={() => setForm(f => ({ ...f, category: c }))}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-all border capitalize ${form.category === c ? 'text-white border-opacity-60' : 'border-white/8 text-white/40 hover:text-white'}`}
                  style={form.category === c ? { background: (CAT_COLORS[c] || '#6366F1') + '25', color: CAT_COLORS[c] || '#6366F1', borderColor: (CAT_COLORS[c] || '#6366F1') + '60' } : {}}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold glass border border-white/10 text-white/60 hover:text-white transition-colors">Cancel</button>
            <button type="submit" className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}>
              {data ? 'Update' : 'Add'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

export default function RecurringPage() {
  const { transactions, remove, toggle, markGenerated } = useRecurringStore()
  const [showModal, setShowModal] = useState(false)
  const [editData, setEditData]   = useState<RecurringTransaction | undefined>()
  const [generating, setGenerating] = useState<string | null>(null)
  const qc = useQueryClient()

  const currentMonth = new Date().toISOString().slice(0, 7) // 'YYYY-MM'
  const today        = new Date().getDate()

  const pending = transactions.filter(t => t.active && t.lastGenerated !== currentMonth && t.dueDay <= today)

  useEffect(() => {
    // Auto-generate on page load for overdue ones
    pending.forEach(t => generateOne(t, true))
  }, [])

  const generateOne = async (t: RecurringTransaction, silent = false) => {
    if (generating === t.id) return
    setGenerating(t.id)
    try {
      const dateStr = new Date(new Date().getFullYear(), new Date().getMonth(), t.dueDay).toISOString().split('T')[0]
      if (t.type === 'expense') {
        await transactionAPI.addExpense({ amount: t.amount, category: t.category, description: t.description, date: dateStr })
      } else {
        await transactionAPI.addIncome({ amount: t.amount, source: t.category, description: t.description, date: dateStr })
      }
      markGenerated(t.id, currentMonth)
      qc.invalidateQueries({ queryKey: ['expenses'] })
      qc.invalidateQueries({ queryKey: ['income'] })
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] })
      if (!silent) toast.success(`${t.description} added!`)
    } catch {
      if (!silent) toast.error('Failed to generate transaction')
    } finally {
      setGenerating(null)
    }
  }

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto">
      <AnimatePresence>
        {showModal && <RecurringModal data={editData} onClose={() => { setShowModal(false); setEditData(undefined) }} />}
      </AnimatePresence>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg"
              style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)' }}>
              <RefreshCw size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">📱</span>Recurring Transactions</h1>
              <p className="text-white/40 text-sm">Auto-generate monthly income & expenses</p>
            </div>
          </div>
          <button onClick={() => { setEditData(undefined); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white hover:opacity-90"
            style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}>
            <Plus size={16} /> Add Recurring
          </button>
        </div>
      </motion.div>

      {/* Pending alert */}
      {pending.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="glass-card p-4 mb-5 border border-warning/30 flex items-center gap-3">
          <Zap size={18} className="text-warning flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-sm text-warning">{pending.length} transaction{pending.length > 1 ? 's' : ''} pending for this month</p>
            <p className="text-white/40 text-xs">These will be auto-generated</p>
          </div>
        </motion.div>
      )}

      {/* List */}
      {transactions.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="glass-card p-12 flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <RefreshCw size={32} className="text-primary/50" />
          </div>
          <div>
            <p className="font-bold text-lg mb-1">No Recurring Transactions</p>
            <p className="text-white/40 text-sm">Add salary, rent, subscriptions — auto-generated each month</p>
          </div>
          <button onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)' }}>
            <Plus size={15} /> Add First Recurring
          </button>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {transactions.map((t, i) => {
            const color   = CAT_COLORS[t.category] || '#6366F1'
            const isDone  = t.lastGenerated === currentMonth
            const isPending = t.active && !isDone && t.dueDay <= today
            return (
              <motion.div key={t.id} initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                className={`glass-card p-4 flex items-center gap-3 ${!t.active ? 'opacity-50' : ''}`}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: (t.type === 'expense' ? '#EF4444' : '#10B981') + '20' }}>
                  <span className="text-sm font-black" style={{ color: t.type === 'expense' ? '#EF4444' : '#10B981' }}>
                    {t.type === 'expense' ? '📤' : '📥'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-bold text-sm truncate">{t.description}</span>
                    {isDone && <CheckCircle size={13} className="text-success flex-shrink-0" />}
                    {isPending && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-warning/15 text-warning border border-warning/30 font-semibold">Pending</span>}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-white/35">
                    <span className="capitalize px-1.5 py-0.5 rounded-md" style={{ background: color + '15', color }}>{t.category}</span>
                    <span>•</span>
                    <span>Every {t.dueDay}{t.dueDay === 1 ? 'st' : t.dueDay === 2 ? 'nd' : t.dueDay === 3 ? 'rd' : 'th'} of month</span>
                    {isDone && <span className="text-success">• Done this month</span>}
                  </div>
                </div>
                <p className={`font-black text-sm ${t.type === 'expense' ? 'text-danger' : 'text-success'}`}>
                  {t.type === 'expense' ? '-' : '+'}₨{t.amount.toLocaleString()}
                </p>
                <div className="flex items-center gap-1">
                  {isPending && (
                    <button onClick={() => generateOne(t)} disabled={generating === t.id}
                      className="p-1.5 rounded-lg text-white/25 hover:text-warning hover:bg-warning/10 transition-all" title="Generate now">
                      <RefreshCw size={13} className={generating === t.id ? 'animate-spin' : ''} />
                    </button>
                  )}
                  <button onClick={() => toggle(t.id)} className="p-1.5 rounded-lg text-white/25 hover:text-primary transition-all">
                    {t.active ? <ToggleRight size={16} className="text-success" /> : <ToggleLeft size={16} />}
                  </button>
                  <button onClick={() => { setEditData(t); setShowModal(true) }} className="p-1.5 rounded-lg text-white/25 hover:text-primary hover:bg-primary/10 transition-all"><Edit2 size={13} /></button>
                  <button onClick={() => { remove(t.id); toast.success('Deleted') }} className="p-1.5 rounded-lg text-white/25 hover:text-danger hover:bg-danger/10 transition-all"><Trash2 size={13} /></button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {transactions.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
          className="mt-5 glass rounded-2xl p-4 border border-primary/15 flex items-start gap-3">
          <Zap size={14} className="text-primary mt-0.5 flex-shrink-0" />
          <p className="text-xs text-white/40 leading-relaxed">
            Recurring transactions are auto-generated on the due day each month. Visit this page to manually trigger any pending ones, or they will run automatically on next login.
          </p>
        </motion.div>
      )}
    </div>
  )
}
