import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Users2, Plus, Trash2, X, Calendar, Coins, Trophy, Clock } from 'lucide-react'
import toast from 'react-hot-toast'
import { ledgerAPI } from '../../services/api'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

function monthsElapsed(startDate: string) {
  const start = new Date(startDate)
  const now = new Date()
  return Math.max((now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()) + 1, 0)
}

function turnDate(startDate: string, turn: number) {
  const d = new Date(startDate)
  d.setMonth(d.getMonth() + turn - 1)
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

function CommitteeModal({ initial, onClose }: { initial?: any; onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    name: initial?.name || '',
    monthly_amount: initial?.monthly_amount || '',
    members_count: initial?.members_count || '',
    my_turn: initial?.my_turn || '',
    start_date: initial?.start_date || new Date().toISOString().slice(0, 10),
    notes: initial?.notes || '',
  })

  const mut = useMutation({
    mutationFn: (data: any) => initial
      ? ledgerAPI.updateCommittee(initial.id, data)
      : ledgerAPI.createCommittee(data),
    onSuccess: () => {
      toast.success(initial ? 'Committee updated!' : 'Committee added! 🎉')
      qc.invalidateQueries({ queryKey: ['committees'] })
      onClose()
    },
    onError: (e: any) => toast.error(e?.response?.data ? String(Object.values(e.response.data).flat()[0]) : 'Failed'),
  })

  const submit = () => {
    if (!form.name || !form.monthly_amount || !form.members_count || !form.my_turn) {
      toast.error('Name, amount, members and your turn are all required')
      return
    }
    mut.mutate({ ...form, monthly_amount: parseFloat(form.monthly_amount), members_count: parseInt(form.members_count), my_turn: parseInt(form.my_turn) })
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" style={{ backdropFilter: 'blur(6px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div initial={{ scale: 0.92, y: 16 }} animate={{ scale: 1, y: 0 }}
        className="card w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-base">{initial ? 'Edit Committee' : 'New Committee (BC)'}</h3>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-3.5">
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1.5 block">Committee Name</label>
            <input className="input w-full" placeholder="e.g. Office BC, Family Committee" value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">Monthly Amount (₨)</label>
              <input type="number" min="0" className="input w-full" placeholder="10000" value={form.monthly_amount}
                onChange={e => setForm({ ...form, monthly_amount: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">Total Members</label>
              <input type="number" min="2" className="input w-full" placeholder="10" value={form.members_count}
                onChange={e => setForm({ ...form, members_count: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">Your Turn (month #)</label>
              <input type="number" min="1" className="input w-full" placeholder="4" value={form.my_turn}
                onChange={e => setForm({ ...form, my_turn: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">Start Date</label>
              <input type="date" className="input w-full" value={form.start_date}
                onChange={e => setForm({ ...form, start_date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1.5 block">Notes (optional)</label>
            <input className="input w-full" placeholder="e.g. Organised by Ahmed" value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })} />
          </div>
          <button onClick={submit} disabled={mut.isPending}
            className="btn-primary w-full mt-2 disabled:opacity-50">
            {mut.isPending ? 'Saving...' : initial ? 'Update Committee' : 'Add Committee'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function CommitteePage() {
  useSeo('Committee (BC) Manager — Track ROSCA Committees | AI Finance Tracker', 'Manage your committees (BC/ROSCA) — track turns, monthly amounts, pool values, and progress. Free committee manager for Pakistan.', '/dashboard/committee', true, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Committee Manager', url: '/dashboard/committee' },
    ],
  })

  const qc = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['committees'],
    queryFn: () => ledgerAPI.committees().then(r => r.data),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => ledgerAPI.deleteCommittee(id),
    onSuccess: () => { toast.success('Committee deleted'); qc.invalidateQueries({ queryKey: ['committees'] }) },
  })

  const committees: any[] = data?.results || data || []
  const active = committees.filter(c => c.is_active)
  const totalMonthly = active.reduce((s, c) => s + parseFloat(c.monthly_amount), 0)
  const totalPool = active.reduce((s, c) => s + parseFloat(c.monthly_amount) * c.members_count, 0)

  return (
    <div className="p-5 md:p-6 max-w-6xl mx-auto">
      <AnimatePresence>
        {(showModal || editing) && (
          <CommitteeModal initial={editing} onClose={() => { setShowModal(false); setEditing(null) }} />
        )}
      </AnimatePresence>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-violet-500/25">
              <Users2 size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">🤝</span>Committee (BC) Manager</h1>
              <p className="text-white/40 text-sm">Track all your committees in one place</p>
            </div>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> New Committee
          </button>
        </div>
      </motion.div>

      {/* Explanatory content for SEO & user education */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2"><Users2 size={14} className="text-violet-400" /> How Committee (BC/ROSCA) Tracking Works</h2>
        <div className="space-y-2 text-white/40 text-sm leading-relaxed">
          <p>A <strong>Committee (BC — Ballot Committee)</strong>, also known as a <strong>ROSCA (Rotating Savings and Credit Association)</strong>, is a popular informal savings mechanism in Pakistan. A group of members contributes a fixed amount monthly, and each month one member receives the entire pool (the "turn"). This repeats until everyone has received their turn once.</p>
          <p><strong>What this tool tracks:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-4 text-white/35 text-xs">
            <li><strong>Monthly amount:</strong> How much each member pays every month</li>
            <li><strong>Total members:</strong> Number of participants (also the number of months in a cycle)</li>
            <li><strong>Your turn:</strong> Which month number you receive the pool (1 = first, N = last)</li>
            <li><strong>Start date:</strong> When the committee began — used to calculate progress</li>
            <li><strong>Progress bar:</strong> Visual indicator of elapsed months vs total</li>
            <li><strong>Pool value:</strong> The lump sum you'll receive on your turn (monthly × members)</li>
            <li><strong>Paid so far:</strong> Total you've contributed to date</li>
          </ul>
          <p><strong>Status badges:</strong> "Turn Pending" = you haven't received your pool yet. "Turn Received" = you got your turn. "Completed" = the full cycle is done.</p>
          <p><strong>Why it matters:</strong> Committees are a major financial commitment for many Pakistani households. Tracking multiple committees, their progress, and your cash flow helps avoid missed payments and plan for when you receive your lump sum.</p>
        </div>
      </motion.div>

      {/* Summary */}
      {active.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="card"><p className="text-white/40 text-xs mb-1">Active Committees</p><p className="text-2xl font-black">{active.length}</p></div>
          <div className="card"><p className="text-white/40 text-xs mb-1">Monthly Commitment</p><p className="text-2xl font-black text-warning">{fmt(totalMonthly)}</p></div>
          <div className="card"><p className="text-white/40 text-xs mb-1">Total Pool Value</p><p className="text-2xl font-black text-success">{fmt(totalPool)}</p></div>
        </motion.div>
      )}

      {/* List */}
      {isLoading ? (
        <p className="text-white/30 text-sm text-center py-16">Loading committees...</p>
      ) : committees.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card text-center py-14">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center mb-4">
            <Users2 size={26} className="text-violet-400" />
          </div>
          <p className="font-bold mb-1">No committees yet</p>
          <p className="text-white/35 text-sm mb-5">Add your first committee — pool, turn and progress all tracked</p>
          <button onClick={() => setShowModal(true)} className="btn-primary inline-flex items-center gap-2">
            <Plus size={15} /> Add Your First Committee
          </button>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {committees.map((c, i) => {
            const elapsed = Math.min(monthsElapsed(c.start_date), c.members_count)
            const progress = (elapsed / c.members_count) * 100
            const pool = parseFloat(c.monthly_amount) * c.members_count
            const paidSoFar = parseFloat(c.monthly_amount) * elapsed
            const myTurnDone = elapsed >= c.my_turn
            const done = elapsed >= c.members_count
            return (
              <motion.div key={c.id}
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                className="card relative overflow-hidden">
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold truncate">{c.name}</h3>
                      {done ? <span className="badge badge-success text-[9px]">COMPLETED</span>
                        : myTurnDone ? <span className="badge badge-primary text-[9px]">TURN RECEIVED</span>
                        : <span className="badge badge-warning text-[9px]">TURN PENDING</span>}
                    </div>
                    {c.notes && <p className="text-white/30 text-xs mt-0.5 truncate">{c.notes}</p>}
                  </div>
                  <button onClick={() => { if (confirm(`"${c.name}" ?`)) delMut.mutate(c.id) }}
                    className="text-white/20 hover:text-danger transition-colors flex-shrink-0 ml-2">
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-3 text-xs">
                  <div className="glass rounded-lg px-3 py-2 border border-white/5">
                    <p className="text-white/35 flex items-center gap-1"><Coins size={10} /> Monthly</p>
                    <p className="font-bold text-sm">{fmt(parseFloat(c.monthly_amount))}</p>
                  </div>
                  <div className="glass rounded-lg px-3 py-2 border border-white/5">
                    <p className="text-white/35 flex items-center gap-1"><Trophy size={10} /> Pool (on your turn)</p>
                    <p className="font-bold text-sm text-success">{fmt(pool)}</p>
                  </div>
                  <div className="glass rounded-lg px-3 py-2 border border-white/5">
                    <p className="text-white/35 flex items-center gap-1"><Clock size={10} /> Your Turn</p>
                    <p className="font-bold text-sm">#{c.my_turn} · {turnDate(c.start_date, c.my_turn)}</p>
                  </div>
                  <div className="glass rounded-lg px-3 py-2 border border-white/5">
                    <p className="text-white/35 flex items-center gap-1"><Calendar size={10} /> Paid So Far</p>
                    <p className="font-bold text-sm text-warning">{fmt(paidSoFar)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-white/35 mb-1.5">
                  <span>Month {elapsed} of {c.members_count}</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.8 }}
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-400" />
                </div>

                <button onClick={() => setEditing(c)}
                  className="mt-3 text-xs text-violet-300 hover:text-violet-200 transition-colors font-semibold">
                  Edit details →
                </button>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Product schema for Committee (BC) Manager tool */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'AI Finance Tracker — Committee (BC) Manager',
            operatingSystem: 'Web',
            applicationCategory: 'FinanceApplication',
            description: 'Free committee manager for Pakistan. Track ROSCA/BC committees — monthly amounts, member counts, your turn number, start dates, progress tracking, and pool values.',
            featureList: [
              'Track multiple committees (BC/ROSCA)',
              'Monthly contribution amount per member',
              'Total members and your turn number',
              'Progress tracking with visual indicators',
              'Pool value calculation on your turn',
              'Notes field for organiser details',
            ],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'PKR' },
            url: 'https://aifinancepk.site/dashboard/committee',
          })
        }}
      />
    </div>
  )
}
