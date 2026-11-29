import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Trophy, Target, Flame, Star, Clock, TrendingUp, Plus, X,
  CheckCircle2, Lock, Unlock, Gift, Zap, Crown, Medal,
  Calendar, ArrowRight, Sparkles, Users, Award,
} from 'lucide-react'
import toast from 'react-hot-toast'

interface Challenge {
  id: string
  name: string
  description: string
  targetAmount: number
  currentAmount: number
  duration: number // days
  startDate: string
  category: 'savings' | 'no-spend' | 'budget' | 'emergency'
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme'
  icon: string
  color: string
  rewards: string[]
  isCompleted: boolean
  isActive: boolean
  milestones: { amount: number; label: string; reached: boolean }[]
}

const PRESET_CHALLENGES: Omit<Challenge, 'id' | 'currentAmount' | 'startDate' | 'isCompleted' | 'isActive' | 'milestones'>[] = [
  {
    name: '52 Week Savings',
    description: 'Har hafta Rs 100 se start karo, Rs 100 barhao. Saal ke end mein Rs 1,37,800!',
    targetAmount: 137800,
    duration: 365,
    category: 'savings',
    difficulty: 'medium',
    icon: '📅',
    color: '#6366F1',
    rewards: ['Gold Star Badge', 'Financial Warrior Title'],
  },
  {
    name: '₨50,000 Emergency Fund',
    description: '60 din mein Rs 50,000 jama karo emergency ke liye',
    targetAmount: 50000,
    duration: 60,
    category: 'emergency',
    difficulty: 'medium',
    icon: '🛡️',
    color: '#10B981',
    rewards: ['Emergency Shield Badge', 'Safety First Title'],
  },
  {
    name: 'No Spend Week',
    description: '7 din sirf zaroorat ki cheezein kharido, luxury band karo',
    targetAmount: 0,
    duration: 7,
    category: 'no-spend',
    difficulty: 'hard',
    icon: '🚫',
    color: '#EF4444',
    rewards: ['Willpower Master', 'Minimalist Badge'],
  },
  {
    name: '₨1 Lakh Savings',
    description: '90 din mein Rs 1,00,000 jama karo — dream goal!',
    targetAmount: 100000,
    duration: 90,
    category: 'savings',
    difficulty: 'hard',
    icon: '💎',
    color: '#8B5CF6',
    rewards: ['Millionaire Mindset', 'Diamond Badge'],
  },
  {
    name: 'Daily Rs 500 Save',
    description: 'Rozana Rs 500 bachao — 30 din mein Rs 15,000!',
    targetAmount: 15000,
    duration: 30,
    category: 'savings',
    difficulty: 'easy',
    icon: '💰',
    color: '#F59E0B',
    rewards: ['Daily Saver Badge', 'Consistency King'],
  },
  {
    name: 'Ramadan Savings',
    description: 'Is Ramadan Rs 30,000 bachao — zakat aur sadqa ke liye',
    targetAmount: 30000,
    duration: 30,
    category: 'savings',
    difficulty: 'medium',
    icon: '🌙',
    color: '#06B6D4',
    rewards: ['Blessed Saver', 'Ramadan Champion'],
  },
  {
    name: 'Salary Saver',
    description: 'Apni salary ka 30% bachao — 3 mahine ka challenge',
    targetAmount: 90000,
    duration: 90,
    category: 'budget',
    difficulty: 'hard',
    icon: '💼',
    color: '#EC4899',
    rewards: ['Smart Spender', 'Budget Master'],
  },
  {
    name: 'Debt Destroyer',
    description: 'Rs 25,000 ka udhaar wapas karo 45 din mein',
    targetAmount: 25000,
    duration: 45,
    category: 'savings',
    difficulty: 'medium',
    icon: '⚔️',
    color: '#F97316',
    rewards: ['Debt Free Badge', 'Freedom Fighter'],
  },
]

const DIFFICULTY_CONFIG = {
  easy: { label: 'Easy', color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  medium: { label: 'Medium', color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  hard: { label: 'Hard', color: '#EF4444', bg: 'rgba(239,68,68,0.12)' },
  extreme: { label: 'Extreme', color: '#8B5CF6', bg: 'rgba(139,92,246,0.12)' },
}

const CATEGORY_CONFIG = {
  savings: { label: 'Savings', icon: '💰' },
  'no-spend': { label: 'No Spend', icon: '🚫' },
  budget: { label: 'Budget', icon: '📊' },
  emergency: { label: 'Emergency', icon: '🛡️' },
}

export default function SavingsChallengesPage() {
  const [challenges, setChallenges] = useState<Challenge[]>(() => {
    const stored = localStorage.getItem('savings_challenges')
    return stored ? JSON.parse(stored) : []
  })
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null)
  const [showAddMoney, setShowAddMoney] = useState<string | null>(null)

  useEffect(() => {
    localStorage.setItem('savings_challenges', JSON.stringify(challenges))
  }, [challenges])

  const activeChallenges = challenges.filter(c => c.isActive && !c.isCompleted)
  const completedChallenges = challenges.filter(c => c.isCompleted)
  const availableChallenges = PRESET_CHALLENGES.filter(
    p => !challenges.some(c => c.name === p.name)
  )

  const totalSaved = useMemo(() =>
    activeChallenges.reduce((sum, c) => sum + c.currentAmount, 0)
  , [activeChallenges])

  const joinChallenge = (preset: typeof PRESET_CHALLENGES[0]) => {
    const newChallenge: Challenge = {
      ...preset,
      id: Date.now().toString(),
      currentAmount: 0,
      startDate: new Date().toISOString().split('T')[0],
      isCompleted: false,
      isActive: true,
      milestones: [
        { amount: preset.targetAmount * 0.25, label: '25% Done!', reached: false },
        { amount: preset.targetAmount * 0.50, label: 'Halfway!', reached: false },
        { amount: preset.targetAmount * 0.75, label: 'Almost There!', reached: false },
        { amount: preset.targetAmount, label: 'Completed!', reached: false },
      ],
    }
    setChallenges(prev => [...prev, newChallenge])
    toast.success(`${preset.name} challenge joined! 🎉`)
    setShowJoinModal(false)
  }

  const addMoney = (challengeId: string, amount: number) => {
    setChallenges(prev => prev.map(c => {
      if (c.id !== challengeId) return c
      const newAmount = Math.min(c.currentAmount + amount, c.targetAmount)
      const updatedMilestones = c.milestones.map(m => ({
        ...m,
        reached: newAmount >= m.amount,
      }))
      const isCompleted = newAmount >= c.targetAmount
      if (isCompleted) toast.success(`🎉 ${c.name} completed!`)
      return { ...c, currentAmount: newAmount, milestones: updatedMilestones, isCompleted }
    }))
    setShowAddMoney(null)
    toast.success(`₨${amount.toLocaleString()} added! 💰`)
  }

  const deleteChallenge = (id: string) => {
    setChallenges(prev => prev.filter(c => c.id !== id))
    toast.success('Challenge removed')
  }

  const getDaysLeft = (challenge: Challenge) => {
    const start = new Date(challenge.startDate)
    const end = new Date(start.getTime() + challenge.duration * 86400000)
    const now = new Date()
    return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000))
  }

  const getDailyTarget = (challenge: Challenge) => {
    const daysLeft = getDaysLeft(challenge)
    const remaining = challenge.targetAmount - challenge.currentAmount
    return daysLeft > 0 ? Math.ceil(remaining / daysLeft) : 0
  }

  return (
    <div className="p-4 sm:p-5 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Trophy size={24} className="text-warning" />
            Savings Challenges
          </h1>
          <p className="text-white/40 text-sm mt-1">Gamified savings to reach your goals faster</p>
        </div>
        <button onClick={() => setShowJoinModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold btn-primary">
          <Plus size={14} /> Join Challenge
        </button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-success to-emerald-600" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Total Saved</p>
            <p className="text-2xl font-black text-success">₨{totalSaved.toLocaleString()}</p>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-primary to-secondary" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Active Challenges</p>
            <p className="text-2xl font-black text-primary">{activeChallenges.length}</p>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-warning to-amber-600" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Completed</p>
            <p className="text-2xl font-black text-warning">{completedChallenges.length}</p>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05] bg-gradient-to-br from-danger to-rose-600" />
          <div className="relative">
            <p className="text-white/40 text-xs mb-1">Badges Earned</p>
            <p className="text-2xl font-black text-danger">{completedChallenges.length * 2}</p>
          </div>
        </motion.div>
      </div>

      {/* Active Challenges */}
      {activeChallenges.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="mb-6">
          <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
            <Flame size={14} className="text-warning" />
            Active Challenges ({activeChallenges.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeChallenges.map((challenge, i) => {
              const pct = Math.min((challenge.currentAmount / challenge.targetAmount) * 100, 100)
              const daysLeft = getDaysLeft(challenge)
              const dailyTarget = getDailyTarget(challenge)
              const diff = DIFFICULTY_CONFIG[challenge.difficulty]
              return (
                <motion.div key={challenge.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className="card relative overflow-hidden">
                  <div className="absolute inset-0 opacity-[0.06]" style={{ background: `linear-gradient(135deg, ${challenge.color}, transparent)` }} />
                  <div className="relative">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{challenge.icon}</span>
                        <div>
                          <h3 className="font-bold text-sm">{challenge.name}</h3>
                          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: diff.bg, color: diff.color }}>
                            {diff.label}
                          </span>
                        </div>
                      </div>
                      <button onClick={() => deleteChallenge(challenge.id)}
                        className="text-white/20 hover:text-danger transition-colors">
                        <X size={14} />
                      </button>
                    </div>

                    <p className="text-white/50 text-xs mb-4">{challenge.description}</p>

                    {/* Progress Bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-white/60">₨{challenge.currentAmount.toLocaleString()} saved</span>
                        <span className="font-semibold" style={{ color: challenge.color }}>{pct.toFixed(0)}%</span>
                      </div>
                      <div className="h-3 bg-white/5 rounded-full overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                          transition={{ duration: 1, ease: 'easeOut' }}
                          className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${challenge.color}, ${challenge.color}cc)` }} />
                      </div>
                      <p className="text-[10px] text-white/30 mt-1">Target: ₨{challenge.targetAmount.toLocaleString()}</p>
                    </div>

                    {/* Milestones */}
                    <div className="flex gap-1 mb-3">
                      {challenge.milestones.map((m, j) => (
                        <div key={j} className="flex-1 text-center">
                          <div className={`h-1.5 rounded-full ${m.reached ? 'bg-success' : 'bg-white/10'}`} />
                          <p className="text-[8px] text-white/30 mt-0.5">{m.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <div className="glass p-2 rounded-lg text-center">
                        <p className="text-[10px] text-white/40">Days Left</p>
                        <p className="font-bold text-sm text-warning">{daysLeft}</p>
                      </div>
                      <div className="glass p-2 rounded-lg text-center">
                        <p className="text-[10px] text-white/40">Daily Target</p>
                        <p className="font-bold text-sm text-primary">₨{dailyTarget.toLocaleString()}</p>
                      </div>
                      <div className="glass p-2 rounded-lg text-center">
                        <p className="text-[10px] text-white/40">Remaining</p>
                        <p className="font-bold text-sm text-danger">
                          ₨{(challenge.targetAmount - challenge.currentAmount).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    {/* Add Money Button */}
                    <button onClick={() => setShowAddMoney(challenge.id)}
                      className="w-full py-2.5 rounded-xl text-xs font-semibold btn-primary flex items-center justify-center gap-2">
                      <Plus size={14} /> Add Money
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </motion.div>
      )}

      {/* Available Challenges */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
          <Target size={14} className="text-primary" />
          Available Challenges ({availableChallenges.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {availableChallenges.map((preset, i) => {
            const diff = DIFFICULTY_CONFIG[preset.difficulty]
            const cat = CATEGORY_CONFIG[preset.category]
            return (
              <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 + i * 0.05 }}
                className="card hover:border-primary/30 transition-all cursor-pointer"
                onClick={() => joinChallenge(preset)}>
                <div className="flex items-start gap-3 mb-3">
                  <span className="text-3xl">{preset.icon}</span>
                  <div className="flex-1">
                    <h3 className="font-bold text-sm">{preset.name}</h3>
                    <div className="flex gap-2 mt-1">
                      <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: diff.bg, color: diff.color }}>
                        {diff.label}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/50">
                        {cat.icon} {cat.label}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-white/50 text-xs mb-3 line-clamp-2">{preset.description}</p>
                <div className="flex items-center justify-between">
                  <div className="text-xs">
                    <span className="text-white/40">Target: </span>
                    <span className="font-semibold text-success">₨{preset.targetAmount.toLocaleString()}</span>
                  </div>
                  <div className="text-xs">
                    <span className="text-white/40">Duration: </span>
                    <span className="font-semibold text-primary">{preset.duration} days</span>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-white/5">
                  <p className="text-[10px] text-white/30 mb-1">Rewards:</p>
                  <div className="flex gap-1 flex-wrap">
                    {preset.rewards.map((r, j) => (
                      <span key={j} className="text-[9px] px-1.5 py-0.5 rounded bg-warning/10 text-warning">{r}</span>
                    ))}
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      </motion.div>

      {/* Completed Challenges */}
      {completedChallenges.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
          className="mt-6">
          <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
            <Award size={14} className="text-success" />
            Completed ({completedChallenges.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {completedChallenges.map((challenge, i) => (
              <motion.div key={challenge.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1 }}
                className="card border-success/20 relative overflow-hidden">
                <div className="absolute inset-0 opacity-[0.08] bg-gradient-to-br from-success to-emerald-600" />
                <div className="relative flex items-center gap-3">
                  <span className="text-3xl">{challenge.icon}</span>
                  <div className="flex-1">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      {challenge.name}
                      <CheckCircle2 size={14} className="text-success" />
                    </h3>
                    <p className="text-success text-xs">₨{challenge.targetAmount.toLocaleString()} saved!</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-white/30">Earned</p>
                    <div className="flex gap-1">
                      {challenge.rewards.map((r, j) => (
                        <span key={j} className="text-lg" title={r}>🏆</span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Join Modal */}
      <AnimatePresence>
        {showJoinModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setShowJoinModal(false)}>
            <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }}
              className="card w-full max-w-md" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Trophy size={16} className="text-warning" />
                  Join a Challenge
                </h2>
                <button onClick={() => setShowJoinModal(false)} className="text-white/30 hover:text-white"><X size={18} /></button>
              </div>
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {availableChallenges.map((preset, i) => {
                  const diff = DIFFICULTY_CONFIG[preset.difficulty]
                  return (
                    <button key={i} onClick={() => joinChallenge(preset)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-white/5 hover:border-primary/30 transition-all text-left">
                      <span className="text-2xl">{preset.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">{preset.name}</p>
                        <p className="text-white/40 text-xs truncate">{preset.description}</p>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: diff.bg, color: diff.color }}>
                        {diff.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Money Modal */}
      <AnimatePresence>
        {showAddMoney && (
          <AddMoneyModal
            challenge={challenges.find(c => c.id === showAddMoney)!}
            onAdd={(amount) => addMoney(showAddMoney, amount)}
            onClose={() => setShowAddMoney(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function AddMoneyModal({ challenge, onAdd, onClose }: {
  challenge: Challenge
  onAdd: (amount: number) => void
  onClose: () => void
}) {
  const [amount, setAmount] = useState('')
  const remaining = challenge.targetAmount - challenge.currentAmount
  const quickAmounts = [100, 500, 1000, 2000, 5000].filter(a => a <= remaining)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }}
        className="card w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-base">Add Money</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <div className="text-center mb-4">
          <span className="text-4xl mb-2 block">{challenge.icon}</span>
          <p className="text-sm font-semibold">{challenge.name}</p>
          <p className="text-white/40 text-xs">₨{challenge.currentAmount.toLocaleString()} / ₨{challenge.targetAmount.toLocaleString()}</p>
        </div>
        <div className="mb-4">
          <label className="label">Amount (PKR)</label>
          <input type="number" className="input text-center text-xl font-bold" placeholder="500"
            value={amount} onChange={e => setAmount(e.target.value)} min="1" max={remaining} />
        </div>
        <div className="flex flex-wrap gap-2 mb-4">
          {quickAmounts.map(a => (
            <button key={a} onClick={() => setAmount(a.toString())}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 transition-colors">
              ₨{a.toLocaleString()}
            </button>
          ))}
        </div>
        <button onClick={() => { if (amount) onAdd(parseInt(amount)) }}
          disabled={!amount || parseInt(amount) < 1}
          className="w-full py-3 rounded-xl text-sm font-semibold btn-primary disabled:opacity-50">
          Add ₨{amount ? parseInt(amount).toLocaleString() : '0'}
        </button>
      </motion.div>
    </motion.div>
  )
}
