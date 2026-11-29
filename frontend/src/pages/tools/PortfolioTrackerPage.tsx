import { useState } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, Plus, ArrowUpRight, ArrowDownRight, PieChart } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

interface Asset {
  id: number
  name: string
  type: string
  investAmount: number
  currentValue: number
}

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

export default function PortfolioTrackerPage() {
  useSeo('Portfolio Tracker — Track Investments | AI Finance Tracker', 'Track all your investments in one place. Stocks, mutual funds, real estate, crypto — see total portfolio value and returns.', '/portfolio-tracker')

  const [assets, setAssets] = useState<Asset[]>([
    { id: 1, name: 'KSE-100 Index Fund', type: 'Stocks', investAmount: 100000, currentValue: 118500 },
    { id: 2, name: 'UBL Money Market Fund', type: 'Mutual Fund', investAmount: 50000, currentValue: 53200 },
  ])
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState('Stocks')
  const [investAmount, setInvestAmount] = useState('')
  const [currentValue, setCurrentValue] = useState('')

  const totalInvested = assets.reduce((s, a) => s + a.investAmount, 0)
  const totalCurrent = assets.reduce((s, a) => s + a.currentValue, 0)
  const totalReturn = totalCurrent - totalInvested
  const returnPct = totalInvested > 0 ? ((totalReturn / totalInvested) * 100) : 0

  const addAsset = () => {
    if (!name || !investAmount || !currentValue) return
    setAssets(prev => [...prev, {
      id: Date.now(), name, type,
      investAmount: parseFloat(investAmount),
      currentValue: parseFloat(currentValue),
    }])
    setName(''); setInvestAmount(''); setCurrentValue(''); setShowAdd(false)
  }

  const removeAsset = (id: number) => setAssets(prev => prev.filter(a => a.id !== id))

  const typeColors: Record<string, string> = {
    'Stocks': 'from-blue-500 to-indigo-600',
    'Mutual Fund': 'from-emerald-500 to-teal-600',
    'Real Estate': 'from-amber-500 to-orange-600',
    'Crypto': 'from-purple-500 to-violet-600',
    'Gold': 'from-yellow-500 to-amber-600',
    'Other': 'from-slate-500 to-gray-600',
  }

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/25">
            <TrendingUp size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">📊 Portfolio Tracker</h1>
            <p className="text-white/40 text-sm">Track all your investments in one place</p>
          </div>
        </div>
      </motion.div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Invested', value: fmt(totalInvested), color: 'text-white/70' },
          { label: 'Current Value', value: fmt(totalCurrent), color: 'text-white/70' },
          { label: 'Total Return', value: (totalReturn >= 0 ? '+' : '') + fmt(totalReturn), color: totalReturn >= 0 ? 'text-emerald-400' : 'text-red-400' },
          { label: 'Return %', value: `${returnPct >= 0 ? '+' : ''}${returnPct.toFixed(1)}%`, color: returnPct >= 0 ? 'text-emerald-400' : 'text-red-400' },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="card text-center">
            <p className="text-white/40 text-xs mb-1">{s.label}</p>
            <p className={`font-black text-lg ${s.color}`}>{s.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Assets list */}
      <div className="space-y-2 mb-4">
        {assets.map(a => {
          const ret = a.currentValue - a.investAmount
          const pct = a.investAmount > 0 ? ((ret / a.investAmount) * 100) : 0
          return (
            <motion.div key={a.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="card flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${typeColors[a.type] || typeColors.Other} flex items-center justify-center flex-shrink-0`}>
                <PieChart size={16} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{a.name}</p>
                <p className="text-white/35 text-xs">{a.type} • Invested {fmt(a.investAmount)}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="font-bold text-sm">{fmt(a.currentValue)}</p>
                <p className={`text-xs font-semibold flex items-center gap-0.5 justify-end ${ret >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {ret >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                  {pct >= 0 ? '+' : ''}{pct.toFixed(1)}%
                </p>
              </div>
              <button onClick={() => removeAsset(a.id)} className="text-white/20 hover:text-red-400 text-xs ml-2">✕</button>
            </motion.div>
          )
        })}
      </div>

      {/* Add asset form */}
      {showAdd ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card space-y-3">
          <h2 className="font-bold text-sm">Add Investment</h2>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Name (e.g. HBL Stock)" className="input w-full" />
          <select value={type} onChange={e => setType(e.target.value)} className="input w-full">
            {['Stocks', 'Mutual Fund', 'Real Estate', 'Crypto', 'Gold', 'Other'].map(t => <option key={t}>{t}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input value={investAmount} onChange={e => setInvestAmount(e.target.value)} placeholder="Amount Invested" type="number" className="input" />
            <input value={currentValue} onChange={e => setCurrentValue(e.target.value)} placeholder="Current Value" type="number" className="input" />
          </div>
          <div className="flex gap-2">
            <button onClick={addAsset} className="btn-primary text-sm">Add</button>
            <button onClick={() => setShowAdd(false)} className="text-white/50 text-sm px-4">Cancel</button>
          </div>
        </motion.div>
      ) : (
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={15} /> Add Investment
        </button>
      )}
    </div>
  )
}
