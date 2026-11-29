import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import useSeo from '../../hooks/useSeo'
import {
  LayoutDashboard, TrendingUp, TrendingDown, PieChart,
  Target, Brain, FileText, User, LogOut, Menu, X, Crown,
  Bell, Wallet, ChevronRight, Shield, AlertTriangle,
  Trophy, Info, CheckCheck, Clock, Scale, RefreshCw, Calendar, Moon, Globe, Users2, HeartHandshake, ScanLine, Banknote,
  Activity, FlaskConical, Search, Sparkles, MessageCircle, Gift, CreditCard, Zap,
} from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { authAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { useRemindersStore } from '../../store/remindersStore'
import toast from 'react-hot-toast'
import AIChatBot from '../AIChatBot'
import { MonetagPush } from '../ads/MonetagAds'
import ReferralBanner from '../ReferralBanner'

const TYPE_ICON: Record<string, { icon: any; color: string; bg: string }> = {
  budget_exceeded: { icon: AlertTriangle, color: '#EF4444', bg: 'rgba(239,68,68,0.12)' },
  goal_reached:    { icon: Trophy,        color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  overspending:    { icon: TrendingDown,  color: '#F97316', bg: 'rgba(249,115,22,0.12)' },
  report_ready:    { icon: FileText,      color: '#6366F1', bg: 'rgba(99,102,241,0.12)' },
  info:            { icon: Info,          color: '#06B6D4', bg: 'rgba(6,182,212,0.12)'  },
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function NotificationPanel({ onClose: _onClose }: { onClose: () => void }) {
  const qc = useQueryClient()

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => authAPI.notifications().then(r => r.data.results || r.data),
    refetchInterval: 30000,
  })

  const markOneMutation = useMutation({
    mutationFn: (id: string) => authAPI.markOneRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markAllMutation = useMutation({
    mutationFn: () => authAPI.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      toast.success('All notifications marked as read')
    },
  })

  const unread = (notifications as any[]).filter((n: any) => !n.is_read).length

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="fixed right-4 top-[60px] w-80 rounded-2xl border border-white/10 shadow-2xl shadow-black/50 overflow-hidden z-[999]"
      style={{ background: 'var(--bg-card)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
        <div className="flex items-center gap-2">
          <Bell size={14} className="text-primary" />
          <span className="font-semibold text-sm text-white">Notifications</span>
          {unread > 0 && (
            <span className="bg-primary text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{unread}</span>
          )}
        </div>
        {unread > 0 && (
          <button
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
            className="flex items-center gap-1 text-[11px] text-white/40 hover:text-primary transition-colors"
          >
            <CheckCheck size={12} /> Mark all read
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-80 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-8"><div className="spinner" /></div>
        ) : (notifications as any[]).length === 0 ? (
          <div className="flex flex-col items-center py-10 gap-2">
            <Bell size={28} className="text-white/15" />
            <p className="text-white/30 text-sm">No notifications yet</p>
          </div>
        ) : (
          (notifications as any[]).map((n: any) => {
            const meta = TYPE_ICON[n.notification_type] || TYPE_ICON.info
            const Icon = meta.icon
            return (
              <div
                key={n.id}
                onClick={() => !n.is_read && markOneMutation.mutate(n.id)}
                className={`flex gap-3 px-4 py-3 border-b border-white/5 cursor-pointer transition-colors hover:bg-white/5 ${!n.is_read ? 'bg-white/[0.03]' : ''}`}
              >
                <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: meta.bg }}>
                  <Icon size={14} style={{ color: meta.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs font-semibold leading-snug ${n.is_read ? 'text-white/50' : 'text-white'}`}>{n.title}</p>
                    {!n.is_read && <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-1" />}
                  </div>
                  <p className="text-[11px] text-white/35 mt-0.5 leading-snug line-clamp-2">{n.message}</p>
                  <div className="flex items-center gap-1 mt-1 text-white/25 text-[10px]">
                    <Clock size={9} />{timeAgo(n.created_at)}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </motion.div>
  )
}

const navSections = [
  {
    label: 'MAIN',
    items: [
      { to: '/dashboard',          icon: LayoutDashboard, label: 'Dashboard', end: true,  color: '#6366F1' },
      { to: '/dashboard/income',   icon: TrendingUp,      label: 'Income',    end: false, color: '#10B981' },
      { to: '/dashboard/expenses', icon: TrendingDown,    label: 'Expenses',  end: false, color: '#EF4444' },
      { to: '/dashboard/budget',   icon: PieChart,        label: 'Budget',    end: false, color: '#F59E0B' },
      { to: '/dashboard/savings',  icon: Target,          label: 'Goals',     end: false, color: '#06B6D4' },
    ],
  },
  {
    label: 'INTELLIGENCE',
    items: [
      { to: '/dashboard/ai-insights',      icon: Brain,       label: 'AI Insights',       end: false, color: '#8B5CF6', pro: true },
      { to: '/dashboard/financial-health', icon: Activity,    label: 'Financial Health',  end: false, color: '#10B981', pro: true },
      { to: '/dashboard/what-if',          icon: FlaskConical,label: 'What-If Simulator', end: false, color: '#06B6D4', pro: true },
      { to: '/dashboard/money-leaks',      icon: Search,      label: 'Money Leak Detector',end: false, color: '#F59E0B', pro: true },
      { to: '/dashboard/monthly-review',   icon: Sparkles,    label: 'Monthly AI Review', end: false, color: '#8B5CF6', pro: true },
      { to: '/dashboard/reports',          icon: FileText,    label: 'Reports',          end: false, color: '#EC4899', pro: true },
      { to: '/dashboard/reminders',   icon: Bell,       label: 'Reminders',   end: false, color: '#F59E0B' },
      { to: '/dashboard/net-worth',   icon: Scale,      label: 'Net Worth',   end: false, color: '#10B981' },
      { to: '/dashboard/recurring',   icon: RefreshCw,  label: 'Recurring',   end: false, color: '#06B6D4' },
      { to: '/dashboard/calendar',    icon: Calendar,   label: 'Calendar',    end: false, color: '#EC4899' },
    ],
  },
  {
    label: 'TOOLS',
    items: [
      { to: '/dashboard/auto-track', icon: Zap,              label: 'Auto Track',       end: false, color: '#F59E0B' },
      { to: '/dashboard/scan',      icon: ScanLine,        label: 'Scan Receipt',     end: false, color: '#D946EF' },
      { to: '/dashboard/wallet-connect', icon: Wallet,         label: 'Wallet Connect',   end: false, color: '#10B981' },
      { to: '/dashboard/whatsapp-chat', icon: MessageCircle, label: 'WhatsApp Chat',    end: false, color: '#25D366', },
      { to: '/dashboard/committee', icon: Users2,         label: 'Committee (BC)',   end: false, color: '#8B5CF6' },
      { to: '/dashboard/loans',     icon: HeartHandshake,  label: 'Loans & Lending',   end: false, color: '#F59E0B' },
      { to: '/dashboard/debts',     icon: Banknote,       label: 'Debt Tracker',     end: false, color: '#EC4899' },
      { to: '/dashboard/zakat',     icon: Moon,            label: 'Zakat Calculator', end: false, color: '#10B981' },
      { to: '/dashboard/currency',  icon: Globe,           label: 'Currency Rates',   end: false, color: '#06B6D4' },
        { to: '/dashboard/subscriptions', icon: CreditCard, label: 'Subscriptions', end: false, color: '#EC4899' },
        { to: '/dashboard/savings-challenges', icon: Trophy, label: 'Savings Challenges', end: false, color: '#F59E0B' },
        { to: '/dashboard/gold-prices', icon: TrendingUp, label: 'Gold & Silver', end: false, color: '#F59E0B' },
        { to: '/dashboard/bill-splitter', icon: Users2, label: 'Bill Splitter', end: false, color: '#10B981' },
        { to: '/dashboard/partner-deals', icon: Gift, label: 'Partner Deals', end: false, color: '#EC4899' },
        { to: '/dashboard/withdrawals', icon: Wallet, label: 'Withdraw Earnings', end: false, color: '#10B981' },
        { to: '/dashboard/transactions', icon: LayoutDashboard, label: 'Transaction History', end: false, color: '#6366F1', }
    ],
  },
]

function SidebarContent({ onClose }: { onClose?: () => void }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    toast.success('Signed out successfully')
    navigate('/')
  }

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/5">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="AI Finance Tracker" className="w-9 h-9 rounded-xl object-cover shadow-lg shadow-primary/25" />
          <div>
            <div className="font-bold text-sm text-white">AI Finance</div>
            <div className="text-[10px] text-white/35 leading-none mt-0.5">Personal Finance Tracker</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto">
        {navSections.map((section) => (
          <div key={section.label} className="mb-4">
            <p className="text-[10px] text-white/25 font-semibold tracking-widest uppercase px-4 mb-2">{section.label}</p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isLocked = item.pro && !user?.is_pro
                return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all"
                        style={{ background: isActive ? (isLocked ? '#F59E0B25' : item.color + '25') : 'transparent' }}
                      >
                        {isLocked ? (
                          <Crown size={15} style={{ color: '#F59E0B' }} />
                        ) : (
                          <item.icon size={15} style={{ color: isActive ? item.color : 'rgba(255,255,255,0.4)' }} />
                        )}
                      </div>
                      <span className={`flex-1 text-sm truncate ${isLocked ? 'text-amber-400/70' : ''}`}>{item.label}</span>
                      {isLocked && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/20 flex-shrink-0">PRO</span>
                      )}
                      {isActive && !isLocked && <ChevronRight size={13} className="text-white/30 flex-shrink-0" />}
                    </>
                  )}
                </NavLink>
                )
              })}
            </div>
          </div>
        ))}

        {user?.is_staff && (
          <div className="mb-4">
            <p className="text-[10px] text-white/25 font-semibold tracking-widest uppercase px-4 mb-2">ADMIN</p>
            <div className="space-y-0.5">
              <a
                href="/admin"
                className="sidebar-link"
              >
                <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Shield size={15} style={{ color: 'rgba(99,102,241,0.7)' }} />
                </div>
                <span className="flex-1 text-sm truncate">Admin Panel</span>
              </a>
            </div>
          </div>
        )}
      </nav>

      {/* Account section */}
      <div className="px-3 pb-4 pt-2 border-t border-white/5">
        <p className="text-[10px] text-white/25 font-semibold tracking-widest uppercase px-4 mb-2">ACCOUNT</p>
        <div className="space-y-1">
        <NavLink
          to="/dashboard/profile"
          onClick={onClose}
          className={({ isActive }) => `
            flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer
            ${isActive ? 'bg-white/8 border border-white/10' : 'hover:bg-white/5'}
          `}
        >
          <div className="w-8 h-8 rounded-full flex-shrink-0 overflow-hidden shadow-md shadow-primary/20">
            {user?.avatar
              ? <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
              : <div className="w-full h-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-xs font-bold">{user?.first_name?.[0]?.toUpperCase()}{user?.last_name?.[0]?.toUpperCase()}</div>
            }
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate text-white/85">{user?.full_name || `${user?.first_name} ${user?.last_name}`}</div>
            <div className="text-[11px] text-white/35 truncate">{user?.email}</div>
          </div>
        </NavLink>

        <NavLink
          to="/pricing"
          onClick={onClose}
          className={({ isActive }) => `
            flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer
            ${isActive ? 'bg-yellow-500/10 border border-yellow-500/25' : 'hover:bg-yellow-500/10'}
          `}
        >
          <Crown size={15} className="text-yellow-400" />
          <span className="text-yellow-400 font-bold">Upgrade Plan</span>
        </NavLink>

        <NavLink
          to="/dashboard/referral"
          onClick={onClose}
          className={({ isActive }) => `
            flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer
            ${isActive ? 'bg-[#4ADE80]/10 border border-[#4ADE80]/25' : 'hover:bg-[#4ADE80]/10'}
          `}
        >
          <Gift size={15} className="text-[#4ADE80]" />
          <span className="text-[#4ADE80] font-bold">Refer & Earn</span>
        </NavLink>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl w-full text-sm font-medium text-white/40 hover:text-danger hover:bg-danger/8 transition-all"
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
    </div>
  )
}

export default function DashboardLayout() {
  useSeo('Dashboard — AI Finance Tracker', 'Your personal finance dashboard with AI-powered insights.', '/dashboard', true)

  const { user } = useAuthStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const { reminders } = useRemindersStore()
  const billAlertShown = useRef(false)

  // Check every 15s — if user is deactivated backend returns 401
  // axios interceptor clears tokens and redirects to /login automatically
  useEffect(() => {
    const interval = setInterval(() => {
      authAPI.profile().catch(() => {})
    }, 15000)
    return () => clearInterval(interval)
  }, [])

  // Show bill-due toasts once on login
  useEffect(() => {
    if (billAlertShown.current || !user || reminders.length === 0) return
    billAlertShown.current = true
    const todayDate = new Date().getDate()
    reminders.filter(r => r.active).forEach(r => {
      if (r.dueDay === todayDate) {
        toast(`🔔 "${r.name}" bill is due today!`, { duration: 6000, icon: '📅' })
      } else if (r.dueDay === todayDate + 1) {
        toast(`⚡ "${r.name}" bill is due tomorrow`, { duration: 5000, icon: '📅' })
      } else if (r.dueDay < todayDate && todayDate - r.dueDay <= 5) {
        toast.error(`⚠️ "${r.name}" bill was due on day ${r.dueDay} — overdue!`, { duration: 7000 })
      }
    })
  }, [user, reminders])

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => authAPI.notifications().then(r => r.data.results || r.data),
    refetchInterval: 60000,
    enabled: !!user,
  })
  const unreadCount = (notifications as any[]).filter((n: any) => !n.is_read).length

  return (
    <div className="flex h-screen w-full overflow-x-hidden overflow-y-hidden" style={{ background: 'var(--bg-app)' }}>

      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-64 flex-shrink-0 h-full overflow-y-auto border-r border-white/5" style={{ background: 'var(--bg-sidebar)' }}>
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="md:hidden fixed inset-0 bg-black/70 z-40 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="md:hidden fixed left-0 top-0 bottom-0 w-64 z-50 border-r border-white/5 flex flex-col h-full"
              style={{ background: 'var(--bg-sidebar)', height: '100vh', overflowY: 'auto' }}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
                <span className="font-bold text-sm text-white/80">Menu</span>
                <button onClick={() => setSidebarOpen(false)} className="text-white/40 hover:text-white p-1">
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarContent onClose={() => setSidebarOpen(false)} />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden overflow-y-auto">

        {/* Top bar */}
        <header className="flex-shrink-0 border-b border-white/5 px-5 py-3.5 flex items-center justify-between" style={{ background: 'var(--bg-header)', backdropFilter: 'blur(20px)' }}>
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden text-white/50 hover:text-white p-1 transition-colors"
          >
            <Menu size={20} />
          </button>

          {/* Page breadcrumb hint */}
          <div className="hidden md:flex items-center gap-2 text-sm text-white/30">
            <Wallet size={14} />
            <span>AI Finance Tracker</span>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2 ml-auto">
            <div className="relative">
              <button
                onClick={() => setNotifOpen(o => !o)}
                className="relative p-2 rounded-lg hover:bg-white/6 transition-colors group"
              >
                <Bell size={16} className={`transition-colors ${notifOpen ? 'text-primary' : 'text-white/45 group-hover:text-white/70'}`} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-danger text-white text-[9px] font-bold rounded-full flex items-center justify-center px-1">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {createPortal(
                <AnimatePresence>
                  {notifOpen && (
                    <>
                      <motion.div
                        key="notif-backdrop"
                        className="fixed inset-0 z-[998]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setNotifOpen(false)}
                      />
                      <NotificationPanel key="notif-panel" onClose={() => setNotifOpen(false)} />
                    </>
                  )}
                </AnimatePresence>,
                document.body
              )}
            </div>
            <NavLink
              to="/dashboard/profile"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden shadow-sm shadow-primary/20 flex-shrink-0">
                {user?.avatar
                  ? <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
                  : <div className="w-full h-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-[11px] font-bold">{user?.first_name?.[0]?.toUpperCase()}{user?.last_name?.[0]?.toUpperCase()}</div>
                }
              </div>
              <span className="hidden md:block text-sm font-medium text-white/75">{user?.first_name}</span>
            </NavLink>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg-app)' }}>
          {/* In-page push ad — sticky at top of dashboard content */}
          <div className="px-5 pb-3" style={{ zIndex: 10 }}>
            <MonetagPush />
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={window.location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* ── AI Chatbot floating button (har page pr) ── */}
      <AIChatBot />
    </div>
  )
}
