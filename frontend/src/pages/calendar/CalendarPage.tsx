import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Calendar, ChevronLeft, ChevronRight,
  TrendingDown, TrendingUp, Bell, Wallet,
} from 'lucide-react'
import { transactionAPI } from '../../services/api'
import { useRemindersStore } from '../../store/remindersStore'
import { useCurrency } from '../../hooks/useCurrency'

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

const CAT_EMOJI: Record<string, string> = {
  food:'', transport:'', shopping:'',
  bills:'', health:'', education:'',
  entertainment:'', other:'',
}
const SRC_EMOJI: Record<string, string> = {
  salary:'', freelance:'', business:'',
  investment:'', gift:'', other:'',
}

export default function CalendarPage() {
  const now    = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year,  setYear]  = useState(now.getFullYear())
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const { reminders } = useRemindersStore()
  const { fmt, fmtK } = useCurrency()

  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses', '', month, year],
    queryFn: () => transactionAPI.expenseList({ month, year }).then(r => r.data.results || r.data),
  })

  const { data: incomes = [] } = useQuery({
    queryKey: ['income', '', month, year],
    queryFn: () => transactionAPI.incomeList({ month, year }).then(r => r.data.results || r.data),
  })

  const expByDay = useMemo(() => {
    const m: Record<number, any[]> = {}
    ;(expenses as any[]).forEach((e: any) => {
      const d = new Date(e.date).getDate()
      if (!m[d]) m[d] = []
      m[d].push(e)
    })
    return m
  }, [expenses])

  const incByDay = useMemo(() => {
    const m: Record<number, any[]> = {}
    ;(incomes as any[]).forEach((i: any) => {
      const d = new Date(i.date).getDate()
      if (!m[d]) m[d] = []
      m[d].push(i)
    })
    return m
  }, [incomes])

  const firstDay    = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells: (number | null)[] = Array.from(
    { length: firstDay + daysInMonth },
    (_, i) => (i < firstDay ? null : i - firstDay + 1),
  )
  while (cells.length % 7 !== 0) cells.push(null)

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1) }
    else setMonth(m => m - 1)
    setSelectedDay(null)
  }
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(y => y + 1) }
    else setMonth(m => m + 1)
    setSelectedDay(null)
  }

  const totalExp = (expenses as any[]).reduce((s, e) => s + parseFloat(e.amount), 0)
  const totalInc = (incomes  as any[]).reduce((s, i) => s + parseFloat(i.amount), 0)
  const net      = totalInc - totalExp

  const selExp   = selectedDay ? (expByDay[selectedDay] || []) : []
  const selInc   = selectedDay ? (incByDay[selectedDay] || []) : []
  const selBills = selectedDay
    ? reminders.filter(r => r.active && r.dueDay === selectedDay)
    : []

  return (
    <div className="p-5 md:p-6 max-w-5xl mx-auto">

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-primary to-secondary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/25">
              <Calendar size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">📅</span>Financial Calendar</h1>
              <p className="text-white/40 text-sm">Transactions & bills by date</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="glass px-3.5 py-2 rounded-xl border border-success/25 text-center">
              <p className="text-[10px] text-white/40">Income</p>
              <p className="text-sm font-black text-success">{fmtK(totalInc)}</p>
            </div>
            <div className="glass px-3.5 py-2 rounded-xl border border-danger/25 text-center">
              <p className="text-[10px] text-white/40">Expenses</p>
              <p className="text-sm font-black text-danger">{fmtK(totalExp)}</p>
            </div>
            <div className={`glass px-3.5 py-2 rounded-xl border text-center ${net >= 0 ? 'border-success/25' : 'border-danger/25'}`}>
              <p className="text-[10px] text-white/40">Net</p>
              <p className={`text-sm font-black ${net >= 0 ? 'text-success' : 'text-danger'}`}>{fmtK(Math.abs(net))}</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Calendar card */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="card mb-5">

        {/* Month navigation */}
        <div className="flex items-center justify-between mb-5">
          <button onClick={prevMonth} className="p-2 rounded-xl hover:bg-white/10 transition-colors text-white/50 hover:text-white">
            <ChevronLeft size={18} />
          </button>
          <h2 className="font-black text-xl">{MONTH_NAMES[month - 1]} {year}</h2>
          <button onClick={nextMonth} className="p-2 rounded-xl hover:bg-white/10 transition-colors text-white/50 hover:text-white">
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {DAY_NAMES.map(d => (
            <div key={d} className="text-center text-[10px] text-white/25 font-semibold py-1.5">{d}</div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <div key={i} className="min-h-[72px]" />

            const dayExp   = expByDay[day] || []
            const dayInc   = incByDay[day] || []
            const dayBills = reminders.filter(r => r.active && r.dueDay === day)
            const dayExpT  = dayExp.reduce((s: number, e: any) => s + parseFloat(e.amount), 0)
            const dayIncT  = dayInc.reduce((s: number, inc: any) => s + parseFloat(inc.amount), 0)
            const isToday  = day === now.getDate() && month === now.getMonth() + 1 && year === now.getFullYear()
            const isSelected = day === selectedDay
            const hasData  = dayExpT > 0 || dayIncT > 0 || dayBills.length > 0

            return (
              <motion.button
                key={i}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedDay(day === selectedDay ? null : day)}
                className={`min-h-[72px] rounded-xl p-1.5 text-left flex flex-col transition-all border ${
                  isSelected
                    ? 'border-primary/50 bg-primary/10 shadow-md shadow-primary/20'
                    : isToday
                    ? 'border-white/25 bg-white/[0.04]'
                    : hasData
                    ? 'border-white/8 hover:border-white/15 hover:bg-white/[0.03]'
                    : 'border-transparent hover:border-white/8'
                }`}
              >
                <span className={`text-xs font-bold mb-1 block ${
                  isToday ? 'text-primary' : isSelected ? 'text-white' : 'text-white/55'
                }`}>
                  {day}
                  {isToday && <span className="ml-1 text-[8px] bg-primary rounded-full px-1 text-white/90">•</span>}
                </span>
                <div className="flex-1 space-y-0.5 overflow-hidden">
                  {dayExpT > 0 && (
                    <div className="flex items-center gap-0.5 bg-danger/15 rounded px-1 py-0.5">
                      <TrendingDown size={7} className="text-danger flex-shrink-0" />
                      <span className="text-[8px] font-bold text-danger truncate leading-none">
                        {dayExpT >= 1000 ? `${(dayExpT / 1000).toFixed(0)}k` : Math.round(dayExpT)}
                      </span>
                    </div>
                  )}
                  {dayIncT > 0 && (
                    <div className="flex items-center gap-0.5 bg-success/15 rounded px-1 py-0.5">
                      <TrendingUp size={7} className="text-success flex-shrink-0" />
                      <span className="text-[8px] font-bold text-success truncate leading-none">
                        {dayIncT >= 1000 ? `${(dayIncT / 1000).toFixed(0)}k` : Math.round(dayIncT)}
                      </span>
                    </div>
                  )}
                  {dayBills.length > 0 && (
                    <div className="flex items-center gap-0.5 bg-warning/15 rounded px-1 py-0.5">
                      <Bell size={7} className="text-warning flex-shrink-0" />
                      <span className="text-[8px] font-bold text-warning truncate leading-none">
                        {dayBills[0].name.slice(0, 6)}
                      </span>
                    </div>
                  )}
                </div>
              </motion.button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 pt-3 border-t border-white/5">
          {[
            { color: 'bg-danger/40', label: 'Expense' },
            { color: 'bg-success/40', label: 'Income' },
            { color: 'bg-warning/40', label: 'Bill due' },
          ].map(l => (
            <div key={l.label} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-sm ${l.color}`} />
              <span className="text-[10px] text-white/30">{l.label}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Day detail panel */}
      <AnimatePresence>
        {selectedDay && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="card"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-base">
                {MONTH_NAMES[month - 1]} {selectedDay}, {year}
              </h3>
              {(selExp.length > 0 || selInc.length > 0) && (
                <div className="flex items-center gap-2 text-xs">
                  {selInc.length > 0 && (
                    <span className="text-success font-bold">
                      +{fmt(selInc.reduce((s: number, i: any) => s + parseFloat(i.amount), 0))}
                    </span>
                  )}
                  {selExp.length > 0 && (
                    <span className="text-danger font-bold">
                      -{fmt(selExp.reduce((s: number, e: any) => s + parseFloat(e.amount), 0))}
                    </span>
                  )}
                </div>
              )}
            </div>

            {selInc.length === 0 && selExp.length === 0 && selBills.length === 0 ? (
              <div className="flex flex-col items-center py-8 gap-2">
                <Wallet size={28} className="text-white/15" />
                <p className="text-white/30 text-sm">No transactions on this day</p>
              </div>
            ) : (
              <div className="space-y-2">
                {selInc.map((inc: any, idx: number) => (
                  <motion.div
                    key={`inc-${idx}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="flex items-center gap-3 glass px-3.5 py-2.5 rounded-xl border border-success/15"
                  >
                    <div className="w-8 h-8 rounded-xl bg-success/15 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm">{SRC_EMOJI[inc.source] || ''}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold capitalize">{inc.source}</p>
                      <p className="text-white/40 text-xs truncate">{inc.description || 'Income'}</p>
                    </div>
                    <p className="font-black text-success text-sm flex-shrink-0">+{fmt(parseFloat(inc.amount))}</p>
                  </motion.div>
                ))}
                {selExp.map((exp: any, idx: number) => (
                  <motion.div
                    key={`exp-${idx}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: (selInc.length + idx) * 0.04 }}
                    className="flex items-center gap-3 glass px-3.5 py-2.5 rounded-xl border border-danger/15"
                  >
                    <div className="w-8 h-8 rounded-xl bg-danger/15 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm">{CAT_EMOJI[exp.category] || ''}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold capitalize">{exp.category}</p>
                      <p className="text-white/40 text-xs truncate">{exp.description || 'Expense'}</p>
                    </div>
                    <p className="font-black text-danger text-sm flex-shrink-0">-{fmt(parseFloat(exp.amount))}</p>
                  </motion.div>
                ))}
                {selBills.map((b, idx) => (
                  <motion.div
                    key={`bill-${idx}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: (selInc.length + selExp.length + idx) * 0.04 }}
                    className="flex items-center gap-3 glass px-3.5 py-2.5 rounded-xl border border-warning/20"
                  >
                    <div className="w-8 h-8 rounded-xl bg-warning/15 flex items-center justify-center flex-shrink-0">
                      <Bell size={14} className="text-warning" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">{b.name}</p>
                      <p className="text-white/40 text-xs">Bill Reminder</p>
                    </div>
                    <p className="font-black text-warning text-sm flex-shrink-0">{fmt(b.amount)}</p>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
