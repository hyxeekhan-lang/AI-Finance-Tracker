import { useState } from 'react'
import { motion } from 'framer-motion'
import { Target, Plus, Trophy, TrendingUp, Trash2 } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

interface Goal {
  id: number; name: string; target: number; current: number; deadline: string; emoji: string
}

const emojis = ['🏠', '🚗', '📱', '✈️', '🎓', '💍', '🎮', '💊', '📦']

export default function SavingsGoalsEnhancedPage() {
  useSeo('Savings Goals — Track Progress Toward Financial Goals | AI Finance Tracker', 'Set savings goals and track your progress. Visualize how close you are to buying a home, car, or anything you dream of.', '/savings-goals-v2')

  const [goals, setGoals] = useState<Goal[]>([
    { id: 1, name: 'iPhone 16', target: 250000, current: 180000, deadline: '2026-12-31', emoji: '📱' },
    { id: 2, name: 'Emergency Fund', target: 500000, current: 320000, deadline: '2027-06-30', emoji: '📦' },
  ])
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [deadline, setDeadline] = useState('')
  const [emoji, setEmoji] = useState('🎯')

  const addGoal = () => {
    if (!name || !target) return
    setGoals(prev => [...prev, {
      id: Date.now(), name, target: parseFloat(target), current: 0,
      deadline: deadline || '2027-12-31', emoji,
    }])
    setName(''); setTarget(''); setDeadline(''); setShowAdd(false)
  }

  const addToGoal = (id: number, amount: number) => {
    setGoals(prev => prev.map(g => g.id === id ? { ...g, current: Math.min(g.current + amount, g.target) } : g))
  }

  const removeGoal = (id: number) => setGoals(prev => prev.filter(g => g.id !== id))

  const totalTarget = goals.reduce((s, g) => s + g.target, 0)
  const totalSaved = goals.reduce((s, g) => s + g.current, 0)

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-yellow-500 to-amber-600 rounded-2xl flex items-center justify-center shadow-lg shadow-yellow-500/25">
            <Target size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🎯 Savings Goals</h1>
            <p className="text-white/40 text-sm">Set goals, track progress, celebrate wins</p>
          </div>
        </div>
      </motion.div>

      {/* Overall progress */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <div className="flex items-center justify-between mb-2">
          <p className="text-white/40 text-xs">Overall Progress</p>
          <p className="text-xs font-bold text-amber-400">{totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(0) : 0}%</p>
        </div>
        <div className="h-3 bg-white/5 rounded-full overflow-hidden">
          <motion.div initial={{ width: 0 }} animate={{ width: `${totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className="h-full bg-gradient-to-r from-yellow-500 to-amber-500 rounded-full" />
        </div>
        <div className="flex justify-between mt-1.5 text-xs text-white/35">
          <span>{fmt(totalSaved)} saved</span>
          <span>{fmt(totalTarget)} total target</span>
        </div>
      </motion.div>

      {/* Goals */}
      <div className="space-y-3 mb-4">
        {goals.map((g, i) => {
          const pct = g.target > 0 ? (g.current / g.target) * 100 : 0
          const daysLeft = Math.max(Math.ceil((new Date(g.deadline).getTime() - Date.now()) / 86400000), 0)
          const monthlyNeeded = daysLeft > 0 ? ((g.target - g.current) / (daysLeft / 30)) : 0
          return (
            <motion.div key={g.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="card">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">{g.emoji}</span>
                <div className="flex-1">
                  <p className="font-bold text-sm">{g.name}</p>
                  <p className="text-white/35 text-xs">{daysLeft} days left • {fmt(Math.round(monthlyNeeded))}/mo needed</p>
                </div>
                <button onClick={() => removeGoal(g.id)} className="text-white/20 hover:text-red-400"><Trash2 size={14} /></button>
              </div>
              {/* Progress bar */}
              <div className="h-2.5 bg-white/5 rounded-full overflow-hidden mb-2">
                <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-400' : 'bg-gradient-to-r from-yellow-500 to-amber-500'}`} />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/40">{fmt(g.current)} / {fmt(g.target)}</span>
                <span className={`font-bold ${pct >= 100 ? 'text-emerald-400' : 'text-amber-400'}`}>{pct.toFixed(0)}%</span>
              </div>
              {/* Quick add buttons */}
              <div className="flex gap-2 mt-3">
                {[1000, 5000, 10000].map(amt => (
                  <button key={amt} onClick={() => addToGoal(g.id, amt)}
                    className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/8 text-white/50 hover:bg-white/10 transition-all">
                    +{fmt(amt)}
                  </button>
                ))}
              </div>
              {pct >= 100 && (
                <div className="mt-2 flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
                  <Trophy size={12} /> Goal reached! 🎉
                </div>
              )}
            </motion.div>
          )
        })}
      </div>

      {showAdd ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card space-y-3">
          <h2 className="font-bold text-sm">New Savings Goal</h2>
          <div className="flex gap-2">
            {emojis.map(e => (
              <button key={e} onClick={() => setEmoji(e)} className={`text-lg p-1 rounded-lg ${emoji === e ? 'bg-white/10 ring-1 ring-amber-400' : 'hover:bg-white/5'}`}>{e}</button>
            ))}
          </div>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Goal name" className="input w-full" />
          <input value={target} onChange={e => setTarget(e.target.value)} placeholder="Target amount" type="number" className="input w-full" />
          <input value={deadline} onChange={e => setDeadline(e.target.value)} type="date" className="input w-full" />
          <div className="flex gap-2">
            <button onClick={addGoal} className="btn-primary text-sm">Create Goal</button>
            <button onClick={() => setShowAdd(false)} className="text-white/50 text-sm px-4">Cancel</button>
          </div>
        </motion.div>
      ) : (
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={15} /> New Goal
        </button>
      )}
    </div>
  )
}
