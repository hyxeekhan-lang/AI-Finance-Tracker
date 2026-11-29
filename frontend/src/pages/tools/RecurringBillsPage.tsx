import { useState } from 'react'
import { motion } from 'framer-motion'
import { Repeat, Plus, Bell, CheckCircle2, Trash2, AlertTriangle } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

interface Bill {
  id: number; name: string; amount: number; frequency: string; nextDue: string; paid: boolean
}

export default function RecurringBillsPage() {
  useSeo('Recurring Bills Tracker — Never Miss a Payment | AI Finance Tracker', 'Track all your recurring bills and subscriptions. Get reminders before due dates. Never miss a utility bill or subscription payment.', '/recurring-bills')

  const [bills, setBills] = useState<Bill[]>([
    { id: 1, name: 'PTCL Internet', amount: 2500, frequency: 'Monthly', nextDue: '2026-09-15', paid: false },
    { id: 2, name: 'K-Electric', amount: 4200, frequency: 'Monthly', nextDue: '2026-09-20', paid: false },
    { id: 3, name: 'Netflix', amount: 1500, frequency: 'Monthly', nextDue: '2026-09-25', paid: true },
    { id: 4, name: 'Car Insurance', amount: 45000, frequency: 'Yearly', nextDue: '2026-12-01', paid: false },
  ])
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [frequency, setFrequency] = useState('Monthly')

  const addBill = () => {
    if (!name || !amount) return
    setBills(prev => [...prev, {
      id: Date.now(), name, amount: parseFloat(amount), frequency,
      nextDue: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0], paid: false,
    }])
    setName(''); setAmount(''); setShowAdd(false)
  }

  const togglePaid = (id: number) => setBills(prev => prev.map(b => b.id === id ? { ...b, paid: !b.paid } : b))
  const removeBill = (id: number) => setBills(prev => prev.filter(b => b.id !== id))

  const totalMonthly = bills.filter(b => b.frequency === 'Monthly').reduce((s, b) => s + b.amount, 0)
  const unpaid = bills.filter(b => !b.paid)

  const getDaysUntil = (dateStr: string) => {
    const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000)
    return diff
  }

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-teal-500/25">
            <Repeat size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🔁 Recurring Bills</h1>
            <p className="text-white/40 text-sm">Track subscriptions & utility bills — never miss a payment</p>
          </div>
        </div>
      </motion.div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Monthly Total</p>
          <p className="font-black text-lg">{fmt(totalMonthly)}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Unpaid</p>
          <p className="font-black text-lg text-amber-400">{unpaid.length}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Yearly Cost</p>
          <p className="font-black text-lg">{fmt(bills.reduce((s, b) => s + (b.frequency === 'Monthly' ? b.amount * 12 : b.amount), 0))}</p>
        </motion.div>
      </div>

      {/* Bills list */}
      <div className="space-y-2 mb-4">
        {bills.map((b, i) => {
          const days = getDaysUntil(b.nextDue)
          const urgent = days <= 3 && days >= 0
          return (
            <motion.div key={b.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
              className={`card flex items-center gap-3 ${b.paid ? 'opacity-60' : ''}`}>
              <button onClick={() => togglePaid(b.id)} className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${b.paid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-white/25'}`}>
                <CheckCircle2 size={16} />
              </button>
              <div className="flex-1 min-w-0">
                <p className={`font-semibold text-sm truncate ${b.paid ? 'line-through text-white/40' : ''}`}>{b.name}</p>
                <p className="text-white/35 text-xs">{b.frequency} • Due {new Date(b.nextDue).toLocaleDateString('en-PK', { month: 'short', day: 'numeric' })}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="font-bold text-sm">{fmt(b.amount)}</p>
                {!b.paid && urgent && (
                  <p className="text-amber-400 text-[10px] flex items-center gap-0.5 justify-end">
                    <AlertTriangle size={9} /> {days === 0 ? 'Due today' : `${days}d left`}
                  </p>
                )}
              </div>
              <button onClick={() => removeBill(b.id)} className="text-white/20 hover:text-red-400 ml-1"><Trash2 size={14} /></button>
            </motion.div>
          )
        })}
      </div>

      {showAdd ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card space-y-3">
          <h2 className="font-bold text-sm">Add Recurring Bill</h2>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Bill name" className="input w-full" />
          <div className="grid grid-cols-2 gap-3">
            <input value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount" type="number" className="input" />
            <select value={frequency} onChange={e => setFrequency(e.target.value)} className="input">
              <option>Monthly</option><option>Quarterly</option><option>Yearly</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button onClick={addBill} className="btn-primary text-sm">Add</button>
            <button onClick={() => setShowAdd(false)} className="text-white/50 text-sm px-4">Cancel</button>
          </div>
        </motion.div>
      ) : (
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={15} /> Add Bill
        </button>
      )}
    </div>
  )
}
