import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Banknote, ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, AlertTriangle, Trash2, X, Phone } from 'lucide-react'
import useSeo from '../../hooks/useSeo'
import { debtAPI } from '../../services/api'
import toast from 'react-hot-toast'

interface Debt {
  id: string
  person_name: string
  person_phone: string
  direction: 'lent' | 'borrowed'
  amount: number
  amount_paid: number
  remaining: number
  progress_percent: number
  reason: string
  date_given: string
  due_date: string | null
  status: 'pending' | 'partial' | 'settled'
  notes: string
  payments: { id: string; amount: number; date: string; note: string }[]
}

interface DebtSummary {
  total_lent: number
  lent_received: number
  lent_pending: number
  total_borrowed: number
  borrowed_paid: number
  borrowed_pending: number
  overdue_count: number
  active_debts: number
  settled_debts: number
}

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  pending:  { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20' },
  partial:  { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/20' },
  settled:  { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/20' },
}

export default function DebtTrackerPage() {
  useSeo('Debt Tracker — AI Finance', 'Track money lent and borrowed. Never forget who owes you.', '/dashboard/debts', true)

  const [debts, setDebts] = useState<Debt[]>([])
  const [summary, setSummary] = useState<DebtSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showPayment, setShowPayment] = useState<string | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [filter, setFilter] = useState<'all' | 'lent' | 'borrowed'>('all')
  const [form, setForm] = useState({
    person_name: '', person_phone: '', direction: 'lent' as 'lent' | 'borrowed',
    amount: '', reason: '', date_given: new Date().toISOString().split('T')[0],
    due_date: '', notes: '',
  })

  const fetchData = async () => {
    setLoading(true)
    try {
      const params = filter !== 'all' ? { direction: filter } : {}
      const [debtsResp, summaryResp] = await Promise.all([
        debtAPI.list(params),
        debtAPI.summary(),
      ])
      setDebts(debtsResp.data.results || debtsResp.data)
      setSummary(summaryResp.data)
    } catch {
      toast.error('Failed to load debts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [filter])

  const handleCreate = async () => {
    if (!form.person_name.trim() || !form.amount) {
      toast.error('Name and amount required')
      return
    }
    try {
      await debtAPI.create({
        ...form,
        amount: parseFloat(form.amount),
        due_date: form.due_date || null,
      })
      toast.success('Debt added!')
      setShowForm(false)
      setForm({ person_name: '', person_phone: '', direction: 'lent', amount: '', reason: '', date_given: new Date().toISOString().split('T')[0], due_date: '', notes: '' })
      fetchData()
    } catch {
      toast.error('Failed to add debt')
    }
  }

  const handlePayment = async (debtId: string) => {
    if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
      toast.error('Enter valid amount')
      return
    }
    try {
      await debtAPI.payment(debtId, {
        amount: parseFloat(paymentAmount),
        date: new Date().toISOString().split('T')[0],
        note: 'Payment',
      })
      toast.success('Payment recorded!')
      setShowPayment(null)
      setPaymentAmount('')
      fetchData()
    } catch {
      toast.error('Failed to record payment')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this debt?')) return
    try {
      await debtAPI.delete(id)
      toast.success('Deleted')
      fetchData()
    } catch {
      toast.error('Failed to delete')
    }
  }

  const openWhatsApp = (phone: string, name: string, amount: number) => {
    const msg = encodeURIComponent(`Hello ${name}! Friendly reminder: Rs.${amount.toLocaleString()} is still pending. Please return when you can. Thank you!`)
    window.open(`https://wa.me/${phone.replace(/\D/g, '')}?text=${msg}`, '_blank')
  }

  return (
    <div className="min-h-screen p-4 md:p-6 space-y-6" style={{ background: 'var(--bg-app)' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <span className="text-3xl">🤝</span> Debt Tracker
          </h1>
          <p className="text-white/40 text-sm mt-1">Track money lent & borrowed</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold text-sm hover:shadow-lg hover:shadow-green-500/20 transition-all"
        >
          <Plus size={16} /> Add Debt
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-white/8 p-4" style={{ background: 'var(--bg-card)' }}>
            <div className="flex items-center gap-2 mb-2">
              <ArrowUpRight size={14} className="text-green-400" />
              <span className="text-xs text-white/40">Lent (Pending)</span>
            </div>
            <div className="text-xl font-bold text-green-400">Rs.{summary.lent_pending.toLocaleString()}</div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="rounded-2xl border border-white/8 p-4" style={{ background: 'var(--bg-card)' }}>
            <div className="flex items-center gap-2 mb-2">
              <ArrowDownRight size={14} className="text-amber-400" />
              <span className="text-xs text-white/40">Borrowed (Pending)</span>
            </div>
            <div className="text-xl font-bold text-amber-400">Rs.{summary.borrowed_pending.toLocaleString()}</div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="rounded-2xl border border-white/8 p-4" style={{ background: 'var(--bg-card)' }}>
            <div className="flex items-center gap-2 mb-2">
              <Clock size={14} className="text-blue-400" />
              <span className="text-xs text-white/40">Active Debts</span>
            </div>
            <div className="text-xl font-bold text-blue-400">{summary.active_debts}</div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="rounded-2xl border border-white/8 p-4" style={{ background: 'var(--bg-card)' }}>
            <div className="flex items-center gap-2 mb-2">
              {summary.overdue_count > 0 ? <AlertTriangle size={14} className="text-red-400" /> : <CheckCircle2 size={14} className="text-green-400" />}
              <span className="text-xs text-white/40">Overdue</span>
            </div>
            <div className={`text-xl font-bold ${summary.overdue_count > 0 ? 'text-red-400' : 'text-green-400'}`}>{summary.overdue_count}</div>
          </motion.div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {(['all', 'lent', 'borrowed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filter === f
                ? 'bg-primary text-white'
                : 'bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
            }`}
          >
            {f === 'all' ? 'All' : f === 'lent' ? 'I Lent' : 'I Borrowed'}
          </button>
        ))}
      </div>

      {/* Debt List */}
      {loading ? (
        <div className="flex justify-center py-12"><div className="spinner" /></div>
      ) : debts.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16 rounded-2xl border border-white/8" style={{ background: 'var(--bg-card)' }}>
          <Banknote size={48} className="mx-auto mb-4 text-white/15" />
          <p className="text-white/30 text-lg font-medium">No debts recorded</p>
          <p className="text-white/20 text-sm mt-1">Tap "Add Debt" to start tracking</p>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {debts.map((debt, i) => {
            const sc = STATUS_COLORS[debt.status]
            const isLent = debt.direction === 'lent'
            return (
              <motion.div
                key={debt.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="rounded-2xl border border-white/8 p-5 space-y-3 hover:border-white/12 transition-all"
                style={{ background: 'var(--bg-card)' }}
              >
                {/* Top Row */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${isLent ? 'bg-green-500/15' : 'bg-amber-500/15'}`}>
                      {isLent ? '🔑' : '📥'}
                    </div>
                    <div>
                      <div className="font-bold text-white">{debt.person_name}</div>
                      <div className="text-xs text-white/35">{debt.reason || (isLent ? 'I Lent' : 'I Borrowed')} &bull; {new Date(debt.date_given).toLocaleDateString('en-PK', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${sc.bg} ${sc.text} ${sc.border}`}>
                      {debt.status === 'pending' ? 'Pending' : debt.status === 'partial' ? 'Partial' : 'Settled'}
                    </span>
                    <button onClick={() => handleDelete(debt.id)} className="text-white/20 hover:text-red-400 transition-colors p-1">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Amount */}
                <div className="flex items-end justify-between">
                  <div>
                    <div className={`text-2xl font-black ${isLent ? 'text-green-400' : 'text-amber-400'}`}>
                      Rs.{Number(debt.amount).toLocaleString()}
                    </div>
                    {debt.amount_paid > 0 && (
                      <div className="text-xs text-white/40 mt-0.5">
                        Rs.{Number(debt.amount_paid).toLocaleString()} paid &bull; Rs.{Number(debt.remaining).toLocaleString()} remaining
                      </div>
                    )}
                  </div>
                  {debt.due_date && debt.status !== 'settled' && (
                    <div className="text-right">
                      <div className="text-[10px] text-white/30">Due</div>
                      <div className={`text-xs font-semibold ${new Date(debt.due_date) < new Date() ? 'text-red-400' : 'text-white/60'}`}>
                        {new Date(debt.due_date).toLocaleDateString('en-PK', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Progress Bar */}
                {debt.status !== 'settled' && debt.amount_paid > 0 && (
                  <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(debt.progress_percent, 100)}%`,
                        background: isLent ? 'linear-gradient(90deg, #10B981, #34D399)' : 'linear-gradient(90deg, #F59E0B, #FBBF24)',
                      }}
                    />
                  </div>
                )}

                {/* Actions */}
                {debt.status !== 'settled' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => setShowPayment(debt.id)}
                      className="flex-1 py-2 rounded-xl bg-white/5 border border-white/8 text-xs font-semibold text-white/60 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-1.5"
                    >
                      <Plus size={12} /> Record Payment
                    </button>
                    {debt.person_phone && (
                      <button
                        onClick={() => openWhatsApp(debt.person_phone, debt.person_name, Number(debt.remaining))}
                        className="flex-1 py-2 rounded-xl bg-[#25D366]/10 border border-[#25D366]/20 text-xs font-semibold text-[#25D366]/80 hover:text-[#25D366] hover:bg-[#25D366]/15 transition-all flex items-center justify-center gap-1.5"
                      >
                        <Phone size={12} /> WhatsApp Reminder
                      </button>
                    )}
                  </div>
                )}

                {/* Payment History */}
                {debt.payments.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {debt.payments.map(p => (
                      <div key={p.id} className="flex items-center justify-between text-xs text-white/30 bg-white/3 rounded-lg px-3 py-1.5">
                        <span>Rs.{Number(p.amount).toLocaleString()} &mdash; {p.note || 'Payment'}</span>
                        <span>{new Date(p.date).toLocaleDateString('en-PK', { month: 'short', day: 'numeric' })}</span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Add Debt Modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-6 space-y-4 border border-white/10" style={{ background: '#0f1a2e' }}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">New Debt</h2>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white"><X size={20} /></button>
              </div>

              {/* Direction Toggle */}
              <div className="flex gap-2">
                <button onClick={() => setForm(f => ({ ...f, direction: 'lent' }))} className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${form.direction === 'lent' ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-white/5 text-white/40 border border-white/8'}`}>
                  I Lent
                </button>
                <button onClick={() => setForm(f => ({ ...f, direction: 'borrowed' }))} className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${form.direction === 'borrowed' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-white/5 text-white/40 border border-white/8'}`}>
                  I Borrowed
                </button>
              </div>

              <input type="text" placeholder="Person name" value={form.person_name} onChange={e => setForm(f => ({ ...f, person_name: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-primary/50" />
              <input type="tel" placeholder="Phone (optional, for WhatsApp)" value={form.person_phone} onChange={e => setForm(f => ({ ...f, person_phone: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-primary/50" />
              <input type="number" placeholder="Amount (Rs.)" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-primary/50" />
              <input type="text" placeholder="Reason (optional)" value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-primary/50" />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-white/30 mb-1 block">Date Given</label>
                  <input type="date" value={form.date_given} onChange={e => setForm(f => ({ ...f, date_given: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="text-[10px] text-white/30 mb-1 block">Due Date (optional)</label>
                  <input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-primary/50" />
                </div>
              </div>

              <button onClick={handleCreate} className="w-full py-3 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold text-sm hover:shadow-lg hover:shadow-green-500/20 transition-all">
                Add Debt
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPayment && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="w-full max-w-sm rounded-2xl p-6 space-y-4 border border-white/10" style={{ background: '#0f1a2e' }}>
              <h2 className="text-lg font-bold text-white">Record Payment</h2>
              <input type="number" placeholder="Amount (Rs.)" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-primary/50" />
              <div className="flex gap-2">
                <button onClick={() => { setShowPayment(null); setPaymentAmount('') }} className="flex-1 py-2.5 rounded-xl bg-white/5 text-white/60 text-sm font-semibold border border-white/10">Cancel</button>
                <button onClick={() => handlePayment(showPayment)} className="flex-1 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold">Save</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
