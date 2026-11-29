import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Store, Search, TrendingDown, TrendingUp } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

interface Merchant {
  name: string
  totalSpent: number
  visits: number
  category: string
  trend: 'up' | 'down' | 'flat'
}

const MERCHANTS: Merchant[] = [
  { name: 'Daraz', totalSpent: 45200, visits: 12, category: 'Shopping', trend: 'up' },
  { name: 'Naheed Supermarket', totalSpent: 38500, visits: 18, category: 'Groceries', trend: 'flat' },
  { name: 'KFC', totalSpent: 12800, visits: 6, category: 'Dining', trend: 'down' },
  { name: 'Uber', totalSpent: 9600, visits: 15, category: 'Transport', trend: 'up' },
  { name: 'PTCL', totalSpent: 7200, visits: 3, category: 'Bills', trend: 'flat' },
  { name: 'Shan Foods', totalSpent: 5400, visits: 8, category: 'Groceries', trend: 'down' },
  { name: 'Coke Studio Cafe', totalSpent: 4200, visits: 3, category: 'Dining', trend: 'up' },
]

export default function MerchantAnalysisPage() {
  useSeo('Merchant Analysis — Where You Spend Most | AI Finance Tracker', 'See which merchants receive most of your money. Analyze spending patterns by store, restaurant, or service provider.', '/merchant-analysis')

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'amount' | 'visits'>('amount')

  const filtered = useMemo(() => {
    let list = MERCHANTS.filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
    list.sort((a, b) => sortBy === 'amount' ? b.totalSpent - a.totalSpent : b.visits - a.visits)
    return list
  }, [search, sortBy])

  const totalSpent = MERCHANTS.reduce((s, m) => s + m.totalSpent, 0)

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/25">
            <Store size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🏪 Merchant Analysis</h1>
            <p className="text-white/40 text-sm">See where your money goes</p>
          </div>
        </div>
      </motion.div>

      {/* Top spending visual */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <p className="text-white/40 text-xs mb-3">Spending Distribution</p>
        <div className="flex h-5 rounded-full overflow-hidden gap-[2px]">
          {MERCHANTS.slice(0, 5).map((m, i) => {
            const w = (m.totalSpent / totalSpent) * 100
            const colors = ['bg-emerald-500', 'bg-blue-500', 'bg-amber-500', 'bg-rose-500', 'bg-purple-500']
            return <div key={i} className={`${colors[i]} rounded-sm`} style={{ width: `${w}%` }} title={`${m.name}: ${fmt(m.totalSpent)}`} />
          })}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
          {MERCHANTS.slice(0, 5).map((m, i) => {
            const colors = ['text-emerald-400', 'text-blue-400', 'text-amber-400', 'text-rose-400', 'text-purple-400']
            return <span key={i} className={`text-[10px] ${colors[i]}`}>● {m.name}</span>
          })}
        </div>
      </motion.div>

      {/* Search & sort */}
      <div className="flex gap-2 mb-4">
        <div className="flex-1 relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search merchants..."
            className="input w-full pl-9" />
        </div>
        <select value={sortBy} onChange={e => setSortBy(e.target.value as any)} className="input w-auto">
          <option value="amount">By Amount</option>
          <option value="visits">By Visits</option>
        </select>
      </div>

      {/* Merchant list */}
      <div className="space-y-2">
        {filtered.map((m, i) => (
          <motion.div key={m.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
            className="card flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-600/20 flex items-center justify-center flex-shrink-0">
              <Store size={16} className="text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm truncate">{m.name}</p>
              <p className="text-white/35 text-xs">{m.category} • {m.visits} visits</p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="font-bold text-sm">{fmt(m.totalSpent)}</p>
              <p className={`text-xs flex items-center gap-0.5 justify-end ${m.trend === 'up' ? 'text-red-400' : m.trend === 'down' ? 'text-emerald-400' : 'text-white/30'}`}>
                {m.trend === 'up' ? <TrendingUp size={10} /> : m.trend === 'down' ? <TrendingDown size={10} /> : null}
                {m.trend === 'up' ? 'Spending ↑' : m.trend === 'down' ? 'Spending ↓' : 'Steady'}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
