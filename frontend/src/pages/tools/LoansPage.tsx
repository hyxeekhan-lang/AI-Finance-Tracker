import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { HeartHandshake, Plus, Trash2, X, ArrowUpRight, ArrowDownLeft, CheckCircle, RotateCcw, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import { ledgerAPI } from '../../services/api'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

function LoanModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    person_name: '', direction: 'lent', amount: '', description: '',
    date: new Date().toISOString().slice(0, 10), due_date: '',
  })

  const mut = useMutation({
    mutationFn: (data: any) => ledgerAPI.createLoan(data),
    onSuccess: () => {
      toast.success('Entry added!')
      qc.invalidateQueries({ queryKey: ['loans'] })
      onClose()
    },
    onError: () => toast.error('Failed — please try again'),
  })

  const submit = () => {
    if (!form.person_name || !form.amount) {
      toast.error('Name and amount are required')
      return
    }
    const payload: any = { ...form, amount: parseFloat(form.amount) }
    if (!payload.due_date) delete payload.due_date
    mut.mutate(payload)
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" style={{ backdropFilter: 'blur(6px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div initial={{ scale: 0.92, y: 16 }} animate={{ scale: 1, y: 0 }}
        className="card w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-base">New Loan Entry</h3>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-3.5">
          {/* Direction */}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setForm({ ...form, direction: 'lent' })}
              className={`p-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                form.direction === 'lent' ? 'border-success/50 bg-success/10 text-success' : 'border-white/10 text-white/50'}`}>
              <ArrowUpRight size={15} /> I Lent
            </button>
            <button onClick={() => setForm({ ...form, direction: 'borrowed' })}
              className={`p-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                form.direction === 'borrowed' ? 'border-danger/50 bg-danger/10 text-danger' : 'border-white/10 text-white/50'}`}>
              <ArrowDownLeft size={15} /> I Borrowed
            </button>
          </div>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1.5 block">
              {form.direction === 'lent' ? 'Who did you lend to?' : 'Who did you borrow from?'}
            </label>
            <input className="input w-full" placeholder="Person's name" value={form.person_name}
              onChange={e => setForm({ ...form, person_name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">Amount (₨)</label>
              <input type="number" min="0" className="input w-full" placeholder="5000" value={form.amount}
                onChange={e => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">Date</label>
              <input type="date" className="input w-full" value={form.date}
                onChange={e => setForm({ ...form, date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1.5 block">Return Date (optional)</label>
            <input type="date" className="input w-full" value={form.due_date}
              onChange={e => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1.5 block">Note (optional)</label>
            <input className="input w-full" placeholder="e.g. for a wedding, shop inventory" value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>
          <button onClick={submit} disabled={mut.isPending} className="btn-primary w-full mt-2 disabled:opacity-50">
            {mut.isPending ? 'Saving...' : 'Add Entry'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function LoansPage() {
  useSeo('Loans & Lending Tracker — Track Udhaar & Borrowed | AI Finance Tracker', 'Track money you lent or borrowed with due dates and settle status. Free loans manager for Pakistan.', '/dashboard/loans', true, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Loans Tracker', url: '/dashboard/loans' },
    ],
  })

  const qc = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [tab, setTab] = useState<'lent' | 'borrowed'>('lent')

  const { data, isLoading } = useQuery({
    queryKey: ['loans'],
    queryFn: () => ledgerAPI.loans().then(r => r.data),
  })

  const settleMut = useMutation({
    mutationFn: (id: string) => ledgerAPI.settleLoan(id),
    onSuccess: (r: any) => {
      toast.success(r.data.is_settled ? 'Marked as settled ✅' : 'Marked as unsettled')
      qc.invalidateQueries({ queryKey: ['loans'] })
    },
  })
  const delMut = useMutation({
    mutationFn: (id: string) => ledgerAPI.deleteLoan(id),
    onSuccess: () => { toast.success('Entry deleted'); qc.invalidateQueries({ queryKey: ['loans'] }) },
  })

  const loans: any[] = data?.results || data || []
  const lent = loans.filter(l => l.direction === 'lent')
  const borrowed = loans.filter(l => l.direction === 'borrowed')
  const lentPending = lent.filter(l => !l.is_settled).reduce((s, l) => s + parseFloat(l.amount), 0)
  const borrowedPending = borrowed.filter(l => !l.is_settled).reduce((s, l) => s + parseFloat(l.amount), 0)
  const shown = tab === 'lent' ? lent : borrowed
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="p-5 md:p-6 max-w-5xl mx-auto">
      <AnimatePresence>{showModal && <LoanModal onClose={() => setShowModal(false)} />}</AnimatePresence>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/25">
              <HeartHandshake size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">💸</span>Loans & Lending</h1>
              <p className="text-white/40 text-sm">Track who you lent to and who you borrowed from — never forget</p>
            </div>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> New Entry
          </button>
        </div>
      </motion.div>

      {/* Explanatory content for SEO & user education */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2"><HeartHandshake size={14} className="text-amber-400" /> How Loans & Lending Tracking Works</h2>
        <div className="space-y-2 text-white/40 text-sm leading-relaxed">
          <p>In Pakistan, <strong>udhaar (informal lending/borrowing)</strong> is extremely common — from lending to friends/family to shop credit. This tool helps you track every rupee you've lent or borrowed so nothing slips through the cracks.</p>
          <p><strong>Two separate views:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-4 text-white/35 text-xs">
            <li><strong>I Lent (green):</strong> Money others owe you. Track who, how much, when, and the due date.</li>
            <li><strong>I Borrowed (red):</strong> Money you owe others. Same fields — keeps your liabilities visible.</li>
          </ul>
          <p><strong>Key features:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-4 text-white/35 text-xs">
            <li><strong>Due dates with overdue detection:</strong> Entries past their due date show a red "OVERDUE" badge automatically.</li>
            <li><strong>Settle/Unsettle toggle:</strong> Mark as settled when paid/received, or unmark if a payment bounces.</li>
            <li><strong>Description field:</strong> Add context — "for wedding", "shop inventory", "emergency", etc.</li>
            <li><strong>Summary cards:</strong> Instant totals for pending lent, pending borrowed, and counts.</li>
          </ul>
          <p><strong>Why it matters:</strong> Informal loans are often interest-free but rely on trust. Forgetting a small loan can strain relationships. This tracker gives you a single source of truth — no more "did I lend Ahmed ₨5,000 or ₨8,000?"</p>
          <p><strong>Tip:</strong> Enter the date the loan was given, not today's date. The due date is optional but recommended for overdue alerts.</p>
        </div>
      </motion.div>

      {/* Summary */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="card border border-success/15">
          <p className="text-white/40 text-xs mb-1 flex items-center gap-1.5"><ArrowUpRight size={12} className="text-success" /> Owed To You</p>
          <p className="text-2xl font-black text-success">{fmt(lentPending)}</p>
          <p className="text-white/25 text-[10px] mt-0.5">{lent.filter(l => !l.is_settled).length} pending · {lent.length} total</p>
        </div>
        <div className="card border border-danger/15">
          <p className="text-white/40 text-xs mb-1 flex items-center gap-1.5"><ArrowDownLeft size={12} className="text-danger" /> You Owe</p>
          <p className="text-2xl font-black text-danger">{fmt(borrowedPending)}</p>
          <p className="text-white/25 text-[10px] mt-0.5">{borrowed.filter(l => !l.is_settled).length} pending · {borrowed.length} total</p>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab('lent')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === 'lent' ? 'bg-success/15 text-success border border-success/30' : 'text-white/40 border border-white/8'}`}>
          I Lent ({lent.length})
        </button>
        <button onClick={() => setTab('borrowed')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === 'borrowed' ? 'bg-danger/15 text-danger border border-danger/30' : 'text-white/40 border border-white/8'}`}>
          I Borrowed ({borrowed.length})
        </button>
      </div>

      {/* List */}
      {isLoading ? (
        <p className="text-white/30 text-sm text-center py-16">Loading...</p>
      ) : shown.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card text-center py-12">
          <p className="text-white/40 text-sm">
            {tab === 'lent' ? "You have not lent to anyone yet" : "You have not borrowed from anyone yet"} — use "New Entry" above to add one
          </p>
        </motion.div>
      ) : (
        <div className="space-y-2.5">
          {shown.map((l, i) => {
            const overdue = !l.is_settled && l.due_date && l.due_date < today
            return (
              <motion.div key={l.id}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className={`card flex items-center gap-3 flex-wrap ${l.is_settled ? 'opacity-50' : ''}`}>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${l.direction === 'lent' ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>
                  {l.direction === 'lent' ? <ArrowUpRight size={17} /> : <ArrowDownLeft size={17} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className={`font-bold text-sm ${l.is_settled ? 'line-through' : ''}`}>{l.person_name}</p>
                    {l.is_settled && <span className="badge badge-success text-[9px]">SETTLED</span>}
                    {overdue && <span className="badge badge-danger text-[9px] flex items-center gap-1"><AlertTriangle size={9} /> OVERDUE</span>}
                  </div>
                  <p className="text-white/30 text-xs">
                    {new Date(l.date).toLocaleDateString()} {l.due_date && `· due: ${new Date(l.due_date).toLocaleDateString()}`} {l.description && `· ${l.description}`}
                  </p>
                </div>
                <p className={`font-black text-base flex-shrink-0 ${l.direction === 'lent' ? 'text-success' : 'text-danger'}`}>
                  {fmt(parseFloat(l.amount))}
                </p>
                <div className="flex gap-1.5 flex-shrink-0">
                  <button onClick={() => settleMut.mutate(l.id)}
                    title={l.is_settled ? 'Mark unsettled' : 'Mark settled'}
                    className={`p-2 rounded-lg transition-all ${l.is_settled ? 'text-white/30 hover:text-warning hover:bg-warning/10' : 'text-white/30 hover:text-success hover:bg-success/10'}`}>
                    {l.is_settled ? <RotateCcw size={15} /> : <CheckCircle size={15} />}
                  </button>
                  <button onClick={() => { if (confirm(`${l.person_name} 's entry?`)) delMut.mutate(l.id) }}
                    className="p-2 rounded-lg text-white/30 hover:text-danger hover:bg-danger/10 transition-all">
                    <Trash2 size={15} />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Product schema for Loans Tracker tool */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'AI Finance Tracker — Loans & Lending Tracker',
            operatingSystem: 'Web',
            applicationCategory: 'FinanceApplication',
            description: 'Free loans manager for Pakistan. Track money you lent (udhaar) or borrowed with due dates, settle status, and overdue alerts. Separate views for lent vs borrowed.',
            featureList: [
              'Track lent and borrowed separately',
              'Due dates with overdue detection',
              'Settle/unsettle status toggle',
              'Summary cards: total lent, total owed, pending amounts',
              'Person name, amount, date, description fields',
            ],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'PKR' },
            url: 'https://aifinancepk.site/dashboard/loans',
          })
        }}
      />
    </div>
  )
}
