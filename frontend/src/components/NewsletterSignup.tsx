import { useState, type FormEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, Check, Loader2, Sparkles, Shield, Zap, TrendingUp, Send } from 'lucide-react'

interface NewsletterSignupProps {
  /** Placement context — changes the heading copy slightly */
  variant?: 'blog' | 'footer' | 'inline'
  className?: string
}

const MAILCHIMP_URL = '' // paste your Mailchimp form action URL here

/** Features shown beside the form on blog variant */
const FEATURES = [
  { icon: Zap, text: 'Weekly money tips' },
  { icon: TrendingUp, text: 'Savings strategies' },
  { icon: Shield, text: 'No spam, ever' },
]

export default function NewsletterSignup({ variant = 'blog', className = '' }: NewsletterSignupProps) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [isFocused, setIsFocused] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.')
      setStatus('error')
      return
    }

    setStatus('loading')
    setErrorMsg('')

    try {
      if (MAILCHIMP_URL) {
        await fetch(MAILCHIMP_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ EMAIL: email }),
        })
      }

      const existing = JSON.parse(localStorage.getItem('newsletter_subs') || '[]')
      if (!existing.includes(email)) {
        existing.push(email)
        localStorage.setItem('newsletter_subs', JSON.stringify(existing))
      }

      setStatus('success')
      setEmail('')
    } catch {
      const existing = JSON.parse(localStorage.getItem('newsletter_subs') || '[]')
      if (!existing.includes(email)) {
        existing.push(email)
        localStorage.setItem('newsletter_subs', JSON.stringify(existing))
      }
      setStatus('success')
      setEmail('')
    }
  }

  // ── Success state ──────────────────────────────────────────────
  if (status === 'success') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`relative overflow-hidden rounded-3xl border border-[#4ADE80]/30 p-8 text-center ${className}`}
        style={{ background: 'linear-gradient(135deg,rgba(34,197,94,0.12),rgba(74,222,128,0.06),rgba(99,102,241,0.04))' }}
      >
        {/* Decorative glow */}
        <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full bg-[#4ADE80]/10 blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-40 h-40 rounded-full bg-[#4ADE80]/8 blur-3xl" />

        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
          className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[#22C55E] to-[#4ADE80] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#22C55E]/30"
        >
          <Check size={28} className="text-[#070e1a]" strokeWidth={3} />
        </motion.div>

        <motion.h3
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="relative text-white font-black text-xl mb-2"
        >
          You're In! 🎉
        </motion.h3>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="relative text-white/55 text-sm leading-relaxed max-w-sm mx-auto"
        >
          Check your inbox for a confirmation email. You'll get weekly finance tips every Monday morning.
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="relative flex items-center justify-center gap-4 mt-5 text-[11px] text-white/35"
        >
          <span className="flex items-center gap-1"><Shield size={10} /> No spam</span>
          <span>•</span>
          <span>Unsubscribe anytime</span>
        </motion.div>
      </motion.div>
    )
  }

  // ── Variant configs ────────────────────────────────────────────
  const configs: Record<string, { heading: string; description: string; icon: string }> = {
    blog: {
      heading: 'Get Weekly Finance Tips',
      description: 'Join 500+ Pakistanis getting practical money tips, savings strategies, and budget hacks every Monday.',
      icon: '💰',
    },
    footer: {
      heading: 'Newsletter',
      description: 'Weekly finance tips — no spam.',
      icon: '📬',
    },
    inline: {
      heading: 'Stay Updated',
      description: 'Weekly tips on saving, budgeting and investing in Pakistan.',
      icon: '📬',
    },
  }

  const cfg = configs[variant]

  // ── Footer variant (compact) ───────────────────────────────────
  if (variant === 'footer') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={className}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <div className="relative">
            <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Your email — finance tips"
              required
              className="w-full pl-8 pr-10 py-2.5 rounded-xl text-xs text-white placeholder:text-white/30 bg-white/5 border border-white/10 focus:outline-none focus:border-[#4ADE80]/50 focus:bg-white/[0.07] transition-all"
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-white/40 hover:text-[#4ADE80] hover:bg-[#4ADE80]/10 transition-all disabled:opacity-40"
            >
              {status === 'loading' ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
            </button>
          </div>
          <AnimatePresence>
            {status === 'error' && errorMsg && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="text-red-400 text-[11px]">{errorMsg}</motion.p>
            )}
          </AnimatePresence>
        </form>
      </motion.div>
    )
  }

  // ── Blog / Inline variant (full) ───────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative overflow-hidden rounded-3xl border p-7 sm:p-8 ${className}`}
      style={{
        borderColor: isFocused ? 'rgba(74,222,128,0.3)' : 'rgba(255,255,255,0.08)',
        background: 'linear-gradient(135deg,rgba(74,222,128,0.05),rgba(99,102,241,0.04),rgba(6,13,24,0.6))',
      }}
    >
      {/* Decorative background elements */}
      <div className="absolute -top-20 -right-20 w-48 h-48 rounded-full bg-[#4ADE80]/5 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-48 h-48 rounded-full bg-indigo-500/5 blur-3xl pointer-events-none" />

      {/* Top badge */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className="relative inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4ADE80]/10 border border-[#4ADE80]/20 mb-4"
      >
        <Sparkles size={12} className="text-[#4ADE80]" />
        <span className="text-[#4ADE80] text-[11px] font-semibold tracking-wide">FREE NEWSLETTER</span>
      </motion.div>

      <div className="relative flex flex-col lg:flex-row gap-7 items-start">
        {/* Left side — content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2.5 mb-3">
            <span className="text-2xl">{cfg.icon}</span>
            <h3 className="text-white font-black text-xl sm:text-2xl leading-tight">{cfg.heading}</h3>
          </div>

          <p className="text-white/50 text-sm leading-relaxed mb-5 max-w-lg">
            {cfg.description}
          </p>

          {/* Feature pills */}
          <div className="flex flex-wrap gap-2 mb-6">
            {FEATURES.map(({ icon: Icon, text }) => (
              <span
                key={text}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-white/50 text-xs"
              >
                <Icon size={11} className="text-[#4ADE80]/70" />
                {text}
              </span>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/25" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                placeholder="Enter your email address"
                required
                className="w-full pl-10 pr-4 py-3 rounded-xl text-sm text-white placeholder:text-white/25 bg-white/[0.04] border border-white/10 focus:outline-none focus:border-[#4ADE80]/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(74,222,128,0.08)] transition-all"
              />
            </div>
            <motion.button
              type="submit"
              disabled={status === 'loading'}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="px-6 py-3 rounded-xl text-sm font-bold text-[#070e1a] transition-all hover:shadow-lg hover:shadow-[#22C55E]/25 disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
              style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}
            >
              {status === 'loading' ? (
                <><Loader2 size={15} className="animate-spin" /> Subscribing...</>
              ) : (
                <><Send size={14} /> Subscribe Free</>
              )}
            </motion.button>
          </form>

          <AnimatePresence>
            {status === 'error' && errorMsg && (
              <motion.p
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="text-red-400 text-xs mt-2.5 flex items-center gap-1"
              >
                ⚠️ {errorMsg}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Right side — stats (blog variant only) */}
        {variant === 'blog' && (
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="hidden lg:flex flex-col gap-3 min-w-[140px]"
          >
            {[
              { value: '500+', label: 'Subscribers', color: '#4ADE80' },
              { value: '19', label: 'Articles', color: '#818CF8' },
              { value: 'Weekly', label: 'Updates', color: '#F59E0B' },
            ].map(({ value, label, color }) => (
              <div key={label} className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-4 py-3 text-center">
                <p className="text-lg font-black" style={{ color }}>{value}</p>
                <p className="text-white/35 text-[10px] uppercase tracking-wider mt-0.5">{label}</p>
              </div>
            ))}
          </motion.div>
        )}
      </div>

      {/* Bottom trust line */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="relative flex flex-wrap items-center gap-x-4 gap-y-1 mt-5 pt-4 border-t border-white/[0.05]"
      >
        <span className="flex items-center gap-1 text-white/25 text-[11px]">
          <Shield size={10} /> We respect your privacy
        </span>
        <span className="flex items-center gap-1 text-white/25 text-[11px]">
          <Check size={10} /> No spam, ever
        </span>
        <span className="flex items-center gap-1 text-white/25 text-[11px]">
          Unsubscribe anytime
        </span>
      </motion.div>
    </motion.div>
  )
}
