import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRightLeft, Calendar, TrendingUp, TrendingDown } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

interface BudgetCategory {
  id: number; name: string; budgeted: number; spent: number; rollover: boolean
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export default function BudgetRolloverPage() {
  useSeo('Budget Rollover — Carry Forward Unused Budget | AI Finance Tracker', 'Roll over unused budget from one month to the next. Track how much you saved in each category and carry it forward.', '/budget-rollover')

  const currentMonth = new Date().getMonth()
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)

  const [categories] = useState<BudgetCategory[]>([
    { id: 1, name: 'Food & Dining', budgeted: 25000, spent: 22000, rollover: true },
    { id: 2, name: 'Transport', budgeted: 10000, spent: 8500, rollover: true },
    { id: 3, name: 'Shopping', budgeted: 15000, spent: 18000, rollover: true },
    { id: 4, name: 'Utilities', budgeted: 12000, spent: 11500, rollover: false },
    { id: 5, name: 'Entertainment', budgeted: 8000, spent: 5000, rollover: true },
  ])

  const totalBudgeted = categories.reduce((s, c) => s + c.budgeted, 0)
  const totalSpent = categories.reduce((s, c) => s + c.spent, 0)
  const totalRollover = categories.filter(c => c.rollover && c.spent < c.budgeted)
    .reduce((s, c) => s + (c.budgeted - c.spent), 0)

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
            <ArrowRightLeft size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🔄 Budget Rollover</h1>
            <p className="text-white/40 text-sm">Carry forward unused budget to next month</p>
          </div>
        </div>
      </motion.div>

      {/* Month selector */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
        {MONTHS.slice(0, currentMonth + 1).map((m, i) => (
          <button key={i} onClick={() => setSelectedMonth(i)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              selectedMonth === i ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-white/5 text-white/40 border border-white/8'
            }`}>
            {m.slice(0, 3)}
          </button>
        ))}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Budgeted</p>
          <p className="font-black text-lg">{fmt(totalBudgeted)}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Spent</p>
          <p className="font-black text-lg">{fmt(totalSpent)}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Rolled Over</p>
          <p className="font-black text-lg text-emerald-400">{fmt(totalRollover)}</p>
        </motion.div>
      </div>

      {/* Category breakdown */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
        <h2 className="font-bold text-sm mb-4">Category Breakdown — {MONTHS[selectedMonth]}</h2>
        <div className="space-y-4">
          {categories.map(c => {
            const remaining = c.budgeted - c.spent
            const pct = c.budgeted > 0 ? (c.spent / c.budgeted) * 100 : 0
            const overBudget = remaining < 0
            return (
              <div key={c.id}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{c.name}</span>
                    {c.rollover && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold">ROLLOVER</span>
                    )}
                  </div>
                  <span className={`text-xs font-bold ${overBudget ? 'text-red-400' : 'text-emerald-400'}`}>
                    {overBudget ? `−${fmt(Math.abs(remaining))} over` : `${fmt(remaining)} left`}
                  </span>
                </div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${pct > 100 ? 'bg-red-400' : pct > 80 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>
                <div className="flex justify-between text-[10px] text-white/30 mt-1">
                  <span>Spent: {fmt(c.spent)}</span>
                  <span>Budget: {fmt(c.budgeted)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* How rollover works */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="card mt-4 border border-emerald-500/15">
        <div className="flex items-start gap-3">
          <ArrowRightLeft size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-white/40 leading-relaxed">
            <p className="font-semibold text-white/60 mb-1">How Budget Rollover Works</p>
            <p>When you spend less than your budgeted amount in a category marked "rollover", the leftover amount is automatically added to next month's budget. This rewards consistent underspending and helps you save for bigger goals.</p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
