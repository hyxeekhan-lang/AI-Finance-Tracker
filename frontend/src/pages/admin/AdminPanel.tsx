import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import useSeo from '../../hooks/useSeo'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts'
import {
  Users, UserCheck, UserX, Shield, TrendingUp, TrendingDown,
  Search, ToggleLeft, ToggleRight, RefreshCw, LogOut,
  Activity, DollarSign, UserPlus, AlertCircle, X, ChevronDown, Crown,
  Clock, BadgeCheck, ChevronLeft, ChevronRight, LayoutDashboard, CreditCard,
  Copy, Check, BarChart3, Wallet
} from 'lucide-react'
import { adminAPI, authAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

type Tab = 'overview' | 'payments' | 'users' | 'analytics' | 'wallet-connect' | 'withdrawals'

/** "2h ago" / "Never" — for the last-seen column. */
function relativeTime(iso?: string | null): string | null {
  if (!iso) return null
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return null
  const mins = Math.floor((Date.now() - then) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
}

const isRecent = (iso?: string | null, hours = 24) =>
  Boolean(iso) && Date.now() - new Date(iso as string).getTime() < hours * 3_600_000

/** Placeholder rows while a list loads — steadier than a centred spinner. */
function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass rounded-xl border border-white/6 px-4 py-3 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-white/5 animate-pulse flex-shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="h-3 bg-white/5 rounded animate-pulse" style={{ width: `${45 + (i % 3) * 12}%` }} />
            <div className="h-2.5 bg-white/[0.03] rounded animate-pulse" style={{ width: `${30 + (i % 4) * 8}%` }} />
          </div>
          <div className="hidden sm:block h-6 w-20 bg-white/5 rounded-lg animate-pulse flex-shrink-0" />
          <div className="h-7 w-24 bg-white/5 rounded-lg animate-pulse flex-shrink-0" />
        </div>
      ))}
    </div>
  )
}

/** Click-to-copy transaction id. Falls back silently where clipboard is blocked. */
function CopyableTid({ tid }: { tid: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tid)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error('Could not copy')
    }
  }
  return (
    <button
      onClick={copy}
      title="Copy transaction ID"
      className="inline-flex items-center gap-1.5 font-bold text-warning hover:text-warning/80 transition-colors"
    >
      {tid}
      {copied ? <Check size={11} className="text-success" /> : <Copy size={11} className="opacity-50" />}
    </button>
  )
}

function PendingPaymentsSection() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-pending-payments'],
    queryFn: () => adminAPI.pendingPayments().then(r => r.data),
    refetchInterval: 60_000,
  })

  const approveMut = useMutation({
    mutationFn: (id: string) => adminAPI.approvePayment(id),
    onSuccess: (res: any) => {
      toast.success(res.data?.message || 'Payment approved — plan activated')
      queryClient.invalidateQueries({ queryKey: ['admin-pending-payments'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: () => toast.error('Approve failed'),
  })
  const rejectMut = useMutation({
    mutationFn: (id: string) => adminAPI.rejectPayment(id),
    onSuccess: () => {
      toast.success('Payment rejected')
      queryClient.invalidateQueries({ queryKey: ['admin-pending-payments'] })
    },
    onError: () => toast.error('Reject failed'),
  })

  // Per-row busy state. `isPending` alone disables every button on the page,
  // which reads as a frozen panel when several payments are queued.
  const busyOn = (id: string) =>
    (approveMut.isPending && approveMut.variables === id) ||
    (rejectMut.isPending && rejectMut.variables === id)

  const pending = (data?.pending || []) as any[]
  const withProof = pending.filter(p => p.has_proof)
  const awaiting = pending.filter(p => !p.has_proof)

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign size={16} className="text-warning" />
            <h2 className="font-bold text-base">Pending Payments</h2>
            {withProof.length > 0 && (
              <span className="badge badge-warning text-[10px]">{withProof.length} to verify</span>
            )}
          </div>
          <p className="text-white/35 text-xs mt-0.5">
            Match the transaction ID against your bank or wallet statement before approving
          </p>
        </div>
        <button
          onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-pending-payments'] })}
          className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white px-3 py-1.5 rounded-lg glass border border-white/8 transition-colors">
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <SkeletonRows count={3} />
      ) : pending.length === 0 ? (
        <div className="text-center py-14">
          <div className="w-14 h-14 rounded-2xl bg-success/10 border border-success/20 flex items-center justify-center mx-auto mb-3">
            <BadgeCheck size={26} className="text-success" />
          </div>
          <p className="text-white/70 text-sm font-semibold">All caught up</p>
          <p className="text-white/30 text-xs mt-1">No payments are waiting for verification.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {withProof.map(p => (
            <div
              key={p.id}
              className="glass rounded-xl p-4 border border-warning/20 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              {/* Amount is the visual anchor — it is what the admin checks first */}
              <div className="flex-shrink-0 sm:w-32">
                <p className="text-[10px] uppercase tracking-wide text-white/30 mb-0.5">Amount</p>
                <p className="text-xl font-black text-white leading-none">
                  ₨{Number(p.amount).toLocaleString()}
                </p>
                <span className="badge badge-primary text-[9px] uppercase mt-1.5 inline-block">{p.plan}</span>
              </div>

              <div className="min-w-0 flex-1 sm:border-l sm:border-white/8 sm:pl-4">
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className="font-semibold text-sm truncate">{p.user_email}</span>
                  <span className="text-white/40 text-xs capitalize">
                    · {String(p.payment_method).replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-white/50 flex flex-wrap gap-x-4 gap-y-1">
                  <span>TID: <CopyableTid tid={String(p.proof_tid)} /></span>
                  {p.sender_number && <span>From: <b className="text-white/70">{p.sender_number}</b></span>}
                </div>
                <p className="text-[10px] text-white/25 mt-1">
                  Ref: {p.reference} · {new Date(p.created_at).toLocaleString()}
                </p>
              </div>

              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={() => approveMut.mutate(p.id)}
                  disabled={busyOn(p.id)}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold text-white bg-success hover:opacity-90 transition-all disabled:opacity-50">
                  {approveMut.isPending && approveMut.variables === p.id ? 'Approving…' : '✓ Approve'}
                </button>
                <button
                  onClick={() => rejectMut.mutate(p.id)}
                  disabled={busyOn(p.id)}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold text-danger border border-danger/30 bg-danger/10 hover:bg-danger/20 transition-all disabled:opacity-50">
                  {rejectMut.isPending && rejectMut.variables === p.id ? 'Rejecting…' : '✕ Reject'}
                </button>
              </div>
            </div>
          ))}

          {awaiting.length > 0 && (
            <details className="text-xs text-white/35">
              <summary className="cursor-pointer py-1 hover:text-white/60">
                {awaiting.length} started but no proof submitted yet
              </summary>
              <div className="space-y-1.5 mt-2">
                {awaiting.map(p => (
                  <div key={p.id} className="glass rounded-lg px-3 py-2 border border-white/5 flex items-center justify-between gap-2">
                    <span className="truncate">{p.user_email} · {p.plan} · ₨{Number(p.amount).toLocaleString()}</span>
                    <button
                      onClick={() => rejectMut.mutate(p.id)}
                      disabled={busyOn(p.id)}
                      className="text-danger/70 hover:text-danger text-[10px] flex-shrink-0 disabled:opacity-40">
                      dismiss
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, icon: Icon, color, sub, trend }: {
  label: string; value: string | number; icon: any; color: string; sub?: string; trend?: string
}) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="card relative overflow-hidden"
    >
      {/* top-edge accent — ties the card to its metric colour without shouting */}
      <div className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${color} opacity-70`} />
      <div className={`absolute inset-0 opacity-[0.05] bg-gradient-to-br ${color}`} />
      <div className="relative flex items-center gap-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br ${color} shadow-lg flex-shrink-0`}>
          <Icon size={22} className="text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-white/45 text-xs font-medium">{label}</p>
          <p className="text-2xl font-black text-white">{value}</p>
          {sub && <p className="text-white/30 text-xs truncate">{sub}</p>}
          {trend && <p className="text-[10px] text-white/40 mt-0.5">{trend}</p>}
        </div>
      </div>
    </motion.div>
  )
}

function ConfirmModal({ user, onConfirm, onClose }: {
  user: any; onConfirm: () => void; onClose: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9 }}
        className="card w-full max-w-sm"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-base">Confirm Action</h3>
          <button onClick={onClose} className="text-white/30 hover:text-white">
            <X size={18} />
          </button>
        </div>
        <div className="glass p-4 rounded-xl mb-5 border border-white/8">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${user.is_active ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
              {user.first_name?.[0]}{user.last_name?.[0]}
            </div>
            <div>
              <p className="font-semibold text-sm">{user.full_name}</p>
              <p className="text-white/40 text-xs">{user.email}</p>
            </div>
          </div>
        </div>
        <p className="text-white/60 text-sm mb-6">
          Are you sure you want to{' '}
          <span className={user.is_active ? 'text-danger font-semibold' : 'text-success font-semibold'}>
            {user.is_active ? 'deactivate' : 'activate'}
          </span>{' '}
          this user? {user.is_active ? 'They will not be able to log in.' : 'They will be able to log in again.'}
        </p>
        <div className="flex gap-3">
          <button onClick={onClose} className="btn-secondary flex-1 text-sm py-2.5">Cancel</button>
          <button
            onClick={onConfirm}
            className={`flex-1 text-sm py-2.5 rounded-xl font-semibold text-white transition-all ${user.is_active
              ? 'bg-gradient-to-r from-danger to-rose-600 hover:shadow-lg hover:shadow-danger/30'
              : 'bg-gradient-to-r from-success to-emerald-600 hover:shadow-lg hover:shadow-success/30'
              }`}
          >
            {user.is_active ? 'Deactivate User' : 'Activate User'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

const ANALYTICS_RANGES = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: 'month', label: 'This month' },
]

/** Small grey note for empty analytics tables. */
function AnalyticsEmpty({ text }: { text: string }) {
  return <p className="text-white/35 text-sm py-3">{text}</p>
}

/** Visitor analytics — real database values only, staff-visible. */
function AnalyticsSection() {
  const [range, setRange] = useState('7d')

  const { data: stats, isLoading: statsLoading, isError: statsError } = useQuery({
    queryKey: ['admin-analytics-stats', range],
    queryFn: () => adminAPI.analyticsStats({ range }).then(r => r.data),
  })
  const { data: topPages } = useQuery({
    queryKey: ['admin-analytics-top-pages', range],
    queryFn: () => adminAPI.analyticsTopPages({ range }).then(r => r.data),
  })
  const { data: events } = useQuery({
    queryKey: ['admin-analytics-events', range],
    queryFn: () => adminAPI.analyticsEvents({ range }).then(r => r.data),
  })
  const { data: visitors } = useQuery({
    queryKey: ['admin-analytics-visitors', range],
    queryFn: () => adminAPI.analyticsVisitors({ range }).then(r => r.data),
  })
  const { data: activity } = useQuery({
    queryKey: ['admin-analytics-activity', range],
    queryFn: () => adminAPI.analyticsActivity({ range }).then(r => r.data),
  })

  const pages = (topPages?.pages || []) as any[]
  const counts = (events?.counts || []) as any[]
  const visitorList = (visitors?.visitors || []) as any[]
  const feed = (activity?.activity || []) as any[]

  return (
    <div className="space-y-6">
      {/* Range selector */}
      <div className="flex items-center gap-1 flex-wrap glass rounded-xl border border-white/8 p-1 w-fit">
        {ANALYTICS_RANGES.map(r => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              range === r.key ? 'bg-primary/20 text-white' : 'text-white/45 hover:text-white/70'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Stat cards */}
      {statsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card h-[92px] animate-pulse bg-white/[0.02]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <StatCard label="Visitors" value={stats?.unique_visitors ?? '–'} icon={Users}
            color="from-primary to-secondary" sub={`Today ${stats?.today_visitors ?? '–'}`} />
          <StatCard label="Page Views" value={stats?.page_views ?? '–'} icon={BarChart3}
            color="from-warning to-amber-600" sub={`Total ${stats?.total_page_views ?? '–'}`} />
          <StatCard label="New Visitors" value={stats?.new_visitors ?? '–'} icon={UserPlus}
            color="from-success to-emerald-600" sub={`Returning ${stats?.returning_visitors ?? '–'}`} />
          <StatCard label="Events" value={stats?.events ?? '–'} icon={Activity}
            color="from-danger to-rose-600" sub={`Total ${stats?.total_events ?? '–'}`} />
        </div>
      )}

      {statsError && (
        <div className="card p-6 text-white/50 text-sm">
          Analytics could not be loaded. Confirm the analytics backend is reachable.
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Top pages */}
        <div className="card p-5">
          <h3 className="font-bold text-white text-sm mb-4">Top Pages</h3>
          {pages.length === 0
            ? <AnalyticsEmpty text="No page views yet in this range." />
            : <div className="space-y-2">
                {pages.map(p => (
                  <div key={p.path} className="flex items-center justify-between text-sm">
                    <span className="text-white/70 font-mono text-xs truncate">{p.path || '/'}</span>
                    <span className="text-white font-bold tabular-nums">{p.count}</span>
                  </div>
                ))}
              </div>}
        </div>

        {/* Event analytics */}
        <div className="card p-5">
          <h3 className="font-bold text-white text-sm mb-4">Event Analytics</h3>
          {counts.length === 0
            ? <AnalyticsEmpty text="No events recorded yet in this range." />
            : <div className="space-y-2">
                {counts.map(c => (
                  <div key={c.event_name} className="flex items-center justify-between text-sm">
                    <span className="text-white/70 capitalize">{c.event_name.replace(/_/g, ' ')}</span>
                    <span className="text-white font-bold tabular-nums">{c.count}</span>
                  </div>
                ))}
              </div>}
        </div>
      </div>

      {/* Recent visitors */}
      <div className="card p-5">
        <h3 className="font-bold text-white text-sm mb-4">Recent Visitors</h3>
        {visitorList.length === 0
          ? <AnalyticsEmpty text="No visitors recorded yet in this range." />
          : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-white/35 text-xs">
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">Visitor</th>
                    <th className="py-2 pr-4">Page</th>
                    <th className="py-2 pr-4">Device</th>
                    <th className="py-2 pr-4">Country</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2">Pages</th>
                  </tr>
                </thead>
                <tbody>
                  {visitorList.slice(0, 12).map(v => (
                    <tr key={v.visitor_id} className="border-t border-white/5 text-white/70">
                      <td className="py-2 pr-4">{relativeTime(v.last_seen)}</td>
                      <td className="py-2 pr-4 font-mono text-xs">Visitor #{v.id}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{v.last_page || v.first_page || '/'}</td>
                      <td className="py-2 pr-4 capitalize">{v.device || '—'}</td>
                      <td className="py-2 pr-4">{v.country || '—'}</td>
                      <td className="py-2 pr-4">{v.is_returning ? 'Returning' : 'New'}</td>
                      <td className="py-2">{v.page_views} {v.page_views === 1 ? 'page' : 'pages'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {/* Recent activity */}
      <div className="card p-5">
        <h3 className="font-bold text-white text-sm mb-4">Recent Activity</h3>
        {feed.length === 0
          ? <AnalyticsEmpty text="No activity yet in this range." />
          : <div className="space-y-2">
              {feed.slice(0, 15).map((a, i) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <span className={`w-2 h-2 rounded-full ${a.kind === 'event' ? 'bg-warning' : 'bg-success'}`} />
                  <span className="text-white/75">
                    {a.kind === 'event'
                      ? <span className="capitalize">{a.event_name.replace(/_/g, ' ')}</span>
                      : <>Page viewed — <span className="font-mono text-xs">{a.path}</span></>}
                  </span>
                  <span className="ml-auto text-white/30 text-xs">{relativeTime(a.time)}</span>
                </div>
              ))}
            </div>}
      </div>
    </div>
  )
}

/** Wallet Connect Admin Controls */
function WalletConnectSection() {
  const queryClient = useQueryClient()
  const [config, setConfig] = useState<any>({ enabled: true })
  const [logs, setLogs] = useState<any[]>([])
  const [logPage, setLogPage] = useState(1)
  const [logTotal, setLogTotal] = useState(0)
  const LOG_PAGE_SIZE = 20

  const { data: configData, isLoading: configLoading } = useQuery({
    queryKey: ['admin-wallet-connect-config'],
    queryFn: () => adminAPI.walletConnectConfig().then(r => r.data),
    refetchInterval: 60_000,
  })

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['admin-wallet-connect-logs', logPage],
    queryFn: () => adminAPI.walletConnectLogs({ page: logPage, page_size: LOG_PAGE_SIZE }).then(r => r.data),
    refetchInterval: 60_000,
  })

  useEffect(() => {
    if (configData) setConfig(configData)
  }, [configData])

  useEffect(() => {
    if (logsData) {
      setLogs(logsData.results || logsData)
      setLogTotal(logsData.count || logsData.length)
    }
  }, [logsData])

  const toggleMutation = useMutation({
    mutationFn: (enabled: boolean) => adminAPI.toggleWalletConnect(enabled),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-wallet-connect-config'] })
      toast.success(`Wallet Connect ${data.data.enabled ? 'enabled' : 'disabled'}`)
      setConfig((prev: any) => ({ ...prev, enabled: data.data.enabled }))
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Failed to toggle')
    },
  })

  const handleToggle = (enabled: boolean) => {
    toggleMutation.mutate(enabled)
  }

  const formatTimestamp = (iso?: string | null) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleString('en-PK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getMethodBadge = (method: string) => {
    const badges: Record<string, string> = {
      sms: 'badge-emerald',
      whatsapp: 'badge-primary',
      statement: 'badge-secondary',
    }
    return badges[method] || 'badge-default'
  }

  const getActionLabel = (action: string) => {
    const labels: Record<string, string> = {
      connect: 'Connected',
      transaction_added: 'Transaction Added',
      transaction_failed: 'Transaction Failed',
      disabled: 'Disabled',
      enabled: 'Enabled',
    }
    return labels[action] || action
  }

  const getActionColor = (action: string) => {
    const colors: Record<string, string> = {
      connect: 'text-emerald-400',
      transaction_added: 'text-success',
      transaction_failed: 'text-danger',
      disabled: 'text-warning',
      enabled: 'text-emerald-400',
    }
    return colors[action] || 'text-white/70'
  }

  return (
    <div className="space-y-6">
      {/* Enable/Disable Toggle */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <Wallet size={22} className="text-white" />
            </div>
            <div>
              <h2 className="font-bold text-base">Wallet Connect Feature</h2>
              <p className="text-white/35 text-xs mt-0.5">
                Enable or disable the Easypaisa/JazzCash wallet connection feature for all users
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 flex-shrink-0">
            <span className={`badge text-sm px-3 py-1.5 ${config.enabled ? 'badge-success' : 'badge-danger'}`}>
              {config.enabled ? 'Enabled' : 'Disabled'}
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={e => handleToggle(e.target.checked)}
                disabled={toggleMutation.isPending}
                className="sr-only peer"
              />
              <div className={`w-11 h-6 rounded-full transition-colors ${
                config.enabled ? 'bg-emerald-500' : 'bg-white/10'
              } peer-checked:bg-emerald-500`} />
              <div className={`absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow-lg transition-transform ${
                config.enabled ? 'translate-x-full' : 'translate-x-0'
              } peer-checked:translate-x-full`} />
            </label>
          </div>
        </div>

        {toggleMutation.isPending && (
          <div className="mt-4 flex items-center gap-2 text-xs text-white/50">
            <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            Updating…
          </div>
        )}

        <div className="mt-4 p-3 bg-white/5 rounded-xl border border-white/5 text-xs text-white/60">
          <p><strong>Note:</strong> When disabled, users cannot access the Wallet Connect page in the Tools section. Existing stored transactions remain in localStorage but no new connections can be made.</p>
          <p className="mt-1">This feature works via SMS parsing, WhatsApp forwarding, and manual statement upload — it does <strong>not</strong> directly connect to Easypaisa/JazzCash servers.</p>
        </div>
      </div>

      {/* Activity Logs */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-bold text-base">Connection Activity Logs</h2>
            <p className="text-white/35 text-xs mt-0.5">
              All wallet connection attempts and transactions
            </p>
          </div>
          <button
            onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-wallet-connect-logs'] })}
            className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white px-3 py-1.5 rounded-lg glass border border-white/8 transition-colors"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>

        {logsLoading ? (
          <SkeletonRows count={5} />
        ) : logs.length === 0 ? (
          <div className="text-center py-14">
            <Activity size={36} className="text-white/15 mx-auto mb-3" />
            <p className="text-white/35 text-sm">No wallet connect activity yet</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-white/35 text-xs">
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Method</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log: any, i: number) => (
                    <tr key={log.id || i} className="border-t border-white/5 text-white/70 hover:bg-white/[0.02]">
                      <td className="py-2 pr-4 font-mono text-xs">{formatTimestamp(log.created_at || log.timestamp)}</td>
                      <td className="py-2 pr-4">
                        <div className="font-mono text-xs">{log.user_email || log.user?.email || '—'}</div>
                        {log.user_id && <div className="text-[10px] text-white/30">ID: {log.user_id}</div>}
                      </td>
                      <td className="py-2 pr-4">
                        {log.method && (
                          <span className={`badge text-[10px] py-0.5 px-2 ${getMethodBadge(log.method)}`}>
                            {log.method.toUpperCase()}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        <span className={getActionColor(log.action)}>
                          {getActionLabel(log.action)}
                        </span>
                      </td>
                      <td className="py-2 pr-4 font-mono tabular-nums">
                        {log.amount ? `₨${Number(log.amount).toLocaleString()}` : '—'}
                      </td>
                      <td className="py-2 pr-4 text-white/50 text-xs truncate max-w-xs">
                        {log.details || log.description || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {logTotal > LOG_PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-white/5">
                <p className="text-white/30 text-xs">
                  Showing <b className="text-white/60">
                    {(logPage - 1) * LOG_PAGE_SIZE + 1}–{Math.min(logPage * LOG_PAGE_SIZE, logTotal)}
                  </b> of <b className="text-white/60">{logTotal}</b> logs
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setLogPage(p => Math.max(1, p - 1))}
                    disabled={logPage <= 1}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg glass border border-white/8 text-white/50 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <span className="text-xs text-white/40 px-1">
                    Page {logPage} of {Math.max(1, Math.ceil(logTotal / LOG_PAGE_SIZE))}
                  </span>
                  <button
                    onClick={() => setLogPage(p => p + 1)}
                    disabled={logPage * LOG_PAGE_SIZE >= logTotal}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg glass border border-white/8 text-white/50 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default function AdminPanel() {
  useSeo('Admin Panel — AI Finance Tracker', 'Administrative dashboard for user and payment management.', '/admin', true)

  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<Tab>('overview')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [confirmUser, setConfirmUser] = useState<any>(null)
  const [expandedUser, setExpandedUser] = useState<string | null>(null)

  // A new search or filter has to restart at page 1, otherwise the query asks
  // for page 4 of a result set that may only have one page and comes back empty.
  useEffect(() => { setPage(1) }, [search, statusFilter])

  const { data: stats, isLoading: statsLoading, dataUpdatedAt } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminAPI.stats().then(r => r.data),
  })

  // Keep the whole paginated envelope. The previous `r.data.results || r.data`
  // threw away count/next/previous, so with PAGE_SIZE 20 only the first 20 users
  // were ever reachable while the footer still claimed "N users found".
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users', search, statusFilter, page],
    queryFn: () => adminAPI.users({
      search: search || undefined,
      status: statusFilter || undefined,
      page,
    }).then(r => r.data),
  })

  // Shares the cache key with PendingPaymentsSection, so this adds no request —
  // it only surfaces the count on the Payments tab badge.
  const { data: paymentsData } = useQuery({
    queryKey: ['admin-pending-payments'],
    queryFn: () => adminAPI.pendingPayments().then(r => r.data),
    refetchInterval: 60_000,
  })
  const toVerifyCount = ((paymentsData?.pending || []) as any[]).filter(p => p.has_proof).length

  // Re-renders the "updated Xs ago" label; the queries keep their own schedules.
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 15_000)
    return () => clearInterval(id)
  }, [])

  const toggleMutation = useMutation({
    mutationFn: (userId: string) => adminAPI.toggleActive(userId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(`User ${data.data.is_active ? 'activated' : 'deactivated'} successfully`)
      setConfirmUser(null)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Action failed')
      setConfirmUser(null)
    },
  })

  const verifyMutation = useMutation({
    mutationFn: (userId: string) => adminAPI.verifyUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success('User verified successfully ✅')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Verify failed')
    },
  })

  const proMutation = useMutation({
    mutationFn: (userId: string) => adminAPI.togglePro(userId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(data.data.is_pro ? '⭐ User upgraded to Pro!' : 'User downgraded to Free')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Action failed')
    },
  })

  // Trial management mutations
  const trialStartMutation = useMutation({
    mutationFn: ({ userId, plan }: { userId: string; plan?: string }) => adminAPI.startTrial(userId, plan),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(`✅ Trial started for ${data.data.user?.full_name || 'user'} until ${data.data.trial_ends_at ? new Date(data.data.trial_ends_at).toLocaleDateString() : 'unknown'}`)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Failed to start trial')
    },
  })

  const trialExtendMutation = useMutation({
    mutationFn: ({ userId, days }: { userId: string; days?: number }) => adminAPI.extendTrial(userId, days),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(`✅ Trial extended until ${data.data.trial_ends_at ? new Date(data.data.trial_ends_at).toLocaleDateString() : 'unknown'}`)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Failed to extend trial')
    },
  })

  const trialEndMutation = useMutation({
    mutationFn: (userId: string) => adminAPI.endTrial(userId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(`✅ Trial ended for ${data.data.user?.full_name || 'user'}`)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Failed to end trial')
    },
  })

  const handleLogout = () => {
    logout()
    toast.success('Signed out')
    navigate('/')
  }

  // Handles both shapes: DRF's paginated envelope and a bare array, in case
  // pagination is ever turned off on this endpoint.
  const users: any[] = usersData?.results ?? (Array.isArray(usersData) ? usersData : [])
  const totalUsers: number = usersData?.count ?? users.length
  const hasNext = Boolean(usersData?.next)
  const hasPrev = Boolean(usersData?.previous)
  const pageSize = 20
  const firstOnPage = totalUsers === 0 ? 0 : (page - 1) * pageSize + 1
  const lastOnPage = (page - 1) * pageSize + users.length

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
    queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    queryClient.invalidateQueries({ queryKey: ['admin-pending-payments'] })
  }

  const TABS: Array<{ key: Tab; label: string; icon: any; badge?: number }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'payments', label: 'Payments', icon: CreditCard, badge: toVerifyCount },
    { key: 'withdrawals', label: 'Withdrawals', icon: DollarSign },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'analytics', label: 'Analytics', icon: BarChart3 },
    { key: 'wallet-connect', label: 'Wallet Connect', icon: Wallet },
  ]

  const STATUS_FILTERS = [
    { label: 'All', value: '' },
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
    { label: 'Pro', value: 'pro' },
    { label: 'Unverified', value: 'unverified' },
  ]

  // Income-vs-expense split for the ratio bar above Net.
  const income = Number(stats?.total_income || 0)
  const expenses = Number(stats?.total_expenses || 0)
  const financeTotal = income + expenses
  const incomeShare = financeTotal > 0 ? (income / financeTotal) * 100 : 50

  const totalRegistrations = (stats?.monthly_registrations || [])
    .reduce((sum: number, m: any) => sum + Number(m.users || 0), 0)
  const registrationRange = stats?.monthly_registrations?.length
    ? `${stats.monthly_registrations[0].month} – ${stats.monthly_registrations[stats.monthly_registrations.length - 1].month}`
    : ''

/** Withdrawal Management — admin views/approve/pay/reject withdrawal requests. */
function WithdrawalsSection() {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [actionNote, setActionNote] = useState<Record<string, string>>({})

  const { data, isLoading } = useQuery({
    queryKey: ['admin-withdrawals', statusFilter],
    queryFn: () => adminAPI.withdrawals({ status: statusFilter || undefined }).then(r => r.data),
    refetchInterval: 30_000,
  })

  const actionMut = useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: string; note?: string }) =>
      adminAPI.withdrawalAction(id, { action, admin_note: note }),
    onSuccess: (res: any) => {
      toast.success(res.data?.message || 'Action completed')
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Action failed'),
  })

  const withdrawals = (data?.withdrawals || []) as any[]
  const pending = withdrawals.filter(w => w.status === 'pending')
  const approved = withdrawals.filter(w => w.status === 'approved')

  const methodIcon = (method: string) => {
    if (method === 'jazzcash') return '📱'
    if (method === 'easypaisa') return '💰'
    return '💳'
  }

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: 'badge-warning',
      approved: 'badge-primary',
      paid: 'badge-success',
      rejected: 'badge-danger',
    }
    return map[status] || 'badge-default'
  }

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Pending" value={pending.length} icon={Clock}
          color="from-warning to-amber-500" sub="Awaiting action" />
        <StatCard label="Approved" value={approved.length} icon={BadgeCheck}
          color="from-primary to-secondary" sub="Ready to pay" />
        <StatCard label="Paid" value={withdrawals.filter(w => w.status === 'paid').length} icon={DollarSign}
          color="from-success to-emerald-600" sub="Completed" />
        <StatCard label="Rejected" value={withdrawals.filter(w => w.status === 'rejected').length} icon={AlertCircle}
          color="from-danger to-rose-600" sub="Declined" />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="flex gap-2 flex-wrap">
          {[
            { label: 'All', value: '' },
            { label: 'Pending', value: 'pending' },
            { label: 'Approved', value: 'approved' },
            { label: 'Paid', value: 'paid' },
            { label: 'Rejected', value: 'rejected' },
          ].map(f => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`text-xs px-3.5 py-2 rounded-xl font-medium transition-all border ${statusFilter === f.value
                ? 'bg-primary/20 border-primary/40 text-primary'
                : 'glass border-white/8 text-white/45 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] })}
          className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white px-3 py-1.5 rounded-lg glass border border-white/8 transition-colors ml-auto"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Withdrawal list */}
      {isLoading ? (
        <SkeletonRows count={5} />
      ) : withdrawals.length === 0 ? (
        <div className="text-center py-14">
          <DollarSign size={36} className="text-white/15 mx-auto mb-3" />
          <p className="text-white/35 text-sm">No withdrawal requests found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {withdrawals.map((w: any) => (
            <div
              key={w.id}
              className="glass rounded-xl p-4 border border-white/6 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              {/* Amount & method */}
              <div className="flex-shrink-0 sm:w-36">
                <p className="text-[10px] uppercase tracking-wide text-white/30 mb-0.5">Amount</p>
                <p className="text-xl font-black text-white leading-none">
                  ₨{Number(w.amount).toLocaleString()}
                </p>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span className="text-sm">{methodIcon(w.method)}</span>
                  <span className="text-xs text-white/50 capitalize">{w.method_display || w.method}</span>
                </div>
              </div>

              {/* User & account info */}
              <div className="min-w-0 flex-1 sm:border-l sm:border-white/8 sm:pl-4">
                <p className="font-semibold text-sm truncate">{w.user_email}</p>
                <p className="text-xs text-white/40 mt-0.5">
                  Account: <b className="text-white/60">{w.account_number}</b>
                  {w.account_name && <> · {w.account_name}</>}
                </p>
                <p className="text-[10px] text-white/25 mt-1">
                  {new Date(w.created_at).toLocaleString('en-PK')}
                  {w.processed_at && <> · Processed {new Date(w.processed_at).toLocaleString('en-PK')}</>}
                </p>
                {w.admin_note && (
                  <p className="text-[10px] text-white/30 mt-1 italic">Note: {w.admin_note}</p>
                )}
              </div>

              {/* Status + actions */}
              <div className="flex flex-col gap-2 flex-shrink-0 sm:w-48">
                <span className={`badge ${statusBadge(w.status)} text-[10px] self-start`}>
                  {w.status_display || w.status}
                </span>

                {w.status === 'pending' && (
                  <>
                    <input
                      type="text"
                      placeholder="Note (optional)"
                      value={actionNote[w.id] || ''}
                      onChange={e => setActionNote(prev => ({ ...prev, [w.id]: e.target.value }))}
                      className="text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/25 outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => actionMut.mutate({ id: w.id, action: 'approve', note: actionNote[w.id] })}
                        disabled={actionMut.isPending}
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-primary hover:opacity-90 transition-all disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => actionMut.mutate({ id: w.id, action: 'reject', note: actionNote[w.id] || 'Rejected by admin' })}
                        disabled={actionMut.isPending}
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs font-bold text-danger border border-danger/30 bg-danger/10 hover:bg-danger/20 transition-all disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}

                {w.status === 'approved' && (
                  <button
                    onClick={() => actionMut.mutate({ id: w.id, action: 'pay', note: actionNote[w.id] || 'Payment sent manually' })}
                    disabled={actionMut.isPending}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-success hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    {actionMut.isPending ? 'Processing…' : '✓ Mark as Paid'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

  return (
    <div className="min-h-screen" style={{ background: '#060d18' }}>

      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-white/5"
        style={{ background: 'rgba(6,13,24,0.95)', backdropFilter: 'blur(20px)' }}>
        <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/30 flex-shrink-0">
              <Shield size={18} className="text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base leading-none text-white">Admin Panel</h1>
              <p className="text-[11px] text-white/35 mt-0.5 truncate">AI Finance Tracker — User Management</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <button
              onClick={refreshAll}
              title="Refresh all admin data"
              className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white px-3 py-2 rounded-xl glass border border-white/8 transition-colors"
            >
              <RefreshCw size={13} />
              <span className="hidden md:inline">
                {dataUpdatedAt ? `updated ${relativeTime(new Date(dataUpdatedAt).toISOString())}` : 'Refresh'}
              </span>
            </button>
            <div className="hidden sm:flex items-center gap-2 glass px-3 py-1.5 rounded-lg border border-white/8">
              <div className="w-6 h-6 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center text-[10px] font-bold">
                {user?.first_name?.[0]}{user?.last_name?.[0]}
              </div>
              <span className="text-sm text-white/60">{user?.first_name}</span>
            </div>
            <button
              onClick={() => navigate('/dashboard')}
              className="btn-secondary text-sm py-2 px-4 gap-2"
            >
              Dashboard
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-white/40 hover:text-danger hover:bg-danger/10 transition-all text-sm"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-5">
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map(t => {
              const Icon = t.icon
              const active = tab === t.key
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`relative flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                    active ? 'text-white' : 'text-white/40 hover:text-white/70'
                  }`}
                >
                  <Icon size={15} />
                  {t.label}
                  {Boolean(t.badge) && (
                    <span className="badge badge-warning text-[9px] py-0 px-1.5 min-w-[18px]">{t.badge}</span>
                  )}
                  {active && (
                    <motion.div
                      layoutId="admin-tab-underline"
                      className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-gradient-to-r from-primary to-secondary"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 py-8">

        {/* ─────────────── OVERVIEW ─────────────── */}
        {tab === 'overview' && (
          statsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card h-[92px] animate-pulse bg-white/[0.02]" />
              ))}
            </div>
          ) : stats ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
                <StatCard
                  label="Total Users" value={stats.total_users} icon={Users}
                  color="from-primary to-secondary" sub="All registered"
                />
                <StatCard
                  label="Active Users" value={stats.active_users} icon={UserCheck}
                  color="from-success to-emerald-600" sub="Can login"
                />
                <StatCard
                  label="Inactive Users" value={stats.inactive_users} icon={UserX}
                  color="from-danger to-rose-600" sub="Blocked"
                />
                <StatCard
                  label="New This Month" value={stats.new_users_this_month} icon={UserPlus}
                  color="from-warning to-amber-500" sub="Registrations"
                />
                <StatCard
                  label="Active Today" value={stats.active_today ?? 0} icon={Activity}
                  color="from-emerald-500 to-teal-600" sub="Signed in < 24h"
                />
                <StatCard
                  label="Active This Week" value={stats.active_this_week ?? 0} icon={Clock}
                  color="from-sky-500 to-blue-600" sub="Signed in < 7d"
                />
                <StatCard
                  label="Pro Users" value={stats.pro_users ?? 0} icon={Crown}
                  color="from-amber-400 to-orange-500" sub="Paid plans"
                />
                <StatCard
                  label="Verified" value={stats.verified_users ?? 0} icon={BadgeCheck}
                  color="from-violet-500 to-purple-600" sub="Email confirmed"
                />
              </div>

              {/* Chart + finance */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="card lg:col-span-2">
                  <div className="flex flex-wrap items-end justify-between gap-2 mb-5">
                    <div>
                      <h2 className="font-bold text-base">Monthly User Registrations</h2>
                      {registrationRange && (
                        <p className="text-white/30 text-xs mt-0.5">{registrationRange}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black text-white leading-none">{totalRegistrations}</p>
                      <p className="text-white/30 text-[11px] mt-0.5">total in range</p>
                    </div>
                  </div>
                  {stats.monthly_registrations?.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={stats.monthly_registrations}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                        <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                          contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                          formatter={(v: any) => [v, 'New Users']}
                        />
                        <Bar dataKey="users" radius={[6, 6, 0, 0]} maxBarSize={40}>
                          {stats.monthly_registrations.map((_: any, i: number) => (
                            <Cell key={i} fill={i === stats.monthly_registrations.length - 1 ? '#6366F1' : 'rgba(99,102,241,0.4)'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-48 flex items-center justify-center text-white/25 text-sm">No registration data</div>
                  )}
                </div>

                <div className="card space-y-4">
                  <h2 className="font-bold text-base">Platform Finance</h2>
                  <div className="glass p-4 rounded-xl border border-success/15">
                    <div className="flex items-center gap-2 mb-1">
                      <TrendingUp size={14} className="text-success" />
                      <span className="text-white/50 text-xs">Total Income Tracked</span>
                    </div>
                    <p className="text-xl font-bold text-success">₨{income.toLocaleString()}</p>
                  </div>
                  <div className="glass p-4 rounded-xl border border-danger/15">
                    <div className="flex items-center gap-2 mb-1">
                      <TrendingDown size={14} className="text-danger" />
                      <span className="text-white/50 text-xs">Total Expenses Tracked</span>
                    </div>
                    <p className="text-xl font-bold text-danger">₨{expenses.toLocaleString()}</p>
                  </div>
                  <div className="glass p-4 rounded-xl border border-primary/15">
                    {/* income : expense split, so Net has visible context */}
                    <div className="h-1.5 rounded-full overflow-hidden bg-white/5 flex mb-3">
                      <div className="bg-success/70" style={{ width: `${incomeShare}%` }} />
                      <div className="bg-danger/70" style={{ width: `${100 - incomeShare}%` }} />
                    </div>
                    <div className="flex items-center gap-2 mb-1">
                      <DollarSign size={14} className="text-primary" />
                      <span className="text-white/50 text-xs">Net Platform Savings</span>
                    </div>
                    <p className="text-xl font-bold text-primary">
                      ₨{Math.max(income - expenses, 0).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="card text-center py-14 text-white/35 text-sm">Stats unavailable</div>
          )
        )}

        {/* ─────────────── PAYMENTS ─────────────── */}
        {tab === 'payments' && <PendingPaymentsSection />}
        {tab === 'withdrawals' && <WithdrawalsSection />}
        {tab === 'analytics' && <AnalyticsSection />}
        {tab === 'wallet-connect' && <WalletConnectSection />}

        {/* ─────────────── USERS ─────────────── */}
        {tab === 'users' && (
          <div className="card">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-bold text-base">User Management</h2>
                <p className="text-white/35 text-xs mt-0.5">Activate or deactivate user accounts</p>
              </div>
              <button
                onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-users'] })}
                className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white px-3 py-1.5 rounded-lg glass border border-white/8 transition-colors"
              >
                <RefreshCw size={13} />
                Refresh
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-3 mb-5">
              <div className="flex items-center gap-2 glass border border-white/8 rounded-xl px-3 py-2 flex-1 min-w-[200px]">
                <Search size={14} className="text-white/30 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="bg-transparent text-sm text-white placeholder-white/25 outline-none flex-1"
                />
                {search && (
                  <button onClick={() => setSearch('')} className="text-white/30 hover:text-white">
                    <X size={13} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {STATUS_FILTERS.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setStatusFilter(f.value)}
                    className={`text-xs px-3.5 py-2 rounded-xl font-medium transition-all border ${statusFilter === f.value
                      ? 'bg-primary/20 border-primary/40 text-primary'
                      : 'glass border-white/8 text-white/45 hover:text-white'
                      }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            {usersLoading ? (
              <SkeletonRows count={6} />
            ) : users.length === 0 ? (
              <div className="text-center py-14">
                <Users size={36} className="text-white/15 mx-auto mb-3" />
                <p className="text-white/35 text-sm">No users found</p>
                {(search || statusFilter) && (
                  <button
                    onClick={() => { setSearch(''); setStatusFilter('') }}
                    className="text-primary text-xs mt-2 hover:underline"
                  >
                    Clear search and filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {users.map((u: any, i: number) => {
                  const lastSeen = relativeTime(u.last_login)
                  const online = isRecent(u.last_login)
                  return (
                    <motion.div
                      key={u.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 10) * 0.03 }}
                      className={`glass rounded-xl border transition-colors ${u.is_active ? 'border-white/6' : 'border-danger/15 bg-danger/[0.02]'}`}
                    >
                      {/* Main row — stacks into a card under sm */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-4 py-3">
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          {/* Avatar with presence dot */}
                          <div className="relative flex-shrink-0">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${u.is_active
                              ? 'bg-gradient-to-br from-primary/30 to-secondary/30 text-white'
                              : 'bg-white/5 text-white/30'
                              }`}>
                              {u.first_name?.[0]?.toUpperCase()}{u.last_name?.[0]?.toUpperCase()}
                            </div>
                            {online && (
                              <span
                                title="Active in the last 24 hours"
                                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-success border-2"
                                style={{ borderColor: '#060d18' }}
                              />
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`font-semibold text-sm ${u.is_active ? 'text-white' : 'text-white/40'}`}>
                                {u.full_name}
                              </span>
                              {u.is_staff && (
                                <span className="badge badge-primary text-[10px] py-0.5 px-2">Admin</span>
                              )}
                              {u.is_pro && (
                                <span className="badge text-[10px] py-0.5 px-2 flex items-center gap-1" style={{ background: 'rgba(245,158,11,0.15)', color: '#F59E0B', border: '1px solid rgba(245,158,11,0.3)' }}>
                                  <Crown size={9} /> Pro
                                </span>
                              )}
                              {!u.is_verified && (
                                <span className="badge badge-warning text-[10px] py-0.5 px-2">Unverified</span>
                              )}
                            </div>
                            <p className="text-white/35 text-xs truncate">{u.email}</p>
                          </div>
                        </div>

                        {/* Last seen — the "who visited" column */}
                        <div className="flex-shrink-0 sm:w-28 sm:text-right">
                          <p className="text-[10px] uppercase tracking-wide text-white/25">Last seen</p>
                          <p className={`text-xs font-medium ${lastSeen ? (online ? 'text-success' : 'text-white/60') : 'text-white/25'}`}>
                            {lastSeen || 'Never'}
                          </p>
                        </div>

                        {/* Status badge */}
                        <div className="hidden md:flex items-center flex-shrink-0">
                          <span className={`badge text-xs ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                            {u.is_active ? (
                              <><Activity size={10} /> Active</>
                            ) : (
                              <><AlertCircle size={10} /> Inactive</>
                            )}
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                          <button
                            onClick={() => setExpandedUser(expandedUser === u.id ? null : u.id)}
                            className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-colors"
                            title="Details"
                          >
                            <ChevronDown
                              size={15}
                              className={`transition-transform ${expandedUser === u.id ? 'rotate-180' : ''}`}
                            />
                          </button>

                          {/* Verify button — only for unverified non-admin users */}
                          {!u.is_verified && !u.is_staff && (
                            <button
                              onClick={() => verifyMutation.mutate(u.id)}
                              disabled={verifyMutation.isPending && verifyMutation.variables === u.id}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all bg-primary/10 text-primary hover:bg-primary/20 border border-primary/25 disabled:opacity-50"
                            >
                              <UserCheck size={13} /> Verify
                            </button>
                          )}

                          {/* Pro toggle — non-admin users only */}
                          {!u.is_staff && (
                            <button
                              onClick={() => proMutation.mutate(u.id)}
                              disabled={proMutation.isPending && proMutation.variables === u.id}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-50 ${u.is_pro
                                ? 'bg-warning/10 text-warning hover:bg-warning/20 border border-warning/25'
                                : 'bg-white/5 text-white/40 hover:bg-white/10 border border-white/10'
                              }`}
                            >
                              <Crown size={12} />{u.is_pro ? 'Pro' : 'Free'}
                            </button>
                          )}

                          {/* Toggle Active/Inactive — non-admin users only */}
                          {!u.is_staff && (
                            <button
                              onClick={() => setConfirmUser(u)}
                              disabled={toggleMutation.isPending && toggleMutation.variables === u.id}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-50 ${u.is_active
                                ? 'bg-danger/10 text-danger hover:bg-danger/20 border border-danger/20'
                                : 'bg-success/10 text-success hover:bg-success/20 border border-success/20'
                                }`}
                            >
                              {u.is_active
                                ? <><ToggleLeft size={13} /> Deactivate</>
                                : <><ToggleRight size={13} /> Activate</>
                              }
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Expanded details */}
                      <AnimatePresence>
                        {expandedUser === u.id && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="border-t border-white/5 px-4 py-3 overflow-hidden"
                          >
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs mb-3">
                              <div className="glass p-2.5 rounded-lg border border-white/6">
                                <p className="text-white/35 mb-0.5">Joined</p>
                                <p className="font-semibold text-white/80">
                                  {new Date(u.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </p>
                              </div>
                              <div className="glass p-2.5 rounded-lg border border-white/6">
                                <p className="text-white/35 mb-0.5">Last sign-in</p>
                                <p className="font-semibold text-white/80">
                                  {u.last_login
                                    ? new Date(u.last_login).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
                                    : 'Never'}
                                </p>
                              </div>
                              <div className="glass p-2.5 rounded-lg border border-white/6">
                                <p className="text-white/35 mb-0.5">Currency</p>
                                <p className="font-semibold text-white/80">{u.currency || 'PKR'}</p>
                              </div>
                              <div className="glass p-2.5 rounded-lg border border-success/15">
                                <p className="text-white/35 mb-0.5">Total Income</p>
                                <p className="font-semibold text-success">₨{Number(u.total_income || 0).toLocaleString()}</p>
                              </div>
                              <div className="glass p-2.5 rounded-lg border border-danger/15">
                                <p className="text-white/35 mb-0.5">Total Expenses</p>
                                <p className="font-semibold text-danger">₨{Number(u.total_expenses || 0).toLocaleString()}</p>
                              </div>
                            </div>

                            {/* Trial Management */}
                            <div className="glass p-4 rounded-xl border border-white/6 space-y-3">
                              <div className="flex items-center gap-2 mb-2">
                                <Clock size={16} className="text-warning" />
                                <h4 className="font-semibold text-sm text-white">Trial Management</h4>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  onClick={() => trialStartMutation.mutate({ userId: u.id, plan: 'pro' })}
                                  disabled={trialStartMutation.isPending && trialStartMutation.variables?.userId === u.id}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all bg-warning/10 text-warning hover:bg-warning/20 border border-warning/25 disabled:opacity-50"
                                >
                                  <Clock size={11} /> Start Trial (14 days)
                                </button>
                                <button
                                  onClick={() => trialExtendMutation.mutate({ userId: u.id, days: 14 })}
                                  disabled={trialExtendMutation.isPending && trialExtendMutation.variables?.userId === u.id}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all bg-primary/10 text-primary hover:bg-primary/20 border border-primary/25 disabled:opacity-50"
                                >
                                  <Clock size={11} /> Extend 14 Days
                                </button>
                                <button
                                  onClick={() => trialEndMutation.mutate(u.id)}
                                  disabled={trialEndMutation.isPending && trialEndMutation.variables === u.id}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all bg-danger/10 text-danger hover:bg-danger/20 border border-danger/25 disabled:opacity-50"
                                >
                                  <X size={11} /> End Trial
                                </button>
                              </div>
                              <p className="text-white/30 text-[10px]">
                                Trial status: <span className="text-white/60">
                                {u.is_pro ? (u.pro_since ? `Pro since ${new Date(u.pro_since).toLocaleDateString()}` : 'Pro (trial)') : 'Free'}
                                </span>
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </div>
            )}

            {/* Pagination — PAGE_SIZE is 20, so without this only page 1 is reachable */}
            {users.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-white/5">
                <p className="text-white/30 text-xs">
                  Showing <b className="text-white/60">{firstOnPage}–{lastOnPage}</b> of{' '}
                  <b className="text-white/60">{totalUsers}</b> user{totalUsers !== 1 ? 's' : ''}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={!hasPrev}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg glass border border-white/8 text-white/50 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <span className="text-xs text-white/40 px-1">
                    Page {page} of {Math.max(1, Math.ceil(totalUsers / pageSize))}
                  </span>
                  <button
                    onClick={() => setPage(p => p + 1)}
                    disabled={!hasNext}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg glass border border-white/8 text-white/50 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Confirm Modal */}
      <AnimatePresence>
        {confirmUser && (
          <ConfirmModal
            user={confirmUser}
            onConfirm={() => toggleMutation.mutate(confirmUser.id)}
            onClose={() => setConfirmUser(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
