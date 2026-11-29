import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Check, X, Zap, Crown, ArrowRight, Wallet,
  Brain, FileText, Target, TrendingUp, Shield,
  BarChart2, Bell, Users, Gift,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import UpgradeModal from '../components/UpgradeModal'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import { trackEvent } from '../services/analytics'

const API_BASE = import.meta.env.VITE_API_URL || '/api'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

const FREE_FEATURES = [
  { text: 'Up to 50 transactions/month', ok: true },
  { text: 'Income & Expense tracking', ok: true },
  { text: 'Basic budget (3 categories)', ok: true },
  { text: '1 Savings goal', ok: true },
  { text: 'Basic dashboard charts', ok: true },
  { text: 'Email notifications', ok: true },
  { text: 'Unlimited transactions', ok: false },
  { text: 'AI Insights & predictions', ok: false },
  { text: 'Advanced reports & export', ok: false },
  { text: 'Unlimited budgets', ok: false },
  { text: 'PDF/Excel export', ok: false },
  { text: 'Priority support', ok: false },
]

const PRO_FEATURES = [
  { text: 'Unlimited transactions', ok: true },
  { text: 'Income & Expense tracking', ok: true },
  { text: 'Unlimited budgets', ok: true },
  { text: 'Unlimited savings goals', ok: true },
  { text: 'Advanced dashboard charts', ok: true },
  { text: 'Smart notifications', ok: true },
  { text: 'Full AI Insights & predictions', ok: true },
  { text: 'ML-powered forecasting', ok: true },
  { text: 'PDF & Excel export', ok: true },
  { text: 'Monthly financial reports', ok: true },
  { text: 'Financial health score', ok: true },
  { text: 'Priority support', ok: true },
]

const STATS = [
  { icon: Users,     value: '500+',  label: 'Active Users' },
  { icon: TrendingUp, value: '₨2M+', label: 'Tracked Income' },
  { icon: Target,    value: '98%',   label: 'User Satisfaction' },
  { icon: Shield,    value: '100%',  label: 'Data Security' },
]

const FAQ = [
  { q: 'Can I upgrade anytime?', a: 'Yes — contact admin to upgrade your account to Pro instantly. See our <a href="/blog/how-to-budget-salary-pakistan" className="text-[#4ADE80] hover:underline">budgeting guide</a> to make the most of Pro features.' },
  { q: 'Is my data safe?', a: 'Yes. All data is stored securely in encrypted PostgreSQL database. We never sell your data. Read our <a href="/privacy" className="text-[#4ADE80] hover:underline">Privacy Policy</a> for details.' },
  { q: 'What payment methods?', a: 'JazzCash, EasyPaisa, and bank transfer accepted for Pakistan users. <a href="/contact" className="text-[#4ADE80] hover:underline">Contact us</a> for enterprise billing options.' },
  { q: 'Can I cancel Pro?', a: 'Yes, you can downgrade to Free at any time. Your data stays intact.' },
  { q: 'Is there a free trial?', a: 'Free plan is available forever. No credit card required. <a href="/login" className="text-[#4ADE80] hover:underline">Start free</a> and upgrade when ready.' },
]

export default function PricingPage() {
  useSeo('Pricing — AI Finance Tracker | Free Forever, Pro Rs499/month', 'Unlimited expense tracking on the free plan. Pro at Rs499/month adds AI insights, receipt scanning, PDF export and more.', '/pricing', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Pricing', url: '/pricing' },
    ],
  })

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')

  // Product schema for pricing plans (Free and Pro) - dynamically generated based on billing cycle
  const getProductSchema = () => {
    const monthlyPrice = 499
    const annualPrice = 4990 // 10% discount for annual
    const price = billingCycle === 'monthly' ? monthlyPrice : annualPrice
    const billingPeriod = billingCycle === 'monthly' ? 'P1M' : 'P1Y'
    const billingIncrement = billingCycle === 'monthly' ? '1' : '12'

    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'AI Finance Tracker',
      description: 'Free AI-powered personal finance tracker for Pakistan. Track income and expenses in PKR, plan monthly budgets, set savings goals, scan receipts, and get AI-powered financial insights.',
      brand: {
        '@type': 'Brand',
        name: 'AI Finance Tracker',
      },
      category: 'FinanceApplication',
      operatingSystem: 'Web, Android',
      applicationCategory: 'FinanceApplication',
      offers: [
        {
          '@type': 'Offer',
          name: 'Free Plan',
          description: 'Free forever. Up to 50 transactions/month, income & expense tracking, basic budget (3 categories), 1 savings goal, basic dashboard charts, email notifications.',
          price: '0',
          priceCurrency: 'PKR',
          availability: 'https://schema.org/InStock',
          url: 'https://aifinancepk.site/login',
          seller: { '@type': 'Organization', name: 'AI Finance Tracker', url: 'https://aifinancepk.site' },
        },
        {
          '@type': 'Offer',
          name: 'Pro Plan',
          description: 'Unlimited transactions, unlimited budgets, unlimited savings goals, AI insights & predictions, ML-powered forecasting, PDF & Excel export, monthly financial reports, financial health score, priority support.',
          price: String(price),
          priceCurrency: 'PKR',
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price: String(price),
            priceCurrency: 'PKR',
            billingIncrement: billingIncrement,
            billingPeriod: billingPeriod,
          },
          availability: 'https://schema.org/InStock',
          url: 'https://aifinancepk.site/login',
          seller: { '@type': 'Organization', name: 'AI Finance Tracker', url: 'https://aifinancepk.site' },
        },
      ],
      aggregateRating: undefined, // Explicitly not including aggregateRating — no fake reviews
      review: undefined,
    }
  }

  const productSchema = getProductSchema()

  const { user } = useAuthStore()
  const [upgrading, setUpgrading] = useState<'pro' | 'team' | null>(null)
  const navigate = useNavigate()

  // Redirect to Safepay hosted checkout via backend.
  // The backend creates a Safepay customer + tracker + auth token,
  // then returns the checkout URL. Pro access is NEVER granted here —
  // only after the verified webhook fires on the backend.
  const startSafepayCheckout = async () => {
    if (!user) {
      // Not logged in yet — send them to the landing page login modal first.
      navigate('/?login=true&post_login=/pricing')
      return
    }
    trackEvent('safepay_checkout_started')
    try {
      const token = localStorage.getItem('access_token')
      const res = await fetch(`${API_BASE}/auth/payments/safepay/create-checkout/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ plan: 'pro' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Could not start checkout.')
      if (data.checkout_url) {
        window.location.assign(data.checkout_url)
        return
      }
      throw new Error('No checkout URL returned.')
    } catch (e: any) {
      toast.error(e.message || 'Could not start checkout. Please try again.')
    }
  }

  // Payment return state (from the payment provider's redirect). We only show a
  // notice here — Premium is NEVER activated from the browser; the backend's
  // verified webhook does that.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const status = params.get('payment')
    if (status === 'success') {
      trackEvent('payment_success')
      toast.success('Payment received! Your Pro plan will activate once confirmed.')
    } else if (status === 'cancelled') {
      trackEvent('payment_cancelled')
      toast('Payment cancelled — nothing was charged.', { icon: 'ℹ️' })
    }
    if (status) {
      const url = new URL(window.location.href)
      url.searchParams.delete('payment')
      url.searchParams.delete('order_id')
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  return (
    <div className="min-h-screen" style={{ background: '#060d18' }}>

      {/* Product Schema for Pricing Plans */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />

      {/* Navbar */}
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-5 py-16">

        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="text-center mb-14">
          <div className="inline-flex items-center gap-2 glass border border-[#4ADE80]/20 rounded-full px-4 py-1.5 mb-5">
            <Zap size={12} className="text-[#4ADE80]" />
            <span className="text-xs text-white/60">Simple, transparent pricing</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4">
            Choose Your <span className="text-gradient">Plan</span>
          </h1>
          <p className="text-white/45 text-lg max-w-xl mx-auto">
            Start free forever. Upgrade to Pro when you need the full power of AI finance management.
          </p>
        </motion.div>

        {/* Plans */}
        <div className="mb-16">
          {/* Billing Cycle Toggle */}
          <div className="flex items-center justify-center gap-4 mb-8">
            <span className={`text-sm font-medium ${billingCycle === 'monthly' ? 'text-white' : 'text-white/50'}`}>Monthly</span>
            <button
              onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'annual' : 'monthly')}
              className={`relative w-12 h-7 rounded-full transition-colors ${
                billingCycle === 'annual' ? 'bg-gradient-to-r from-[#22C55E] to-[#34D399]' : 'bg-white/10'
              }`}
              aria-label={`Switch to ${billingCycle === 'monthly' ? 'annual' : 'monthly'} billing`}
            >
              <span
                className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-transform ${
                  billingCycle === 'annual' ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className={`text-sm font-medium ${billingCycle === 'annual' ? 'text-white' : 'text-white/50'}`}>Annual</span>
            <span className="text-xs bg-gradient-to-r from-[#22C55E] to-[#34D399] text-white px-2 py-0.5 rounded-full font-semibold">
              Save 17%
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-6">

            {/* Free */}
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
              className="card border border-white/8 relative flex flex-col">
              <div className="mb-6">
                <div className="w-10 h-10 rounded-xl bg-white/8 flex items-center justify-center mb-3">
                  <Wallet size={18} className="text-white/60" />
                </div>
                <h2 className="text-xl font-bold text-white mb-1">Free</h2>
                <p className="text-white/40 text-sm">Perfect to get started</p>
                <div className="mt-4 flex items-end gap-1">
                  <span className="text-4xl font-black text-white">₨0</span>
                  <span className="text-white/40 text-sm mb-1.5">/month</span>
                </div>
              </div>
            <ul className="space-y-2.5 flex-1 mb-6">
              {FREE_FEATURES.map((f, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm">
                  {f.ok
                    ? <Check size={14} className="text-success flex-shrink-0" />
                    : <X size={14} className="text-white/20 flex-shrink-0" />}
                  <span className={f.ok ? 'text-white/70' : 'text-white/25'}>{f.text}</span>
                </li>
              ))}
            </ul>
            {user ? (
              <div className="py-3 text-center rounded-xl border border-white/10 text-white/40 text-sm font-medium">
                {user.is_pro ? 'Your previous plan' : '✓ Your current plan'}
              </div>
            ) : (
              <Link to="/login"
                className="block text-center py-3 rounded-xl border border-white/15 text-white/70 hover:text-white hover:border-white/30 transition-all text-sm font-semibold">
                Get Started Free
              </Link>
            )}
          </motion.div>

          {/* Pro */}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}
            className="relative flex flex-col rounded-2xl p-6 border border-[#4ADE80]/40 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(34,197,94,0.12) 0%, rgba(74,222,128,0.08) 100%)' }}>
            <div className="absolute top-4 right-4">
              <span className="flex items-center gap-1 bg-gradient-to-r from-[#22C55E] to-[#34D399] text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                <Crown size={9} /> POPULAR
              </span>
            </div>
            <div className="mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#22C55E] to-[#34D399] flex items-center justify-center mb-3 shadow-lg shadow-[#4ADE80]/30">
                <Crown size={18} className="text-white" />
              </div>
              <h2 className="text-xl font-bold text-white mb-1">Pro</h2>
              <p className="text-white/50 text-sm">For serious finance management</p>
              <div className="mt-4 flex items-end gap-1">
                <span className="text-4xl font-black text-white">
                  ₨{billingCycle === 'monthly' ? 499 : 4990}
                </span>
                <span className="text-white/40 text-sm mb-1.5">
                  /{billingCycle === 'monthly' ? 'month' : 'year'}
                </span>
              </div>
              {billingCycle === 'annual' && (
                <p className="text-white/30 text-xs mt-1">~₨416/month • Save ₨998/year</p>
              )}
              {billingCycle === 'monthly' && (
                <p className="text-white/30 text-xs mt-1">~$1.75 USD • Cancel anytime</p>
              )}
            </div>
            <ul className="space-y-2.5 flex-1 mb-6">
              {PRO_FEATURES.map((f, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm">
                  <Check size={14} className="text-[#4ADE80] flex-shrink-0" />
                  <span className="text-white/80">{f.text}</span>
                </li>
              ))}
            </ul>
            {user?.is_pro ? (
              <div className="py-3 text-center rounded-xl border border-[#4ADE80]/40 text-[#4ADE80] text-sm font-semibold">
                ✓ Your current plan
              </div>
            ) : (
              <button
                onClick={startSafepayCheckout}
                className="block w-full text-center py-3 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#34D399] text-white font-semibold text-sm hover:shadow-lg hover:shadow-[#4ADE80]/30 transition-all flex items-center justify-center gap-2">
                Upgrade to Pro — Rs.499/month <ArrowRight size={14} />
              </button>
            )}
          </motion.div>
        </div>
      </div>

        {/* Stats */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16">
          {STATS.map((s, i) => (
            <div key={i} className="card text-center">
              <div className="w-9 h-9 rounded-xl bg-[#4ADE80]/15 flex items-center justify-center mx-auto mb-2">
                <s.icon size={16} className="text-[#4ADE80]" />
              </div>
              <p className="text-xl font-black text-white">{s.value}</p>
              <p className="text-white/35 text-xs">{s.label}</p>
            </div>
          ))}
        </motion.div>

        {/* Feature comparison */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="card mb-16">
          <h2 className="font-bold text-lg text-white mb-6 text-center">What's Included</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: Brain, title: 'AI Insights', desc: 'ML-powered spending predictions, financial health score, and personalized recommendations', pro: true },
              { icon: BarChart2, title: 'Advanced Reports', desc: 'Monthly PDF & Excel reports, 6-month trend charts, category breakdowns', pro: true },
              { icon: Bell, title: 'Smart Alerts', desc: 'Budget exceeded alerts, savings goal notifications, and spending warnings', pro: false },
              { icon: Target, title: 'Savings Goals', desc: 'Track multiple savings goals with progress visualization', pro: false },
              { icon: FileText, title: 'Export Data', desc: 'Export all your financial data to PDF or Excel anytime', pro: true },
              { icon: Shield, title: 'Secure & Private', desc: 'Bank-level encryption, your data is never sold or shared', pro: false },
            ].map((feat, i) => (
              <div key={i} className="glass p-4 rounded-xl border border-white/6">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${feat.pro ? 'bg-[#4ADE80]/15' : 'bg-white/8'}`}>
                    <feat.icon size={13} className={feat.pro ? 'text-[#4ADE80]' : 'text-white/50'} />
                  </div>
                  <span className="font-semibold text-sm text-white">{feat.title}</span>
                  {feat.pro && <span className="ml-auto text-[9px] bg-[#4ADE80]/20 text-[#4ADE80] px-1.5 py-0.5 rounded-full font-semibold">PRO</span>}
                </div>
                <p className="text-white/35 text-xs leading-relaxed mb-2">{feat.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* FAQ */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="mb-16">
          <h2 className="font-bold text-lg text-white mb-6 text-center">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQ.map((faq, i) => (
              <div key={i} className="card border border-white/6">
                <p className="font-semibold text-sm text-white mb-1">{faq.q}</p>
                <p className="text-white/45 text-sm">{faq.a}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Referral Banner */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }}
          className="mb-16 rounded-2xl p-8 border border-[#4ADE80]/20 relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(34,197,94,0.08), rgba(74,222,128,0.04))' }}>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#22C55E] to-[#4ADE80] flex items-center justify-center flex-shrink-0 shadow-lg shadow-[#22C55E]/30">
              <Gift size={24} className="text-[#070e1a]" />
            </div>
            <div className="text-center sm:text-left flex-1">
              <h3 className="text-lg font-bold text-white mb-1">Refer friends, earn rewards</h3>
              <p className="text-white/45 text-sm">Get ₨50 for every friend who signs up, and ₨250 when they upgrade to Pro. Share your referral link and start earning!</p>
            </div>
            <Link to="/dashboard/referral"
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#4ADE80] text-[#070e1a] font-bold text-sm hover:shadow-lg hover:shadow-[#22C55E]/25 transition-all whitespace-nowrap flex-shrink-0">
              <Gift size={14} /> Start Referring
            </Link>
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="text-center rounded-2xl p-10 border border-[#4ADE80]/20 relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(74,222,128,0.08))' }}>
          <Crown size={32} className="text-[#4ADE80] mx-auto mb-4" />
          <h2 className="text-2xl font-black text-white mb-2">Ready to take control of your finances?</h2>
          <p className="text-white/45 mb-6 text-sm">Join hundreds of users managing their money smarter with AI</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/login" className="btn-green px-8 py-3 text-sm font-semibold">
              Start Free Today
            </Link>
            <button
              onClick={startSafepayCheckout}
              className="btn-secondary px-8 py-3 text-sm font-semibold flex items-center gap-2 justify-center">
              <Crown size={14} /> Upgrade to Pro — Rs.499/month
            </button>
          </div>
        </motion.div>

        {/* Upgrade Modal */}
        <AnimatePresence>
          {upgrading && (
            <UpgradeModal plan={upgrading} onClose={() => setUpgrading(null)} />
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <SiteFooter />
    </div>
  )
}
