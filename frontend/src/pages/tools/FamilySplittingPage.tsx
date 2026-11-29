import { useState } from 'react'
import { motion } from 'framer-motion'
import { Users, Plus, Calculator, Trash2, CheckCircle2 } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

interface SplitEntry {
  id: number; name: string; share: number; paid: number
}

export default function FamilySplittingPage() {
  useSeo('Family Expense Splitting — Split Bills with Family | AI Finance Tracker', 'Split shared expenses with family members fairly. Track who paid what and who owes whom. Perfect for joint family finances in Pakistan.', '/family-splitting')

  const [totalBill, setTotalBill] = useState('')
  const [members, setMembers] = useState<SplitEntry[]>([
    { id: 1, name: 'You', share: 0, paid: 0 },
    { id: 2, name: 'Spouse', share: 0, paid: 0 },
  ])
  const [newName, setNewName] = useState('')

  const bill = parseFloat(totalBill) || 0
  const equalShare = members.length > 0 ? bill / members.length : 0

  const setPaid = (id: number, val: string) => {
    setMembers(prev => prev.map(m => m.id === id ? { ...m, paid: parseFloat(val) || 0 } : m))
  }

  const addMember = () => {
    if (!newName.trim()) return
    setMembers(prev => [...prev, { id: Date.now(), name: newName.trim(), share: 0, paid: 0 }])
    setNewName('')
  }

  const removeMember = (id: number) => setMembers(prev => prev.filter(m => m.id !== id))

  // Calculate balances: each person should pay equalShare
  const balances = members.map(m => ({ ...m, balance: m.paid - equalShare }))
  const netBalances = balances.filter(b => Math.abs(b.balance) > 0.5)

  // Simple settlement: who owes whom
  const settlements: string[] = []
  const debtors = netBalances.filter(b => b.balance < 0).map(b => ({ ...b, balance: Math.abs(b.balance) }))
  const creditors = netBalances.filter(b => b.balance > 0)
  let di = 0, ci = 0
  while (di < debtors.length && ci < creditors.length) {
    const amt = Math.min(debtors[di].balance, creditors[ci].balance)
    if (amt > 0.5) {
      settlements.push(`${debtors[di].name} pays ${creditors[ci].name} ${fmt(amt)}`)
    }
    debtors[di].balance -= amt
    creditors[ci].balance -= amt
    if (debtors[di].balance < 0.5) di++
    if (creditors[ci].balance < 0.5) ci++
  }

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-pink-500 to-rose-600 rounded-2xl flex items-center justify-center shadow-lg shadow-pink-500/25">
            <Users size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">👨‍👩‍👧‍👦 Family Splitting</h1>
            <p className="text-white/40 text-sm">Split shared expenses fairly with family</p>
          </div>
        </div>
      </motion.div>

      {/* Total bill */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-5">
        <label className="text-xs text-white/50 font-semibold mb-1.5 block">Total Bill Amount</label>
        <input type="number" min="0" value={totalBill} onChange={e => setTotalBill(e.target.value)}
          placeholder="e.g. 5000" className="input w-full text-lg" />
        {bill > 0 && (
          <p className="text-white/40 text-xs mt-2">Equal share per person: <span className="text-pink-400 font-bold">{fmt(equalShare)}</span></p>
        )}
      </motion.div>

      {/* Members */}
      <div className="space-y-2 mb-4">
        {members.map((m, i) => (
          <motion.div key={m.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
            className="card flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center flex-shrink-0 text-white text-sm font-bold">
              {m.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{m.name}</p>
              <p className="text-white/35 text-xs">Share: {fmt(equalShare)}</p>
            </div>
            <div className="flex items-center gap-2">
              <input type="number" min="0" placeholder="Paid" value={m.paid || ''} onChange={e => setPaid(m.id, e.target.value)}
                className="input w-24 text-sm text-right" />
              {members.length > 2 && (
                <button onClick={() => removeMember(m.id)} className="text-white/20 hover:text-red-400"><Trash2 size={14} /></button>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add member */}
      <div className="flex gap-2 mb-6">
        <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Member name"
          className="input flex-1" onKeyDown={e => e.key === 'Enter' && addMember()} />
        <button onClick={addMember} className="btn-primary text-sm px-4 flex items-center gap-1">
          <Plus size={14} /> Add
        </button>
      </div>

      {/* Settlements */}
      {settlements.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card">
          <h2 className="font-bold text-sm mb-3 flex items-center gap-2">
            <CheckCircle2 size={14} className="text-emerald-400" /> Settlement Summary
          </h2>
          <div className="space-y-2">
            {settlements.map((s, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <Calculator size={14} className="text-pink-400" />
                <span>{s}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}
