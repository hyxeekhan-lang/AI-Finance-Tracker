import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowLeftRight, TrendingUp, TrendingDown, Filter, Search,
  ChevronUp, ChevronDown, Download,
} from 'lucide-react'
import { useCurrency } from '../../hooks/useCurrency'
import { transactionAPI } from '../../services/api'

type SortKey = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'
type TypeFilter = 'all' | 'income' | 'expense'

const EXPENSE_CATEGORIES: Record<string, { label: string; color: string }> = {
  food:          { label: 'Food & Dining', color: '#F59E0B' },
  transport:     { label: 'Transport',     color: '#6366F1' },
  shopping:      { label: 'Shopping',      color: '#EC4899' },
  bills:         { label: 'Bills & Utilities', color: '#EF4444' },
  health:        { label: 'Health',        color: '#10B981' },
  education:     { label: 'Education',     color: '#06B6D4' },
  entertainment: { label: 'Entertainment', color: '#8B5CF6' },
  other:         { label: 'Other',         color: '#64748B' },
}

const INCOME_SOURCES: Record<string, { label: string; color: string }> = {
  salary:    { label: 'Salary',    color: '#10B981' },
  freelance: { label: 'Freelance', color: '#6366F1' },
  business:  { label: 'Business',  color: '#F59E0B' },
  investment:{ label: 'Investment', color: '#06B6D4' },
  gift:      { label: 'Gift',      color: '#EC4899' },
  other:     { label: 'Other',     color: '#64748B' },
}

function getCatLabel(v: string) { return EXPENSE_CATEGORIES[v]?.label || v }
function getCatColor(v: string) { return EXPENSE_CATEGORIES[v]?.color || '#64748B' }
function getSrcLabel(v: string) { return INCOME_SOURCES[v]?.label || v }
function getSrcColor(v: string) { return INCOME_SOURCES[v]?.color || '#64748B' }

export default function TransactionHistoryPage() {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('date_desc')
  const now = new Date()
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1)
  const [filterYear, setFilterYear] = useState(now.getFullYear())
  const { fmt } = useCurrency()

  const { data: incomeData, isLoading: loadingIncome } = useQuery({
    queryKey: ['income', filterMonth, filterYear],
    queryFn: () => transactionAPI.incomeList({ month: filterMonth, year: filterYear }).then(r => r.data.results || r.data),
  })

  const { data: expenseData, isLoading: loadingExpense } = useQuery({
    queryKey: ['expenses', filterMonth, filterYear],
    queryFn: () => transactionAPI.expenseList({ month: filterMonth, year: filterYear }).then(r => r.data.results || r.data),
  })

  const isLoading = loadingIncome || loadingExpense

  const transactions = useMemo(() => {
    const income = (incomeData || []).map((t: any) => ({ ...t, _type: 'income' as const }))
    const expenses = (expenseData || []).map((t: any) => ({ ...t, _type: 'expense' as const }))
    let all = [...income, ...expenses]

    if (typeFilter === 'income') all = all.filter(t => t._type === 'income')
    if (typeFilter === 'expense') all = all.filter(t => t._type === 'expense')

    if (search.trim()) {
      const s = search.toLowerCase()
      all = all.filter((t: any) =>
        (t.description || '').toLowerCase().includes(s) ||
        (t.category || t.source || '').toLowerCase().includes(s)
      )
    }

    return [...all].sort((a: any, b: any) => {
      if (sortKey === 'date_desc') return new Date(b.date).getTime() - new Date(a.date).getTime()
      if (sortKey === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime()
      if (sortKey === 'amount_desc') return parseFloat(b.amount) - parseFloat(a.amount)
      if (sortKey === 'amount_asc') return parseFloat(a.amount) - parseFloat(b.amount)
      return 0
    })
  }, [incomeData, expenseData, typeFilter, search, sortKey])

  const totalIncome = transactions.filter(t => t._type === 'income').reduce((s: number, t: any) => s + parseFloat(t.amount), 0)
  const totalExpense = transactions.filter(t => t._type === 'expense').reduce((s: number, t: any) => s + parseFloat(t.amount), 0)
  const net = totalIncome - totalExpense

  const exportCSV = () => {
    const rows = transactions.map((t: any) => [
      t.date,
      t._type,
      t.amount,
      t.category || t.source || '',
      `"${(t.description || '').replace(/"/g, '""')}"`,
    ].join(','))
    const csv = ['date,type,amount,category,description', ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transactions_${filterYear}_${String(filterMonth).padStart(2, '0')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i)
  const months = [
    { v: 1, l: 'January' }, { v: 2, l: 'February' }, { v: 3, l: 'March' },
    { v: 4, l: 'April' }, { v: 5, l: 'May' }, { v: 6, l: 'June' },
    { v: 7, l: 'July' }, { v: 8, l: 'August' }, { v: 9, l: 'September' },
    { v: 10, l: 'October' }, { v: 11, l: 'November' }, { v: 12, l: 'December' },
  ]

  return (
    <div className="p-5 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold mb-0.5">
            <span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">📋</span>
            Transaction History
          </h1>
          <p className="text-white/40 text-sm">All your income and expenses in one place</p>
        </div>
        <button onClick={exportCSV}
          className="flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-xl transition-all"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' }}>
          <Download size={14} /> Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Total Income', value: fmt(totalIncome), icon: TrendingUp, color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
          { label: 'Total Expenses', value: fmt(totalExpense), icon: TrendingDown, color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
          { label: 'Net Balance', value: fmt(net), icon: ArrowLeftRight, color: net >= 0 ? '#4ADE80' : '#EF4444', bg: net >= 0 ? 'rgba(74,222,128,0.1)' : 'rgba(239,68,68,0.1)' },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-xl p-4 border border-white/10"
            style={{ background: 'rgba(255,255,255,0.03)' }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-white/40">{s.label}</span>
              <s.icon size={14} style={{ color: s.color }} />
            </div>
            <div className="text-lg font-bold" style={{ color: s.color }}>{s.value}</div>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input type="text" placeholder="Search transactions..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="input pl-9 text-sm w-full" />
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value as TypeFilter)} className="input text-sm">
          <option value="all">All Types</option>
          <option value="income">Income Only</option>
          <option value="expense">Expenses Only</option>
        </select>
        <select value={filterMonth} onChange={e => setFilterMonth(+e.target.value)} className="input text-sm">
          {months.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
        </select>
        <select value={filterYear} onChange={e => setFilterYear(+e.target.value)} className="input text-sm">
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <button onClick={() => {
          const keys: SortKey[] = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc']
          setSortKey(keys[(keys.indexOf(sortKey) + 1) % keys.length])
        }}
          className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-xl transition-all"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)' }}>
          <Filter size={13} />
          {sortKey.includes('date') ? 'Date' : 'Amount'}
          {sortKey.includes('desc') ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>
      </div>

      {/* Transaction List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="skeleton h-16 rounded-xl" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-3">📭</div>
          <p className="text-white/40 text-sm">No transactions found for this period</p>
        </div>
      ) : (
        <div className="space-y-2">
          {transactions.map((t: any, i: number) => {
            const isIncome = t._type === 'income'
            const label = isIncome ? getSrcLabel(t.source) : getCatLabel(t.category)
            const color = isIncome ? getSrcColor(t.source) : getCatColor(t.category)
            return (
              <motion.div key={`${t._type}-${t.id}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.5) }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-white/5 transition-colors hover:border-white/10"
                style={{ background: 'rgba(255,255,255,0.02)' }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: isIncome ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)' }}>
                  {isIncome
                    ? <TrendingUp size={16} className="text-green-400" />
                    : <TrendingDown size={16} className="text-red-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white/80 truncate">
                      {t.description || label}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md font-medium flex-shrink-0"
                      style={{ background: `${color}20`, color }}>
                      {label}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/30 mt-0.5">{t.date}</p>
                </div>
                <span className={`text-sm font-bold flex-shrink-0 ${isIncome ? 'text-green-400' : 'text-red-400'}`}>
                  {isIncome ? '+' : '-'}{fmt(parseFloat(t.amount))}
                </span>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Count */}
      {!isLoading && transactions.length > 0 && (
        <p className="text-center text-white/25 text-xs mt-5">
          Showing {transactions.length} transaction{transactions.length !== 1 ? 's' : ''}
        </p>
      )}
    </div>
  )
}
