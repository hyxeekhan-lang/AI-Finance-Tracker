import { useState } from 'react'
import { motion } from 'framer-motion'
import { Layers, Plus, Wallet, CreditCard, Building2, Smartphone, Trash2 } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

interface Account {
  id: number; name: string; type: string; balance: number; icon: string; color: string
}

const accountTypes: Record<string, { icon: any; color: string }> = {
  'Bank Account': { icon: Building2, color: 'from-blue-500 to-indigo-600' },
  'Cash': { icon: Wallet, color: 'from-emerald-500 to-teal-600' },
  'Credit Card': { icon: CreditCard, color: 'from-rose-500 to-pink-600' },
  'E-Wallet': { icon: Smartphone, color: 'from-amber-500 to-orange-600' },
}

export default function MultiAccountPage() {
  useSeo('Multi-Account Management — Track All Wallets | AI Finance Tracker', 'Manage multiple bank accounts, cash wallets, credit cards, and e-wallets in one place. See your total net worth across all accounts.', '/multi-account')

  const [accounts, setAccounts] = useState<Account[]>([
    { id: 1, name: 'HBL Current', type: 'Bank Account', balance: 125000, icon: 'Building2', color: 'from-blue-500 to-indigo-600' },
    { id: 2, name: 'Cash at Home', type: 'Cash', balance: 15000, icon: 'Wallet', color: 'from-emerald-500 to-teal-600' },
    { id: 3, name: 'JazzCash', type: 'E-Wallet', balance: 8500, icon: 'Smartphone', color: 'from-amber-500 to-orange-600' },
  ])
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState('Bank Account')
  const [balance, setBalance] = useState('')

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0)

  const addAccount = () => {
    if (!name || !balance) return
    const t = accountTypes[type] || accountTypes['Bank Account']
    setAccounts(prev => [...prev, { id: Date.now(), name, type, balance: parseFloat(balance), icon: t.icon.name, color: t.color }])
    setName(''); setBalance(''); setShowAdd(false)
  }

  const removeAccount = (id: number) => setAccounts(prev => prev.filter(a => a.id !== id))

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-sky-500 to-cyan-600 rounded-2xl flex items-center justify-center shadow-lg shadow-sky-500/25">
            <Layers size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">💳 Multi-Account</h1>
            <p className="text-white/40 text-sm">All your wallets, one view</p>
          </div>
        </div>
      </motion.div>

      {/* Total */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="card text-center mb-6 border border-white/10">
        <p className="text-white/40 text-xs font-semibold uppercase tracking-widest mb-1">Total Balance</p>
        <p className="text-3xl font-black text-emerald-400">{fmt(totalBalance)}</p>
        <p className="text-white/30 text-xs mt-1">{accounts.length} account{accounts.length !== 1 ? 's' : ''}</p>
      </motion.div>

      {/* Accounts list */}
      <div className="space-y-2 mb-4">
        {accounts.map((a, i) => {
          const IconComp = accountTypes[a.type]?.icon || Wallet
          return (
            <motion.div key={a.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
              className="card flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${a.color} flex items-center justify-center flex-shrink-0`}>
                <IconComp size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{a.name}</p>
                <p className="text-white/35 text-xs">{a.type}</p>
              </div>
              <p className="font-bold text-sm">{fmt(a.balance)}</p>
              <button onClick={() => removeAccount(a.id)} className="text-white/20 hover:text-red-400 ml-2"><Trash2 size={14} /></button>
            </motion.div>
          )
        })}
      </div>

      {showAdd ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card space-y-3">
          <h2 className="font-bold text-sm">Add Account</h2>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Account name" className="input w-full" />
          <select value={type} onChange={e => setType(e.target.value)} className="input w-full">
            {Object.keys(accountTypes).map(t => <option key={t}>{t}</option>)}
          </select>
          <input value={balance} onChange={e => setBalance(e.target.value)} placeholder="Current balance" type="number" className="input w-full" />
          <div className="flex gap-2">
            <button onClick={addAccount} className="btn-primary text-sm">Add</button>
            <button onClick={() => setShowAdd(false)} className="text-white/50 text-sm px-4">Cancel</button>
          </div>
        </motion.div>
      ) : (
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={15} /> Add Account
        </button>
      )}
    </div>
  )
}
