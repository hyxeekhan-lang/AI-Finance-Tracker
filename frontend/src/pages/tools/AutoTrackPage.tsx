import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Zap, CheckCircle, RotateCcw, ArrowRight, Banknote,
  Edit3, Save, Sparkles, Trash2, AlertTriangle, List,
  CheckSquare, Square, Upload, MessageSquare,
} from 'lucide-react'
import toast from 'react-hot-toast'
import api, { transactionAPI } from '../../services/api'
import useSeo from '../../hooks/useSeo'

const EXPENSE_CATEGORIES: [string, string][] = [
  ['food', 'Food & Dining'], ['transport', 'Transport'], ['shopping', 'Shopping'],
  ['bills', 'Bills & Utilities'], ['health', 'Health & Medical'],
  ['education', 'Education'], ['entertainment', 'Entertainment'], ['other', 'Other'],
]

const INCOME_CATEGORIES: [string, string][] = [
  ['salary', 'Salary'], ['freelance', 'Freelance'], ['business', 'Business'],
  ['investment', 'Investment'], ['gift', 'Gift'], ['other', 'Other'],
]

interface ParsedTransaction {
  type: string
  amount: number
  currency: string
  merchant: string
  category: string
  date: string
  description: string
  bank?: string
  balance?: number | null
  account_last4?: string
  original_text?: string
}

interface BatchResult {
  index: number
  success: boolean
  transaction?: ParsedTransaction
  error?: string
  original_text?: string
}

const EXAMPLE_INPUTS = [
  'PKR 2,500 spent at Careem',
  'Your account has been debited by PKR 1,850 at KFC',
  'Rs 500 paid to Metro',
  'Received PKR 80,000 salary',
  'Easypaisa se Rs 2,000 bheje hain Uber ke liye',
  'Rs 3,500 electricity bill paid',
]

const BANK_SMS_EXAMPLES = [
  'HBL: Dear Customer, PKR 2,500.00 spent at McDonald\'s. Balance: PKR 45,000.00',
  'Meezan Bank: Rs.1,850 debited from A/C **1234. Available Balance: Rs.45,000',
  'UBL: PKR 3,200 debited from account ending 5678. Bal: PKR 12,500',
  'JazzCash: Rs.1,500 sent to 0300-1234567. Balance: Rs.8,500',
  'EasyPaisa: Rs.2,000 sent to Ali. Balance: Rs.12,000',
  'SadaPay: You spent PKR 1,200 at KFC. Remaining: PKR 45,000',
]

export default function AutoTrackPage() {
  useSeo('Auto Finance Tracking — Paste Transaction Text | AI Finance Tracker',
    'Paste bank SMS, Easypaisa, JazzCash, or manual notes. AI extracts amount, category, and merchant automatically.',
    '/dashboard/auto-track', true, {
      ogType: 'website',
      ogImage: 'https://aifinancepk.site/og-image.png',
      breadcrumbs: [
        { name: 'Home', url: '/' },
        { name: 'Dashboard', url: '/dashboard' },
        { name: 'Auto Track', url: '/dashboard/auto-track' },
      ],
    })

  const qc = useQueryClient()
  const [inputText, setInputText] = useState('')
  const [mode, setMode] = useState<'single' | 'batch'>('single')
  const [result, setResult] = useState<ParsedTransaction | null>(null)
  const [batchResults, setBatchResults] = useState<BatchResult[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [editing, setEditing] = useState(false)
  const [edited, setEdited] = useState<ParsedTransaction | null>(null)
  const [saved, setSaved] = useState(false)
  const [showBankExamples, setShowBankExamples] = useState(false)

  // Single analyze
  const analyzeMut = useMutation({
    mutationFn: async (text: string) => {
      const r = await api.post('/transactions/analyze/', { text })
      return r.data
    },
    onSuccess: (data: any) => {
      if (data.success && data.transaction) {
        setResult(data.transaction)
        setEdited({ ...data.transaction })
        setEditing(false)
        setSaved(false)
      } else {
        toast.error(data.error || 'Could not analyze transaction')
      }
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.error || 'Failed to analyze')
    },
  })

  // Batch analyze
  const batchMut = useMutation({
    mutationFn: async (messages: string[]) => {
      const r = await api.post('/transactions/analyze-batch/', { messages })
      return r.data
    },
    onSuccess: (data: any) => {
      if (data.success && data.results) {
        setBatchResults(data.results)
        const successCount = data.parsed || 0
        const failCount = data.failed || 0
        setSelected(new Set(data.results.filter((r: BatchResult) => r.success).map((r: BatchResult) => r.index)))
        toast.success(`Parsed ${successCount} transaction${successCount !== 1 ? 's' : ''}${failCount > 0 ? `, ${failCount} failed` : ''}`)
      }
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.error || 'Batch analysis failed')
    },
  })

  // Single save
  const saveMut = useMutation({
    mutationFn: async (txn: ParsedTransaction) => {
      const data: any = {
        amount: txn.amount,
        date: txn.date,
        description: txn.description || (txn.merchant ? `${txn.merchant} transaction` : ''),
      }
      if (txn.type === 'expense') {
        data.category = txn.category
        return transactionAPI.addExpense(data)
      } else {
        data.source = txn.category
        return transactionAPI.addIncome(data)
      }
    },
    onSuccess: () => {
      setSaved(true)
      toast.success('Transaction saved! 🎉')
      qc.invalidateQueries({ queryKey: ['expenses'] })
      qc.invalidateQueries({ queryKey: ['income'] })
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
    onError: () => toast.error('Failed to save'),
  })

  // Batch save
  const batchSaveMut = useMutation({
    mutationFn: async (txns: ParsedTransaction[]) => {
      const results = []
      for (const txn of txns) {
        const data: any = {
          amount: txn.amount,
          date: txn.date,
          description: txn.description || (txn.merchant ? `${txn.merchant} transaction` : ''),
        }
        if (txn.type === 'expense') {
          data.category = txn.category
          results.push(transactionAPI.addExpense(data))
        } else {
          data.source = txn.category
          results.push(transactionAPI.addIncome(data))
        }
      }
      return Promise.all(results)
    },
    onSuccess: (data: any) => {
      toast.success(`${data.length} transaction${data.length !== 1 ? 's' : ''} saved! 🎉`)
      setBatchResults([])
      setSelected(new Set())
      setInputText('')
      qc.invalidateQueries({ queryKey: ['expenses'] })
      qc.invalidateQueries({ queryKey: ['income'] })
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
    onError: () => toast.error('Failed to save some transactions'),
  })

  const handleAnalyze = () => {
    if (!inputText.trim()) return toast.error('Please enter transaction text')

    if (mode === 'batch') {
      const lines = inputText.split('\n').map(l => l.trim()).filter(Boolean)
      if (lines.length === 0) return toast.error('Enter at least one SMS')
      batchMut.mutate(lines)
    } else {
      analyzeMut.mutate(inputText.trim())
    }
  }

  const handleSaveSingle = () => {
    if (edited) saveMut.mutate(edited)
  }

  const handleSaveBatch = () => {
    const txns = batchResults
      .filter(r => r.success && r.transaction && selected.has(r.index))
      .map(r => r.transaction!)
    if (txns.length === 0) return toast.error('Select at least one transaction')
    batchSaveMut.mutate(txns)
  }

  const toggleSelect = (idx: number) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const selectAll = () => {
    const successIdxs = batchResults.filter(r => r.success).map(r => r.index)
    setSelected(new Set(successIdxs))
  }

  const deselectAll = () => setSelected(new Set())

  const handleReset = () => {
    setInputText('')
    setResult(null)
    setEdited(null)
    setEditing(false)
    setSaved(false)
    setBatchResults([])
    setSelected(new Set())
  }

  const handleExampleClick = (example: string) => {
    setInputText(example)
    setMode('single')
    setResult(null)
    setEdited(null)
    setBatchResults([])
    setSelected(new Set())
    setSaved(false)
  }

  const handleBatchExample = () => {
    setInputText(BANK_SMS_EXAMPLES.join('\n'))
    setMode('batch')
    setResult(null)
    setBatchResults([])
    setSelected(new Set())
    setSaved(false)
  }

  const updateEdited = (field: keyof ParsedTransaction, value: any) => {
    if (!edited) return
    setEdited({ ...edited, [field]: value })
  }

  const categories = edited?.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const isPending = analyzeMut.isPending || batchMut.isPending
  const lineCount = inputText.split('\n').filter(l => l.trim()).length

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto">
      {/* How it works */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2">
          <Zap size={14} className="text-amber-400" /> How Auto Track Works
        </h2>
        <div className="space-y-2 text-white/40 text-sm leading-relaxed">
          <p>Paste <strong>bank SMS</strong>, Easypaisa/JazzCash notifications, or your own notes. AI extracts amount, type, merchant, and category automatically.</p>
          <p><strong>Single mode:</strong> Paste one transaction → Preview → Save</p>
          <p><strong>Batch mode:</strong> Paste multiple SMS (one per line) → Review all → Bulk save</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">HBL</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">Meezan</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">UBL</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">Allied</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">JazzCash</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">EasyPaisa</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">SadaPay</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">NayaPay</span>
          </div>
          <p><strong>Privacy:</strong> Your text is parsed on our server. We never store raw SMS or share your data.</p>
        </div>
      </motion.div>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/25">
            <Zap size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">Auto Track</h1>
            <p className="text-white/40 text-sm">Paste bank SMS — AI extracts everything automatically</p>
          </div>
        </div>
      </motion.div>

      {/* Mode Toggle */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 mb-5">
        <button
          onClick={() => { setMode('single'); handleReset() }}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            mode === 'single'
              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              : 'text-white/40 border border-white/10 hover:bg-white/5'
          }`}
        >
          <Zap size={14} /> Single SMS
        </button>
        <button
          onClick={() => { setMode('batch'); handleReset() }}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            mode === 'batch'
              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              : 'text-white/40 border border-white/10 hover:bg-white/5'
          }`}
        >
          <List size={14} /> Batch ({lineCount} SMS)
        </button>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Left: Input */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
          <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
            <Sparkles size={14} className="text-amber-400" />
            {mode === 'batch' ? 'Paste Multiple SMS' : 'Transaction Text'}
          </h2>

          <textarea
            className="input min-h-[180px] resize-none text-sm font-mono"
            placeholder={
              mode === 'batch'
                ? 'Paste multiple bank SMS here (one per line):\n\nHBL: PKR 2,500 spent at KFC. Balance: PKR 45,000\nMeezan: Rs.1,850 debited. Balance: Rs.45,000\nJazzCash: Rs.500 sent to Ali. Balance: Rs.8,500'
                : 'Paste your transaction text here...\n\nExamples:\n• PKR 2,500 spent at Careem\n• HBL: PKR 1,850 debited. Balance: PKR 45,000\n• Received PKR 80,000 salary'
            }
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isPending}
          />

          {mode === 'batch' && lineCount > 0 && (
            <p className="text-[11px] text-white/30 mt-1.5">
              {lineCount} SMS detected · {batchResults.length > 0 && `${batchResults.filter(r => r.success).length} parsed`}
            </p>
          )}

          <div className="flex gap-2 mt-3">
            <button
              onClick={handleAnalyze}
              disabled={isPending || !inputText.trim()}
              className="btn-primary flex-1 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <motion.div
                    className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  />
                  Analyzing...
                </>
              ) : (
                <><Zap size={16} /> {mode === 'batch' ? `Analyze ${lineCount} SMS` : 'Analyze Transaction'}</>
              )}
            </button>
            {(result || batchResults.length > 0 || inputText) && (
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-white/50 border border-white/10 hover:bg-white/5 transition-all text-sm"
              >
                <RotateCcw size={14} /> Clear
              </button>
            )}
          </div>

          {/* Quick examples */}
          {!result && batchResults.length === 0 && (
            <div className="mt-4 space-y-3">
              <div>
                <p className="text-[11px] text-white/30 uppercase tracking-wider font-semibold mb-2">Quick examples</p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_INPUTS.map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => handleExampleClick(ex)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 border border-white/8 text-white/50 hover:text-white/70 hover:bg-white/8 transition-all cursor-pointer"
                    >
                      {ex.length > 35 ? ex.slice(0, 35) + '...' : ex}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <button
                  onClick={() => setShowBankExamples(!showBankExamples)}
                  className="text-[11px] text-amber-400/70 hover:text-amber-400 flex items-center gap-1 transition-all"
                >
                  <Banknote size={12} /> {showBankExamples ? 'Hide' : 'Show'} bank SMS examples
                </button>
                {showBankExamples && (
                  <div className="mt-2 space-y-1">
                    {BANK_SMS_EXAMPLES.map((ex, i) => (
                      <button
                        key={i}
                        onClick={() => { handleExampleClick(ex); setMode('single') }}
                        className="block w-full text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-500/5 border border-amber-500/10 text-amber-400/60 hover:text-amber-400 hover:bg-amber-500/10 transition-all cursor-pointer"
                      >
                        {ex.length > 60 ? ex.slice(0, 60) + '...' : ex}
                      </button>
                    ))}
                    <button
                      onClick={handleBatchExample}
                      className="text-[11px] text-amber-400/70 hover:text-amber-400 flex items-center gap-1 mt-1 transition-all"
                    >
                      <Upload size={11} /> Load all as batch
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.div>

        {/* Right: Preview / Result */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
          <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
            <CheckCircle size={14} className="text-green-400" />
            {mode === 'batch' ? `Preview (${selected.size} selected)` : 'Transaction Preview'}
          </h2>

          <AnimatePresence mode="wait">
            {/* Empty state */}
            {!result && batchResults.length === 0 && (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="text-center py-12 text-white/25 text-sm">
                {isPending ? 'Analyzing...' : 'Parsed transactions will appear here'}
              </motion.div>
            )}

            {/* Single result */}
            {result && !saved && (
              <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3.5">
                {/* Bank badge */}
                {edited?.bank && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/25">
                      🏦 {edited.bank}
                    </span>
                    {edited.account_last4 && (
                      <span className="text-[11px] text-white/30">****{edited.account_last4}</span>
                    )}
                  </div>
                )}

                {/* Type badge */}
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                    edited?.type === 'income'
                      ? 'bg-green-500/15 text-green-400 border border-green-500/25'
                      : 'bg-red-500/15 text-red-400 border border-red-500/25'
                  }`}>
                    {edited?.type === 'income' ? '↑ Income' : '↓ Expense'}
                  </span>
                  <span className="text-[11px] text-white/30">{edited?.currency}</span>
                </div>

                {/* Amount */}
                <div>
                  <label className="text-xs text-white/50 font-semibold mb-1.5 block">Amount (₨)</label>
                  {editing ? (
                    <input type="number" className="input w-full text-lg font-bold" value={edited?.amount || ''}
                      onChange={(e) => updateEdited('amount', parseFloat(e.target.value) || 0)} />
                  ) : (
                    <div className="text-2xl font-black text-white">₨{(edited?.amount || 0).toLocaleString()}</div>
                  )}
                </div>

                {/* Balance */}
                {edited?.balance != null && (
                  <div className="bg-white/5 rounded-lg p-2.5 border border-white/8">
                    <p className="text-[11px] text-white/40 uppercase tracking-wider font-semibold">Account Balance</p>
                    <p className="text-lg font-bold text-green-400">₨{edited.balance.toLocaleString()}</p>
                  </div>
                )}

                {/* Category */}
                <div>
                  <label className="text-xs text-white/50 font-semibold mb-1.5 block">Category</label>
                  {editing ? (
                    <select className="input w-full appearance-none cursor-pointer" value={edited?.category || 'other'}
                      onChange={(e) => updateEdited('category', e.target.value)}>
                      {categories.map(([v, l]) => <option key={v} value={v} className="bg-slate-900">{l}</option>)}
                    </select>
                  ) : (
                    <span className="text-sm text-white/70 font-medium capitalize">{edited?.category}</span>
                  )}
                </div>

                {/* Merchant & Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-white/50 font-semibold mb-1.5 block">Merchant</label>
                    {editing ? (
                      <input className="input w-full text-sm" value={edited?.merchant || ''}
                        onChange={(e) => updateEdited('merchant', e.target.value)} />
                    ) : (
                      <span className="text-sm text-white/70">{edited?.merchant || '—'}</span>
                    )}
                  </div>
                  <div>
                    <label className="text-xs text-white/50 font-semibold mb-1.5 block">Date</label>
                    {editing ? (
                      <input type="date" className="input w-full text-sm" value={edited?.date || ''}
                        onChange={(e) => updateEdited('date', e.target.value)} />
                    ) : (
                      <span className="text-sm text-white/70">{edited?.date || 'Today'}</span>
                    )}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="text-xs text-white/50 font-semibold mb-1.5 block">Description</label>
                  {editing ? (
                    <input className="input w-full text-sm" value={edited?.description || ''}
                      onChange={(e) => updateEdited('description', e.target.value)} />
                  ) : (
                    <span className="text-xs text-white/50">{edited?.description}</span>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 mt-2">
                  {editing ? (
                    <button onClick={() => { setEditing(false); setEdited(result ? { ...result } : edited) }}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-white/50 border border-white/10 hover:bg-white/5 transition-all text-sm">
                      <Trash2 size={13} /> Cancel
                    </button>
                  ) : (
                    <button onClick={() => setEditing(true)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-white/60 border border-white/10 hover:bg-white/5 transition-all text-sm">
                      <Edit3 size={13} /> Edit
                    </button>
                  )}
                  <button onClick={() => !editing ? setEditing(true) : undefined}
                    className="btn-primary flex-1 disabled:opacity-50 flex items-center justify-center gap-2"
                    disabled={saveMut.isPending}
                  >
                    {saveMut.isPending ? (
                      <motion.div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                        animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
                    ) : (
                      <><Save size={16} /> Save Transaction</>
                    )}
                  </button>
                </div>
              </motion.div>
            )}

            {/* Saved state */}
            {saved && (
              <motion.div key="saved" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                className="text-center py-12">
                <div className="w-16 h-16 mx-auto rounded-full bg-green-500/15 flex items-center justify-center mb-4">
                  <CheckCircle size={32} className="text-green-400" />
                </div>
                <p className="font-bold text-green-400 text-lg mb-1">Transaction Saved!</p>
                <p className="text-white/40 text-sm mb-4">
                  {edited?.type === 'income' ? 'Income' : 'Expense'} of ₨{edited?.amount?.toLocaleString()} recorded
                </p>
                <button onClick={handleReset} className="btn-primary text-sm">
                  <RotateCcw size={14} className="mr-1.5" /> Track Another
                </button>
              </motion.div>
            )}

            {/* Batch results */}
            {batchResults.length > 0 && (
              <motion.div key="batch" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                {/* Batch actions */}
                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    <button onClick={selectAll} className="text-[11px] text-amber-400/70 hover:text-amber-400 flex items-center gap-1">
                      <CheckSquare size={12} /> Select all
                    </button>
                    <button onClick={deselectAll} className="text-[11px] text-white/30 hover:text-white/50 flex items-center gap-1">
                      <Square size={12} /> Deselect all
                    </button>
                  </div>
                  <span className="text-[11px] text-white/30">{selected.size} selected</span>
                </div>

                {/* Transaction cards */}
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {batchResults.map((r) => (
                    <div
                      key={r.index}
                      className={`p-3 rounded-xl border transition-all ${
                        !r.success
                          ? 'bg-red-500/5 border-red-500/20'
                          : selected.has(r.index)
                            ? 'bg-amber-500/10 border-amber-500/30'
                            : 'bg-white/5 border-white/8 opacity-50'
                      }`}
                    >
                      {r.success && r.transaction ? (
                        <div className="flex items-start gap-3">
                          <button onClick={() => toggleSelect(r.index)} className="mt-1 flex-shrink-0">
                            {selected.has(r.index) ? (
                              <CheckSquare size={18} className="text-amber-400" />
                            ) : (
                              <Square size={18} className="text-white/30" />
                            )}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                r.transaction.type === 'income'
                                  ? 'bg-green-500/15 text-green-400'
                                  : 'bg-red-500/15 text-red-400'
                              }`}>
                                {r.transaction.type === 'income' ? '↑' : '↓'}
                              </span>
                              <span className="font-bold text-white text-sm">₨{r.transaction.amount.toLocaleString()}</span>
                              <span className="text-[11px] text-white/40 capitalize">{r.transaction.category}</span>
                              {r.transaction.bank && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400">{r.transaction.bank}</span>
                              )}
                            </div>
                            <p className="text-xs text-white/50 truncate">{r.transaction.description}</p>
                            {r.transaction.balance != null && (
                              <p className="text-[11px] text-green-400/70 mt-0.5">Balance: ₨{r.transaction.balance.toLocaleString()}</p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <AlertTriangle size={14} className="text-red-400 flex-shrink-0" />
                          <div>
                            <p className="text-xs text-red-400">{r.error}</p>
                            {r.original_text && (
                              <p className="text-[11px] text-white/30 mt-0.5 truncate">{r.original_text}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Bulk save button */}
                <button
                  onClick={handleSaveBatch}
                  disabled={batchSaveMut.isPending || selected.size === 0}
                  className="btn-primary w-full disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {batchSaveMut.isPending ? (
                    <>
                      <motion.div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                        animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
                      Saving...
                    </>
                  ) : (
                    <><Upload size={16} /> Save {selected.size} Transaction{selected.size !== 1 ? 's' : ''}</>
                  )}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
        className="text-white/20 text-[11px] text-center mt-6">
        Auto Track uses the same parser as WhatsApp Quick Add · Your data stays private
      </motion.p>
    </div>
  )
}
