import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function generateMonthly() {
  return MONTHS.map(m => ({
    month: m,
    income: Math.round(80000 + Math.random() * 40000),
    expenses: Math.round(40000 + Math.random() * 35000),
  }))
}

export default function ComparativeAnalyticsPage() {
  useSeo('Comparative Analytics — Month-over-Month Analysis | AI Finance Tracker', 'Compare your income and expenses month over month. Identify spending trends and savings patterns with visual bar charts.', '/comparative-analytics')

  const [year] = useState(new Date().getFullYear())
  const data = useMemo(() => generateMonthly(), [])

  const totalIncome = data.reduce((s, d) => s + d.income, 0)
  const totalExpenses = data.reduce((s, d) => s + d.expenses, 0)
  const totalSavings = totalIncome - totalExpenses
  const savingsRate = totalIncome > 0 ? ((totalSavings / totalIncome) * 100) : 0
  const maxVal = Math.max(...data.map(d => Math.max(d.income, d.expenses)))

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <BarChart3 size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">📊 Comparative Analytics</h1>
            <p className="text-white/40 text-sm">Month-over-month income vs expenses</p>
          </div>
        </div>
      </motion.div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Income', value: fmt(totalIncome), color: 'text-emerald-400' },
          { label: 'Total Expenses', value: fmt(totalExpenses), color: 'text-red-400' },
          { label: 'Net Savings', value: fmt(totalSavings), color: totalSavings >= 0 ? 'text-emerald-400' : 'text-red-400' },
          { label: 'Savings Rate', value: `${savingsRate.toFixed(1)}%`, color: savingsRate >= 20 ? 'text-emerald-400' : 'text-amber-400' },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="card text-center">
            <p className="text-white/40 text-xs mb-1">{s.label}</p>
            <p className={`font-black text-lg ${s.color}`}>{s.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Bar chart */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
        <div className="flex items-center gap-4 mb-4 text-xs">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-500" /> Income</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-400" /> Expenses</span>
        </div>
        <div className="flex items-end gap-2 h-48">
          {data.map((d, i) => {
            const incomeH = maxVal > 0 ? (d.income / maxVal) * 100 : 0
            const expenseH = maxVal > 0 ? (d.expenses / maxVal) * 100 : 0
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="flex items-end gap-[2px] w-full" style={{ height: '140px' }}>
                  <div className="flex-1 rounded-t bg-emerald-500/80 transition-all" style={{ height: `${incomeH}%` }} title={`Income: ${fmt(d.income)}`} />
                  <div className="flex-1 rounded-t bg-red-400/80 transition-all" style={{ height: `${expenseH}%` }} title={`Expenses: ${fmt(d.expenses)}`} />
                </div>
                <span className="text-white/30 text-[10px]">{d.month}</span>
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* Monthly breakdown table */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-white/40 text-xs border-b border-white/5">
            <th className="text-left py-2">Month</th>
            <th className="text-right py-2">Income</th>
            <th className="text-right py-2">Expenses</th>
            <th className="text-right py-2">Savings</th>
          </tr></thead>
          <tbody>
            {data.map((d, i) => {
              const sav = d.income - d.expenses
              return (
                <tr key={i} className="border-b border-white/5 last:border-0">
                  <td className="py-2 font-semibold">{d.month}</td>
                  <td className="text-right py-2 text-emerald-400">{fmt(d.income)}</td>
                  <td className="text-right py-2 text-red-400">{fmt(d.expenses)}</td>
                  <td className={`text-right py-2 font-semibold ${sav >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {sav >= 0 ? '+' : ''}{fmt(sav)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </motion.div>
    </div>
  )
}
