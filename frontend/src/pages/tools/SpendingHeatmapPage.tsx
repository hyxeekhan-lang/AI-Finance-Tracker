import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Flame, Calendar } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Generate mock spending data for last 365 days
function generateData() {
  const data: number[] = []
  for (let i = 365; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i)
    const isWeekend = d.getDay() === 0 || d.getDay() === 6
    const base = isWeekend ? 2500 : 800
    data.push(Math.round(base + Math.random() * 3500))
  }
  return data
}

export default function SpendingHeatmapPage() {
  useSeo('Spending Heatmap — Visualize Spending Patterns | AI Finance Tracker', 'See your spending patterns at a glance with a visual heatmap. Identify high-spend days and trends over the year.', '/spending-heatmap')

  const data = useMemo(() => generateData(), [])
  const maxSpend = Math.max(...data)
  const [selected, setSelected] = useState<{ date: string; amount: number } | null>(null)

  const getColor = (amount: number) => {
    const ratio = amount / maxSpend
    if (ratio < 0.15) return 'bg-white/5'
    if (ratio < 0.3) return 'bg-emerald-900/50'
    if (ratio < 0.5) return 'bg-emerald-700/60'
    if (ratio < 0.7) return 'bg-emerald-500/70'
    return 'bg-emerald-400'
  }

  // Build weeks grid
  const startDate = new Date(); startDate.setDate(startDate.getDate() - 364)
  const weeks: number[][] = []
  let currentWeek: number[] = []
  const startDay = (startDate.getDay() + 6) % 7 // Mon=0
  for (let i = 0; i < startDay; i++) currentWeek.push(-1)
  data.forEach((val, i) => {
    currentWeek.push(i)
    if (currentWeek.length === 7) { weeks.push(currentWeek); currentWeek = [] }
  })
  if (currentWeek.length > 0) weeks.push(currentWeek)

  const totalSpend = data.reduce((s, v) => s + v, 0)
  const avgDaily = Math.round(totalSpend / data.length)
  const maxDay = data.indexOf(maxSpend)
  const maxDate = new Date(); maxDate.setDate(maxDate.getDate() - (364 - maxDay))

  return (
    <div className="p-5 md:p-6 max-w-5xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/25">
            <Flame size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🔥 Spending Heatmap</h1>
            <p className="text-white/40 text-sm">Visualize your daily spending patterns</p>
          </div>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Total (Year)</p>
          <p className="font-black text-lg">₨{totalSpend.toLocaleString()}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Daily Average</p>
          <p className="font-black text-lg">₨{avgDaily.toLocaleString()}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card text-center">
          <p className="text-white/40 text-xs mb-1">Highest Day</p>
          <p className="font-black text-lg text-orange-400">₨{maxSpend.toLocaleString()}</p>
        </motion.div>
      </div>

      {/* Heatmap grid */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card overflow-x-auto">
        <div className="flex items-center gap-1 mb-2">
          {DAYS.map(d => <span key={d} className="text-white/25 text-[9px] w-[14px] text-center">{d}</span>)}
        </div>
        <div className="flex gap-[3px]">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((dayIdx, di) => (
                <div key={di}
                  className={`w-[14px] h-[14px] rounded-[3px] cursor-pointer transition-all hover:ring-1 hover:ring-white/30 ${dayIdx >= 0 ? getColor(data[dayIdx]) : 'bg-transparent'}`}
                  onClick={() => dayIdx >= 0 && setSelected({
                    date: new Date(startDate.getTime() + dayIdx * 86400000).toLocaleDateString('en-PK'),
                    amount: data[dayIdx],
                  })}
                  title={dayIdx >= 0 ? `₨${data[dayIdx].toLocaleString()}` : ''}
                />
              ))}
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="flex items-center gap-2 mt-4 text-white/30 text-[10px]">
          <span>Less</span>
          {['bg-white/5', 'bg-emerald-900/50', 'bg-emerald-700/60', 'bg-emerald-500/70', 'bg-emerald-400'].map((c, i) => (
            <div key={i} className={`w-[14px] h-[14px] rounded-[3px] ${c}`} />
          ))}
          <span>More</span>
        </div>
      </motion.div>

      {/* Selected day */}
      {selected && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card mt-4 flex items-center gap-3">
          <Calendar size={16} className="text-orange-400" />
          <p className="text-sm"><span className="text-white/50">{selected.date}</span> — <span className="font-bold">₨{selected.amount.toLocaleString()}</span></p>
          <button onClick={() => setSelected(null)} className="text-white/25 text-xs ml-auto">✕</button>
        </motion.div>
      )}
    </div>
  )
}
