import { useState, useCallback, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Wallet, Shield, Loader2, Clock, Upload, Info, X, Smartphone, MessageSquare, FileText, Check, Lock, Phone, ArrowRight, RefreshCw, Trash2, Eye, Zap, Link as LinkIcon, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import { transactionAPI, whatsappAPI, authAPI } from '../../services/api'
import { parseSms, ParsedSmsTransaction } from '../../utils/smsParser'
import useSeo from '../../hooks/useSeo'
import { useAuthStore } from '../../store/authStore'

// Transaction categories
const CAT_COLORS = ['#EF4444', '#F97316', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#F472B6']
const CAT_EMOJIS = ['🍔', '🚗', '💡', '💧', '📚', '🎮', '⚕️', '🎨']

const CATEGORIES: Record<string, [string, string, string, string]> = {
  food: ['food', 'Food & Dining', CAT_COLORS[0], CAT_EMOJIS[0]],
  transport: ['transport', 'Transport', CAT_COLORS[1], CAT_EMOJIS[1]],
  bills: ['bills', 'Bills & Utilities', CAT_COLORS[2], CAT_EMOJIS[2]],
  shopping: ['shopping', 'Shopping', CAT_COLORS[3], CAT_EMOJIS[3]],
  health: ['health', 'Health', CAT_COLORS[4], CAT_EMOJIS[4]],
  education: ['education', 'Education', CAT_COLORS[5], CAT_EMOJIS[5]],
  entertainment: ['entertainment', 'Entertainment', CAT_COLORS[6], CAT_EMOJIS[6]],
  other: ['other', 'Other', CAT_COLORS[7], CAT_EMOJIS[7]],
}

interface StoredTransaction {
  id: string
  amount: number
  sender: string
  date: string
  type: 'income' | 'expense'
  category: string
  description: string
  source: 'sms' | 'whatsapp' | 'statement'
  encrypted: boolean
}

export default function WalletConnectPage() {
  useSeo('Wallet Connect — SMS/WhatsApp Parser | AI Finance Tracker', 'Parse Easypaisa and JazzCash SMS messages to extract transactions automatically. Free wallet connect for Pakistan.', '/dashboard/wallet-connect', true, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Wallet Connect', url: '/dashboard/wallet-connect' },
    ],
  })

  const qc = useQueryClient()
  const { user, updateUser } = useAuthStore()

  // Step: 'connect' = phone number entry, 'tracking' = auto-tracking dashboard
  const [step, setStep] = useState<'connect' | 'tracking'>('connect')
  const [phoneInput, setPhoneInput] = useState(user?.phone || '')
  const [isSavingPhone, setIsSavingPhone] = useState(false)
  const [showManualSms, setShowManualSms] = useState(false)
  const [smsText, setSmsText] = useState('')
  const [parsedSms, setParsedSms] = useState<ParsedSmsTransaction | null>(null)
  const [isChangingPhone, setIsChangingPhone] = useState(false)
  const [sendingTest, setSendingTest] = useState(false)
  const [smsRelayStatus, setSmsRelayStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle')

  // Push notification state
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushStatus, setPushStatus] = useState<'idle' | 'loading' | 'enabled' | 'error'>('idle')
  const [pushSupported, setPushSupported] = useState(true)

  // Sample SMS templates for testing
  const sampleSms = [
    'Easypaisa: Rs.2,500 debited from your account on 06-Sep-2026. Balance: Rs.8,500. Txn ID: 789456',
    'HBL: Dear Customer, PKR 1,800.00 spent at McDonald\'s on 06-Sep-2026. Balance: PKR 45,000.00',
    'JazzCash: Rs.5,000 received from Ahmed. Balance: Rs.12,000',
    'Meezan Bank: Rs.3,200 transferred to Ali on 05-Sep-2026. Balance: Rs.28,500',
    'UBL: PKR 950 debited for Jazz package. Balance: PKR 15,000',
  ]

  // Load stored transactions from localStorage
  const [transactions, setTransactions] = useState<StoredTransaction[]>([])
  const [last3, setLast3] = useState<StoredTransaction[]>([])
  const [balance, setBalance] = useState(0)

  // Fetch WhatsApp messages from backend
  const { data: whatsappMessages, isLoading: loadingMessages, refetch: refetchMessages } = useQuery({
    queryKey: ['whatsapp-messages'],
    queryFn: async () => {
      const res = await whatsappAPI.messages({ page_size: 20 })
      return res.data
    },
    enabled: step === 'tracking',
    refetchInterval: 30000, // Poll every 30s for new messages
  })

  // Fetch WhatsApp transactions from backend
  const { data: whatsappTransactions, isLoading: loadingTransactions } = useQuery({
    queryKey: ['whatsapp-transactions'],
    queryFn: async () => {
      const res = await whatsappAPI.transactions({ page_size: 20 })
      return res.data
    },
    enabled: step === 'tracking',
    refetchInterval: 30000,
  })

  // Load stored transactions from localStorage
  const loadTransactions = useCallback(() => {
    const stored = localStorage.getItem('wallet_transactions')
    if (stored) {
      const parsed = JSON.parse(stored)
      setTransactions(parsed)
      const sorted = [...parsed].sort((a: StoredTransaction, b: StoredTransaction) => new Date(b.date).getTime() - new Date(a.date).getTime())
      setLast3(sorted.slice(0, 3))
      const income = sorted.filter((t: StoredTransaction) => t.type === 'income').reduce((s: number, t: StoredTransaction) => s + t.amount, 0)
      const expense = sorted.filter((t: StoredTransaction) => t.type === 'expense').reduce((s: number, t: StoredTransaction) => s + t.amount, 0)
      setBalance(income - expense)
    }
  }, [])

  useEffect(() => {
    loadTransactions()
  }, [loadTransactions])

  // If user already has phone number, skip to tracking (but not when changing phone)
  useEffect(() => {
    if (user?.phone && step === 'connect' && !isChangingPhone) {
      setPhoneInput(user.phone)
      setStep('tracking')
    }
  }, [user, step, isChangingPhone])

  // Save phone number to profile
  const handleSavePhone = async () => {
    const cleaned = phoneInput.replace(/\s/g, '')
    if (!cleaned || cleaned.length < 10) {
      toast.error('Please enter a valid Pakistani phone number (e.g. 03001234567)')
      return
    }

    // Validate Pakistani phone format
    if (!/^(\+?92|0)?[3][0-9]{9}$/.test(cleaned)) {
      toast.error('Invalid phone number format. Use: 03XXXXXXXXX or +923XXXXXXXXX')
      return
    }

    setIsSavingPhone(true)
    try {
      const { data } = await authAPI.updateProfile({ phone: cleaned })
      updateUser(data)
      toast.success('Phone number saved! Your wallet is now connected. 🎉')
      setIsChangingPhone(false)
      setStep('tracking')
    } catch (err: any) {
      toast.error(err?.response?.data?.phone?.[0] || err?.message || 'Failed to save phone number')
    } finally {
      setIsSavingPhone(false)
    }
  }

  // Parse SMS manually
  const handleParseSms = () => {
    if (!smsText.trim()) {
      toast.error('Please paste an SMS message first')
      return
    }

    const parsed = parseSms(smsText)
    if (!parsed) {
      if (!/(rs|pkr|₨|rupees?|rupay)/i.test(smsText)) {
        toast.error('Could not read an amount — include "Rs", "PKR", or a transaction verb (e.g. "debited", "credited", "sent", "received") with a number.', { duration: 6000 })
      } else {
        toast.error('Could not understand this SMS — paste the full message including the amount, transaction type, and any provider name.', { duration: 6000 })
      }
      return
    }

    setParsedSms(parsed)
  }

  // Send a test SMS (simulates receiving a bank SMS)
  const handleSendTestSms = async () => {
    setSendingTest(true)
    try {
      // Pick a random sample SMS
      const randomSms = sampleSms[Math.floor(Math.random() * sampleSms.length)]
      setSmsText(randomSms)
      setShowManualSms(true)

      // Auto-parse it
      const parsed = parseSms(randomSms)
      if (parsed) {
        setParsedSms(parsed)
        toast.success('Test SMS loaded! Review and save the transaction. 📱')
      }
    } finally {
      setSendingTest(false)
    }
  }

  // Test SMS Relay webhook connection
  const handleTestSmsRelay = async () => {
    setSmsRelayStatus('testing')
    try {
      const webhookUrl = 'https://aifinancepk.site/api/transactions/sms-relay/'
      const testSms = sampleSms[Math.floor(Math.random() * sampleSms.length)]
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: user?.phone || '+923001234567',
          body: testSms,
          message_id: `test_${Date.now()}`,
        }),
      })
      const data = await res.json()
      if (res.ok && (data.status === 'ok' || data.status === 'unparseable')) {
        setSmsRelayStatus('success')
        toast.success('SMS Relay is working! 🎉')
      } else {
        setSmsRelayStatus('error')
        toast.error(data.message || data.error || 'Connection failed')
      }
    } catch (err: any) {
      setSmsRelayStatus('error')
      toast.error('Could not reach SMS Relay webhook')
    }
  }

  // ── WhatsApp notification handlers ──────────────────────────────────────
  const API_BASE = import.meta.env.VITE_API_URL || 'https://aifinancepk.site/api'

  // ── Push notification handlers ─────────────────────────────────────────
  const handleEnablePush = async () => {
    setPushStatus('loading')
    try {
      const { subscribeToPush, isPushSupported: checkSupported } = await import('../../utils/pushNotifications')
      if (!checkSupported()) {
        setPushSupported(false)
        setPushStatus('error')
        toast.error('Push notifications not supported in this browser')
        return
      }
      await subscribeToPush()
      setPushEnabled(true)
      setPushStatus('enabled')
      toast.success('Push notifications enabled! 🔔')
    } catch (err: unknown) {
      setPushStatus('error')
      const msg = err instanceof Error ? err.message : 'Failed to enable notifications'
      toast.error(msg)
    }
  }

  const handleDisablePush = async () => {
    try {
      const { unsubscribeFromPush } = await import('../../utils/pushNotifications')
      await unsubscribeFromPush()
      setPushEnabled(false)
      setPushStatus('idle')
      toast.success('Push notifications disabled')
    } catch {
      toast.error('Failed to disable notifications')
    }
  }

  const handleTestPush = async () => {
    try {
      const { sendTestPush } = await import('../../utils/pushNotifications')
      await sendTestPush()
      toast.success('Test notification sent! Check your browser 🔔')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send test'
      toast.error(msg)
    }
  }

  // Check push notification status on mount
  useEffect(() => {
    const checkPushStatus = async () => {
      try {
        const { isPushSupported: checkSupported, isSubscribed } = await import('../../utils/pushNotifications')
        if (!checkSupported()) {
          setPushSupported(false)
          return
        }
        const subscribed = await isSubscribed()
        if (subscribed) {
          setPushEnabled(true)
          setPushStatus('enabled')
        }
      } catch { /* ignore */ }
    }
    checkPushStatus()
  }, [])

  // Save transaction from parsed SMS
  const saveParsedTransaction = useCallback(() => {
    if (!parsedSms) return

    const transactionData: StoredTransaction = {
      id: crypto.randomUUID(),
      amount: parsedSms.amount,
      sender: parsedSms.sender,
      date: parsedSms.date,
      type: parsedSms.type,
      category: parsedSms.category,
      description: `Wallet Connect - ${parsedSms.sender}`,
      source: 'sms',
      encrypted: true,
    }

    const newTransactions = [...transactions, transactionData]
    setTransactions(newTransactions)
    localStorage.setItem('wallet_transactions', JSON.stringify(newTransactions))

    // Update last3 and balance
    const sorted = [...newTransactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    setLast3(sorted.slice(0, 3))
    const income = sorted.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const expense = sorted.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    setBalance(income - expense)

    setSmsText('')
    setParsedSms(null)
    toast.success('Transaction added! 🎉')
  }, [parsedSms, transactions])

  // Delete stored transaction
  const deleteTransaction = (id: string) => {
    const newTransactions = transactions.filter(t => t.id !== id)
    setTransactions(newTransactions)
    localStorage.setItem('wallet_transactions', JSON.stringify(newTransactions))
    const sorted = [...newTransactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    setLast3(sorted.slice(0, 3))
    const income = sorted.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const expense = sorted.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    setBalance(income - expense)
    toast.success('Transaction removed')
  }

  // Format date for display
  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
    } catch {
      return dateStr
    }
  }

  return (
    <div className="p-5 md:p-6 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <Wallet size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">💳</span>Wallet Connect</h1>
              <p className="text-white/40 text-sm">
                {step === 'connect'
                  ? 'Connect your Easypaisa or JazzCash to auto-track transactions'
                  : `Connected: ${user?.phone || 'No phone'} • Auto-tracking active`
                }
              </p>
            </div>
          </div>

          {step === 'tracking' && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => refetchMessages()}
                className="btn-secondary flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-white/60 border border-white/10 hover:bg-white/5 transition-all"
              >
                <RefreshCw size={14} />
                Refresh
              </button>
              <button
                onClick={() => { setIsChangingPhone(true); setStep('connect') }}
                className="btn-secondary flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-white/60 border border-white/10 hover:bg-white/5 transition-all"
              >
                <Phone size={14} />
                Change Number
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {/* Step 1: Phone Number Connection */}
      <AnimatePresence mode="wait">
        {step === 'connect' && (
          <motion.div
            key="connect"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-lg mx-auto"
          >
            <div className="card p-6">
              {/* Header */}
              <div className="text-center mb-6">
                <div
                  className="inline-flex items-center justify-center mb-4"
                  style={{
                    width: '80px',
                    height: '80px',
                    borderRadius: '50%',
                    background: 'rgba(74, 222, 128, 0.08)',
                    border: '1px solid rgba(74, 222, 128, 0.2)',
                    boxShadow: '0 0 30px rgba(74, 222, 128, 0.15)',
                  }}
                >
                  <Phone size={36} style={{ color: '#4ADE80' }} />
                </div>
                <h2 className="text-xl font-black mb-2" style={{ color: 'var(--text-base)' }}>
                  Enter Your Wallet Number
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Enter the phone number linked to your Easypaisa or JazzCash account. This is used to match incoming SMS/WhatsApp messages to your account.
                </p>
              </div>

              {/* Security badge */}
              <div
                className="flex items-center justify-center gap-2 mb-6 p-3 rounded-xl"
                style={{ background: 'rgba(74, 222, 128, 0.08)', border: '1px solid rgba(74, 222, 128, 0.15)' }}
              >
                <Lock size={16} className="text-[#4ADE80]" />
                <span className="text-sm text-[#4ADE80] font-medium">Your number is encrypted and never shared</span>
              </div>

              {/* Phone input */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-base)' }}>
                    Phone Number
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      <span className="text-sm font-medium text-white/60">🇵🇰 +92</span>
                    </div>
                    <input
                      type="tel"
                      value={phoneInput.replace(/^\+?92|^0/, '')}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '')
                        setPhoneInput(val.length > 0 ? `0${val}` : '')
                      }}
                      placeholder="3XXXXXXXXX"
                      className="w-full rounded-xl border border-white/10 bg-black/5 pl-20 pr-4 py-3.5 text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                      maxLength={10}
                    />
                  </div>
                  <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                    Format: 03XXXXXXXXX (11 digits)
                  </p>
                </div>

                <button
                  onClick={handleSavePhone}
                  disabled={isSavingPhone || !phoneInput || phoneInput.length < 11}
                  className="w-full btn-primary flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSavingPhone ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <LinkIcon size={16} />
                      Connect Wallet
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>

              {/* How it works */}
              <div className="mt-6 p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: 'var(--text-base)' }}>
                  <Zap size={14} className="text-yellow-400" />
                  How Auto-Tracking Works
                </h3>
                <div className="space-y-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">1.</span>
                    <span>Enter your Easypaisa/JazzCash phone number above</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">2.</span>
                    <span>Connect SMS Relay for <b>auto-forwarding</b> (recommended) or paste SMS manually</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">3.</span>
                    <span>Transactions are auto-detected and added to your tracker</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 2: Auto-Tracking Dashboard */}
        {step === 'tracking' && (
          <motion.div
            key="tracking"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            {/* Balance Card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="card p-5 mb-5"
            >
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>Connected Wallet</p>
                  <p className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-base)' }}>
                    <Smartphone size={18} className="text-emerald-400" />
                    {user?.phone || 'Not set'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>Net Balance (Local)</p>
                  <p className={`text-2xl font-black ${balance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    ₨{Math.abs(balance).toLocaleString()}
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Notification Settings */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="card p-5 mb-5"
            >
              <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                <Zap size={14} className="text-yellow-400" />
                Notification Settings
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(59, 130, 246, 0.1)' }}>
                      <span className="text-sm">📧</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--text-base)' }}>Email Alerts</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Get email when transaction is added</p>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    ✓ Active
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(37, 211, 102, 0.1)' }}>
                      <span className="text-sm">💬</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--text-base)' }}>In-App Alerts</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Notifications inside the app</p>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    ✓ Active
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(139, 92, 246, 0.1)' }}>
                      <span className="text-sm">📱</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--text-base)' }}>SMS Alerts</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {user?.phone ? `Send SMS to ${user.phone}` : 'Add phone number to enable'}
                      </p>
                    </div>
                  </div>
                  {user?.phone ? (
                    <span className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                      Coming Soon
                    </span>
                  ) : (
                    <span className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/5 text-white/40 border border-white/10">
                      Off
                    </span>
                  )}
                </div>
              </div>
              <p className="text-[11px] mt-3 text-center" style={{ color: 'var(--text-muted)' }}>
                Email & in-app alerts are active. SMS alerts will be enabled when a provider is configured.
              </p>
            </motion.div>

            {/* Real WhatsApp Messages from Backend */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="card p-5 mb-5"
            >
              <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                <MessageSquare size={14} className="text-blue-400" />
                Incoming Messages
                {loadingMessages && <Loader2 size={14} className="animate-spin text-white/40" />}
              </h3>

              {whatsappMessages?.results?.length > 0 ? (
                <div className="space-y-2">
                  {whatsappMessages.results.map((msg: any) => (
                    <div
                      key={msg.id}
                      className="p-3 rounded-xl text-sm"
                      style={{
                        background: msg.transaction_created ? 'rgba(74, 222, 128, 0.06)' : 'rgba(255,255,255,0.02)',
                        border: msg.transaction_created ? '1px solid rgba(74, 222, 128, 0.15)' : '1px solid rgba(255,255,255,0.05)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                            From: {msg.from_number}
                          </p>
                          <p className="mt-1 text-sm" style={{ color: 'var(--text-base)' }}>
                            {msg.body?.slice(0, 120)}{msg.body?.length > 120 ? '...' : ''}
                          </p>
                          {msg.parsed_amount && (
                            <p className="mt-1 text-xs">
                              <span className="font-semibold text-emerald-400">₨{parseFloat(msg.parsed_amount).toLocaleString()}</span>
                              <span className="mx-1.5">•</span>
                              <span className={msg.transaction_type === 'income' ? 'text-emerald-400' : 'text-red-400'}>
                                {msg.transaction_type}
                              </span>
                              {msg.parsed_category && (
                                <>
                                  <span className="mx-1.5">•</span>
                                  <span>{CATEGORIES[msg.parsed_category]?.[3] || '📦'} {CATEGORIES[msg.parsed_category]?.[1] || msg.parsed_category}</span>
                                </>
                              )}
                            </p>
                          )}
                          <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                            {new Date(msg.received_at).toLocaleString('en-PK')}
                          </p>
                        </div>
                        {msg.transaction_created ? (
                          <span className="flex-shrink-0 px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            ✓ Saved
                          </span>
                        ) : msg.parsed_amount ? (
                          <span className="flex-shrink-0 px-2 py-1 rounded-lg text-[11px] font-semibold bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                            Parsed
                          </span>
                        ) : (
                          <span className="flex-shrink-0 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/5 text-white/40 border border-white/10">
                            Ignored
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <MessageSquare size={32} className="mx-auto mb-3 text-white/20" />
                  <p className="text-sm mb-1" style={{ color: 'var(--text-muted)' }}>
                    No messages received yet
                  </p>
                  <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
                    Forward your bank SMS or paste manually below
                  </p>
                  <button
                    onClick={handleSendTestSms}
                    disabled={sendingTest}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all"
                    style={{ background: '#25D366' }}
                  >
                    {sendingTest ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Zap size={14} />
                    )}
                    Send Test SMS
                  </button>
                </div>
              )}
            </motion.div>

            {/* Manual SMS Paste */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="card p-5 mb-5"
            >
              <button
                onClick={() => setShowManualSms(!showManualSms)}
                className="w-full flex items-center justify-between text-left"
              >
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Smartphone size={14} className="text-emerald-400" />
                  Manual SMS Paste
                </h3>
                <motion.div animate={{ rotate: showManualSms ? 180 : 0 }}>
                  <ArrowRight size={16} className="text-white/40 rotate-90" />
                </motion.div>
              </button>

              <AnimatePresence>
                {showManualSms && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 space-y-3">
                      <textarea
                        rows={4}
                        value={smsText}
                        onChange={(e) => {
                          setSmsText(e.target.value)
                          setParsedSms(null)
                        }}
                        placeholder="Paste your Easypaisa/JazzCash SMS here...&#10;&#10;Example: Rs. 1,500 has been debited from your account. Balance: Rs 12,000"
                        className="w-full rounded-xl border border-white/10 bg-black/5 px-4 py-3 text-white text-sm resize-none placeholder-white/20 focus:outline-none focus:border-emerald-500"
                      />

                      {parsedSms ? (
                        <div className="p-4 rounded-xl" style={{ background: 'rgba(74, 222, 128, 0.06)', border: '1px solid rgba(74, 222, 128, 0.15)' }}>
                          <p className="text-sm font-semibold mb-2" style={{ color: 'var(--text-base)' }}>Parsed Transaction:</p>
                          <div className="space-y-1 text-sm">
                            <p>
                              <span className="text-white/40">Amount: </span>
                              <span className="font-bold text-emerald-400">₨{parsedSms.amount.toLocaleString()}</span>
                            </p>
                            <p>
                              <span className="text-white/40">Type: </span>
                              <span className={parsedSms.type === 'income' ? 'text-emerald-400' : 'text-red-400'}>{parsedSms.type}</span>
                            </p>
                            <p>
                              <span className="text-white/40">Date: </span>
                              <span>{parsedSms.date}</span>
                            </p>
                            <p>
                              <span className="text-white/40">Sender: </span>
                              <span>{parsedSms.sender}</span>
                            </p>
                            <p>
                              <span className="text-white/40">Category: </span>
                              <span>{CATEGORIES[parsedSms.category]?.[3] || '📦'} {CATEGORIES[parsedSms.category]?.[1] || parsedSms.category}</span>
                            </p>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <button onClick={saveParsedTransaction} className="btn-primary flex-1 py-2 rounded-xl text-sm">
                              Save Transaction
                            </button>
                            <button onClick={() => { setParsedSms(null); setSmsText('') }} className="btn-secondary px-4 py-2 rounded-xl text-sm">
                              Clear
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={handleParseSms}
                          disabled={!smsText.trim()}
                          className="w-full btn-primary py-3 rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Parse SMS
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Recent Local Transactions */}
            {last3.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="card p-5 mb-5"
              >
                <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                  <Clock size={14} className="text-white/40" />
                  Recent Transactions (Local)
                </h3>
                <div className="space-y-2">
                  {last3.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between p-3 rounded-xl"
                      style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{CATEGORIES[tx.category]?.[3] || '📦'}</span>
                        <div>
                          <p className="text-sm font-medium" style={{ color: 'var(--text-base)' }}>{tx.sender}</p>
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{formatDate(tx.date)} • {tx.source}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                          {tx.type === 'income' ? '+' : '-'}₨{tx.amount.toLocaleString()}
                        </span>
                        <button
                          onClick={() => deleteTransaction(tx.id)}
                          className="p-1 rounded-lg hover:bg-white/5 transition-colors"
                        >
                          <Trash2 size={14} className="text-white/30 hover:text-red-400" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* SMS Relay — Auto-Forwarding */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="card p-5 mb-5"
            >
              <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                <Zap size={14} className="text-yellow-400" />
                Auto-Forward Bank SMS (SMS Relay)
              </h3>

              <div className="space-y-4">
                {/* How it works */}
                <div className="p-3 rounded-xl" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-semibold text-yellow-400">全自动!</span> Connect your SMS Relay account to auto-forward bank SMS. Every transaction is detected and added automatically — zero manual work.
                  </p>
                </div>

                {/* Webhook URL */}
                <div className="p-4 rounded-xl" style={{ background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                  <p className="text-xs mb-2 font-semibold text-blue-400">Webhook URL (paste in SMS Relay):</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-black/30 px-3 py-2 rounded-lg text-green-400 break-all font-mono">
                      https://aifinancepk.site/api/transactions/sms-relay/
                    </code>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText('https://aifinancepk.site/api/transactions/sms-relay/')
                        toast.success('Webhook URL copied! 📋')
                      }}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 transition-all flex-shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                {/* Setup instructions */}
                <div className="space-y-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <p className="font-semibold text-sm" style={{ color: 'var(--text-base)' }}>Setup Instructions:</p>
                  <div className="flex items-start gap-2">
                    <span className="text-yellow-400 mt-0.5 font-bold">1.</span>
                    <span>Open your SMS Relay app → Settings → Webhook / Forward URL</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-yellow-400 mt-0.5 font-bold">2.</span>
                    <span>Paste the webhook URL above</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-yellow-400 mt-0.5 font-bold">3.</span>
                    <span>Set content type to <code className="bg-white/5 px-1 rounded">application/json</code></span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-yellow-400 mt-0.5 font-bold">4.</span>
                    <span>In SMS Relay, add a filter for your bank's sender numbers (e.g. 1167, 8456, etc.)</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-yellow-400 mt-0.5 font-bold">5.</span>
                    <span>Click "Test Connection" below to verify it's working!</span>
                  </div>
                </div>

                {/* Test Connection button */}
                <button
                  onClick={handleTestSmsRelay}
                  disabled={smsRelayStatus === 'testing'}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-all"
                  style={{
                    background: smsRelayStatus === 'success'
                      ? 'rgba(74, 222, 128, 0.15)'
                      : smsRelayStatus === 'error'
                        ? 'rgba(239, 68, 68, 0.15)'
                        : 'rgba(59, 130, 246, 0.15)',
                    border: smsRelayStatus === 'success'
                      ? '1px solid rgba(74, 222, 128, 0.3)'
                      : smsRelayStatus === 'error'
                        ? '1px solid rgba(239, 68, 68, 0.3)'
                        : '1px solid rgba(59, 130, 246, 0.3)',
                  }}
                >
                  {smsRelayStatus === 'testing' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : smsRelayStatus === 'success' ? (
                    <Check size={16} className="text-green-400" />
                  ) : smsRelayStatus === 'error' ? (
                    <X size={16} className="text-red-400" />
                  ) : (
                    <Zap size={16} className="text-blue-400" />
                  )}
                  <span className={
                    smsRelayStatus === 'success' ? 'text-green-400' :
                    smsRelayStatus === 'error' ? 'text-red-400' : 'text-blue-400'
                  }>
                    {smsRelayStatus === 'testing' ? 'Testing...' :
                     smsRelayStatus === 'success' ? 'Connection Working! ✓' :
                     smsRelayStatus === 'error' ? 'Connection Failed — Try Again' :
                     'Test Connection'}
                  </span>
                </button>

                {/* JSON payload format */}
                <details className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <summary className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--text-base)' }}>
                    📋 Expected JSON Payload Format
                  </summary>
                  <pre className="mt-2 text-[11px] bg-black/30 p-3 rounded-lg overflow-x-auto text-green-400 font-mono">
{`{
  "sender": "+923001234567",
  "body": "HBL: PKR 2,500 debited...",
  "message_id": "optional_unique_id"
}`}
                  </pre>
                </details>

                {/* Supported banks */}
                <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-base)' }}>Supported Banks & Wallets:</p>
                  <div className="flex flex-wrap gap-2">
                    {['Easypaisa', 'JazzCash', 'HBL', 'Meezan', 'UBL', 'Allied', 'Faysal', 'Alfalah', 'SadaPay', 'NayaPay'].map(bank => (
                      <span key={bank} className="px-2 py-1 rounded-lg text-[11px] font-medium bg-white/5 text-white/60 border border-white/10">
                        {bank}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* WhatsApp Forwarding (Alternative) */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
              className="card p-5 mb-5"
            >
              <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                <MessageSquare size={14} className="text-green-400" />
                Forward via WhatsApp (Alternative)
              </h3>

              <div className="space-y-4">
                <div className="p-3 rounded-xl flex items-center gap-3" style={{ background: 'rgba(37, 211, 102, 0.06)', border: '1px solid rgba(37, 211, 102, 0.15)' }}>
                  <Check size={16} className="text-green-400 flex-shrink-0" />
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-semibold text-green-400">No WhatsApp Business needed!</span> Just use your regular WhatsApp to forward bank SMS manually.
                  </p>
                </div>

                {/* How to forward */}
                <div className="space-y-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <p className="font-semibold text-sm" style={{ color: 'var(--text-base)' }}>How to forward bank SMS:</p>
                  <div className="flex items-start gap-2">
                    <span className="text-green-400 mt-0.5 font-bold">1.</span>
                    <span>Open your SMS app and find a bank transaction message</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-green-400 mt-0.5 font-bold">2.</span>
                    <span>Long press the SMS → Tap "Forward" or "Share"</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-green-400 mt-0.5 font-bold">3.</span>
                    <span>Select WhatsApp → Send to our number</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-green-400 mt-0.5 font-bold">4.</span>
                    <span>Transaction auto-detected and added!</span>
                  </div>
                </div>

                {/* Send Test SMS button */}
                <button
                  onClick={handleSendTestSms}
                  disabled={sendingTest}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-all"
                  style={{ background: 'rgba(139, 92, 246, 0.15)', border: '1px solid rgba(139, 92, 246, 0.3)' }}
                >
                  {sendingTest ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Zap size={16} className="text-purple-400" />
                  )}
                  <span className="text-purple-400">Send Test SMS</span>
                </button>
              </div>
            </motion.div>

            {/* Push Notifications */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.57 }}
              className="card p-5 mb-5"
            >
              <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                <Zap size={14} className="text-amber-400" />
                Push Notifications (Free & Instant)
              </h3>

              <div className="space-y-4">
                {/* Status badge */}
                {pushEnabled && (
                  <div className="p-3 rounded-xl flex items-center gap-3" style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                    <Check size={16} className="text-amber-400 flex-shrink-0" />
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-semibold text-amber-400">Enabled!</span> You'll receive browser notifications for every transaction.
                    </p>
                  </div>
                )}

                {/* How it works */}
                <div className="p-3 rounded-xl" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-semibold text-amber-400">100% free!</span> Get instant browser push alerts whenever a transaction is recorded. No account needed, no third-party service — uses your browser's built-in notification system.
                  </p>
                </div>

                {/* Enable/Disable buttons */}
                {pushSupported ? (
                  !pushEnabled ? (
                    <button
                      onClick={handleEnablePush}
                      disabled={pushStatus === 'loading'}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-all"
                      style={{ background: 'rgba(245, 158, 11, 0.2)', border: '1px solid rgba(245, 158, 11, 0.4)' }}
                    >
                      {pushStatus === 'loading' ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Zap size={14} className="text-amber-400" />
                      )}
                      <span className="text-amber-400">Enable Notifications</span>
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={handleTestPush}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition-all"
                        style={{ background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)' }}
                      >
                        <Zap size={14} className="text-amber-400" />
                        <span className="text-amber-400">Send Test</span>
                      </button>
                      <button
                        onClick={handleDisablePush}
                        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all"
                        style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                      >
                        <Trash2 size={14} className="text-red-400" />
                      </button>
                    </div>
                  )
                ) : (
                  <div className="p-3 rounded-xl" style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                    <p className="text-xs text-red-400">
                      Push notifications are not supported in this browser. Try Chrome, Firefox, or Edge.
                    </p>
                  </div>
                )}

                {/* Info box */}
                <div className="p-3 rounded-xl" style={{ background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.12)' }}>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    💡 <span className="font-semibold text-amber-400">How it works:</span> Click "Enable" → browser asks for permission → you'll get a popup notification every time a transaction is recorded. Works on Chrome, Firefox, Edge, and Safari.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Instructions */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="card p-5"
            >
              <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                <Info size={14} className="text-blue-400" />
                Other Ways to Track
              </h3>
              <div className="space-y-3 text-sm" style={{ color: 'var(--text-muted)' }}>
                <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: 'rgba(59, 130, 246, 0.06)', border: '1px solid rgba(59, 130, 246, 0.12)' }}>
                  <Zap size={18} className="text-blue-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-blue-400 mb-1">SMS Relay (Recommended)</p>
                    <p className="text-xs">Use SMS Relay app to auto-forward bank SMS to our webhook. Zero manual work — every transaction is detected automatically.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: 'rgba(74, 222, 128, 0.06)', border: '1px solid rgba(74, 222, 128, 0.12)' }}>
                  <Smartphone size={18} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-emerald-400 mb-1">SMS Auto-Forward (Android)</p>
                    <p className="text-xs">Install "SMS Forwarder" app from Play Store. Create a rule to auto-forward bank SMS to our webhook URL.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: 'rgba(139, 92, 246, 0.06)', border: '1px solid rgba(139, 92, 246, 0.12)' }}>
                  <Upload size={18} className="text-purple-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-purple-400 mb-1">Manual Paste</p>
                    <p className="text-xs">Copy-paste any bank SMS using the manual section above. The parser extracts amount, date, type, and category automatically.</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Product schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'AI Finance Tracker — Wallet Connect',
            operatingSystem: 'Web',
            applicationCategory: 'FinanceApplication',
            description: 'Free wallet connect for Pakistan. Auto-track Easypaisa and JazzCash transactions via SMS/WhatsApp forwarding.',
            featureList: [
              'Auto-track Easypaisa transactions',
              'Auto-track JazzCash transactions',
              'WhatsApp message forwarding',
              'SMS auto-forwarding support',
              'Bank statement upload',
              'Auto-categorization',
            ],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'PKR' },
            url: 'https://aifinancepk.site/dashboard/wallet-connect',
          })
        }}
      />
    </div>
  )
}
