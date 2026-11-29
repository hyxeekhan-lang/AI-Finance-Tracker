import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Edit2, X, TrendingUp, TrendingDown, DollarSign, Scale } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import toast from 'react-hot-toast'
import {
  useNetWorthStore, ASSET_CATEGORIES, LIABILITY_CATEGORIES,
  type Asset, type Liability, type AssetCategory, type LiabilityCategory,
} from '../../store/netWorthStore'

function fmt(n: number) {
  return '₨' + n.toLocaleString('en-PK')
}

type ModalMode = { kind: 'asset'; data?: Asset } | { kind: 'liability'; data?: Liability } | null

function AssetModal({ data, onClose }: { data?: Asset; onClose: () => void }) {
  const { addAsset, updateAsset } = useNetWorthStore()
  const [form, setForm] = useState({ name: data?.name ?? '', category: data?.category ?? 'cash' as AssetCategory, value: data?.value ?? '' as any })
  const cat = ASSET_CATEGORIES.find(c => c.value === form.category)!
  const handle = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.value || Number(form.value) <= 0) return toast.error('Fill all fields correctly')
    const payload = { name: form.name.trim(), category: form.category, value: Number(form.value) }
    data ? updateAsset(data.id, payload) : addAsset(payload)
    toast.success(data ? 'Asset updated!' : 'Asset added!')
    onClose()
  }
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.93, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.93, y: 20 }}
        className="glass-card w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold">{data ? 'Edit Asset' : 'Add Asset'}</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <form onSubmit={handle} className="space-y-4">
          <div>
            <label className="label">Asset Name</label>
            <input className="input" placeholder="e.g. HBL Savings Account" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Category</label>
            <div className="grid grid-cols-3 gap-1.5">
              {ASSET_CATEGORIES.map(c => (
                <button key={c.value} type="button" onClick={() => setForm(f => ({ ...f, category: c.value }))}
                  className={`px-2 py-2 rounded-xl text-xs font-medium transition-all border ${form.category === c.value ? 'text-white border-opacity-60' : 'border-white/8 text-white/40 hover:text-white hover:border-white/20'}`}
                  style={form.category === c.value ? { background: c.color + '20', color: c.color, borderColor: c.color + '60' } : {}}>
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Value (₨)</label>
            <input type="number" className="input" placeholder="0" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} required min={1} />
          </div>
          <div className="flex gap-2.5 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold glass border border-white/10 text-white/60 hover:text-white transition-colors">Cancel</button>
            <button type="submit" className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all"
              style={{ background: `linear-gradient(135deg,${cat.color},${cat.color}cc)`, boxShadow: `0 4px 14px ${cat.color}35` }}>
              {data ? 'Update' : 'Add Asset'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

function LiabilityModal({ data, onClose }: { data?: Liability; onClose: () => void }) {
  const { addLiability, updateLiability } = useNetWorthStore()
  const [form, setForm] = useState({ name: data?.name ?? '', category: data?.category ?? 'loan' as LiabilityCategory, amount: data?.amount ?? '' as any })
  const handle = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.amount || Number(form.amount) <= 0) return toast.error('Fill all fields correctly')
    const payload = { name: form.name.trim(), category: form.category, amount: Number(form.amount) }
    data ? updateLiability(data.id, payload) : addLiability(payload)
    toast.success(data ? 'Liability updated!' : 'Liability added!')
    onClose()
  }
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.93, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.93, y: 20 }}
        className="glass-card w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold">{data ? 'Edit Liability' : 'Add Liability'}</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <form onSubmit={handle} className="space-y-4">
          <div>
            <label className="label">Liability Name</label>
            <input className="input" placeholder="e.g. Car Loan - Meezan Bank" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Category</label>
            <div className="grid grid-cols-2 gap-1.5">
              {LIABILITY_CATEGORIES.map(c => (
                <button key={c.value} type="button" onClick={() => setForm(f => ({ ...f, category: c.value }))}
                  className={`px-2 py-2 rounded-xl text-xs font-medium transition-all border ${form.category === c.value ? 'text-white border-opacity-60' : 'border-white/8 text-white/40 hover:text-white hover:border-white/20'}`}
                  style={form.category === c.value ? { background: c.color + '20', color: c.color, borderColor: c.color + '60' } : {}}>
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Amount Owed (₨)</label>
            <input type="number" className="input" placeholder="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required min={1} />
          </div>
          <div className="flex gap-2.5 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold glass border border-white/10 text-white/60 hover:text-white transition-colors">Cancel</button>
            <button type="submit" className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-danger to-red-600">
              {data ? 'Update' : 'Add Liability'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

export default function NetWorthPage() {
  const { assets, liabilities, removeAsset, removeLiability } = useNetWorthStore()
  const [modal, setModal] = useState<ModalMode>(null)

  const totalAssets      = assets.reduce((s, a) => s + a.value, 0)
  const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0)
  const netWorth         = totalAssets - totalLiabilities
  const isPositive       = netWorth >= 0

  const assetChartData = ASSET_CATEGORIES.map(c => ({
    name: c.label, value: assets.filter(a => a.category === c.value).reduce((s, a) => s + a.value, 0), color: c.color,
  })).filter(d => d.value > 0)

  const liabilityChartData = LIABILITY_CATEGORIES.map(c => ({
    name: c.label, value: liabilities.filter(l => l.category === c.value).reduce((s, l) => s + l.amount, 0), color: c.color,
  })).filter(d => d.value > 0)

  return (
    <div className="p-5 md:p-6 max-w-5xl mx-auto">
      <AnimatePresence>
        {modal?.kind === 'asset'      && <AssetModal      data={modal.data}      onClose={() => setModal(null)} />}
        {modal?.kind === 'liability'  && <LiabilityModal  data={modal.data}      onClose={() => setModal(null)} />}
      </AnimatePresence>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)' }}>
            <Scale size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">💳</span>Net Worth</h1>
            <p className="text-white/40 text-sm">Track your total assets and liabilities</p>
          </div>
        </div>
      </motion.div>

      {/* Net Worth Summary */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Total Assets',      emoji: '📈', value: totalAssets,      icon: TrendingUp,   color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
          { label: 'Total Liabilities', emoji: '📉', value: totalLiabilities, icon: TrendingDown, color: '#EF4444', bg: 'rgba(239,68,68,0.1)'  },
          { label: 'Net Worth',         emoji: '💳', value: netWorth,         icon: DollarSign,   color: isPositive ? '#6366F1' : '#F97316', bg: isPositive ? 'rgba(99,102,241,0.1)' : 'rgba(249,115,22,0.1)' },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
            className="glass-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: s.bg }}>
              <s.icon size={22} style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-white/40 text-xs mb-1"><span aria-hidden="true" className="mr-1">{s.emoji}</span>{s.label}</p>
              <p className="text-xl font-black" style={{ color: s.color }}>{fmt(Math.abs(s.value))}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Assets + Liabilities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Assets */}
        <motion.div initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-success flex items-center gap-2"><TrendingUp size={16} /> Assets</h2>
            <button onClick={() => setModal({ kind: 'asset' })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#10B981,#059669)' }}>
              <Plus size={13} /> Add Asset
            </button>
          </div>

          {assets.length > 0 && (
            <div className="glass-card p-4 mb-3">
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={assetChartData} cx="50%" cy="50%" outerRadius={65} dataKey="value" strokeWidth={0}>
                    {assetChartData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => fmt(v)} contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#f8fafc', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-2">
            {assets.length === 0 ? (
              <div className="glass-card p-8 text-center">
                <TrendingUp size={28} className="text-white/15 mx-auto mb-2" />
                <p className="text-white/30 text-sm">No assets added yet</p>
              </div>
            ) : assets.map((a, i) => {
              const cat = ASSET_CATEGORIES.find(c => c.value === a.category)!
              return (
                <motion.div key={a.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                  className="glass-card p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0" style={{ background: cat.color + '20' }}>
                    {cat.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{a.name}</p>
                    <p className="text-xs text-white/35">{cat.label}</p>
                  </div>
                  <p className="font-black text-success text-sm">{fmt(a.value)}</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setModal({ kind: 'asset', data: a })} className="p-1.5 rounded-lg text-white/25 hover:text-primary hover:bg-primary/10 transition-all"><Edit2 size={13} /></button>
                    <button onClick={() => { removeAsset(a.id); toast.success('Removed') }} className="p-1.5 rounded-lg text-white/25 hover:text-danger hover:bg-danger/10 transition-all"><Trash2 size={13} /></button>
                  </div>
                </motion.div>
              )
            })}
            {assets.length > 0 && (
              <div className="glass rounded-xl px-4 py-2.5 flex items-center justify-between border border-success/20">
                <span className="text-xs font-semibold text-white/50"><span aria-hidden="true" className="mr-1">📈</span>Total Assets</span>
                <span className="font-black text-success">{fmt(totalAssets)}</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* Liabilities */}
        <motion.div initial={{ opacity: 0, x: 15 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-danger flex items-center gap-2"><TrendingDown size={16} /> Liabilities</h2>
            <button onClick={() => setModal({ kind: 'liability' })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#EF4444,#DC2626)' }}>
              <Plus size={13} /> Add Liability
            </button>
          </div>

          {liabilities.length > 0 && (
            <div className="glass-card p-4 mb-3">
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={liabilityChartData} cx="50%" cy="50%" outerRadius={65} dataKey="value" strokeWidth={0}>
                    {liabilityChartData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => fmt(v)} contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#f8fafc', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-2">
            {liabilities.length === 0 ? (
              <div className="glass-card p-8 text-center">
                <TrendingDown size={28} className="text-white/15 mx-auto mb-2" />
                <p className="text-white/30 text-sm">No liabilities added yet</p>
              </div>
            ) : liabilities.map((l, i) => {
              const cat = LIABILITY_CATEGORIES.find(c => c.value === l.category)!
              return (
                <motion.div key={l.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                  className="glass-card p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0" style={{ background: cat.color + '20' }}>
                    {cat.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{l.name}</p>
                    <p className="text-xs text-white/35">{cat.label}</p>
                  </div>
                  <p className="font-black text-danger text-sm">{fmt(l.amount)}</p>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setModal({ kind: 'liability', data: l })} className="p-1.5 rounded-lg text-white/25 hover:text-primary hover:bg-primary/10 transition-all"><Edit2 size={13} /></button>
                    <button onClick={() => { removeLiability(l.id); toast.success('Removed') }} className="p-1.5 rounded-lg text-white/25 hover:text-danger hover:bg-danger/10 transition-all"><Trash2 size={13} /></button>
                  </div>
                </motion.div>
              )
            })}
            {liabilities.length > 0 && (
              <div className="glass rounded-xl px-4 py-2.5 flex items-center justify-between border border-danger/20">
                <span className="text-xs font-semibold text-white/50"><span aria-hidden="true" className="mr-1">📉</span>Total Liabilities</span>
                <span className="font-black text-danger">{fmt(totalLiabilities)}</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Net Worth bar */}
      {(assets.length > 0 || liabilities.length > 0) && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
          className="mt-6 glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-bold text-sm"><span aria-hidden="true" className="mr-1">📊</span>Net Worth Breakdown</span>
            <span className={`font-black text-lg ${isPositive ? 'text-success' : 'text-danger'}`}>
              {isPositive ? '+' : '-'}{fmt(Math.abs(netWorth))}
            </span>
          </div>
          <div className="flex rounded-full overflow-hidden h-4 gap-0.5">
            {totalAssets > 0 && (
              <div className="bg-success transition-all" style={{ width: `${(totalAssets / (totalAssets + totalLiabilities)) * 100}%` }} />
            )}
            {totalLiabilities > 0 && (
              <div className="bg-danger transition-all" style={{ width: `${(totalLiabilities / (totalAssets + totalLiabilities)) * 100}%` }} />
            )}
          </div>
          <div className="flex items-center gap-4 mt-2 text-xs text-white/40">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-success inline-block" />Assets {totalAssets > 0 ? Math.round((totalAssets / (totalAssets + totalLiabilities)) * 100) : 0}%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-danger inline-block" />Liabilities {totalLiabilities > 0 ? Math.round((totalLiabilities / (totalAssets + totalLiabilities)) * 100) : 0}%</span>
          </div>
        </motion.div>
      )}
    </div>
  )
}
