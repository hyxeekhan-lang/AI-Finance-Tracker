import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Users, Plus, Trash2, Calculator, Copy, Check, Share2, Receipt, DollarSign, X } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

interface Person {
  id: string
  name: string
  amount: number
}

interface Bill {
  id: string
  title: string
  total: number
  people: Person[]
  splitType: 'equal' | 'custom'
  date: string
  tip: number
  tax: number
  settled: boolean
}

const SUGGESTED_NAMES = ['Ahmed', 'Sara', 'Ali', 'Fatima', 'Hassan', 'Ayesha', 'Usman', 'Zainab', 'Bilal', 'Mehreen']

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

export default function BillSplitterPage() {
  useSeo('Bill Splitter — AI Finance', 'Split bills easily with friends and family.', '/dashboard/bill-splitter', true)

  const [bills, setBills] = useState<Bill[]>(() => {
    const saved = localStorage.getItem('aifinance_bills')
    return saved ? JSON.parse(saved) : []
  })
  const [showNewBill, setShowNewBill] = useState(false)
  const [title, setTitle] = useState('')
  const [total, setTotal] = useState('')
  const [tip, setTip] = useState('0')
  const [tax, setTax] = useState('0')
  const [splitType, setSplitType] = useState<'equal' | 'custom'>('equal')
  const [people, setPeople] = useState<Person[]>([
    { id: generateId(), name: '', amount: 0 },
    { id: generateId(), name: '', amount: 0 },
  ])
  const [copied, setCopied] = useState(false)
  const [showSummary, setShowSummary] = useState<Bill | null>(null)

  useEffect(() => {
    localStorage.setItem('aifinance_bills', JSON.stringify(bills))
  }, [bills])

  const addPerson = () => {
    setPeople(prev => [...prev, { id: generateId(), name: '', amount: 0 }])
  }

  const removePerson = (id: string) => {
    if (people.length <= 2) return
    setPeople(prev => prev.filter(p => p.id !== id))
  }

  const updatePerson = (id: string, field: 'name' | 'amount', value: string | number) => {
    setPeople(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p))
  }

  const totalWithTipAndTax = (parseFloat(total) || 0) + (parseFloat(tip) || 0) + (parseFloat(tax) || 0)

  const equalShare = people.length > 0 ? totalWithTipAndTax / people.length : 0

  const createBill = () => {
    if (!title.trim() || !total || people.length < 2) return

    const finalPeople = people.map(p => ({
      ...p,
      name: p.name.trim() || `Person ${people.indexOf(p) + 1}`,
      amount: splitType === 'equal' ? equalShare : p.amount,
    }))

    const newBill: Bill = {
      id: generateId(),
      title: title.trim(),
      total: parseFloat(total),
      people: finalPeople,
      splitType,
      date: new Date().toLocaleDateString('en-PK'),
      tip: parseFloat(tip) || 0,
      tax: parseFloat(tax) || 0,
      settled: false,
    }

    setBills(prev => [newBill, ...prev])
    setShowNewBill(false)
    resetForm()
  }

  const resetForm = () => {
    setTitle('')
    setTotal('')
    setTip('0')
    setTax('0')
    setSplitType('equal')
    setPeople([
      { id: generateId(), name: '', amount: 0 },
      { id: generateId(), name: '', amount: 0 },
    ])
  }

  const settleBill = (id: string) => {
    setBills(prev => prev.map(b => b.id === id ? { ...b, settled: true } : b))
  }

  const deleteBill = (id: string) => {
    setBills(prev => prev.filter(b => b.id !== id))
  }

  const copySummary = (bill: Bill) => {
    const lines = [
      `📋 ${bill.title}`,
      `💰 Total: ₨${bill.total.toLocaleString()}`,
      bill.tip > 0 ? `💟 Tip: ₨${bill.tip.toLocaleString()}` : null,
      bill.tax > 0 ? `🏛️ Tax: ₨${bill.tax.toLocaleString()}` : null,
      `👥 Split ${bill.splitType}:`,
      ...bill.people.map(p => `  • ${p.name}: ₨${p.amount.toLocaleString()}`),
      `📅 ${bill.date}`,
    ].filter(Boolean).join('\n')

    navigator.clipboard.writeText(lines)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const totalSplit = bills.reduce((sum, b) => sum + b.people.reduce((s, p) => s + p.amount, 0), 0)
  const unsettledBills = bills.filter(b => !b.settled)

  return (
    <div className="min-h-screen p-4 md:p-6 space-y-6" style={{ background: 'var(--bg-app)' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <span className="text-3xl">🧾</span> Bill Splitter
          </h1>
          <p className="text-white/40 text-sm mt-1">Split expenses fairly with friends & family</p>
        </div>
        <button
          onClick={() => setShowNewBill(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/80 transition-all"
        >
          <Plus size={16} /> New Bill
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Bills', value: bills.length, icon: '📄', color: '#6366F1' },
          { label: 'Unsettled', value: unsettledBills.length, icon: '⏳', color: '#F59E0B' },
          { label: 'Total Split', value: `₨${totalSplit.toLocaleString()}`, icon: '💰', color: '#10B981' },
          { label: 'Avg per Bill', value: bills.length > 0 ? `₨${Math.round(totalSplit / bills.length).toLocaleString()}` : '₨0', icon: '📊', color: '#EC4899' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="rounded-2xl border border-white/8 p-4"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="text-2xl mb-2">{s.icon}</div>
            <div className="text-lg font-bold text-white">{s.value}</div>
            <div className="text-xs text-white/40 mt-0.5">{s.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Bills List */}
      {bills.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
        >
          <Receipt size={48} className="text-white/15 mx-auto mb-4" />
          <h3 className="text-white/40 text-lg font-medium mb-2">No bills yet</h3>
          <p className="text-white/25 text-sm mb-6">Tap "New Bill" to split your first expense</p>
          <button
            onClick={() => setShowNewBill(true)}
            className="px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/80 transition-all"
          >
            Split Your First Bill
          </button>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {bills.map((bill, i) => (
            <motion.div
              key={bill.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`rounded-2xl border p-5 transition-all ${bill.settled ? 'border-green-500/20 opacity-70' : 'border-white/8'}`}
              style={{ background: 'var(--bg-card)' }}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-bold text-lg">{bill.title}</h3>
                    {bill.settled && (
                      <span className="bg-green-500/15 text-green-400 text-[10px] font-semibold px-2 py-0.5 rounded-full">Settled ✓</span>
                    )}
                  </div>
                  <div className="text-xs text-white/35 mt-1">{bill.date} • {bill.splitType === 'equal' ? 'Equal Split' : 'Custom Split'}</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-black text-white">₨{bill.total.toLocaleString()}</div>
                  {(bill.tip > 0 || bill.tax > 0) && (
                    <div className="text-[10px] text-white/30 mt-0.5">
                      {bill.tip > 0 && `+₨${bill.tip} tip`}
                      {bill.tip > 0 && bill.tax > 0 && ' • '}
                      {bill.tax > 0 && `+₨${bill.tax} tax`}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
                {bill.people.map(p => (
                  <div key={p.id} className="bg-white/5 rounded-xl px-3 py-2.5 border border-white/5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 flex items-center justify-center text-xs font-bold text-white">
                        {p.name[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-white font-medium truncate">{p.name}</div>
                        <div className="text-xs text-primary font-semibold">₨{p.amount.toLocaleString()}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {!bill.settled && (
                  <button
                    onClick={() => settleBill(bill.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 text-xs font-medium hover:bg-green-500/20 transition-all"
                  >
                    <Check size={12} /> Mark Settled
                  </button>
                )}
                <button
                  onClick={() => copySummary(bill)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-white/50 text-xs font-medium hover:bg-white/10 hover:text-white transition-all"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                <button
                  onClick={() => setShowSummary(bill)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-white/50 text-xs font-medium hover:bg-white/10 hover:text-white transition-all"
                >
                  <Share2 size={12} /> Summary
                </button>
                <button
                  onClick={() => deleteBill(bill.id)}
                  className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/5 text-red-400/50 text-xs hover:bg-red-500/10 hover:text-red-400 transition-all"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* New Bill Modal */}
      <AnimatePresence>
        {showNewBill && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowNewBill(false)}
          >
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              transition={{ type: 'spring', damping: 25 }}
              onClick={e => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-white/10 p-6 space-y-5"
              style={{ background: '#111827' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">Split a New Bill</h2>
                <button onClick={() => setShowNewBill(false)} className="text-white/40 hover:text-white">
                  <X size={20} />
                </button>
              </div>

              {/* Bill Title */}
              <div>
                <label className="text-xs text-white/40 mb-1.5 block">Bill Title</label>
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Dinner at Kabul House"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 outline-none focus:border-primary/50 text-sm"
                />
              </div>

              {/* Total + Tip + Tax */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-white/40 mb-1.5 block">Total Bill (₨)</label>
                  <input
                    type="number"
                    value={total}
                    onChange={e => setTotal(e.target.value)}
                    placeholder="0"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 outline-none focus:border-primary/50 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 mb-1.5 block">Tip (₨)</label>
                  <input
                    type="number"
                    value={tip}
                    onChange={e => setTip(e.target.value)}
                    placeholder="0"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 outline-none focus:border-primary/50 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 mb-1.5 block">Tax (₨)</label>
                  <input
                    type="number"
                    value={tax}
                    onChange={e => setTax(e.target.value)}
                    placeholder="0"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 outline-none focus:border-primary/50 text-sm"
                  />
                </div>
              </div>

              {/* Total with tip/tax */}
              {totalWithTipAndTax > 0 && (
                <div className="bg-primary/10 border border-primary/20 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-primary/80 font-medium">Total with Tip & Tax</span>
                  <span className="text-lg font-bold text-primary">₨{totalWithTipAndTax.toLocaleString()}</span>
                </div>
              )}

              {/* Split Type */}
              <div>
                <label className="text-xs text-white/40 mb-2 block">Split Method</label>
                <div className="flex gap-2">
                  {[
                    { value: 'equal', label: 'Equal Split', icon: '⚖️' },
                    { value: 'custom', label: 'Custom Amounts', icon: '✏️' },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setSplitType(opt.value as 'equal' | 'custom')}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition-all ${
                        splitType === opt.value
                          ? 'border-primary/50 bg-primary/10 text-primary'
                          : 'border-white/10 bg-white/5 text-white/50 hover:bg-white/8'
                      }`}
                    >
                      <span>{opt.icon}</span> {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* People */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs text-white/40">People ({people.length})</label>
                  <button
                    onClick={addPerson}
                    className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                  >
                    <Plus size={12} /> Add
                  </button>
                </div>

                <div className="space-y-2">
                  {people.map((person, idx) => (
                    <div key={person.id} className="flex gap-2">
                      <input
                        value={person.name}
                        onChange={e => updatePerson(person.id, 'name', e.target.value)}
                        placeholder={SUGGESTED_NAMES[idx] || `Person ${idx + 1}`}
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-white/20 outline-none focus:border-primary/50 text-sm"
                      />
                      {splitType === 'custom' && (
                        <input
                          type="number"
                          value={person.amount || ''}
                          onChange={e => updatePerson(person.id, 'amount', parseFloat(e.target.value) || 0)}
                          placeholder="₨0"
                          className="w-28 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-white/20 outline-none focus:border-primary/50 text-sm"
                        />
                      )}
                      <button
                        onClick={() => removePerson(person.id)}
                        disabled={people.length <= 2}
                        className="w-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/30 hover:text-red-400 hover:border-red-400/30 transition-all disabled:opacity-20"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Quick add suggestions */}
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {SUGGESTED_NAMES.filter(n => !people.find(p => p.name === n)).slice(0, 5).map(name => (
                    <button
                      key={name}
                      onClick={() => {
                        if (people.length < 10) {
                          setPeople(prev => [...prev, { id: generateId(), name, amount: 0 }])
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 text-white/30 text-[11px] hover:bg-white/10 hover:text-white/50 transition-all"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Equal split preview */}
              {splitType === 'equal' && totalWithTipAndTax > 0 && people.length > 0 && (
                <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                  <div className="flex items-center gap-2 mb-2">
                    <Calculator size={14} className="text-primary" />
                    <span className="text-xs text-white/50 font-medium">Each person pays</span>
                  </div>
                  <div className="text-2xl font-black text-primary">₨{equalShare.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                  <div className="text-xs text-white/30 mt-1">
                    ₨{totalWithTipAndTax.toLocaleString()} ÷ {people.length} people
                  </div>
                </div>
              )}

              {/* Create Button */}
              <button
                onClick={createBill}
                disabled={!title.trim() || !total || people.length < 2}
                className="w-full py-3.5 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary/80 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Split Bill 🎉
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Summary Modal */}
      <AnimatePresence>
        {showSummary && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowSummary(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-white/10 p-6 space-y-4"
              style={{ background: '#111827' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">{showSummary.title}</h2>
                <button onClick={() => setShowSummary(null)} className="text-white/40 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              <div className="bg-white/5 rounded-xl p-4 space-y-2 border border-white/5">
                <div className="flex justify-between text-sm">
                  <span className="text-white/50">Bill Total</span>
                  <span className="text-white font-medium">₨{showSummary.total.toLocaleString()}</span>
                </div>
                {showSummary.tip > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-white/50">Tip</span>
                    <span className="text-white font-medium">₨{showSummary.tip.toLocaleString()}</span>
                  </div>
                )}
                {showSummary.tax > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-white/50">Tax</span>
                    <span className="text-white font-medium">₨{showSummary.tax.toLocaleString()}</span>
                  </div>
                )}
                <div className="border-t border-white/10 pt-2 flex justify-between">
                  <span className="text-white/70 font-medium">Total</span>
                  <span className="text-primary font-bold">₨{(showSummary.total + showSummary.tip + showSummary.tax).toLocaleString()}</span>
                </div>
              </div>

              <div className="space-y-2">
                {showSummary.people.map(p => (
                  <div key={p.id} className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 flex items-center justify-center text-xs font-bold text-white">
                        {p.name[0]?.toUpperCase()}
                      </div>
                      <span className="text-sm text-white font-medium">{p.name}</span>
                    </div>
                    <span className="text-sm font-bold text-primary">₨{p.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => {
                  copySummary(showSummary)
                }}
                className="w-full py-3 rounded-xl bg-primary text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-primary/80 transition-all"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied to Clipboard!' : 'Copy Summary'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
