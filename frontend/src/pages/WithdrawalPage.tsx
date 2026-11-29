import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Wallet, ArrowDownCircle, ArrowUpCircle, Clock, CheckCircle,
  AlertCircle, CreditCard, Phone, Send, Info, Banknote,
  TrendingUp, TrendingDown, Shield, Loader2,
} from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { useAuthStore } from '../store/authStore'
import { authAPI } from '../services/api'

interface WalletBalance {
  total_earned: string
  total_withdrawn: string
  available_balance: string
  currency: string
}

interface WithdrawalItem {
  id: string
  amount: string
  method: string
  method_display: string
  account_number: string
  account_name: string
  status: string
  status_display: string
  admin_note: string
  created_at: string
  processed_at: string | null
}

const STATUS_MAP: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  pending:  { label: 'Pending',   color: '#F59E0B', bg: 'rgba(245,158,11,0.12)', icon: Clock },
  approved: { label: 'Approved',  color: '#3B82F6', bg: 'rgba(59,130,246,0.12)', icon: CheckCircle },
  paid:     { label: 'Paid',      color: '#10B981', bg: 'rgba(16,185,129,0.12)', icon: CheckCircle },
  rejected: { label: 'Rejected',  color: '#EF4444', bg: 'rgba(239,68,68,0.12)', icon: AlertCircle },
}

export default function WithdrawalPage() {
  useSeo('Withdraw Earnings — JazzCash & EasyPaisa', 'Withdraw your referral earnings directly to JazzCash or EasyPaisa.', '/withdrawals')

  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuthStore()

  const [balance, setBalance] = useState<WalletBalance | null>(null)
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)

  // Form state
  const [method, setMethod] = useState<'jazzcash' | 'easypaisa'>('jazzcash')
  const [accountNumber, setAccountNumber] = useState('')
  const [accountName, setAccountName] = useState('')
  const [amount, setAmount] = useState('')

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    loadData()
  }, [isAuthenticated])

  const loadData = async () => {
    try {
      setLoading(true)
      const [balanceRes, withdrawalsRes] = await Promise.all([
        authAPI.walletBalance(),
        authAPI.getWithdrawals(),
      ])
      setBalance(balanceRes.data)
      setWithdrawals(withdrawalsRes.data)
    } catch (err) {
      console.error('Failed to load wallet data:', err)
      toast.error('Failed to load wallet data')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validate account number
    const cleanNum = accountNumber.replace(/[\s\-]/g, '')
    if (!cleanNum.startsWith('03') || cleanNum.length !== 11 || !/^\d+$/.test(cleanNum)) {
      toast.error('Account number must be 03XXXXXXXXX (11 digits)')
      return
    }

    const amt = parseFloat(amount)
    if (isNaN(amt) || amt < 100) {
      toast.error('Minimum withdrawal is ₨100')
      return
    }
    if (amt > 50000) {
      toast.error('Maximum withdrawal is ₨50,000')
      return
    }

    const available = parseFloat(balance?.available_balance || '0')
    if (amt > available) {
      toast.error(`Insufficient balance. Available: ₨${available.toLocaleString()}`)
      return
    }

    try {
      setSubmitting(true)
      await authAPI.createWithdrawal({
        amount: amt,
        method,
        account_number: cleanNum,
        account_name: accountName,
      })

      toast.success('Withdrawal request submitted!', { icon: '✅' })
      setShowForm(false)
      setAccountNumber('')
      setAccountName('')
      setAmount('')
      loadData() // Refresh data
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to create withdrawal request'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const available = parseFloat(balance?.available_balance || '0')
  const hasPending = withdrawals.some(w => w.status === 'pending')

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#10B981]/20 border-t-[#10B981] rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/40 text-sm">Loading wallet...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* ── Balance Card ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl p-8"
        style={{
          background: 'linear-gradient(135deg, #0d1f15 0%, #0a1628 50%, #1a0d2e 100%)',
          border: '1px solid rgba(16,185,129,0.2)',
        }}
      >
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-[#10B981]/15 rounded-full blur-[60px]" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-[#8B5CF6]/10 rounded-full blur-[50px]" />

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1">
            <Wallet size={18} className="text-[#10B981]" />
            <span className="text-white/50 text-sm">Available Balance</span>
          </div>
          <p className="text-4xl font-black text-white mb-4">
            ₨{available.toLocaleString()}
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5 rounded-xl p-3 border border-white/5">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp size={12} className="text-[#10B981]" />
                <span className="text-white/35 text-xs">Total Earned</span>
              </div>
              <p className="text-lg font-bold text-[#10B981]">
                ₨{Number(balance?.total_earned || 0).toLocaleString()}
              </p>
            </div>
            <div className="bg-white/5 rounded-xl p-3 border border-white/5">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingDown size={12} className="text-[#8B5CF6]" />
                <span className="text-white/35 text-xs">Withdrawn</span>
              </div>
              <p className="text-lg font-bold text-[#8B5CF6]">
                ₨{Number(balance?.total_withdrawn || 0).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Withdraw Button */}
          <button
            onClick={() => setShowForm(true)}
            disabled={available < 100 || hasPending}
            className="mt-5 w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: available >= 100 && !hasPending ? '#10B981' : 'rgba(255,255,255,0.05)',
              color: available >= 100 && !hasPending ? '#000' : 'rgba(255,255,255,0.3)',
            }}
          >
            <ArrowDownCircle size={16} />
            {hasPending ? 'Pending Withdrawal in Progress' : available < 100 ? 'Minimum ₨100 Required' : 'Withdraw Now'}
          </button>
        </div>
      </motion.div>

      {/* ── Withdrawal Form ── */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <form onSubmit={handleSubmit} className="glass rounded-2xl p-6 border border-white/5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">Withdraw to</h2>
                <button type="button" onClick={() => setShowForm(false)}
                  className="text-white/30 hover:text-white/60 text-xs">
                  Cancel
                </button>
              </div>

              {/* Method Selection */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'jazzcash' as const, name: 'JazzCash', color: '#DC2626', bg: 'rgba(220,38,38,0.08)' },
                  { id: 'easypaisa' as const, name: 'EasyPaisa', color: '#16A34A', bg: 'rgba(22,163,74,0.08)' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className="flex items-center gap-3 p-4 rounded-xl border transition-all"
                    style={{
                      background: method === m.id ? m.bg : 'rgba(255,255,255,0.02)',
                      borderColor: method === m.id ? `${m.color}40` : 'rgba(255,255,255,0.06)',
                    }}
                  >
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ background: `${m.color}20` }}>
                      <Phone size={18} style={{ color: m.color }} />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-bold text-white">{m.name}</p>
                      <p className="text-white/30 text-xs">Instant transfer</p>
                    </div>
                    {method === m.id && (
                      <CheckCircle size={16} className="ml-auto" style={{ color: m.color }} />
                    )}
                  </button>
                ))}
              </div>

              {/* Account Number */}
              <div>
                <label className="label">
                  {method === 'jazzcash' ? 'JazzCash' : 'EasyPaisa'} Account Number
                </label>
                <input
                  type="tel"
                  className="input"
                  placeholder="03XXXXXXXXX"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  maxLength={11}
                  required
                />
                <p className="text-white/25 text-xs mt-1.5">Enter your 11-digit mobile number</p>
              </div>

              {/* Account Name */}
              <div>
                <label className="label">Account Holder Name</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Muhammad Ali"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                />
              </div>

              {/* Amount */}
              <div>
                <label className="label">Amount (PKR)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 font-bold">₨</span>
                  <input
                    type="number"
                    className="input pl-8"
                    placeholder="100"
                    min={100}
                    max={Math.min(50000, available)}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="flex justify-between mt-1.5">
                  <p className="text-white/25 text-xs">Min ₨100 · Max ₨50,000</p>
                  <button type="button"
                    onClick={() => setAmount(String(Math.floor(available)))}
                    className="text-[#10B981] text-xs font-medium hover:underline">
                    Max: ₨{available.toLocaleString()}
                  </button>
                </div>
              </div>

              {/* Info Box */}
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#3B82F6]/5 border border-[#3B82F6]/10">
                <Info size={14} className="text-[#3B82F6] mt-0.5 flex-shrink-0" />
                <p className="text-white/40 text-xs leading-relaxed">
                  Withdrawal requests are reviewed within 24-48 hours. Once approved, the amount
                  will be transferred to your {method === 'jazzcash' ? 'JazzCash' : 'EasyPaisa'} account.
                </p>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={submitting || hasPending}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-[#10B981] text-black hover:bg-[#10B981]/90 transition-all disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    Submit Withdrawal Request
                  </>
                )}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Withdrawal History ── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="glass rounded-2xl border border-white/5 overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/5">
          <h2 className="text-lg font-bold text-white">Withdrawal History</h2>
        </div>

        {withdrawals.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Banknote size={28} className="text-white/20" />
            </div>
            <p className="text-white/40 text-sm mb-2">No withdrawals yet</p>
            <p className="text-white/25 text-xs">Refer friends to start earning!</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {withdrawals.map((w, i) => {
              const st = STATUS_MAP[w.status] || STATUS_MAP.pending
              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className="px-6 py-4 flex items-center gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: st.bg }}>
                    <st.icon size={16} style={{ color: st.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white text-sm font-bold">₨{Number(w.amount).toLocaleString()}</span>
                      <span className="text-white/20 text-xs">→</span>
                      <span className="text-white/50 text-xs">{w.method_display}</span>
                    </div>
                    <p className="text-white/30 text-xs mt-0.5">
                      {w.account_number} · {new Date(w.created_at).toLocaleDateString('en-PK', {
                        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </p>
                    {w.admin_note && (
                      <p className="text-[#EF4444] text-xs mt-1">Note: {w.admin_note}</p>
                    )}
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg flex-shrink-0"
                    style={{ background: st.bg, color: st.color }}>
                    {st.label}
                  </span>
                </motion.div>
              )
            })}
          </div>
        )}
      </motion.div>

      {/* ── Info ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="glass rounded-2xl p-6 border border-white/5"
      >
        <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Shield size={14} className="text-[#10B981]" />
          Withdrawal Policy
        </h2>
        <ul className="space-y-2 text-white/35 text-xs leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Minimum withdrawal: ₨100 · Maximum: ₨50,000 per request.
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Only one pending withdrawal allowed at a time.
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Withdrawals are processed within 24-48 hours during business days.
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Supported methods: JazzCash and EasyPaisa (Pakistani mobile wallets only).
          </li>
        </ul>
      </motion.div>

    </div>
  )
}
