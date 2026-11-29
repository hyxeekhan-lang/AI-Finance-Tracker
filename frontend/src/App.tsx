import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'
import CookieConsent from './components/CookieConsent'
import ThirdPartyScripts from './components/ThirdPartyScripts'
import { useEffect, lazy, Suspense, useState } from 'react'
import { useAuthStore } from './store/authStore'
import { warmUpBackend } from './services/api'
import ViewTracker from './components/ViewTracker'
import GuideRobot from './components/GuideRobot'

// Pages — landing/auth/blog eager (pehli screen foran khule, aur /blog SEO page
// prerender mein reliably capture ho — lazy chunk ka Suspense spinner yahan
// spinner-fallback ko asli content se pehle pakar leta tha). Baqi lazy (chhota bundle).
const LandingPage = lazy(() => import('./pages/LandingPage'))
import BlogPage from './pages/BlogPage'
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'))
const IncomePage = lazy(() => import('./pages/income/IncomePage'))
const ExpensesPage = lazy(() => import('./pages/expenses/ExpensesPage'))
const BudgetPage = lazy(() => import('./pages/budget/BudgetPage'))
const SavingsPage = lazy(() => import('./pages/savings/SavingsPage'))
const AIInsightsPage = lazy(() => import('./pages/ai/AIInsightsPage'))
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'))
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'))
const RemindersPage = lazy(() => import('./pages/reminders/RemindersPage'))
const NetWorthPage = lazy(() => import('./pages/networth/NetWorthPage'))
const RecurringPage = lazy(() => import('./pages/recurring/RecurringPage'))
const CalendarPage = lazy(() => import('./pages/calendar/CalendarPage'))
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'))
const GuidesPage = lazy(() => import('./pages/GuidesPage'))
const GuidePostPage = lazy(() => import('./pages/GuidePostPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
import DashboardLayout from './components/layout/DashboardLayout'
const AdminPanel = lazy(() => import('./pages/admin/AdminPanel'))
const PricingPage = lazy(() => import('./pages/PricingPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const DisclaimerPage = lazy(() => import('./pages/DisclaimerPage'))
const EditorialPolicyPage = lazy(() => import('./pages/EditorialPolicyPage'))
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'))
const AuthPage = lazy(() => import('./pages/auth/AuthPage'))
const ZakatPage = lazy(() => import('./pages/tools/ZakatPage'))
const CurrencyPage = lazy(() => import('./pages/tools/CurrencyPage'))
const CommitteePage = lazy(() => import('./pages/tools/CommitteePage'))
const SubscriptionTrackerPage = lazy(() => import('./pages/tools/SubscriptionTrackerPage'))
const SavingsChallengesPage = lazy(() => import('./pages/tools/SavingsChallengesPage'))
const GoldSilverPricePage = lazy(() => import('./pages/tools/GoldSilverPricePage'))
const BillSplitterPage = lazy(() => import('./pages/tools/BillSplitterPage'))
const PartnerDealsPage = lazy(() => import('./pages/tools/PartnerDealsPage'))
const WithdrawalPage = lazy(() => import('./pages/WithdrawalPage'))
const LoansPage = lazy(() => import('./pages/tools/LoansPage'))
const DebtTrackerPage = lazy(() => import('./pages/tools/DebtTrackerPage'))
const AutoTrackPage = lazy(() => import('./pages/tools/AutoTrackPage'))
const ScanReceiptPage = lazy(() => import('./pages/tools/ScanReceiptPage'))
const WalletConnectPage = lazy(() => import('./pages/tools/WalletConnectPage'))
const FinancialHealthPage = lazy(() => import('./pages/financialhealth/FinancialHealthPage'))
const WhatIfPage = lazy(() => import('./pages/whatif/WhatIfPage'))
const MoneyLeaksPage = lazy(() => import('./pages/moneyleaks/MoneyLeaksPage'))
const MonthlyReviewPage = lazy(() => import('./pages/monthlyreview/MonthlyReviewPage'))
const TransactionHistoryPage = lazy(() => import('./pages/transactions/TransactionHistoryPage'))
const WhatsAppChatPage = lazy(() => import('./pages/whatsapp/WhatsAppChatPage'))
const ReferralPage = lazy(() => import('./pages/ReferralPage'))
const AndroidDownloadPage = lazy(() => import('./pages/AndroidDownloadPage'))
const AdvertisePage = lazy(() => import('./pages/AdvertisePage'))
const ComparativeAnalyticsPage = lazy(() => import('./pages/tools/ComparativeAnalyticsPage'))

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#060d18' }}>
      <div className="spinner" />
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, isLoading } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/?login=true" replace />
  if (isLoading && user === null) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#060d18' }}>
      <div className="spinner" />
    </div>
  )
  return <>{children}</>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, isLoading } = useAuthStore()
  if (isAuthenticated && (isLoading || user === null)) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#060d18' }}>
        <div className="spinner" />
      </div>
    )
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, isLoading } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  // Wait for profile to load before checking is_staff
  if (isLoading || user === null) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#060d18' }}>
      <div className="spinner" />
    </div>
  )
  if (!user.is_staff) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

const WA_NUMBER = '923174895199'
const WA_PREFILL = encodeURIComponent('Hello! I came from your website (aifinancepk.site). I want to track my finances with AI Finance Tracker. How do I get started?')

// Smooth page transition wrapper
function PageTransition({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

function WhatsAppFAB() {
  const { pathname } = useLocation()
  const [showLabel, setShowLabel] = useState(false)
  // Hide on dashboard — the AI chatbot FAB already occupies bottom-right there
  if (pathname.startsWith('/dashboard')) return null
  return (
    <div className="fixed bottom-6 right-6 z-[80] flex flex-col items-end gap-2">
      {/* Label tooltip */}
      <AnimatePresence>
        {showLabel && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.9 }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap"
            style={{ background: 'rgba(20,20,20,0.95)', border: '1px solid rgba(37,211,102,0.3)' }}
          >
            💬 Chat with us on WhatsApp
          </motion.div>
        )}
      </AnimatePresence>
      <motion.a
        href={`https://wa.me/${WA_NUMBER}?text=${WA_PREFILL}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="w-16 h-16 rounded-full flex items-center justify-center relative"
        style={{ background: '#25D366', boxShadow: '0 6px 28px rgba(37,211,102,0.55)' }}
        animate={{
          y: [0, -6, 0],
          scale: [1, 1.08, 1],
        }}
        transition={{
          duration: 2.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.95 }}
        onMouseEnter={() => setShowLabel(true)}
        onMouseLeave={() => setShowLabel(false)}
      >
        <svg viewBox="0 0 24 24" fill="white" width="30" height="30" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
        {/* Pulse ring */}
        <span className="absolute inset-0 rounded-full border-2 border-[#25D366] animate-ping opacity-30" />
      </motion.a>
    </div>
  )
}

function App() {
  const { loadUser } = useAuthStore()

  useEffect(() => {
    loadUser()
    warmUpBackend()
  }, [])

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1E293B',
            color: '#F8FAFC',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#10B981', secondary: '#fff' } },
          error: { iconTheme: { primary: '#EF4444', secondary: '#fff' } },
        }}
      />
      <Suspense fallback={<PageLoader />}>
      <PageTransition>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/editorial-policy" element={<EditorialPolicyPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<PublicRoute><AuthPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><AuthPage /></PublicRoute>} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:slug" element={<GuidePostPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/advertise" element={<AdvertisePage />} />
        <Route path="/android" element={<AndroidDownloadPage />} />

        {/* Admin panel (staff only) */}
        <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />

        {/* Protected dashboard routes */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }>
          <Route index element={<DashboardPage />} />
          <Route path="income" element={<IncomePage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="budget" element={<BudgetPage />} />
          <Route path="savings" element={<SavingsPage />} />
          <Route path="ai-insights" element={<AIInsightsPage />} />
          <Route path="financial-health" element={<FinancialHealthPage />} />
          <Route path="what-if" element={<WhatIfPage />} />
          <Route path="money-leaks" element={<MoneyLeaksPage />} />
          <Route path="monthly-review" element={<MonthlyReviewPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="reminders" element={<RemindersPage />} />
          <Route path="net-worth" element={<NetWorthPage />} />
          <Route path="recurring" element={<RecurringPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="transactions" element={<TransactionHistoryPage />} />
          <Route path="zakat" element={<ZakatPage />} />
          <Route path="currency" element={<CurrencyPage />} />
          <Route path="committee" element={<CommitteePage />} />
          <Route path="subscriptions" element={<SubscriptionTrackerPage />} />
          <Route path="savings-challenges" element={<SavingsChallengesPage />} />
          <Route path="gold-prices" element={<GoldSilverPricePage />} />
          <Route path="bill-splitter" element={<BillSplitterPage />} />
          <Route path="partner-deals" element={<PartnerDealsPage />} />
          <Route path="comparative-analytics" element={<ComparativeAnalyticsPage />} />
          <Route path="withdrawals" element={<WithdrawalPage />} />
          <Route path="loans" element={<LoansPage />} />
          <Route path="debts" element={<DebtTrackerPage />} />
          <Route path="auto-track" element={<AutoTrackPage />} />
          <Route path="scan" element={<ScanReceiptPage />} />
          <Route path="wallet-connect" element={<WalletConnectPage />} />
          <Route path="whatsapp-chat" element={<WhatsAppChatPage />} />
          <Route path="referral" element={<ReferralPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </PageTransition>
      </Suspense>
      <CookieConsent />
      <WhatsAppFAB />
      <ViewTracker />
      <ThirdPartyScripts />
      <GuideRobot />
    </BrowserRouter>
  )
}

export default App
