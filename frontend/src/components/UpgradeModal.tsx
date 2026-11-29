import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Loader, AlertCircle, Copy, ArrowLeft, CheckCircle, Clock, CreditCard, Ban } from 'lucide-react'
import toast from 'react-hot-toast'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

type Method = 'jazzcash' | 'easypaise' | 'bank_transfer'
type Step = 'method' | 'instructions' | 'submitted'

interface PaymentInfo {
  transaction_id: string
  amount: number
  merchant_account?: string
  bank_name?: string
  account_title?: string
  account_number?: string
  iban?: string
  instruction: string
}

interface MethodsResponse {
  online_available: boolean
  methods: string[]
  plans: Record<string, { amount: string; currency: string }>
}

// Manual (offline) methods — verified by an admin, always available.
const MANUAL_LABELS: Record<Method, { icon: string; name: string; sub: string }> = {
  jazzcash:      { icon: '📱', name: 'JazzCash',      sub: 'Send from your JazzCash app' },
  easypaise:     { icon: '📱', name: 'EasyPaisa',     sub: 'Send from your EasyPaisa app' },
  bank_transfer: { icon: '🏦', name: 'Bank Transfer', sub: 'Online banking / branch deposit' },
}

// Online methods the backend provider may offer (card, raast, wallet…).
const ONLINE_LABELS: Record<string, { icon: string; name: string }> = {
  card:  { icon: '💳', name: 'Debit / Credit Card' },
  raast: { icon: '🏦', name: 'Raast (Bank / Internet Banking)' },
  wallet:{ icon: '📱', name: 'Mobile Wallet' },
}

export default function UpgradeModal({ plan, onClose }: { plan: 'pro' | 'team', onClose: () => void }) {
  const token = localStorage.getItem('access_token')
  const [loading, setLoading] = useState(false)
  const [method, setMethod] = useState<Method | ''>('')
  const [onlineMethod, setOnlineMethod] = useState<string | ''>('')
  const [step, setStep] = useState<Step>('method')
  const [payInfo, setPayInfo] = useState<PaymentInfo | null>(null)
  const [proofTid, setProofTid] = useState('')
  const [senderNumber, setSenderNumber] = useState('')

  // Backend-controlled plans/prices. Fallback mirrors the backend until loaded.
  const [methods, setMethods] = useState<MethodsResponse>({
    online_available: false,
    methods: [],
    plans: { pro: { amount: '499.00', currency: 'PKR' }, team: { amount: '999.00', currency: 'PKR' } },
  })

  useEffect(() => {
    if (!token) return
    fetch(`${API_BASE}/auth/payments/methods/`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.plans) setMethods(data)
      })
      .catch(() => { /* keep fallback pricing if the call fails */ })
  }, [token])

  const amount = methods.plans[plan]?.amount ?? '499.00'

  const features = {
    pro: ['Everything in Free', 'Unlimited savings goals', 'AI insights & patterns', '6-month ML forecasting', 'PDF + Excel export', 'Priority support'],
    team: ['Everything in Pro', 'Up to 5 members', 'Shared budgets', 'Team analytics', 'Advanced AI reports', 'Dedicated support'],
  }

  const authHeaders = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  // ── Online checkout through the configured provider ──────────────────
  const startOnline = async (m: string) => {
    if (!token || !m) return
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/auth/payments/create_order/`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ plan, method: m }),
      })
      const data = await res.json()
      if (res.status === 503) {
        // Provider not configured — never simulate a payment.
        toast.error(data?.error || 'Online payment is currently unavailable.')
        return
      }
      if (!res.ok) throw new Error(data?.error || 'Could not start the payment.')
      if (data.redirect_url) {
        // The provider hosts the payment page; redirect the user there.
        window.location.assign(data.redirect_url)
        return
      }
      throw new Error('No payment URL returned by the provider.')
    } catch (e: any) {
      toast.error(e.message || 'Could not start the payment.')
    } finally {
      setLoading(false)
    }
  }

  // ── Manual (offline) flow — unchanged ────────────────────────────────
  const initiate = async () => {
    if (!token || !method) return
    setLoading(true)
    try {
      const endpoint = method === 'bank_transfer' ? 'initiate_bank_transfer'
        : method === 'jazzcash' ? 'initiate_jazzcash' : 'initiate_easypaise'
      const res = await fetch(`${API_BASE}/auth/payments/${endpoint}/`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ plan }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setPayInfo(data)
      setStep('instructions')
    } catch {
      toast.error('Could not start the payment. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const submitProof = async () => {
    if (!token || !payInfo) return
    if (proofTid.trim().length < 4) {
      toast.error('Enter the full Transaction ID (TID) from your payment app')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/auth/payments/submit_proof/`, {
        method: 'POST', headers: authHeaders,
        body: JSON.stringify({
          transaction_id: payInfo.transaction_id,
          proof_tid: proofTid.trim(),
          sender_number: senderNumber.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setStep('submitted')
    } catch (e: any) {
      toast.error(e.message || 'Failed to submit proof')
    } finally {
      setLoading(false)
    }
  }

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied!`)
  }

  const CopyRow = ({ label, value }: { label: string; value: string }) => (
    <div className="flex items-center justify-between gap-2 glass rounded-lg px-3 py-2.5 border border-white/8">
      <div className="min-w-0">
        <p className="text-[10px] text-white/40">{label}</p>
        <p className="text-sm font-bold text-white truncate">{value}</p>
      </div>
      <button onClick={() => copy(value, label)}
        className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all flex-shrink-0">
        <Copy size={13} />
      </button>
    </div>
  )

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50"
      style={{ backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, y: 16 }} animate={{ scale: 1, y: 0 }}
        onClick={e => e.stopPropagation()}
        className="bg-slate-900 rounded-2xl p-7 max-w-md w-full border border-white/10 max-h-[92vh] overflow-y-auto"
      >
        <AnimatePresence mode="wait">

          {/* ── STEP 1: plan + payment methods ── */}
          {step === 'method' && (
            <motion.div key="m" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
              <h2 className="text-2xl font-black text-white mb-1">Upgrade to {plan.toUpperCase()}</h2>
              <p className="text-white/50 mb-5">₨{amount}/month billed monthly</p>

              <div className="space-y-2 mb-6">
                {features[plan].map((feature, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-white/70">
                    <Check size={14} className="text-green-500 flex-shrink-0" /> {feature}
                  </div>
                ))}
              </div>

              {/* Online methods from the configured provider */}
              {methods.online_available && methods.methods.length > 0 && (
                <>
                  <label className="text-xs font-bold text-white/50 uppercase tracking-wider block mb-2">Pay Online</label>
                  <div className="space-y-2 mb-3">
                    {methods.methods.map((m) => (
                      <button key={m}
                        onClick={() => setOnlineMethod(m)}
                        disabled={loading}
                        className={`w-full p-3 rounded-lg border transition-all text-left flex items-center gap-3 disabled:opacity-60 ${
                          onlineMethod === m
                            ? 'border-primary bg-primary/10 text-white'
                            : 'border-white/10 text-white/70 hover:border-white/30'
                        }`}
                      >
                        <span className="text-lg">{ONLINE_LABELS[m]?.icon ?? '💳'}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{ONLINE_LABELS[m]?.name ?? m}</span>
                          <span className="block text-[11px] text-white/35">Secure online payment</span>
                        </span>
                        {onlineMethod === m && <CheckCircle size={16} className="text-primary ml-auto flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                  {onlineMethod && (
                    <button
                      onClick={() => startOnline(onlineMethod)}
                      disabled={loading}
                      className="w-full px-4 py-3 rounded-lg bg-gradient-to-r from-primary to-secondary text-white font-bold hover:shadow-lg shadow-primary/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mb-5"
                    >
                      {loading ? <><Loader size={14} className="animate-spin" /> Starting...</> : <><CreditCard size={14} /> Continue to Payment</>}
                    </button>
                  )}
                  <div className="flex items-center gap-3 my-4">
                    <div className="flex-1 h-px bg-white/10" />
                    <span className="text-[10px] uppercase tracking-wider text-white/30">or pay manually</span>
                    <div className="flex-1 h-px bg-white/10" />
                  </div>
                </>
              )}

              {/* Unavailable notice when no online provider is configured */}
              {!methods.online_available && (
                <div className="flex gap-2 bg-warning/10 border border-warning/25 rounded-lg p-3 mb-4">
                  <Ban size={14} className="text-warning flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-warning/85 leading-relaxed">
                    Online payment is currently unavailable. You can still upgrade by bank transfer / wallet below — your plan
                    activates once we verify your payment.
                  </p>
                </div>
              )}

              <label className="text-xs font-bold text-white/50 uppercase tracking-wider block mb-2">Select Manual Method</label>
              <div className="space-y-2 mb-6">
                {(Object.keys(MANUAL_LABELS) as Method[]).map(m => (
                  <button key={m}
                    onClick={() => setMethod(m)}
                    className={`w-full p-3 rounded-lg border transition-all text-left flex items-center gap-3 ${
                      method === m
                        ? 'border-primary bg-primary/10 text-white'
                        : 'border-white/10 text-white/70 hover:border-white/30'
                    }`}
                  >
                    <span className="text-lg">{MANUAL_LABELS[m].icon}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{MANUAL_LABELS[m].name}</span>
                      <span className="block text-[11px] text-white/35">{MANUAL_LABELS[m].sub}</span>
                    </span>
                    {method === m && <CheckCircle size={16} className="text-primary ml-auto flex-shrink-0" />}
                  </button>
                ))}
              </div>

              <div className="flex gap-3">
                <button onClick={onClose}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-white/10 text-white hover:bg-white/5 transition-all">
                  Cancel
                </button>
                <button
                  onClick={initiate}
                  disabled={!method || loading}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-gradient-to-r from-primary to-secondary text-white font-bold hover:shadow-lg shadow-primary/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? <><Loader size={14} className="animate-spin" /> Starting...</> : 'Continue'}
                </button>
              </div>
            </motion.div>
          )}

          {/* ── STEP 2: pay + submit TID (manual) ── */}
          {step === 'instructions' && payInfo && (
            <motion.div key="i" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
              <button onClick={() => { setStep('method'); setPayInfo(null) }}
                className="flex items-center gap-1 text-xs text-white/40 hover:text-white mb-3 transition-colors">
                <ArrowLeft size={12} /> Change method
              </button>
              <h2 className="text-xl font-black text-white mb-1">
                Pay ₨{payInfo.amount} via {MANUAL_LABELS[method as Method].name}
              </h2>
              <p className="text-white/45 text-xs mb-4">Step 1 — send the amount. Step 2 — enter your transaction ID below.</p>

              <div className="space-y-2 mb-4">
                {method === 'bank_transfer' ? (
                  <>
                    {payInfo.bank_name && <CopyRow label="Bank" value={payInfo.bank_name} />}
                    {payInfo.account_title && <CopyRow label="Account Title" value={payInfo.account_title} />}
                    {payInfo.account_number && <CopyRow label="Account Number / IBAN" value={payInfo.account_number} />}
                  </>
                ) : (
                  payInfo.merchant_account && <CopyRow label={`${MANUAL_LABELS[method as Method].name} Number`} value={payInfo.merchant_account} />
                )}
                <CopyRow label="Amount" value={`Rs ${payInfo.amount}`} />
                <CopyRow label="Reference (add in payment note)" value={payInfo.transaction_id.slice(0, 18)} />
              </div>

              <div className="bg-warning/10 border border-warning/25 rounded-lg p-3 mb-4 flex gap-2">
                <AlertCircle size={14} className="text-warning flex-shrink-0 mt-0.5" />
                <p className="text-[11px] text-warning/85 leading-relaxed">
                  After sending the payment, enter the <b>Transaction ID (TID)</b> from your app below — your plan activates once we verify it.
                </p>
              </div>

              <label className="text-[11px] font-bold text-white/50 uppercase tracking-wider block mb-1.5">
                Transaction ID (TID) from your app
              </label>
              <input
                value={proofTid}
                onChange={e => setProofTid(e.target.value)}
                placeholder="e.g. 023456789012"
                className="w-full bg-white/5 border border-white/10 focus:border-primary/60 rounded-lg px-3 py-2.5 text-sm text-white outline-none mb-3 placeholder:text-white/20"
              />
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-wider block mb-1.5">
                Your {method === 'bank_transfer' ? 'account title' : 'mobile number'} (optional)
              </label>
              <input
                value={senderNumber}
                onChange={e => setSenderNumber(e.target.value)}
                placeholder={method === 'bank_transfer' ? 'Account title you sent from' : '03XXXXXXXXX'}
                className="w-full bg-white/5 border border-white/10 focus:border-primary/60 rounded-lg px-3 py-2.5 text-sm text-white outline-none mb-5 placeholder:text-white/20"
              />

              <button
                onClick={submitProof}
                disabled={loading || proofTid.trim().length < 4}
                className="w-full px-4 py-3 rounded-lg bg-gradient-to-r from-primary to-secondary text-white font-bold hover:shadow-lg shadow-primary/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? <><Loader size={14} className="animate-spin" /> Submitting...</> : 'I Have Paid — Submit for Verification'}
              </button>
            </motion.div>
          )}

          {/* ── STEP 3: submitted ── */}
          {step === 'submitted' && (
            <motion.div key="s" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-success/15 border border-success/30 flex items-center justify-center mb-4">
                <Clock size={26} className="text-success" />
              </div>
              <h2 className="text-xl font-black text-white mb-2">Verification Pending</h2>
              <p className="text-white/50 text-sm leading-relaxed mb-6">
                We have received your payment. Once it is verified (usually within a few hours)
                your <b className="text-white">{plan.toUpperCase()}</b> plan will activate automatically.
              </p>
              <button onClick={onClose}
                className="px-8 py-2.5 rounded-lg bg-gradient-to-r from-primary to-secondary text-white font-bold transition-all">
                Done
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {step !== 'submitted' && (
          <p className="text-xs text-white/25 text-center mt-4">
            Subscription renews monthly. Cancel anytime from your profile.
          </p>
        )}
      </motion.div>
    </motion.div>
  )
}
