import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Wallet, TrendingUp, Shield, ShoppingCart, Star, Copy, Check,
  ExternalLink, Sparkles, Users, DollarSign, ArrowRight, BadgeCheck,
  Zap, CreditCard, Globe, Phone, Gift, ChevronDown, ChevronUp
} from 'lucide-react'
import useSeo from '../../hooks/useSeo'

interface Partner {
  id: string
  name: string
  logo: string
  category: 'wallet' | 'investment' | 'insurance' | 'ecommerce' | 'trading'
  description: string
  referralBonus: string
  commissionType: string
  commissionRate: string
  referralLink: string
  promoCode: string
  features: string[]
  color: string
  popular?: boolean
}

const PARTNERS: Partner[] = [
  // Digital Wallets
  {
    id: 'nayapay',
    name: 'NayaPay',
    logo: '💳',
    category: 'wallet',
    description: 'Pakistan\'s leading digital wallet. Send money, pay bills, shop online instantly.',
    referralBonus: '₨200 per signup',
    commissionType: 'Per Account Opening',
    commissionRate: '₨100 – ₨200',
    referralLink: 'https://nayapay.com',
    promoCode: 'AIFINANCE',
    features: ['Free transfers', 'Visa debit card', 'Bill payments', 'Mobile top-up'],
    color: '#00C853',
    popular: true,
  },
  {
    id: 'sadapay',
    name: 'SadaPay',
    logo: '💜',
    category: 'wallet',
    description: 'Next-gen digital bank. Zero-fee international transactions.',
    referralBonus: '₨150 per signup',
    commissionType: 'Per Account Opening',
    commissionRate: '₨100 – ₨250',
    referralLink: 'https://sadapay.pk',
    promoCode: 'AIFINANCE',
    features: ['Zero fees abroad', 'Mastercard debit', 'Instant transfers', 'Savings account'],
    color: '#7C4DFF',
  },
  {
    id: 'tagfinance',
    name: 'TAG Finance',
    logo: '🏷️',
    category: 'wallet',
    description: 'Digital banking for everyone. Quick KYC, instant account.',
    referralBonus: '₨200 per signup',
    commissionType: 'Per Account Opening',
    commissionRate: '₨150 – ₨300',
    referralLink: 'https://tagfinance.pk',
    promoCode: 'AIFINANCE',
    features: ['Instant KYC', 'Free transfers', 'Debit card', 'QR payments'],
    color: '#FF6D00',
  },
  {
    id: 'jazzcash',
    name: 'JazzCash',
    logo: '📱',
    category: 'wallet',
    description: 'Pakistan\'s largest mobile wallet with 40M+ users.',
    referralBonus: '₨50 – ₨100',
    commissionType: 'Agent Referral',
    commissionRate: '₨50 – ₨100',
    referralLink: 'https://jazzcash.pk',
    promoCode: '',
    features: ['40M+ users', 'Bill payments', 'Mobile loads', 'Merchant payments'],
    color: '#E91E63',
  },
  // Investment
  {
    id: 'sarmaya',
    name: 'Sarmaya',
    logo: '📈',
    category: 'investment',
    description: 'Start investing in stocks & mutual funds with just ₨500.',
    referralBonus: '₨500 per account',
    commissionType: 'Per Account Opening',
    commissionRate: '₨300 – ₨500',
    referralLink: 'https://sarmaya.pk',
    promoCode: 'AIFINANCE',
    features: ['Start with ₨500', 'Mutual funds', 'Stock trading', 'Portfolio tracking'],
    color: '#00BCD4',
    popular: true,
  },
  {
    id: 'finqalab',
    name: 'Finqalab',
    logo: '📊',
    category: 'trading',
    description: 'Modern stock trading app for Pakistani millennials.',
    referralBonus: '₨300 per signup',
    commissionType: 'Per Account Opening',
    commissionRate: '₨200 – ₨400',
    referralLink: 'https://finqalab.com',
    promoCode: 'AIFINANCE',
    features: ['Zero brokerage', 'Real-time data', 'Research reports', 'Easy KYC'],
    color: '#4CAF50',
  },
  {
    id: 'akd',
    name: 'AKD Securities',
    logo: '🏛️',
    category: 'trading',
    description: 'Pakistan\'s premier stock brokerage. 30+ years of trust.',
    referralBonus: '₨1,000 per client',
    commissionType: 'Per Client Referral',
    commissionRate: '₨500 – ₨1,500',
    referralLink: 'https://akd.com',
    promoCode: '',
    features: ['30+ years', 'PSX licensed', 'Research', 'Mobile app'],
    color: '#1565C0',
  },
  {
    id: 'bykea',
    name: 'Bykea',
    logo: '🏍️',
    category: 'wallet',
    description: 'Ride-hailing, delivery & mobile payments in one app.',
    referralBonus: '₨100 per signup',
    commissionType: 'Per App Install',
    commissionRate: '₨50 – ₨150',
    referralLink: 'https://bykea.com',
    promoCode: 'AIFINANCE',
    features: ['Rides & delivery', 'Mobile wallet', 'Bill payments', 'Easy cash-in'],
    color: '#FF9800',
  },
  // Insurance
  {
    id: 'efu',
    name: 'EFU Life',
    logo: '🛡️',
    category: 'insurance',
    description: 'Pakistan\'s oldest and most trusted life insurance company.',
    referralBonus: '₨2,000 per policy',
    commissionType: 'Per Policy Sale',
    commissionRate: '5% – 15% of premium',
    referralLink: 'https://efulife.com',
    promoCode: '',
    features: ['150+ years', 'Life insurance', 'Health plans', 'Savings plans'],
    color: '#D32F2F',
  },
  {
    id: 'jubilee',
    name: 'Jubilee Insurance',
    logo: '🏥',
    category: 'insurance',
    description: 'Comprehensive insurance solutions for individuals & businesses.',
    referralBonus: '₨1,500 per policy',
    commissionType: 'Per Policy Sale',
    commissionRate: '5% – 12% of premium',
    referralLink: 'https://jubileegeneral.com.pk',
    promoCode: '',
    features: ['Health insurance', 'Car insurance', 'Travel insurance', 'Business insurance'],
    color: '#1976D2',
  },
  {
    id: 'tpl',
    name: 'TPL Insurance',
    logo: '🚗',
    category: 'insurance',
    description: 'Digital-first insurance. Buy policies online in minutes.',
    referralBonus: '₨1,000 per policy',
    commissionType: 'Per Policy Sale',
    commissionRate: '4% – 10% of premium',
    referralLink: 'https://tplinsurance.com',
    promoCode: 'AIFINANCE',
    features: ['Online purchase', 'Motor insurance', 'Health plans', 'Instant claims'],
    color: '#00897B',
  },
  // E-Commerce
  {
    id: 'daraz',
    name: 'Daraz',
    logo: '🛍️',
    category: 'ecommerce',
    description: 'Pakistan\'s #1 online shopping marketplace.',
    referralBonus: '4% – 10% per sale',
    commissionType: 'Affiliate Commission',
    commissionRate: '4% – 10%',
    referralLink: 'https://daraz.pk',
    promoCode: '',
    features: ['10M+ products', 'Free delivery', 'Cash on delivery', 'Flash sales'],
    color: '#E53935',
    popular: true,
  },
  {
    id: 'priceoye',
    name: 'PriceOye',
    logo: '💰',
    category: 'ecommerce',
    description: 'Best prices on electronics, gadgets, and accessories.',
    referralBonus: '3% – 8% per sale',
    commissionType: 'Affiliate Commission',
    commissionRate: '3% – 8%',
    referralLink: 'https://priceoye.pk',
    promoCode: '',
    features: ['Price comparison', 'Best deals', 'Genuine products', 'Fast delivery'],
    color: '#FF5722',
  },
]

const CATEGORIES = [
  { id: 'all', label: 'All Partners', icon: Sparkles },
  { id: 'wallet', label: 'Digital Wallets', icon: Wallet },
  { id: 'investment', label: 'Investment', icon: TrendingUp },
  { id: 'trading', label: 'Stock Trading', icon: Globe },
  { id: 'insurance', label: 'Insurance', icon: Shield },
  { id: 'ecommerce', label: 'E-Commerce', icon: ShoppingCart },
]

export default function PartnerDealsPage() {
  useSeo('Partner Deals — AI Finance', 'Exclusive deals and referral earnings from top Pakistani fintechs.', '/dashboard/partner-deals', true)

  const [selectedCategory, setSelectedCategory] = useState('all')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [showMediaKit, setShowMediaKit] = useState(false)

  const filtered = selectedCategory === 'all'
    ? PARTNERS
    : PARTNERS.filter(p => p.category === selectedCategory)

  const copyLink = (id: string, link: string) => {
    navigator.clipboard.writeText(link)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const totalEarnings = '₨5,000 – ₨25,000'
  const totalReferrals = 12 // mock
  const activePartners = PARTNERS.length

  return (
    <div className="min-h-screen p-4 md:p-6 space-y-6" style={{ background: 'var(--bg-app)' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <span className="text-3xl">🤝</span> Partner Deals
          </h1>
          <p className="text-white/40 text-sm mt-1">Earn money by referring top Pakistani fintechs</p>
        </div>
        <button
          onClick={() => setShowMediaKit(!showMediaKit)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary text-sm font-semibold hover:bg-primary/20 transition-all"
        >
          <BadgeCheck size={16} /> Media Kit
        </button>
      </div>

      {/* Media Kit Section */}
      <AnimatePresence>
        {showMediaKit && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl border border-primary/20 p-6 bg-gradient-to-br from-primary/5 to-primary/10">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <BadgeCheck size={20} className="text-primary" /> Brand Media Kit
              </h2>
              <p className="text-white/50 text-sm mb-4">Share this with potential sponsors and advertisers.</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                {[
                  { label: 'Monthly Visitors', value: '10K+', icon: '👥' },
                  { label: 'Blog Articles', value: '19', icon: '📝' },
                  { label: 'Niche', value: 'Finance/PK', icon: '🎯' },
                  { label: 'DA Score', value: '25+', icon: '📊' },
                ].map(s => (
                  <div key={s.label} className="bg-white/5 rounded-xl p-4 border border-white/5 text-center">
                    <div className="text-2xl mb-1">{s.icon}</div>
                    <div className="text-lg font-bold text-white">{s.value}</div>
                    <div className="text-xs text-white/40">{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                <h3 className="text-sm font-semibold text-white mb-2">Sponsorship Packages</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { name: 'Blog Post', price: '₨15,000', features: ['1 sponsored article', 'Do-follow link', 'Social share'] },
                    { name: 'Banner Ad', price: '₨8,000/mo', features: ['Sidebar banner', '10K impressions', 'Analytics report'] },
                    { name: 'Full Feature', price: '₨35,000', features: ['Blog + Banner + Social', 'Newsletter mention', 'Priority placement'] },
                  ].map(pkg => (
                    <div key={pkg.name} className="bg-white/5 rounded-xl p-4 border border-white/10">
                      <div className="text-sm font-bold text-primary mb-1">{pkg.name}</div>
                      <div className="text-lg font-black text-white mb-2">{pkg.price}</div>
                      {pkg.features.map(f => (
                        <div key={f} className="text-xs text-white/40 flex items-center gap-1.5 mb-1">
                          <Check size={10} className="text-green-400" /> {f}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Active Partners', value: activePartners, icon: '🤝', color: '#6366F1' },
          { label: 'Potential Earnings', value: totalEarnings, icon: '💰', color: '#10B981' },
          { label: 'Your Referrals', value: totalReferrals, icon: '👥', color: '#F59E0B' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="rounded-2xl border border-white/8 p-4"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="text-2xl mb-2">{s.icon}</div>
            <div className="text-lg font-bold text-white">{s.value}</div>
            <div className="text-xs text-white/40 mt-0.5">{s.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {CATEGORIES.map(cat => {
          const Icon = cat.icon
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                selectedCategory === cat.id
                  ? 'bg-primary text-white'
                  : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60 border border-white/8'
              }`}
            >
              <Icon size={13} /> {cat.label}
            </button>
          )
        })}
      </div>

      {/* Partners Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((partner, i) => {
          const isExpanded = expandedId === partner.id
          return (
            <motion.div
              key={partner.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`relative rounded-2xl border p-5 transition-all ${
                partner.popular ? 'border-primary/30' : 'border-white/8'
              }`}
              style={{ background: 'var(--bg-card)' }}
            >
              {partner.popular && (
                <div className="absolute -top-2.5 left-4 bg-primary text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Star size={9} /> POPULAR
                </div>
              )}

              <div className="flex items-start gap-3 mb-4">
                <div className="text-3xl">{partner.logo}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-bold text-lg">{partner.name}</h3>
                    <span className="text-[10px] text-white/25 bg-white/5 px-1.5 py-0.5 rounded capitalize">
                      {partner.category}
                    </span>
                  </div>
                  <p className="text-xs text-white/40 mt-0.5 leading-relaxed">{partner.description}</p>
                </div>
              </div>

              {/* Commission Info */}
              <div className="bg-white/5 rounded-xl p-3 border border-white/5 mb-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/40">Commission</span>
                  <span className="text-xs font-bold text-green-400">{partner.commissionRate}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/40">Type</span>
                  <span className="text-xs text-white/60">{partner.commissionType}</span>
                </div>
                {partner.promoCode && (
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-xs text-white/40">Promo Code</span>
                    <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {partner.promoCode}
                    </span>
                  </div>
                )}
              </div>

              {/* Features */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                {partner.features.map(f => (
                  <span key={f} className="text-[10px] text-white/35 bg-white/5 px-2 py-0.5 rounded-full">
                    {f}
                  </span>
                ))}
              </div>

              {/* Expand/Collapse */}
              <button
                onClick={() => setExpandedId(isExpanded ? null : partner.id)}
                className="w-full text-xs text-white/30 hover:text-white/50 flex items-center justify-center gap-1 mb-3 transition-colors"
              >
                {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                {isExpanded ? 'Less details' : 'More details'}
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="bg-white/5 rounded-xl p-3 border border-white/5 mb-4 text-xs text-white/40 leading-relaxed">
                      <strong className="text-white/60">How it works:</strong><br />
                      1. Click "Get Referral Link" below<br />
                      2. Share with your audience<br />
                      3. When someone signs up using your link, you earn {partner.commissionRate}<br />
                      4. Earnings are credited within 7-30 days
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <a
                  href={partner.referralLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/80 transition-all"
                >
                  <ExternalLink size={12} /> Visit Site
                </a>
                <button
                  onClick={() => copyLink(partner.id, partner.referralLink)}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/50 text-xs hover:bg-white/10 hover:text-white transition-all"
                >
                  {copiedId === partner.id ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                  {copiedId === partner.id ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* How It Works */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="rounded-2xl border border-white/8 p-6"
        style={{ background: 'var(--bg-card)' }}
      >
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Zap size={18} className="text-yellow-400" /> How Referral Earnings Work
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { step: '1', title: 'Pick a Partner', desc: 'Choose from our curated list of Pakistani fintechs', icon: '🎯' },
            { step: '2', title: 'Get Your Link', desc: 'Copy your unique referral link', icon: '🔗' },
            { step: '3', title: 'Share Everywhere', desc: 'Blog, social media, WhatsApp groups', icon: '📢' },
            { step: '4', title: 'Earn Money', desc: 'Get paid for every successful referral', icon: '💸' },
          ].map((s, i) => (
            <div key={s.step} className="relative">
              <div className="text-3xl mb-2">{s.icon}</div>
              <div className="text-sm font-bold text-white mb-1">Step {s.step}: {s.title}</div>
              <div className="text-xs text-white/40">{s.desc}</div>
              {i < 3 && (
                <div className="hidden sm:block absolute top-4 -right-4 text-white/15">
                  <ArrowRight size={16} />
                </div>
              )}
            </div>
          ))}
        </div>
      </motion.div>

      {/* Pro Tips */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-2xl border border-white/8 p-6"
        style={{ background: 'var(--bg-card)' }}
      >
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Gift size={18} className="text-pink-400" /> Pro Tips to Maximize Earnings
        </h2>
        <div className="space-y-3">
          {[
            { tip: 'Write comparison blog posts (e.g., "NayaPay vs SadaPay") — both links in one article', icon: '📝' },
            { tip: 'Create "Best Digital Wallets in Pakistan" — natural affiliate placement', icon: '🏆' },
            { tip: 'Add referral links in your YouTube video descriptions', icon: '🎬' },
            { tip: 'Share in WhatsApp finance groups (with value, not spam)', icon: '📱' },
            { tip: 'Use your own referral link when you sign up — earn on yourself too!', icon: '_SELF' },
          ].map((t, i) => (
            <div key={i} className="flex items-start gap-3 bg-white/5 rounded-xl px-4 py-3 border border-white/5">
              <span className="text-lg flex-shrink-0">{t.icon === '_SELF' ? '🪞' : t.icon}</span>
              <p className="text-sm text-white/50 leading-relaxed">{t.tip}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Disclaimer */}
      <div className="text-center text-[11px] text-white/20 py-4">
        Affiliate disclosure: Some links on this page are referral links. We may earn a commission at no extra cost to you.
      </div>
    </div>
  )
}
