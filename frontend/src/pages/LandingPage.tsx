import { motion, useInView, useScroll, useTransform, AnimatePresence, useMotionValue, useSpring, MotionConfig } from 'framer-motion'
import type { MotionStyle } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useRef, useState, useEffect, useCallback } from 'react'
import {
  TrendingUp, Brain, Target, BarChart3, Zap,
  ChevronRight, Star, Check, Menu, X, ArrowRight,
  PieChart, Bell, Lock, Smartphone, Sparkles,
  ShieldCheck, Globe, Activity, ChevronLeft,
  LayoutDashboard, ArrowLeftRight, Wallet, FileText, Settings, Lightbulb,
  Landmark, Code2, CheckCircle2, BookOpen, Clock,
  ScanLine, Calculator, Users,
} from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import { RECENT_POSTS } from '../content/blog'
import ContactForm from '../components/ContactForm'
import NewsletterSignup from '../components/NewsletterSignup'

// ── Animated counter ─────────────────────────────────────────────────────────
function useCounter(end: number, duration = 2200) {
  const [count, setCount] = useState(0)
  const started = useRef(false)
  useEffect(() => {
    if (started.current || end === 0) return
    started.current = true
    const t0 = Date.now()
    const id = setInterval(() => {
      const p = Math.min((Date.now() - t0) / duration, 1)
      setCount(Math.floor((1 - Math.pow(1 - p, 3)) * end))
      if (p === 1) clearInterval(id)
    }, 16)
    return () => clearInterval(id)
  }, [end, duration])
  return count
}

function StatCounter({ value, suffix, label, prefix = '' }: {
  value: number; suffix: string; label: string; prefix?: string
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })
  const n = useCounter(inView ? value : 0, 2200)
  return (
    <div ref={ref} className="text-center">
      {/*
        Sized against the narrowest column each breakpoint actually produces,
        because the section wrapper is overflow-hidden and used to shear the ends
        off these numbers. The pinch is 768–1023px: four columns of a card that
        has not yet reached max-w-5xl leave only ~148px each, well under the
        ~208px available once it has. "₨40,000+" is the widest string and sets
        the ceiling at every step.

        whitespace-nowrap keeps "₨850M+" from breaking after the prefix, and
        tabular-nums holds one fixed digit width so the count-up animation stops
        reflowing the label under it on every frame.
      */}
      <div className="text-2xl sm:text-3xl md:text-[1.65rem] lg:text-[2.25rem] xl:text-[2.375rem] leading-none font-black gradient-text-red tracking-tight whitespace-nowrap tabular-nums">
        {prefix}{n.toLocaleString()}{suffix}
      </div>
      <div className="text-white/45 mt-3 text-xs sm:text-sm leading-snug">{label}</div>
    </div>
  )
}

// ── Floating particle ─────────────────────────────────────────────────────────
const FINANCE_SYMBOLS = ['₨', '%', '$', '📈', '💰', '📊', '🏦', '💹', '₨', '%', '📈', '💰']

function FloatingSymbol({ symbol, style, delay }: { symbol: string; style: MotionStyle; delay: number }) {
  return (
    <motion.div
      className="absolute pointer-events-none select-none font-bold"
      style={{ ...style, color: 'rgba(74,222,128,0.18)', fontSize: style.fontSize || '14px' }}
      animate={{ y: [0, -40, 0], opacity: [0.08, 0.22, 0.08], rotate: [-5, 5, -5] }}
      transition={{ duration: 6 + delay * 1.5, repeat: Infinity, ease: 'easeInOut', delay }}
    >
      {symbol}
    </motion.div>
  )
}

// ── 3D tilt wrapper — tilts children toward the cursor ───────────────────────
function Tilt3D({ children, max = 10, scale = 1.02, glare = true, className = '', perspective = 1200 }: {
  children: React.ReactNode; max?: number; scale?: number; glare?: boolean; className?: string; perspective?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const gx = useMotionValue(50)
  const gy = useMotionValue(50)
  const srx = useSpring(rx, { stiffness: 160, damping: 18 })
  const sry = useSpring(ry, { stiffness: 160, damping: 18 })

  const onMove = useCallback((e: React.MouseEvent) => {
    const el = ref.current
    if (!el || window.matchMedia('(hover: none)').matches) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    ry.set((px - 0.5) * 2 * max)
    rx.set(-(py - 0.5) * 2 * max)
    gx.set(px * 100)
    gy.set(py * 100)
  }, [max, rx, ry, gx, gy])

  const onLeave = useCallback(() => { rx.set(0); ry.set(0) }, [rx, ry])

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      whileHover={{ scale }}
      className={className}
      style={{ perspective, transformStyle: 'preserve-3d', rotateX: srx, rotateY: sry, willChange: 'transform' }}
    >
      {children}
      {glare && (
        <motion.div
          className="absolute inset-0 rounded-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: useTransform([gx, gy] as any, ([x, y]: number[]) =>
              `radial-gradient(circle at ${x}% ${y}%, rgba(255,255,255,0.09) 0%, transparent 55%)`),
          }}
        />
      )}
    </motion.div>
  )
}

// ── Cursor glow ───────────────────────────────────────────────────────────────
function CursorGlow() {
  const x = useMotionValue(-200)
  const y = useMotionValue(-200)
  const sx = useSpring(x, { stiffness: 80, damping: 22 })
  const sy = useSpring(y, { stiffness: 80, damping: 22 })
  useEffect(() => {
    const move = (e: MouseEvent) => { x.set(e.clientX); y.set(e.clientY) }
    window.addEventListener('mousemove', move)
    return () => window.removeEventListener('mousemove', move)
  }, [x, y])
  return (
    <motion.div className="fixed pointer-events-none z-50 rounded-full" aria-hidden="true"
      style={{ left: sx, top: sy, translateX: '-50%', translateY: '-50%', width: 320, height: 320,
        background: 'radial-gradient(circle, rgba(74,222,128,0.055) 0%, transparent 65%)' }} />
  )
}

// ── Exit-Intent Popup ─────────────────────────────────────────────────────────
function ExitIntentPopup() {
  const [show, setShow] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    // Don't show if already dismissed or if user already registered
    if (localStorage.getItem('exit-popup-dismissed') || localStorage.getItem('auth_token')) return

    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !dismissed) {
        setShow(true)
        document.removeEventListener('mouseleave', handleMouseLeave)
      }
    }
    // Also trigger on back button / navigation attempt
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dismissed && !localStorage.getItem('exit-popup-dismissed')) {
        setShow(true)
      }
    }

    // Delay adding listener to avoid triggering on initial page load
    const timer = setTimeout(() => {
      document.addEventListener('mouseleave', handleMouseLeave)
      window.addEventListener('beforeunload', handleBeforeUnload)
    }, 5000)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('mouseleave', handleMouseLeave)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dismissed])

  const dismiss = () => {
    setShow(false)
    setDismissed(true)
    localStorage.setItem('exit-popup-dismissed', 'true')
  }

  if (!show) return null

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-5"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
          onClick={dismiss}
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.85, opacity: 0, y: 30 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative max-w-md w-full rounded-3xl p-8 md:p-10 text-center overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(20,20,20,0.98) 0%, rgba(15,23,42,0.98) 100%)', border: '1px solid rgba(74,222,128,0.3)' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Top gradient line */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/60 to-transparent" />

            <button onClick={dismiss} className="absolute top-4 right-4 text-white/30 hover:text-white transition-colors" aria-label="Close">
              <X size={20} />
            </button>

            <motion.div
              className="text-5xl mb-4 inline-block"
              animate={{ y: [0, -8, 0], rotate: [0, 5, 0] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            >💰</motion.div>

            <h3 className="text-2xl font-black mb-2">Wait! Don't miss out</h3>
            <p className="text-white/50 text-sm mb-6 leading-relaxed">
              12,500+ Pakistanis are already saving money with AI Finance. Download the app free and start tracking in 2 minutes.
            </p>

            <div className="flex flex-col gap-3">
              <motion.a
                href="/downloads/AI-Finance-Tracker-v1.0.apk"
                download
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-black transition-all"
                style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 8px 24px rgba(74,222,128,0.4)' }}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
                Download Free APK
              </motion.a>
              <Link to="/register" onClick={dismiss}
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white border border-white/15 hover:border-[#4ADE80]/40 transition-all">
                Or Sign Up Free <ArrowRight size={14} />
              </Link>
            </div>

            <div className="flex items-center justify-center gap-4 mt-5 text-xs text-white/35">
              <span>✅ No credit card</span>
              <span>✅ Free forever</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ── Pricing Section with Monthly/Annual Toggle ────────────────────────────────
function PricingSection() {
  const [annual, setAnnual] = useState(false)

  const fadeUp = {
    hidden:  { opacity: 0, y: 30 },
    visible: (i = 0) => ({
      opacity: 1, y: 0,
      transition: { duration: 0.55, ease: 'easeOut', delay: i * 0.08 },
    }),
  }

  const plans = [
    {
      name: 'Free', price: '₨0', period: 'forever', badge: null,
      border: 'border-white/8', bg: 'rgba(15,23,42,0.5)',
      features: ['Unlimited expense tracking', '2 savings goals', 'Basic charts', '30 days history', 'Email support'],
      cta: 'Get Started Free', ctaLink: '/register',
      ctaStyle: { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.75)' }
    },
    {
      name: 'Pro', monthlyPrice: '₨499', annualPrice: '₨399', badge: 'Most Popular',
      border: 'border-[#4ADE80]/30', bg: 'rgba(74,222,128,0.06)',
      features: ['Everything in Free', 'Unlimited savings goals', 'AI insights & patterns', '3-month ML forecasting', 'PDF + Excel export', 'Priority support'],
      cta: 'Start Pro Trial', ctaLink: '/register',
      ctaStyle: { background: 'linear-gradient(135deg,#22C55E,#16A34A)', boxShadow: '0 8px 24px rgba(74,222,128,0.4)' }
    },
    {
      name: 'Team', monthlyPrice: '₨999', annualPrice: '₨799', badge: null,
      border: 'border-warning/20', bg: 'rgba(234,179,8,0.03)',
      features: ['Everything in Pro', 'Up to 5 members', 'Shared budgets', 'Team analytics', 'Advanced AI reports', 'Dedicated support'],
      cta: 'Contact Us', ctaLink: '/pricing',
      ctaStyle: { background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.25)', color: 'rgba(234,179,8,0.9)' }
    },
  ]

  return (
    <section id="pricing" className="py-24 px-5 relative z-10 scroll-mt-24">
      <div className="max-w-5xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
          <span className="badge badge-warning mb-4 text-xs px-4 py-1.5 inline-block">Pricing</span>
          <h2 className="text-4xl md:text-5xl font-black mb-4">Honest, <span className="gradient-text-red">transparent</span> pricing</h2>
          <p className="text-white/40 max-w-md mx-auto mb-8">Full AI finance tracking is completely free. Upgrade for advanced features when you're ready to go deeper.</p>

          {/* Monthly / Annual Toggle */}
          <div className="inline-flex items-center gap-3 p-1 rounded-full border border-white/10" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <button
              onClick={() => setAnnual(false)}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${!annual ? 'bg-[#4ADE80] text-black shadow-lg' : 'text-white/50 hover:text-white/80'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all relative ${annual ? 'bg-[#4ADE80] text-black shadow-lg' : 'text-white/50 hover:text-white/80'}`}
            >
              Annual
              <span className="absolute -top-2 -right-3 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#22C55E] text-white">-20%</span>
            </button>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((plan, i) => {
            const displayPrice = plan.name === 'Free' ? '₨0' : annual ? plan.annualPrice! : plan.monthlyPrice!
            const displayPeriod = plan.name === 'Free' ? 'forever' : annual ? '/month (billed annually)' : '/month'
            return (
              <motion.div key={i}
                custom={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}
              >
                <Tilt3D max={8} scale={1.02} className={`relative group rounded-2xl p-6 border ${plan.border} overflow-hidden h-full`}>
                  <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: plan.bg }} />
                  {plan.badge && (
                    <div className="absolute top-4 right-4 text-[10px] font-bold px-2.5 py-1 rounded-full"
                      style={{ background: 'linear-gradient(135deg,#22C55E,#16A34A)', boxShadow: '0 4px 12px rgba(74,222,128,0.4)' }}>{plan.badge}</div>
                  )}
                  {i === 1 && <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/70 to-transparent" />}
                  <h3 className="font-bold text-lg mb-1">{plan.name}</h3>
                  <div className="flex items-end gap-1 mb-5">
                    <span className="text-3xl font-black">{displayPrice}</span>
                    <span className="text-white/35 text-sm mb-0.5">{displayPeriod}</span>
                  </div>
                  <div className="space-y-2.5 mb-6">
                    {plan.features.map((f, j) => (
                      <div key={j} className="flex items-center gap-2 text-sm text-white/65">
                        <Check size={13} className="text-success flex-shrink-0" /> {f}
                      </div>
                    ))}
                  </div>
                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                    <Link to={plan.ctaLink} className="block text-center text-sm font-semibold text-white py-3 rounded-xl transition-all" style={plan.ctaStyle as React.CSSProperties}>
                      {plan.cta}
                    </Link>
                  </motion.div>
                </Tilt3D>
              </motion.div>
            )
          })}
        </div>

        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.3 }} className="text-center mt-8">
          <Link to="/pricing" className="inline-flex items-center gap-2 text-sm text-[#4ADE80] hover:text-white transition-colors">
            View full pricing comparison <ChevronRight size={14} />
          </Link>
        </motion.div>
      </div>
    </section>
  )
}

// ── Testimonial Slider ────────────────────────────────────────────────────────
function TestimonialSlider() {
  const [active, setActive] = useState(0)
  const [direction, setDirection] = useState(1)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const items = [
    { name: 'Ahmed Raza',   role: 'Software Engineer, Lahore',   text: 'Saved ₨32,000 in just 2 months by following the AI spending predictions. The weekly breakdown email keeps me honest — I actually look forward to it now.', rating: 5, initials: 'AR', color: 'from-[#22C55E] to-[#6EE7A0]', verified: true, savings: '₨32K saved' },
    { name: 'Fatima Khan',  role: 'Freelance Designer, Karachi', text: 'Finally an app that speaks PKR natively. The budget alerts caught an overspending pattern I never noticed — saved me from a ₹15,000 mistake last month.', rating: 5, initials: 'FK', color: 'from-[#4ADE80] to-[#6EE7A0]', verified: true, savings: '₨15K saved' },
    { name: 'Bilal Hassan', role: 'Business Owner, Faisalabad',  text: 'Used the 3-month forecast to plan inventory for Eid season. Nailed it — saved ₨85,000 in wastage compared to last year. This app pays for itself.', rating: 5, initials: 'BH', color: 'from-green-500 to-emerald-500', verified: true, savings: '₨85K saved' },
    { name: 'Sara Malik',   role: 'Doctor, PIMS Islamabad',      text: 'Between residency shifts I never had time for spreadsheets. This app auto-tracks everything and the visual reports show exactly where my salary goes. Game changer.', rating: 5, initials: 'SM', color: 'from-orange-500 to-red-500', verified: true, savings: '₨28K saved' },
    { name: 'Usman Tariq',  role: 'Student, FAST-NUCES Lahore',  text: 'Managing ₨20K pocket money as a hostel student was chaos. The savings goal feature helped me save ₨5,000/month — enough for a new laptop by semester end.', rating: 5, initials: 'UT', color: 'from-teal-500 to-[#6EE7A0]', verified: false, savings: '₨60K saved' },
  ]
  const go = useCallback((dir: number) => {
    setDirection(dir)
    setActive(a => (a + dir + items.length) % items.length)
  }, [items.length])
  useEffect(() => {
    timerRef.current = setInterval(() => go(1), 4500)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [go])
  const restart = (dir: number) => {
    if (timerRef.current) clearInterval(timerRef.current)
    go(dir)
    timerRef.current = setInterval(() => go(1), 4500)
  }
  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d > 0 ? 60 : -60, scale: 0.97 }),
    center: { opacity: 1, x: 0, scale: 1 },
    exit:  (d: number) => ({ opacity: 0, x: d > 0 ? -60 : 60, scale: 0.97 }),
  }
  const t = items[active]
  return (
    <div className="relative max-w-3xl mx-auto">
      <div className="absolute -top-8 -left-4 text-8xl text-[#4ADE80]/10 font-serif leading-none pointer-events-none select-none">"</div>
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div key={active} custom={direction} variants={variants} initial="enter" animate="center" exit="exit"
          transition={{ duration: 0.45, ease: 'easeInOut' }}
          className="relative rounded-3xl p-8 md:p-10"
          style={{ background: 'rgba(23,23,23,0.75)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(20px)' }}>
          <div className={`absolute top-0 left-8 right-8 h-px bg-gradient-to-r ${t.color} opacity-50`} />
          <div className="flex gap-1 mb-5">
            {Array(t.rating).fill(0).map((_, j) => (
              <motion.div key={j} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: j * 0.06 }}>
                <Star size={15} className="text-warning fill-warning" />
              </motion.div>
            ))}
          </div>
          <p className="text-white/75 text-lg leading-relaxed mb-7 italic">"{t.text}"</p>
          <div className="flex items-center gap-4">
            <motion.div whileHover={{ scale: 1.08 }}
              className={`w-12 h-12 rounded-full bg-gradient-to-br ${t.color} flex items-center justify-center font-bold text-sm shadow-xl`}>
              {t.initials}
            </motion.div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">{t.name}</span>
                {t.verified && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-[#4ADE80]/15 text-[#4ADE80] font-medium">
                    <Check size={9} /> Verified
                  </span>
                )}
              </div>
              <div className="text-white/35 text-xs">{t.role}</div>
            </div>
            {t.savings && (
              <div className="text-right">
                <div className="text-[#4ADE80] text-xs font-bold">{t.savings}</div>
              </div>
            )}
            <div className="text-white/20 text-xs">{active + 1}/{items.length}</div>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="flex items-center justify-center gap-4 mt-6">
        <button onClick={() => restart(-1)} className="w-9 h-9 rounded-full glass border border-white/10 flex items-center justify-center hover:border-[#4ADE80]/40 transition-all group">
          <ChevronLeft size={15} className="text-white/40 group-hover:text-white transition-colors" />
        </button>
        <div className="flex gap-2">
          {items.map((_, i) => (
            <button key={i} onClick={() => {
                if (timerRef.current) clearInterval(timerRef.current)
                setDirection(i > active ? 1 : -1); setActive(i)
                timerRef.current = setInterval(() => go(1), 4500)
              }}
              className={`rounded-full transition-all ${i === active ? 'w-6 h-2 bg-[#4ADE80]' : 'w-2 h-2 bg-white/20 hover:bg-white/40'}`}
            />
          ))}
        </div>
        <button onClick={() => restart(1)} className="w-9 h-9 rounded-full glass border border-white/10 flex items-center justify-center hover:border-[#4ADE80]/40 transition-all group">
          <ChevronRight size={15} className="text-white/40 group-hover:text-white transition-colors" />
        </button>
      </div>
    </div>
  )
}

// ── App Preview Slider ────────────────────────────────────────────────────────
function AppPreviewSlider() {
  const [tab, setTab] = useState(0)
  const tabs = [
    { label: 'Dashboard', icon: '📊' },
    { label: 'Expenses',  icon: '💸' },
    { label: 'AI Insights', icon: '🤖' },
    { label: 'Goals',     icon: '🎯' },
  ]
  const previews = [
    /* Dashboard */
    <div className="p-4 space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {[['💳','Balance','Rs.1,45,000','from-[#4ADE80] to-[#22C55E]'],['📈','Income','Rs.2,00,000','from-success to-emerald-600'],['📉','Expenses','Rs.55,000','from-danger to-rose-600'],['🎯','Savings','Rs.75,000','from-warning to-amber-500']].map(([ic,l,v,c],i)=>(
          <motion.div key={i} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.07}} className="glass rounded-xl p-2.5 border border-white/5">
            <div className="text-lg mb-1">{ic}</div><div className="text-[9px] text-white/35">{l}</div>
            <div className={`text-xs font-bold bg-gradient-to-r ${c} bg-clip-text text-transparent`}>{v}</div>
          </motion.div>
        ))}
      </div>
      <div className="glass rounded-xl p-3 border border-white/5 h-24">
        <div className="text-[9px] text-white/30 mb-2">6-Month Overview</div>
        <div className="flex items-end gap-1 h-14">
          {[55,80,60,92,70,88].map((h,i)=>(
            <div key={i} className="flex-1 flex flex-col gap-0.5 items-center">
              <motion.div initial={{height:0}} animate={{height:`${h}%`}} transition={{delay:0.3+i*0.06,duration:0.5}} className="w-full rounded-t-sm" style={{background:'rgba(16,185,129,0.65)',alignSelf:'flex-end'}}/>
              <motion.div initial={{height:0}} animate={{height:`${h*0.35}%`}} transition={{delay:0.4+i*0.06,duration:0.5}} className="w-full rounded-t-sm" style={{background:'rgba(239,68,68,0.5)',alignSelf:'flex-end'}}/>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="glass rounded-xl p-2.5 border border-white/5">
          <div className="text-[9px] text-white/30 mb-1">AI Health Score</div>
          <div className="text-2xl font-black text-success">87<span className="text-xs text-white/30">/100</span></div>
          <div className="h-1 bg-white/5 rounded-full mt-1 overflow-hidden"><motion.div initial={{width:0}} animate={{width:'87%'}} transition={{delay:0.5,duration:0.7}} className="h-full bg-success rounded-full"/></div>
        </div>
        <div className="glass rounded-xl p-2.5 border border-white/5">
          <div className="text-[9px] text-white/30 mb-1">Budget Used</div>
          <div className="text-2xl font-black text-warning">68<span className="text-xs text-white/30">%</span></div>
          <div className="h-1 bg-white/5 rounded-full mt-1 overflow-hidden"><motion.div initial={{width:0}} animate={{width:'68%'}} transition={{delay:0.6,duration:0.7}} className="h-full bg-warning rounded-full"/></div>
        </div>
      </div>
    </div>,
    /* Expenses */
    <div className="p-4 space-y-2.5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-semibold text-white/60">Recent Expenses</div>
        <div className="text-[9px] glass px-2 py-1 rounded-lg border border-white/10 text-[#4ADE80]">+ Add</div>
      </div>
      {[{cat:'🍕 Food',amount:'Rs.3,200',date:'Today',color:'text-danger'},{cat:'🚗 Transport',amount:'Rs.1,500',date:'Yesterday',color:'text-warning'},{cat:'📱 Internet',amount:'Rs.2,000',date:'Jun 3',color:'text-[#4ADE80]'},{cat:'🛒 Groceries',amount:'Rs.8,500',date:'Jun 2',color:'text-success'},{cat:'💊 Health',amount:'Rs.4,000',date:'Jun 1',color:'text-[#6EE7A0]'}].map((e,i)=>(
        <motion.div key={i} initial={{opacity:0,x:-15}} animate={{opacity:1,x:0}} transition={{delay:i*0.07}} className="glass rounded-xl px-3 py-2 border border-white/5 flex items-center justify-between">
          <div className="text-sm">{e.cat}</div>
          <div className="text-right"><div className={`text-xs font-bold ${e.color}`}>{e.amount}</div><div className="text-[9px] text-white/25">{e.date}</div></div>
        </motion.div>
      ))}
    </div>,
    /* AI Insights */
    <div className="p-4 space-y-3">
      <div className="glass rounded-xl p-3 border border-[#4ADE80]/20" style={{background:'rgba(74,222,128,0.06)'}}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-base">🧠</span><span className="text-[10px] font-semibold text-[#4ADE80]">AI Analysis</span>
          <span className="ml-auto text-[9px] glass px-2 py-0.5 rounded-full border border-[#4ADE80]/20 text-[#4ADE80]/70">Live</span>
        </div>
        <p className="text-[11px] text-white/60 leading-relaxed">Your food spending is 23% above average. Consider reducing dining out by Rs.5,000 this week.</p>
      </div>
      <div className="glass rounded-xl p-3 border border-white/5">
        <div className="text-[9px] text-white/30 mb-2">3-Month Forecast</div>
        <div className="flex items-end gap-1 h-16">
          {[70,65,60].map((h,i)=>(
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <motion.div initial={{height:0}} animate={{height:`${h}%`}} transition={{delay:0.2+i*0.1,duration:0.6}} className="w-full rounded-t-sm" style={{background:'rgba(74,222,128,0.5)',alignSelf:'flex-end',borderTop:'1px dashed rgba(74,222,128,0.8)'}}/>
              <div className="text-[8px] text-white/30">{['Jul','Aug','Sep'][i]}</div>
            </div>
          ))}
        </div>
        <div className="text-[9px] text-white/30 mt-1">Confidence: <span className="text-success">84%</span></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[['💡','Saving Tip','Skip 2 coffees/week = +Rs.6k/mo'],['⚠️','Alert','Utilities due in 3 days']].map(([ic,t,d],i)=>(
          <motion.div key={i} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{delay:0.5+i*0.1}} className="glass rounded-xl p-2.5 border border-white/5">
            <div className="text-sm mb-1">{ic}</div><div className="text-[9px] font-semibold text-white/70">{t}</div>
            <div className="text-[8px] text-white/35 mt-0.5 leading-relaxed">{d}</div>
          </motion.div>
        ))}
      </div>
    </div>,
    /* Goals */
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-white/60">Savings Goals</div>
        <div className="text-[9px] glass px-2 py-1 rounded-lg border border-white/10 text-[#4ADE80]">+ New Goal</div>
      </div>
      {[{name:'Emergency Fund',target:'Rs.200,000',saved:'Rs.145,000',pct:72,color:'from-success to-emerald-600',dl:'Dec 2026'},{name:'New Laptop',target:'Rs.150,000',saved:'Rs.90,000',pct:60,color:'from-[#4ADE80] to-[#22C55E]',dl:'Sep 2026'},{name:'Vacation Trip',target:'Rs.80,000',saved:'Rs.24,000',pct:30,color:'from-warning to-amber-500',dl:'Mar 2027'}].map((g,i)=>(
        <motion.div key={i} initial={{opacity:0,x:-12}} animate={{opacity:1,x:0}} transition={{delay:i*0.09}} className="glass rounded-xl p-3 border border-white/5">
          <div className="flex justify-between items-start mb-2"><div className="text-[11px] font-semibold">{g.name}</div><div className="text-[9px] text-white/30">{g.dl}</div></div>
          <div className="flex justify-between text-[9px] text-white/40 mb-1.5"><span>{g.saved} saved</span><span>{g.target} goal</span></div>
          <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
            <motion.div initial={{width:0}} animate={{width:`${g.pct}%`}} transition={{delay:0.3+i*0.08,duration:0.7}} className={`h-full bg-gradient-to-r ${g.color} rounded-full`}/>
          </div>
          <div className={`text-[9px] mt-1 font-semibold bg-gradient-to-r ${g.color} bg-clip-text text-transparent`}>{g.pct}% complete</div>
        </motion.div>
      ))}
    </div>,
  ]
  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex gap-2 justify-center mb-6 flex-wrap">
        {tabs.map((s, i) => (
          <motion.button key={i} onClick={() => setTab(i)} whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-all ${tab === i ? 'text-white shadow-lg shadow-[#4ADE80]/25' : 'text-white/40 glass border border-white/8 hover:text-white/70'}`}
            style={tab === i ? { background: 'linear-gradient(135deg,#22C55E,#16A34A)', border: 'none' } : {}}>
            <span>{s.icon}</span> {s.label}
          </motion.button>
        ))}
      </div>
      <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl" style={{ background: 'rgba(0,0,0,0.96)', backdropFilter: 'blur(20px)' }}>
        <div className="flex items-center gap-1.5 px-4 py-3 border-b border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
          <motion.div className="w-3 h-3 rounded-full bg-red-500/70"    whileHover={{ scale: 1.3 }} />
          <motion.div className="w-3 h-3 rounded-full bg-yellow-500/70" whileHover={{ scale: 1.3 }} />
          <motion.div className="w-3 h-3 rounded-full bg-green-500/70"  whileHover={{ scale: 1.3 }} />
          <div className="flex-1 glass rounded-md px-3 py-1 text-[11px] text-white/25 ml-3 text-left">
            aifinancepk.site/{tabs[tab].label.toLowerCase()}
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            {previews[tab]}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

// ── Data ─────────────────────────────────────────────────────────────────────
const features = [
  { icon: BarChart3, title: 'Expense Tracking', desc: 'Log income & expenses with smart categories. Know exactly where every rupee goes — food, rent, transport, utilities — in real time.', color: 'from-[#22C55E] to-[#6EE7A0]', glow: 'rgba(59,130,246,0.3)' },
  { icon: Target,   title: 'Budget Planning',  desc: 'Set monthly spending limits per category. Get instant visual alerts when you hit 80% — stop overspending before it happens.', color: 'from-[#4ADE80] to-[#6EE7A0]', glow: 'rgba(168,85,247,0.3)' },
  { icon: TrendingUp, title: 'Savings Goals',  desc: 'Create goals with target amounts and deadlines. Watch your progress grow daily — emergency fund, laptop, car, or dream vacation.', color: 'from-green-500 to-emerald-400', glow: 'rgba(16,185,129,0.3)' },
  { icon: Brain,    title: 'AI Insights',       desc: 'Scikit-Learn analyzes 12+ financial patterns in your data — detects bad habits, finds savings opportunities, gives a health score out of 100.', color: 'from-orange-500 to-amber-400', glow: 'rgba(245,158,11,0.3)' },
  { icon: Zap,      title: 'ML Forecasting',   desc: 'Polynomial Regression predicts your next 3 months of expenses with category-level breakdowns and confidence scores — plan with certainty.', color: 'from-red-500 to-rose-400', glow: 'rgba(239,68,68,0.3)' },
  { icon: PieChart, title: 'Smart Reports',     desc: 'Auto-generated pie charts, line graphs, bar charts and area charts. Export full monthly financial reports as PDF or Excel instantly.', color: 'from-[#22C55E] to-[#6EE7A0]', glow: 'rgba(74,222,128,0.3)' },
  { icon: Lock,     title: 'Bank-Grade Security', desc: 'JWT tokens, bcrypt password hashing, CSRF protection, and SSL encryption. Your financial data is never sold or shared with anyone.', color: 'from-teal-500 to-[#6EE7A0]', glow: 'rgba(20,184,166,0.3)' },
  { icon: Bell,     title: 'Overspending Alarm', desc: 'Real-time red alert dashboard banner with audio alarm when you overspend. Plus smart notifications for budget limits and savings milestones.', color: 'from-yellow-500 to-orange-400', glow: 'rgba(234,179,8,0.3)' },
  { icon: Smartphone, title: 'AI Finance Chatbot', desc: 'Ask your personal AI assistant anything — "How can I save more?", "What\'s my forecast?" — get instant answers based on your actual data.', color: 'from-[#6EE7A0] to-rose-400', glow: 'rgba(236,72,153,0.3)' },
  { icon: ScanLine,   title: 'Receipt Scanner',       desc: 'Snap a photo of any receipt — AI reads the amount, date, and category automatically. Add expenses in seconds without typing a single rupee.', color: 'from-cyan-500 to-sky-400', glow: 'rgba(6,182,212,0.3)' },
  { icon: Calculator, title: 'Zakat Calculator',       desc: 'Calculate your annual Zakat instantly — gold, savings, business assets, and receivables. Accurate Nisab threshold updated for current gold rates in PKR.', color: 'from-yellow-500 to-amber-400', glow: 'rgba(234,179,8,0.3)' },
  { icon: Users,      title: 'Committee (BC) Manager', desc: 'Track your monthly committee contributions and payout schedule. Know exactly who paid, whose turn it is to receive, and total pooled amount — all in one place.', color: 'from-violet-500 to-purple-400', glow: 'rgba(139,92,246,0.3)' },
]


const faqs = [
  { q: 'How does the AI predict my future expenses?', a: 'We use Polynomial Regression via Scikit-Learn trained on your personal transaction history. It analyzes your spending trends per category, detects seasonal patterns, and forecasts the next 3 months with category-level breakdowns. Each prediction includes a confidence percentage shown transparently — so you always know how certain the AI is.' },
  { q: 'Is my financial data safe and private?', a: 'Absolutely. We use JWT authentication, bcrypt password hashing, CSRF protection, and all data is encrypted with SSL in transit. Your data is stored in Supabase PostgreSQL on secure servers. We never sell, share, or use your financial data for any purpose other than powering your own insights. You can delete your account and all data permanently at any time.' },
  { q: 'How much money can I actually save by using this?', a: 'Most users save ₨15,000–₨50,000 per month simply by becoming aware of their spending patterns. The AI identifies your top 3 overspending categories and gives actionable tips — e.g., "Reducing dining out by 3 meals/week saves ₨8,400/month." Users who follow the 50/30/20 budget rule shown in AI Insights average 31% more savings than before.' },
  { q: 'Can I export my financial reports?', a: 'Yes! Generate full monthly reports as PDF or Excel (.xlsx) — complete with income vs expense breakdown, category-wise analysis, savings rate, budget compliance, and trend charts. Perfect for personal records, sharing with a financial advisor, or year-end review.' },
  { q: 'What currencies are supported?', a: 'Currently fully optimized for PKR (Pakistani Rupee) with amounts displayed as ₨. The app works for any currency — just enter your numbers. Multi-currency auto-conversion (USD, EUR, SAR, AED) is planned in the next major release.' },
  { q: 'Do I need finance knowledge to use this?', a: 'Not at all. The app is designed for everyone — from students managing pocket money to business owners tracking income. The AI explains everything in simple language. Terms like "50/30/20 rule" and "savings rate" are explained right in the app. Your AI Finance Chatbot can answer any question about your finances instantly.' },
]

// `logo` is a file in public/logos/. These are the projects' own brand marks
// (Simple Icons), used only to say what the app is built with. `icon` stays as
// the fallback so a missing file degrades to the emoji rather than a broken image.
const techStack = [
  { name: 'React 18',      icon: '⚛️',  desc: 'Frontend',  logo: 'react' },
  { name: 'TypeScript',    icon: '📘',  desc: 'Language',  logo: 'typescript' },
  { name: 'Django',        icon: '🐍',  desc: 'Backend',   logo: 'django' },
  { name: 'Scikit-Learn',  icon: '🤖',  desc: 'ML',        logo: 'scikit-learn' },
  { name: 'Pandas',        icon: '🐼',  desc: 'Analysis',  logo: 'pandas' },
  { name: 'NumPy',         icon: '🔢',  desc: 'Math',      logo: 'numpy' },
  { name: 'PostgreSQL',    icon: '🐘',  desc: 'Database',  logo: 'postgresql' },
  { name: 'Supabase',      icon: '⚡',  desc: 'Cloud DB',  logo: 'supabase' },
  { name: 'Vercel',        icon: '▲',   desc: 'Deploy',    logo: 'vercel' },
  { name: 'Tailwind CSS',  icon: '🎨',  desc: 'Styling',   logo: 'tailwind' },
  { name: 'JWT Auth',      icon: '🔐',  desc: 'Security',  logo: 'jwt' },
  { name: 'Recharts',      icon: '📊',  desc: 'Charts',    logo: 'recharts' },
]

// Same 14 institutions the marquee listed, in the same order.
//
// `logo` is a file in public/logos/banks/. Every one is the institution's own
// artwork, taken from its own website where the site allowed it (Meezan, MCB,
// Allied, Alfalah, Faysal, JS, EasyPaisa, JazzCash, NayaPay, SadaPay) and from
// the Wikipedia/Wikimedia copy where the site is behind a WAF that blocks
// non-browser requests (HBL, UBL, Askari, Bank Al Habib). These are registered
// trademarks used nominatively — to name the bank a user might type a
// transaction against — never as a claim of partnership; the note directly
// below the grid states that outright.
//
// `mark` + `tint` are the fallback tile if an image ever fails to load, and are
// written out per bank rather than derived from the name: the old two-initial
// helper collided ("Allied Bank" and "Askari Bank" both rendered "AB"; "Bank
// Alfalah" and "Bank Al Habib" both rendered "BA").
//
// Two deliberate choices worth keeping:
//   - UBL ships as PNG, not the Commons SVG — that SVG is 229 kB (78 kB gzipped)
//     against 46 kB for a 500px raster of the same mark.
//   - NayaPay ships its app icon rather than its wordmark, because the wordmark
//     is near-white (#FCF9FB) and vanishes on the white logo tile.
const banks: Array<{
  name: string
  slug: string
  kind: string
  mark: string
  tint: string
  logo?: string
}> = [
  { name: 'HBL',            slug: 'hbl',           kind: 'Bank',   mark: 'HBL', tint: '#0FA958', logo: 'hbl.png' },
  { name: 'Meezan Bank',    slug: 'meezan',        kind: 'Bank',   mark: 'MZ',  tint: '#1E9E86', logo: 'meezan.png' },
  { name: 'UBL',            slug: 'ubl',           kind: 'Bank',   mark: 'UBL', tint: '#3B82F6', logo: 'ubl.png' },
  { name: 'MCB',            slug: 'mcb',           kind: 'Bank',   mark: 'MCB', tint: '#34B36B', logo: 'mcb.svg' },
  { name: 'Allied Bank',    slug: 'allied',        kind: 'Bank',   mark: 'ABL', tint: '#A855F7', logo: 'allied.png' },
  { name: 'Bank Alfalah',   slug: 'alfalah',       kind: 'Bank',   mark: 'BAF', tint: '#EF4444', logo: 'alfalah.png' },
  { name: 'Bank Al Habib',  slug: 'al-habib',      kind: 'Bank',   mark: 'BAH', tint: '#60A5FA', logo: 'al-habib.svg' },
  { name: 'Askari Bank',    slug: 'askari',        kind: 'Bank',   mark: 'AKB', tint: '#2DD4A7', logo: 'askari.png' },
  { name: 'Faysal Bank',    slug: 'faysal',        kind: 'Bank',   mark: 'FBL', tint: '#22D3EE', logo: 'faysal.svg' },
  { name: 'JS Bank',        slug: 'js-bank',       kind: 'Bank',   mark: 'JS',  tint: '#F87171', logo: 'js-bank.webp' },
  { name: 'EasyPaisa',      slug: 'easypaisa',     kind: 'Wallet', mark: 'EP',  tint: '#4ADE80', logo: 'easypaisa.png' },
  { name: 'JazzCash',       slug: 'jazzcash',      kind: 'Wallet', mark: 'JC',  tint: '#FB7185', logo: 'jazzcash.svg' },
  { name: 'NayaPay',        slug: 'nayapay',       kind: 'Wallet', mark: 'NP',  tint: '#818CF8', logo: 'nayapay-icon.png' },
  { name: 'SadaPay',        slug: 'sadapay',       kind: 'Wallet', mark: 'SP',  tint: '#FB923C', logo: 'sadapay.png' },
]

/** Brand logo for a technology card, falling back to the emoji if the file is gone. */
function TechMark({ name, logo, fallback }: { name: string; logo: string; fallback: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="w-14 h-14 flex items-center justify-center" aria-hidden="true">
      {failed ? (
        <span className="text-2xl">{fallback}</span>
      ) : (
        <img
          src={`/logos/${logo}.svg`}
          alt={`${name} logo`}
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="w-10 h-10 object-contain"
          title={name}
        />
      )}
    </div>
  )
}

/**
 * Institution tile.
 *
 * The logo sits on a white plate rather than straight on the card. Nearly every
 * bank here ships its logo as dark ink on transparency — Meezan, Alfalah, Bank Al
 * Habib, EasyPaisa and JazzCash are all but invisible against this page's navy —
 * so the plate is what makes the real artwork readable, and it also keeps all
 * fourteen at a consistent size regardless of each file's own padding.
 *
 * Falls back to a tinted monogram if the file 404s or is renamed, so a missing
 * asset degrades to something deliberate instead of a broken-image icon.
 */
function BrandMark({ mark, tint, logo }: { mark: string; tint: string; logo?: string }) {
  const [failed, setFailed] = useState(false)

  if (!logo || failed) {
    return (
      <div
        aria-hidden="true"
        className="w-full h-16 rounded-xl flex items-center justify-center font-black tracking-tight"
        style={{
          // Three letters need to step down a size to stay inside the tile.
          fontSize: mark.length > 2 ? '13px' : '16px',
          color: tint,
          background: `linear-gradient(145deg,color-mix(in srgb,${tint} 22%,transparent),color-mix(in srgb,${tint} 5%,transparent))`,
          border: `1px solid color-mix(in srgb,${tint} 26%,transparent)`,
        }}
      >
        {mark}
      </div>
    )
  }
  return (
    <div
      aria-hidden="true"
      // py-3 rather than py-2 because nine of the fourteen source files are
      // trimmed hard to their own ink with no internal margin, so a squarish one
      // (Allied 1.33, MCB 1.19, JazzCash 1.27, NayaPay 1.0) filled the full inner
      // height and sat flush against the plate edge. object-contain means the
      // extra vertical padding only shrinks those height-limited marks — the wide
      // wordmarks (JS 5.26, Askari 5.48) are bound by width and are unaffected.
      className="w-full h-16 rounded-xl bg-white flex items-center justify-center px-4 py-3"
      style={{ boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.06)' }}
    >
      <img
        src={`/logos/banks/${logo}`}
        alt={`${mark} logo`}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="max-w-full max-h-full object-contain"
      />
    </div>
  )
}

const SYMBOL_SIZES = ['12px', '14px', '16px', '18px', '20px', '22px']
const financeParticles = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  symbol: FINANCE_SYMBOLS[i % FINANCE_SYMBOLS.length],
  style: {
    left: `${(i * 4.5 + Math.random() * 5) % 100}%`,
    top: `${(i * 4.1 + Math.random() * 5) % 95}%`,
    fontSize: SYMBOL_SIZES[i % SYMBOL_SIZES.length],
  },
  delay: (i * 0.4) % 5,
}))

// ── Page ─────────────────────────────────────────────────────────────────────
export default function LandingPage() {
  useSeo('AI Finance Tracker Pakistan — Manage Money Smarter with AI', "Pakistan's smartest AI finance tracker. Expense tracking, AI predictions, receipt scanner, zakat calculator, committee (BC) manager — Free Forever.", '/', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
    ],
  })

  const [menuOpen, setMenuOpen] = useState(false)
  const [openFaq, setOpenFaq]   = useState<number | null>(null)

  const fadeUp = {
    hidden:  { opacity: 0, y: 30 },
    visible: (i = 0) => ({
      opacity: 1, y: 0,
      transition: { duration: 0.55, ease: 'easeOut', delay: i * 0.08 },
    }),
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen text-white overflow-x-hidden" style={{ background: '#050505', colorScheme: 'dark' }}>
      <CursorGlow />
      <ExitIntentPopup />

      {/* ── Background: Animated Blobs + Grid + Particles ── */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0" aria-hidden="true">
        <motion.div className="absolute -top-48 -left-48 w-[300px] h-[300px] md:w-[700px] md:h-[700px] rounded-full blur-[80px] md:blur-[180px] opacity-40 md:opacity-100"
          style={{ background: 'rgba(74,222,128,0.07)' }}
          animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div className="absolute top-1/3 -right-48 w-[250px] h-[250px] md:w-[600px] md:h-[600px] rounded-full blur-[70px] md:blur-[160px] opacity-40 md:opacity-100"
          style={{ background: 'rgba(74,222,128,0.06)' }}
          animate={{ x: [0, -50, 0], y: [0, 40, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
        />
        <motion.div className="absolute -bottom-24 left-1/3 w-[200px] h-[200px] md:w-[500px] md:h-[500px] rounded-full blur-[60px] md:blur-[140px] opacity-40 md:opacity-100"
          style={{ background: 'rgba(34,197,94,0.05)' }}
          animate={{ x: [0, 30, 0], y: [0, -40, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut', delay: 8 }}
        />
        {/* Dot grid */}
        <div className="absolute inset-0 opacity-[0.025]" style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.8) 1px, transparent 0)`,
          backgroundSize: '32px 32px',
        }} />
        {/* Floating finance symbols */}
        {financeParticles.map(p => (
          <FloatingSymbol key={p.id} symbol={p.symbol} style={p.style} delay={p.delay} />
        ))}
      </div>

      {/* ── Navbar ── */}
      <motion.nav
        aria-label="Primary"
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="fixed top-0 left-0 right-0 z-50 border-b border-white/[0.06]"
        style={{ background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(24px)' }}
      >
        <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <motion.div
              whileHover={{ rotate: 8, scale: 1.08 }}
              className="w-9 h-9 rounded-xl p-[1.5px]"
              style={{ background: 'linear-gradient(135deg,#4ADE80,#16A34A)', boxShadow: '0 4px 16px rgba(74,222,128,0.35), inset 0 1px 0 rgba(255,255,255,0.2)' }}
            >
              <img src="/logo.png" alt="AI Finance Tracker" className="w-full h-full rounded-[10px] object-cover" />
            </motion.div>
            <div className="hidden sm:block">
              <div className="font-bold text-sm leading-none">AI <span className="text-[#4ADE80]">Finance</span></div>
              <div className="text-[9px] text-white/30 mt-0.5">Smart Personal Finance</div>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-6 text-sm text-white/45">
            {[['#features','Features'],['#how-it-works','Solutions'],['#preview','Preview'],['#testimonials','Reviews'],['#faq','FAQ']].map(([href, label]) => (
              <motion.a key={href} href={href} whileHover={{ color: '#fff', y: -1 }}
                className="transition-colors hover:text-white">{label}</motion.a>
            ))}
            <Link to="/pricing" className="text-warning hover:text-yellow-300 transition-colors font-medium">Pricing</Link>
            <Link to="/blog" className="text-white/45 hover:text-white transition-colors">Blog</Link>
            <Link to="/about" className="text-white/45 hover:text-white transition-colors">About</Link>
            <Link to="/contact" className="text-white/45 hover:text-white transition-colors">Contact</Link>
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            <Link to="/login" className="text-sm text-white/50 hover:text-white transition-colors px-4 py-2">
              Sign In
            </Link>
            <motion.div whileHover={{ scale: 1.03, y: -1 }} whileTap={{ scale: 0.97 }}>
              <Link to="/register"
                className="flex items-center gap-1.5 text-sm font-bold text-black px-5 py-2.5 rounded-xl transition-all relative overflow-hidden"
                style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 4px 16px rgba(74,222,128,0.35)' }}
              >
                <motion.span className="absolute inset-0 bg-white/20 translate-x-[-100%]"
                  whileHover={{ translateX: '100%' }}
                  transition={{ duration: 0.4 }}
                />
                Get Started Free <ArrowRight size={14} />
              </Link>
            </motion.div>
          </div>

          <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden text-white/60 hover:text-white p-1">
            <AnimatePresence mode="wait">
              {menuOpen
                ? <motion.div key="x"    initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}><X size={22} /></motion.div>
                : <motion.div key="menu" initial={{ rotate: 90, opacity: 0 }}  animate={{ rotate: 0, opacity: 1 }}><Menu size={22} /></motion.div>
              }
            </AnimatePresence>
          </button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-white/5 px-5 py-4 flex flex-col gap-4 overflow-hidden"
              style={{ background: 'rgba(0,0,0,0.98)' }}
            >
              {[['#features','Features'],['#how-it-works','How It Works'],['#stats','Stats'],['#testimonials','Reviews']].map(([href, label]) => (
                <a key={href} href={href} className="text-white/55 hover:text-white transition-colors text-sm"
                  onClick={() => setMenuOpen(false)}>{label}</a>
              ))}
              <Link to="/pricing" className="text-warning text-sm font-medium" onClick={() => setMenuOpen(false)}>⭐ Pricing</Link>
              <Link to="/blog" className="text-white/55 hover:text-white transition-colors text-sm" onClick={() => setMenuOpen(false)}>Blog</Link>
              <Link to="/about" className="text-white/55 hover:text-white transition-colors text-sm" onClick={() => setMenuOpen(false)}>About</Link>
              <Link to="/contact" className="text-white/55 hover:text-white transition-colors text-sm" onClick={() => setMenuOpen(false)}>Contact</Link>
              <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
                <Link to="/login"     className="btn-[#22C55E] text-center text-sm py-2.5">Sign In</Link>
                <Link to="/register"  className="text-sm font-bold text-black text-center py-2.5 rounded-xl"
                  style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)' }}>Get Started Free</Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      <main id="main-content">
      {/* ── Hero ── */}
      <section className="relative flex items-center justify-center pt-28 pb-8 px-5 overflow-hidden">
        {/* Aurora + grid backdrop */}
        <div className="absolute inset-0 hero-grid-bg pointer-events-none" aria-hidden="true" />
        {/* Refined central green ambient glow — subtle premium lighting */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true"
          style={{ background: 'radial-gradient(60% 50% at 50% 38%, rgba(74,222,128,0.10) 0%, rgba(34,197,94,0.04) 35%, transparent 70%)' }} />
        <div className="aurora-blob absolute -top-32 left-1/4 w-[480px] h-[480px] rounded-full pointer-events-none" aria-hidden="true"
          style={{ background: 'radial-gradient(circle, rgba(74,222,128,0.14), transparent 65%)', filter: 'blur(60px)' }} />
        <div className="aurora-blob absolute top-1/3 -right-24 w-[520px] h-[520px] rounded-full pointer-events-none" aria-hidden="true"
          style={{ background: 'radial-gradient(circle, rgba(34,197,94,0.12), transparent 65%)', filter: 'blur(70px)', animationDelay: '4s' }} />
        <div className="aurora-blob absolute bottom-0 -left-10 w-[380px] h-[380px] rounded-full pointer-events-none" aria-hidden="true"
          style={{ background: 'radial-gradient(circle, rgba(74,222,128,0.09), transparent 60%)', filter: 'blur(55px)', animationDelay: '8s' }} />

        <motion.div className="max-w-7xl mx-auto relative z-20 w-full pt-6">
          {/* Restored: grid keeps the 3D card beside the heading on desktop,
              stacks below only on mobile/tablet where a side-by-side won't fit. */}
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.35fr] gap-12 lg:gap-8 lg:items-start">

            {/* ══ Left: copy ══ */}
            {/* NOTE: opacity is intentionally NOT animated here. The hero copy is
                the page's LCP element; starting at opacity:0 delayed LCP by the
                full fade duration (0.7s) on top of JS execution. Keep the slide
                (y) for motion, but render opaque from first paint. */}
            <motion.div
              initial={{ y: 30 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="text-center lg:text-left min-w-0"
            >

              {/* Badges — side by side on wider screens, stacked on mobile */}
              <motion.div
                initial={{ opacity: 0, scale: 0.85, y: -10 }}
                animate={{ opacity: 1, scale: 1,    y: 0 }}
                transition={{ duration: 0.5 }}
                className="flex flex-wrap items-center gap-2 mb-7"
              >
                <span className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-xs text-[#4ADE80] border border-[#4ADE80]/30">
                  <Star size={13} className="fill-[#4ADE80]" />
                  Pakistan's Smartest AI Finance Tracker
                  <span className="w-1.5 h-1.5 bg-[#4ADE80] rounded-full animate-pulse" />
                </span>
                <span className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-xs text-[#4ADE80] border border-[#4ADE80]/30">
                  <ShieldCheck size={13} className="text-[#4ADE80]" />
                  Free Forever
                </span>
              </motion.div>

              {/* Headline (LCP element). Rendered opaque from first paint — only
                  the slide is animated, not opacity, so LCP is recorded as soon as
                  the element is laid out rather than after a 0.7s fade. */}
              <motion.h1
                initial={{ y: 40 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="text-4xl sm:text-5xl xl:text-[3.4rem] font-black leading-[1.1] tracking-tight mb-6"
              >
                Take Control.
                <br />
                Make Smarter Choices.
                <br />
                <motion.span
                  className="inline-block"
                  style={{
                    background: 'linear-gradient(90deg, #4ADE80, #22D3EE, #6EE7A0, #4ADE80)',
                    backgroundSize: '300% auto',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0 0 22px rgba(74,222,128,0.35))',
                  }}
                  animate={{ backgroundPosition: ['0% 50%', '300% 50%'] }}
                  transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
                >
                  Build a Better Future.
                </motion.span>
              </motion.h1>

              {/* Sub */}
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.22 }}
                className="text-lg md:text-xl text-white/55 max-w-xl mx-auto lg:mx-0 mb-9 leading-relaxed"
              >
                AI-powered insights to track your income, manage expenses, plan budgets, and grow savings — all in one smart dashboard.
              </motion.p>

              {/* CTAs */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.32 }}
                className="flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start"
              >
                <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
                  <Link to="/register"
                    className="flex items-center justify-center gap-2 text-base font-bold text-black px-9 py-4 rounded-xl transition-all relative overflow-hidden"
                    style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 12px 38px rgba(74,222,128,0.42), 0 0 0 1px rgba(74,222,128,0.18) inset' }}
                  >
                    <span>Start Free Today</span>
                    <motion.span animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.5 }}>
                      <ArrowRight size={18} />
                    </motion.span>
                  </Link>
                </motion.div>
                <motion.div whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.97 }}>
                  <a href="#preview"
                    className="flex items-center justify-center gap-2 text-base font-semibold px-9 py-4 rounded-xl transition-all"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', color: 'rgba(248,250,252,0.82)' }}
                  >
                    <span className="text-[#4ADE80]">▶</span> Watch Demo
                  </a>
                </motion.div>
              </motion.div>

              {/* Social Proof - NEW */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="flex flex-wrap items-center justify-center lg:justify-start gap-4 mt-6 text-sm"
              >
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {['#22C55E', '#4ADE80', '#10B981', '#F59E0B', '#14B8A6'].map((bg, i) => (
                      <div key={i} className="w-8 h-8 rounded-full border-2 border-[#050505] flex items-center justify-center text-[10px] font-bold" style={{ background: bg }}>
                        {['AH', 'FK', 'SM', 'ZR', 'BM'][i]}
                      </div>
                    ))}
                  </div>
                  <span className="text-white/60 font-medium">1,200+ users joined this month</span>
                </div>
                <div className="flex items-center gap-1.5 text-warning">
                  {[...Array(5)].map((_, i) => <Star key={i} size={14} className="fill-warning" />)}
                  <span className="text-white/60 ml-1">4.8/5 rating</span>
                </div>
              </motion.div>

              {/* Feature highlights */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7 }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8 max-w-xl lg:mx-0"
              >
                {[
                  { icon: <Brain size={14} className="text-[#4ADE80]" />, title: 'AI Insights', desc: 'Smart predictions for your money' },
                  { icon: <Lock size={14} className="text-[#4ADE80]" />, title: '100% Secure', desc: 'Bank-level security to protect you' },
                  { icon: <Zap size={14} className="text-[#4ADE80]" />, title: 'Lightning Fast', desc: 'Setup in 2 minutes and get started' },
                ].map((c, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.75 + i * 0.1 }}
                    className="flex items-start gap-3 p-4 rounded-xl border border-white/5"
                    style={{ background: 'rgba(255,255,255,0.02)' }}
                  >
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: 'rgba(74,222,128,0.1)' }}>
                      {c.icon}
                    </div>
                    <div>
                      <div className="font-semibold text-white text-sm">{c.title}</div>
                      <div className="text-white/40 text-[11px] mt-0.5">{c.desc}</div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            {/* ══ Right: dashboard mockup (matches reference) ══ */}
            {/* Opaque from first paint (opacity removed from initial) so it can
                serve as the desktop LCP element immediately; only the 3D lift-in
                transform is animated. */}
            <motion.div
              initial={{ y: 60, rotateX: 14, scale: 0.94 }}
              animate={{ y: 0, rotateX: 0, scale: 1 }}
              transition={{ duration: 1.2, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex justify-center min-w-0"
              style={{ perspective: 1600 }}
            >
              {/* Glow */}
              <motion.div
                className="absolute inset-0 rounded-3xl blur-3xl scale-95 translate-y-6"
                style={{ background: 'radial-gradient(ellipse, rgba(74,222,128,0.15) 0%, transparent 70%)' }}
                animate={{ opacity: [0.5, 0.9, 0.5] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              />
              {/* Under-shadow for lift-off depth */}
              <div className="absolute left-8 right-8 -bottom-5 h-10 rounded-[50%] pointer-events-none"
                style={{ background: 'radial-gradient(ellipse, rgba(0,0,0,0.55) 0%, transparent 70%)', filter: 'blur(14px)' }} />

              <Tilt3D max={7} scale={1.015} className="relative group">
              {/* ── Dashboard window ── */}
              <div className="relative rounded-[26px] overflow-hidden border border-white/[0.08] shadow-2xl"
                style={{ background: 'linear-gradient(160deg, rgba(10,16,12,0.98) 0%, rgba(6,10,8,0.98) 100%)', backdropFilter: 'blur(24px)', boxShadow: '0 50px 130px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.04), 0 0 90px rgba(74,222,128,0.13), inset 0 1px 0 rgba(255,255,255,0.06)', transform: 'translateZ(0px)' }}>

                {/* periodic shine sweep */}
                <motion.div
                  className="absolute inset-0 pointer-events-none z-10"
                  initial={{ x: '-130%' }}
                  animate={{ x: '160%' }}
                  transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 5, ease: 'easeInOut', delay: 2.2 }}
                  style={{ background: 'linear-gradient(105deg, transparent 42%, rgba(255,255,255,0.05) 50%, transparent 58%)' }}
                />

                <div className="flex flex-col md:flex-row">
                  {/* Sidebar */}
                  <div className="w-full md:block md:w-[200px] flex-shrink-0 border-r border-white/5 md:border-r-0 md:border-b px-2.5 py-3.5">
                    <div className="flex items-center gap-1.5 px-1.5 mb-3.5">
                      <div className="w-5 h-5 rounded-full border border-[#4ADE80]/60 flex items-center justify-center">
                        <TrendingUp size={9} className="text-[#4ADE80]" />
                      </div>
                      <span className="text-[10px] font-black text-white">AI <span className="text-[#4ADE80]">Finance</span></span>
                    </div>
                    <div className="space-y-1">
                      {[
                        { icon: LayoutDashboard, label: 'Dashboard', active: true },
                        { icon: ArrowLeftRight,  label: 'Transactions' },
                        { icon: Wallet,          label: 'Budgets' },
                        { icon: Target,          label: 'Goals' },
                        { icon: FileText,        label: 'Reports' },
                        { icon: Brain,           label: 'AI Insights' },
                        { icon: PieChart,        label: 'Accounts' },
                        { icon: Settings,        label: 'Settings' },
                      ].map((item, i) => (
                        <div key={i}
                          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[9px] font-medium ${
                            item.active ? 'text-black' : 'text-white/40'
                          }`}
                          style={item.active ? { background: 'linear-gradient(135deg,#5EE05E,#4ADE80)' } : {}}
                        >
                          <item.icon size={10} />
                          {item.label}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Main content */}
                  <div className="flex-1 p-3.5 min-w-0 xl:pr-8">

                    {/* Welcome header */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">Welcome back, Hamid 👋</p>
                        <p className="text-[8px] text-white/35">Here's what's happening with your finances today.</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="hidden sm:flex items-center gap-1 text-[8px] text-white/45 border border-white/10 rounded-lg px-2 py-1" style={{ background: 'rgba(255,255,255,0.03)' }}>
                          This Month <ChevronRight size={7} className="rotate-90" />
                        </span>
                        <div className="relative">
                          <Bell size={11} className="text-white/35" />
                          <span className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-red-500 text-white text-[6px] font-bold flex items-center justify-center">2</span>
                        </div>
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#4ADE80]/60 to-[#22C55E]/40 border border-white/15" />
                      </div>
                    </div>

                    {/* Stat cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2.5">
                      {[
                        { l: 'Total Balance',   v: 'Rs145,000', ch: '↑ 12% vs last month', chC: 'text-[#4ADE80]', icon: '💳', green: false },
                        { l: 'Monthly Savings', v: 'Rs75,000',  ch: '↑ 15% vs last month', chC: 'text-[#4ADE80]', icon: '🐷', green: false },
                        { l: 'Total Expenses',  v: 'Rs55,000',  ch: '↓ 8% vs last month',  chC: 'text-red-400',   icon: '📉', green: false },
                        { l: 'AI Health Score', v: '87/100',    ch: '● Excellent',          chC: 'text-[#4ADE80]', icon: '📈', green: true },
                      ].map((s, i) => (
                        <motion.div key={i}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.7 + i * 0.08 }}
                          className="rounded-xl p-2.5 border"
                          style={s.green
                            ? { background: 'rgba(74,222,128,0.06)', borderColor: 'rgba(74,222,128,0.25)' }
                            : { background: 'rgba(255,255,255,0.025)', borderColor: 'rgba(255,255,255,0.06)' }}
                        >
                          <div className="flex items-start justify-between mb-1">
                            <p className="text-[8px] text-white/40">{s.l}</p>
                            <span className="text-[9px]">{s.icon}</span>
                          </div>
                          <p className={`text-[13px] font-black leading-tight ${s.green ? 'text-[#4ADE80]' : 'text-white'}`}>{s.v}</p>
                          <p className={`text-[8px] font-semibold mt-0.5 ${s.chC}`}>{s.ch}</p>
                        </motion.div>
                      ))}
                    </div>

                    {/* Main grid: chart+bottom | right cards */}
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-2.5">

                      {/* Left 2/3 */}
                      <div className="xl:col-span-2 space-y-2.5 min-w-0">

                        {/* 6-Month Financial Overview */}
                        <div className="rounded-xl border border-white/10 p-3" style={{ background: 'rgba(255,255,255,0.035)' }}>
                          <div className="flex items-center justify-between flex-wrap gap-1 mb-1.5">
                            <p className="text-[10px] font-bold text-white/75">6-Month Financial Overview</p>
                            <span className="text-[7px] text-[#4ADE80] border border-[#4ADE80]/25 rounded-md px-1.5 py-0.5" style={{ background: 'rgba(74,222,128,0.06)' }}>Last 6 Months</span>
                          </div>
                          <div className="flex items-center gap-2.5 text-[8px] text-white/40 mb-1.5">
                            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />Income</span>
                            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-red-400" />Expenses</span>
                            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-400" />Savings</span>
                          </div>
                          <div className="flex gap-1.5">
                            <div className="flex flex-col justify-between text-[7px] text-white/25 py-0.5 text-right w-6">
                              <span>150k</span><span>100k</span><span>50k</span><span>0</span>
                            </div>
                            <svg viewBox="0 0 300 92" className="w-full h-[86px]" preserveAspectRatio="none">
                              <defs>
                                <linearGradient id="incArea" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.22" />
                                  <stop offset="100%" stopColor="#4ADE80" stopOpacity="0" />
                                </linearGradient>
                                <linearGradient id="savArea" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.12" />
                                  <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
                                </linearGradient>
                              </defs>
                              {[6, 32, 58, 84].map(y => (
                                <line key={y} x1="0" y1={y} x2="300" y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="1" strokeDasharray="3 3" />
                              ))}
                              {/* Income — smooth area + line */}
                              <motion.path
                                d="M10,46 C38,46 38,36 66,36 C94,36 94,40 122,40 C150,40 150,28 178,28 C206,28 206,24 234,24 C262,24 262,14 290,14 L290,92 L10,92 Z"
                                fill="url(#incArea)" stroke="none"
                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.7, duration: 0.9 }}
                              />
                              <motion.path
                                d="M10,46 C38,46 38,36 66,36 C94,36 94,40 122,40 C150,40 150,28 178,28 C206,28 206,24 234,24 C262,24 262,14 290,14"
                                fill="none" stroke="#4ADE80" strokeWidth="2.2" strokeLinecap="round"
                                strokeDasharray="1000"
                                style={{ filter: 'drop-shadow(0 0 4px rgba(74,222,128,0.45))' }}
                                initial={{ strokeDashoffset: 1000 }} animate={{ strokeDashoffset: 0 }} transition={{ delay: 1.0, duration: 1.5, ease: 'easeOut' }}
                              />
                              {/* Expenses — smooth line */}
                              <motion.path
                                d="M10,64 C38,64 38,58 66,58 C94,58 94,62 122,62 C150,62 150,54 178,54 C206,54 206,58 234,58 C262,58 262,48 290,48"
                                fill="none" stroke="#f87171" strokeWidth="2" strokeLinecap="round"
                                strokeDasharray="1000"
                                style={{ filter: 'drop-shadow(0 0 3px rgba(248,113,113,0.35))' }}
                                initial={{ strokeDashoffset: 1000 }} animate={{ strokeDashoffset: 0 }} transition={{ delay: 1.15, duration: 1.5, ease: 'easeOut' }}
                              />
                              {/* Savings — smooth area + line */}
                              <motion.path
                                d="M10,82 C38,82 38,78 66,78 C94,78 94,80 122,80 C150,80 150,74 178,74 C206,74 206,76 234,76 C262,76 262,68 290,68 L290,92 L10,92 Z"
                                fill="url(#savArea)" stroke="none"
                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9, duration: 0.9 }}
                              />
                              <motion.path
                                d="M10,82 C38,82 38,78 66,78 C94,78 94,80 122,80 C150,80 150,74 178,74 C206,74 206,76 234,76 C262,76 262,68 290,68"
                                fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round"
                                strokeDasharray="1000"
                                style={{ filter: 'drop-shadow(0 0 3px rgba(96,165,250,0.35))' }}
                                initial={{ strokeDashoffset: 1000 }} animate={{ strokeDashoffset: 0 }} transition={{ delay: 1.3, duration: 1.5, ease: 'easeOut' }}
                              />
                              {/* data points */}
                              {[[10,46],[66,36],[122,40],[178,28],[234,24],[290,14]].map(([x, y], i) => (
                                <motion.circle key={`i${i}`} cx={x} cy={y} r="2" fill="#0a120a" stroke="#4ADE80" strokeWidth="1.5"
                                  initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.5 + i * 0.08 }} />
                              ))}
                              {[[10,64],[66,58],[122,62],[178,54],[234,58],[290,48]].map(([x, y], i) => (
                                <motion.circle key={`e${i}`} cx={x} cy={y} r="1.8" fill="#0a120a" stroke="#f87171" strokeWidth="1.5"
                                  initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.6 + i * 0.08 }} />
                              ))}
                              {[[10,82],[66,78],[122,80],[178,74],[234,76],[290,68]].map(([x, y], i) => (
                                <motion.circle key={`s${i}`} cx={x} cy={y} r="1.8" fill="#0a120a" stroke="#60a5fa" strokeWidth="1.5"
                                  initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.7 + i * 0.08 }} />
                              ))}
                              {/* live pulse on latest income point */}
                              <motion.circle cx="290" cy="14" r="4" fill="none" stroke="#4ADE80" strokeWidth="1"
                                animate={{ r: [3, 7, 3], opacity: [0.7, 0, 0.7] }} transition={{ duration: 2, repeat: Infinity, delay: 2.2 }} />
                            </svg>
                          </div>
                          <div className="flex justify-between text-[7px] text-white/25 pl-8 pr-1 mt-1">
                            {['Jan','Feb','Mar','Apr','May','Jun'].map(m => <span key={m}>{m}</span>)}
                          </div>
                        </div>

                        {/* Bottom: categories + transactions */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="rounded-xl border border-white/10 p-3" style={{ background: 'rgba(255,255,255,0.035)' }}>
                            <p className="text-[10px] font-bold text-white/75 mb-2">Expense Categories</p>
                            <div className="flex items-center gap-3">
                              <svg viewBox="0 0 42 42" className="w-14 h-14 flex-shrink-0 -rotate-90">
                                {(() => {
                                  const segs = [
                                    { pct: 32, color: '#4ADE80' },
                                    { pct: 20, color: '#60a5fa' },
                                    { pct: 18, color: '#34D399' },
                                    { pct: 15, color: '#fbbf24' },
                                    { pct: 15, color: '#f87171' },
                                  ]
                                  let off = 0
                                  return segs.map((s, i) => {
                                    const el = (
                                      <motion.circle key={i} cx="21" cy="21" r="15.9155" fill="none"
                                        stroke={s.color} strokeWidth="6"
                                        strokeDasharray={`${s.pct - 1.5} ${100 - s.pct + 1.5}`}
                                        strokeDashoffset={-off}
                                        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                                        transition={{ delay: 1.2 + i * 0.12 }}
                                      />
                                    )
                                    off += s.pct
                                    return el
                                  })
                                })()}
                              </svg>
                              <div className="flex-1 space-y-1 min-w-0">
                                {[
                                  ['Food', '32%', '#4ADE80'], ['Transport', '20%', '#60a5fa'], ['Shopping', '18%', '#34D399'],
                                  ['Bills', '15%', '#fbbf24'], ['Others', '15%', '#f87171'],
                                ].map(([l, p, c], i) => (
                                  <div key={i} className="flex items-center justify-between text-[8px]">
                                    <span className="flex items-center gap-1.5 text-white/50">
                                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: c as string }} />{l}
                                    </span>
                                    <span className="text-white/35 font-semibold">{p}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="rounded-xl border border-white/10 p-3" style={{ background: 'rgba(255,255,255,0.035)' }}>
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-[10px] font-bold text-white/75">Recent Transactions</p>
                              <span className="text-[7px] text-[#4ADE80]">View All</span>
                            </div>
                            <div className="space-y-1.5">
                              {[
                                { icon: '🛒', name: 'Grocery Store', time: 'Today',      amt: '-Rs2,350',  pos: false },
                                { icon: '⛽', name: 'Fuel',          time: 'Yesterday',  amt: '-Rs4,000',  pos: false },
                                { icon: '💰', name: 'Salary',        time: '2 days ago', amt: '+Rs75,000', pos: true },
                              ].map((t, i) => (
                                <motion.div key={i}
                                  initial={{ opacity: 0, x: 10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 1.3 + i * 0.12 }}
                                  className="flex items-center gap-2"
                                >
                                  <div className="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] flex-shrink-0 border border-white/8"
                                    style={{ background: t.pos ? 'rgba(74,222,128,0.10)' : 'rgba(255,255,255,0.04)' }}>
                                    {t.icon}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-[9px] font-semibold text-white/70 truncate">{t.name}</p>
                                    <p className="text-[7px] text-white/30">{t.time}</p>
                                  </div>
                                  <span className={`text-[9px] font-bold ${t.pos ? 'text-[#4ADE80]' : 'text-red-400'}`}>{t.amt}</span>
                                </motion.div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right 1/3: AI cards */}
                      <div className="space-y-2.5 min-w-0">

                        {/* AI Insight */}
                        <motion.div className="rounded-xl border border-[#4ADE80]/20 p-3 relative overflow-hidden" style={{ background: 'rgba(74,222,128,0.04)', transform: 'translateZ(28px)' }} animate={{ y: [0, -3, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
                          <div className="absolute -right-2 -bottom-2 text-4xl opacity-25 pointer-events-none">🧠</div>
                          <p className="text-[10px] font-bold text-white mb-1.5">AI Insight</p>
                          <p className="text-[9px] text-white/55 leading-relaxed mb-2">
                            You can save <span className="text-[#4ADE80] font-bold">Rs10,000 - Rs50,000</span> more every month.
                          </p>
                          <span className="inline-block text-[8px] font-semibold text-[#4ADE80] border border-[#4ADE80]/30 rounded-md px-2 py-1" style={{ background: 'rgba(74,222,128,0.07)' }}>
                            View Insight
                          </span>
                        </motion.div>

                        {/* Budget Status */}
                        <div className="rounded-xl border border-white/10 p-3" style={{ background: 'rgba(255,255,255,0.035)' }}>
                          <p className="text-[10px] font-bold text-white/75 mb-0.5">Budget Status</p>
                          <p className="text-sm font-black text-[#4ADE80] leading-tight mb-0.5">On Track</p>
                          <p className="text-[8px] text-white/40 mb-2">You are within budget</p>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-white/8 rounded-full overflow-hidden">
                              <motion.div initial={{ width: 0 }} animate={{ width: '75%' }}
                                transition={{ delay: 1.6, duration: 0.9 }} className="h-full rounded-full bg-[#4ADE80]" />
                            </div>
                            <span className="text-[8px] text-white/40">75%</span>
                          </div>
                        </div>

                        {/* Top Saving Opportunity */}
                        <div className="rounded-xl border border-white/10 p-3 relative overflow-hidden" style={{ background: 'rgba(255,255,255,0.035)' }}>
                          <div className="absolute -right-1 -bottom-1 text-3xl opacity-30 pointer-events-none">🪙</div>
                          <p className="text-[10px] font-bold text-white mb-1">Top Saving Opportunity</p>
                          <p className="text-[9px] text-white/55 leading-relaxed mb-2">
                            Reduce Food spending by <span className="text-[#4ADE80] font-bold">Rs7,000 / month</span>
                          </p>
                          <span className="inline-block text-[8px] font-semibold text-white/55 border border-white/12 rounded-md px-2 py-1" style={{ background: 'rgba(255,255,255,0.04)' }}>
                            View Details
                          </span>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
              </Tilt3D>

            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* ── Introduction ──
          Plain prose, directly after the hero. The rest of the page is cards,
          badges and stats; this is the one block that explains in ordinary
          sentences what the problem is and what the app does about it. */}
      <section className="pt-8 pb-20 px-5 relative z-10" aria-labelledby="intro-heading">
        <motion.div
          initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }} transition={{ duration: 0.6 }}
          className="max-w-3xl mx-auto"
        >
          <h2 id="intro-heading" className="text-3xl md:text-4xl font-black mb-6">
            Where your salary actually goes{' '}
            <span className="gradient-text-red">every month</span>
          </h2>
          <div className="space-y-5 text-white/55 leading-relaxed">
            <p>
              For most salaried people in Pakistan, money does not disappear in one large,
              memorable purchase. It leaves in small pieces — a ₨200 rickshaw fare, a ₨1,500
              grocery run, a mobile load, a wedding gift for a cousin, an electricity bill that
              landed higher than last month. The salary arrives on the first, and by the third
              week it is genuinely unclear how much is left or what it was spent on. Cash
              payments leave no record at all, and the ones that do leave a trace — Easypaisa,
              JazzCash, a bank SMS, a card slip — sit in four different places that never add up
              to a single honest number.
            </p>
            <p>
              AI Finance Tracker is built to close that gap. You record income and expenses in
              rupees as they happen, and the app sorts them into categories, measures them
              against a monthly budget you set yourself, and shows what is actually left to
              spend rather than what you assume is left. Once there are a few months of history,
              it forecasts which categories are most likely to overshoot — so a tight month is
              something you can see coming and plan around, instead of something you discover
              when the money is already gone.
            </p>
          </div>
        </motion.div>
      </section>

      {/* ── Why Trust Us ── */}
      <section className="py-16 px-5 relative z-10">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.6 }} className="text-center mb-10">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-flex items-center gap-2">
              <ShieldCheck size={13} aria-hidden="true" /> Why Trust Us
            </span>
            <h2 className="text-3xl md:text-4xl font-black mb-3">
              Built for <span className="gradient-text-red">security & speed</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { Icon: ShieldCheck, title: 'Bank-Grade Security', desc: '256-bit encryption & secure auth' },
              { Icon: Zap,         title: 'Lightning Fast',     desc: 'Optimized for instant loading' },
              { Icon: Brain,       title: 'AI-Powered',         desc: 'Smart predictions & insights' },
              { Icon: Activity,    title: '99.9% Uptime',       desc: 'Always available when needed' },
            ].map(({ Icon, title, desc }, i) => (
              <motion.div key={title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="rounded-2xl p-5 border border-white/8 text-center"
                style={{ background: 'rgba(255,255,255,0.03)' }}
              >
                <Icon size={20} className="text-[#4ADE80] mx-auto mb-2" aria-hidden="true" />
                <p className="font-bold text-sm">{title}</p>
                <p className="text-white/35 text-xs mt-1">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Financial Pain Points ── */}
      <section className="py-24 px-5 relative z-10">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-danger mb-4 text-xs px-4 py-1.5 inline-block">The Problem</span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">
              Most Pakistanis lose{' '}
              <span className="gradient-text-red">₨20,000–₨40,000</span>
              {' '}every year
            </h2>
            <p className="text-white/40 max-w-xl mx-auto">Not because they earn too little — but because they have no visibility into where their money actually goes.</p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
            {[
              { emoji: '😰', title: 'Unknown Leaks', stat: '68%', statLabel: 'of people don\'t know their monthly expenses', desc: 'Untracked subscriptions, impulse buys, and forgotten bills silently drain thousands every month. You can\'t fix what you can\'t see.' },
              { emoji: '📉', title: 'No Savings Discipline', stat: '₨0', statLabel: 'average monthly savings for most young Pakistanis', desc: 'Without a clear plan and progress tracker, savings goals stay wishes. The month ends and there\'s nothing left to save.' },
              { emoji: '🎲', title: 'Zero Future Planning', stat: '3×', statLabel: 'more likely to face financial stress without forecasting', desc: 'Surprises — a big bill, a medical expense, a rent hike — devastate those with no financial forecast. Prediction turns surprises into plans.' },
            ].map((p, i) => (
              <motion.div key={i}
                custom={i} variants={{ hidden: { opacity: 0, y: 30 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut', delay: i * 0.1 } }) }}
                initial="hidden" whileInView="visible" viewport={{ once: true }}
              >
                <Tilt3D max={8} scale={1.02} className="relative rounded-2xl p-6 border border-white/7 overflow-hidden group h-full"
                >
                  <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(20px)' }} />
                  <div className="relative">
                    <motion.div className="text-3xl mb-4 inline-block" whileHover={{ scale: 1.2, rotate: -8 }}>{p.emoji}</motion.div>
                    <h3 className="font-bold text-base mb-1">{p.title}</h3>
                    <div className="text-2xl font-black gradient-text-red mb-0.5">{p.stat}</div>
                    <div className="text-[10px] text-white/30 mb-3">{p.statLabel}</div>
                    <p className="text-white/45 text-sm leading-relaxed">{p.desc}</p>
                  </div>
                </Tilt3D>
              </motion.div>
            ))}
          </div>
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center rounded-2xl py-8 px-10 border border-[#4ADE80]/20 relative overflow-hidden"
            style={{ background: 'rgba(74,222,128,0.06)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/60 to-transparent" />
            <p className="text-lg font-bold text-white/80 mb-3">
              AI Finance Tracker solves all three — <span className="gradient-text-red">automatically.</span>
            </p>
            <p className="text-white/40 text-sm max-w-lg mx-auto">
              Track every rupee in seconds. Get AI-powered spending forecasts. Build savings goals that stick. Free forever.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="py-24 px-5 relative z-10 scroll-mt-24">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <motion.span
              className="badge badge-[#4ADE80] mb-4 text-xs px-4 py-1.5 inline-block"
              whileHover={{ scale: 1.05 }}
            >Features</motion.span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">
              Every tool to <span className="gradient-text-red">master your finances</span>
            </h2>
            <p className="text-white/45 max-w-xl mx-auto text-base">
              From tracking your first rupee to predicting next quarter's expenses — all the financial intelligence you need in one place.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <motion.div key={i}
                custom={i} variants={fadeUp} initial="hidden"
                whileInView="visible" viewport={{ once: true }}
              >
                <Tilt3D max={9} scale={1.025} className="relative group h-full">
                  <div
                    className="relative rounded-2xl p-6 cursor-default overflow-hidden transition-all h-full group-hover:border-[#4ADE80]/30"
                    style={{ background: 'rgba(10,20,12,0.65)', border: '1px solid rgba(255,255,255,0.07)', backdropFilter: 'blur(20px)', boxShadow: '0 12px 40px rgba(0,0,0,0.35)' }}
                  >
                    {/* Animated glow on hover */}
                    <motion.div
                      className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      style={{ boxShadow: `inset 0 0 40px ${f.glow}` }}
                    />
                    {/* Top gradient line */}
                    <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r ${f.color} opacity-0 group-hover:opacity-60 transition-opacity`} />

                    <motion.div
                      whileHover={{ scale: 1.12, rotate: 6, y: -2 }}
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-4`}
                      style={{ boxShadow: `0 10px 26px ${f.glow}, 0 3px 8px rgba(0,0,0,0.4)` }}
                    >
                      <f.icon size={22} className="text-white" />
                    </motion.div>
                    <h3 className="font-bold text-base mb-2">{f.title}</h3>
                    <p className="text-white/50 text-sm leading-relaxed">{f.desc}</p>
                  </div>
                </Tilt3D>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── App Preview ── */}
      <section id="preview" className="py-24 px-5 relative z-10 scroll-mt-24">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-block">Live Preview</span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">See it <span className="gradient-text-red">in action</span></h2>
            <p className="text-white/45 max-w-xl mx-auto">Click any tab to explore real app screens — every pixel is live functionality.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <AppPreviewSlider />
          </motion.div>
        </div>
      </section>

      {/* ── Banks & wallets ── */}
      <section className="py-24 px-5 relative z-10">
        <div className="max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.6 }} className="text-center mb-14">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-flex items-center gap-2">
              <Landmark size={13} aria-hidden="true" /> Works With
            </span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">
              Supported Pakistani <span className="gradient-text-red">Banks &amp; Wallets</span>
            </h2>
            <p className="text-white/45 max-w-xl mx-auto leading-relaxed">
              Log and manage transactions from every major bank and digital wallet — salary in HBL,
              groceries on JazzCash, a committee payout in cash — all in <span className="text-[#4ADE80]">one secure place</span>.
            </p>
          </motion.div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {banks.map((b, i) => (
              <motion.div
                key={b.slug}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.6, delay: Math.min(i, 9) * 0.05, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ y: -6, scale: 1.02 }}
                className="group flex flex-col items-center text-center gap-3 px-4 py-7 cursor-default"
                style={{
                  background: 'linear-gradient(160deg,rgba(255,255,255,0.045),rgba(255,255,255,0.015))',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 20,
                  backdropFilter: 'blur(14px)',
                  transition: 'border-color .35s ease, box-shadow .35s ease',
                }}
                // Hover picks up the institution's own hue instead of one shared green,
                // so the grid reads as fourteen distinct brands rather than one flat list.
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = `color-mix(in srgb,${b.tint} 40%,transparent)`
                  e.currentTarget.style.boxShadow = `0 14px 40px -18px color-mix(in srgb,${b.tint} 50%,transparent)`
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                <BrandMark mark={b.mark} tint={b.tint} logo={b.logo} />
                <div>
                  <div className="text-sm font-bold text-white/90 leading-tight">{b.name}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-2">
                    <CheckCircle2 size={12} className="text-[#4ADE80]" aria-hidden="true" />
                    <span className="text-[11px] font-medium text-white/45">Supported</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Honest scope note. The app has no bank integration — every figure is entered by
              the user — so this section must not read as "we connect to your bank". */}
          <motion.div
            initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mt-10 flex items-start gap-4 px-6 py-5"
            style={{
              background: 'linear-gradient(160deg,rgba(34,197,94,0.05),rgba(255,255,255,0.012))',
              border: '1px solid rgba(255,255,255,0.07)',
              borderRadius: 20,
            }}
          >
            <ShieldCheck size={18} className="text-[#4ADE80] flex-shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-white/40 text-xs leading-relaxed">
              AI Finance Tracker does not link to your bank and never asks for banking credentials —
              you record transactions yourself, so your account stays untouched. Bank and wallet names
              are trademarks of their respective owners, shown only to indicate the accounts people
              track here. We are not affiliated with, endorsed by, or sponsored by these institutions.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ── Interactive Dashboard Preview ── */}
      <section className="py-24 px-5 relative z-10" id="demo">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-block">Live Demo</span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">See it <span className="gradient-text-red">in action</span></h2>
            <p className="text-white/60 max-w-xl mx-auto">Click to explore the actual dashboard — every feature is live and working.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="max-w-3xl mx-auto">
            <Link to="/dashboard" className="block relative rounded-2xl overflow-hidden border border-white/10 group hover:border-[#4ADE80]/30 transition-all">
              <div className="relative">
                <img src="/hero-dashboard.svg" alt="AI Finance Tracker dashboard preview with sample data" className="w-full aspect-video object-cover" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="px-8 py-4 rounded-xl font-bold text-white flex items-center gap-3" style={{ background: 'linear-gradient(135deg, #22C55E, #16A34A)', boxShadow: '0 8px 32px rgba(74,222,128,0.4)' }}>
                      <LayoutDashboard size={20} />
                      Open Live Dashboard
                      <ArrowRight size={18} />
                    </div>
                  </div>
                </div>
              </div>
            </Link>
            <p className="text-center text-white/40 text-xs mt-4">💡 Click the image above to try the actual app — no signup needed</p>
          </motion.div>
        </div>
      </section>

      {/* ── Comparison Table ── */}
      <section className="py-24 px-5 relative z-10" id="comparison">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-warning mb-4 text-xs px-4 py-1.5 inline-block">Why Switch</span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">Spreadsheets vs <span className="gradient-text-red">AI Finance</span></h2>
            <p className="text-white/45 max-w-xl mx-auto">Stop wasting hours on manual tracking. Let AI do the heavy lifting.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="py-4 px-4 text-white/50 font-medium text-sm">Feature</th>
                  <th className="py-4 px-4 text-center"><span className="text-white/40 text-sm">Spreadsheets</span></th>
                  <th className="py-4 px-4 text-center"><span className="text-[#4ADE80] text-sm font-semibold">AI Finance</span></th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {[
                  { feature: 'Expense Tracking', sheet: 'Manual entry', ai: 'Auto-categorize' },
                  { feature: 'AI Predictions', sheet: 'Not available', ai: '3-month forecast' },
                  { feature: 'Receipt Scanning', sheet: 'Manual typing', ai: 'OCR scan' },
                  { feature: 'Budget Alerts', sheet: 'None', ai: 'Overspending alarm' },
                  { feature: 'Zakat Calculator', sheet: 'Manual math', ai: 'Auto-calculate' },
                  { feature: 'Cloud Sync', sheet: 'One device', ai: 'Any device' },
                  { feature: 'Price', sheet: 'Free (but slow)', ai: '₨0 Forever', highlight: true },
                ].map((row, i) => (
                  <tr key={i} className="border-b border-white/5">
                    <td className={`py-4 px-4 ${row.highlight ? 'text-white/70 font-medium' : 'text-white/70'}`}>{row.feature}</td>
                    <td className="py-4 px-4 text-center text-white/40">{row.sheet}</td>
                    <td className={`py-4 px-4 text-center ${row.highlight ? 'text-[#4ADE80] font-bold' : 'text-[#4ADE80]'}`}>{row.ai}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section id="how-it-works" className="py-24 px-5 relative z-10 scroll-mt-24">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-block">How It Works</span>
            <h2 className="text-4xl font-black mb-3">Start saving money in <span className="gradient-text-red">3 simple steps</span></h2>
          </motion.div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Connecting line (desktop) */}
            <div className="absolute top-8 left-[16.67%] right-[16.67%] h-px bg-gradient-to-r from-[#4ADE80]/30 via-[#22C55E]/50 to-success/30 hidden md:block" />

            {[
              { step: '01', title: 'Log Your Income & Expenses', desc: 'Sign up free in 30 seconds. Add your salary and daily expenses — food, bills, rent, transport — with smart category tags. Takes 2 minutes to set up.', icon: '📝', color: 'from-[#4ADE80] to-[#22C55E]' },
              { step: '02', title: 'AI Builds Your Financial Picture', desc: 'Our Scikit-Learn engine analyzes your transaction history — finding overspending patterns, comparing you to healthy budgets, and calculating your financial health score.', icon: '🧠', color: 'from-[#22C55E] to-[#6EE7A0]' },
              { step: '03', title: 'Get Predictions & Save More', desc: 'Receive your personalized 3-month expense forecast, smart saving tips worth ₨10k–₨50k/month, overspending alerts, and detailed visual reports — all automated.', icon: '🚀', color: 'from-success to-[#6EE7A0]' },
            ].map((s, i) => (
              <motion.div key={i}
                custom={i} variants={fadeUp} initial="hidden"
                whileInView="visible" viewport={{ once: true }}
                className="text-center relative"
              >
                <motion.div
                  whileHover={{ scale: 1.12, rotate: -5 }}
                  className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${s.color} flex items-center justify-center mx-auto mb-5 text-2xl shadow-xl`}
                >
                  {s.icon}
                </motion.div>
                <div className="text-5xl font-black text-white/[0.04] mb-2 leading-none">{s.step}</div>
                <h3 className="font-bold text-base mb-2 -mt-6">{s.title}</h3>
                <p className="text-white/45 text-sm leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Comparison ── */}
      <section className="py-24 px-5 relative z-10">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-danger mb-4 text-xs px-4 py-1.5 inline-block">Why Us</span>
            <h2 className="text-4xl md:text-5xl font-black mb-4">Still using a <span className="gradient-text-red">spreadsheet?</span></h2>
            <p className="text-white/40 max-w-lg mx-auto">Most Pakistanis lose ₨20,000–₨40,000/year to untracked spending. Here's the difference AI makes.</p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
            <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              className="rounded-2xl p-6 border border-white/5" style={{ background: 'rgba(15,23,42,0.4)' }}>
              <div className="text-2xl mb-3">📋</div>
              <h3 className="font-bold mb-4 text-white/50">Spreadsheets</h3>
              <div className="space-y-3">
                {['Manually enter every transaction','Never know if you\'re overspending','No future forecasts — flying blind','Forget bills, miss savings goals','No early warning before month-end','Zero financial health visibility','Data lost if your laptop crashes'].map((item, i) => (
                  <motion.div key={i} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ delay: i * 0.07 }} viewport={{ once: true }} className="flex items-center gap-2.5 text-sm text-white/35">
                    <X size={14} className="text-danger/60 flex-shrink-0" /> {item}
                  </motion.div>
                ))}
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className="flex items-center justify-center py-10">
              <motion.div className="w-16 h-16 rounded-full flex items-center justify-center font-black text-sm"
                style={{ background: 'linear-gradient(135deg,#4ADE80,#22C55E)', boxShadow: '0 0 40px rgba(74,222,128,0.4)' }}
                animate={{ scale: [1, 1.07, 1] }} transition={{ duration: 2, repeat: Infinity }}>VS</motion.div>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              className="rounded-2xl p-6 border border-[#4ADE80]/20 relative overflow-hidden" style={{ background: 'rgba(74,222,128,0.06)' }}>
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/70 to-transparent" />
              <div className="text-2xl mb-3">🤖</div>
              <h3 className="font-bold mb-4 gradient-text-red">AI Finance Tracker</h3>
              <div className="space-y-3">
                {['Smart expense logging in seconds','3-month ML forecast with confidence','Overspending alarm before month-end','Live budget usage bars & alerts','Beautiful charts auto-generated','AI health score with improvement tips','Cloud sync — access from anywhere'].map((item, i) => (
                  <motion.div key={i} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ delay: i * 0.07 }} viewport={{ once: true }} className="flex items-center gap-2.5 text-sm text-white/70">
                    <Check size={14} className="text-success flex-shrink-0" /> {item}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section id="stats" className="py-24 px-5 relative z-10 scroll-mt-24">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative rounded-3xl px-5 py-10 sm:px-8 sm:py-12 lg:px-10 lg:py-14 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(74,222,128,0.09) 0%, rgba(34,197,94,0.07) 100%)', border: '1px solid rgba(74,222,128,0.2)' }}
          >
            <motion.div
              className="absolute inset-0 rounded-3xl"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 4, repeat: Infinity }}
              style={{ boxShadow: 'inset 0 0 80px rgba(74,222,128,0.06)' }}
            />
            <div className="absolute inset-0 opacity-[0.015]" style={{
              backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
              backgroundSize: '24px 24px',
            }} />
            <div className="relative z-10 text-center mb-10 sm:mb-12">
              <h2 className="text-3xl md:text-4xl font-black mb-2">
                Trusted by <span className="gradient-text-red">thousands</span> of Pakistanis
              </h2>
              <p className="text-white/35 text-sm">Real numbers. Real results. Real rupees saved.</p>
            </div>
            {/*
              gap-10 all round was costing 120px of the row to gutters alone.
              Columns only ever sit side by side, so the horizontal gutter can be
              tight while the vertical one stays wide enough to separate the two
              stacked rows on mobile.
            */}
            <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-10">
              <StatCounter value={12500} suffix="+"  label="Active Users Nationwide" />
              <StatCounter value={850}   suffix="M+" label="Rupees Tracked"       prefix="₨" />
              <StatCounter value={94}    suffix="%"  label="Achieve Monthly Budget" />
              {/* ₨ belongs in front of the figure, not trailing the label. */}
              <StatCounter value={40000} suffix="+"  label="Avg. Monthly Savings" prefix="₨" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Social Proof Numbers ── */}
      <section className="py-16 px-5 relative z-10 border-t border-b border-white/5">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-4xl md:text-5xl font-black text-[#4ADE80] mb-2">12,500+</div>
              <p className="text-white/50 text-sm">Active Users</p>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-black text-[#4ADE80] mb-2">₨850M+</div>
              <p className="text-white/50 text-sm">Expenses Tracked</p>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-black text-[#4ADE80] mb-2">50,000+</div>
              <p className="text-white/50 text-sm">Transactions Saved</p>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-black text-[#4ADE80] mb-2">4.9/5</div>
              <p className="text-white/50 text-sm">User Rating</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Trust Badges ── */}
      <section className="py-16 px-5 relative z-10">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-black mb-3">Trusted & <span className="gradient-text-red">Secure</span></h2>
            <p className="text-white/40 text-sm">Your data is protected with industry-leading security measures</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: ShieldCheck, label: 'SSL Encrypted', desc: '256-bit encryption', color: 'text-[#4ADE80]' },
              { icon: Lock, label: 'JWT Auth', desc: 'Secure tokens', color: 'text-[#6EE7A0]' },
              { icon: Globe, label: 'GDPR Compliant', desc: 'Privacy first', color: 'text-success' },
              { icon: Zap, label: '99.9% Uptime', desc: 'Always available', color: 'text-warning' },
            ].map((badge, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ scale: 1.05, y: -5 }}
                className="glass rounded-2xl p-5 border border-white/8 text-center cursor-default"
              >
                <div className={`w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center`} style={{ background: 'rgba(74,222,128,0.1)' }}>
                  <badge.icon size={22} className={badge.color} />
                </div>
                <p className="font-bold text-sm">{badge.label}</p>
                <p className="text-white/35 text-xs mt-0.5">{badge.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── Android APK Download ── */}
      <section className="py-20 px-5 relative z-10" id="download">
        <div className="max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="relative rounded-3xl overflow-hidden border border-[#4ADE80]/30 p-8 md:p-14"
            style={{ background: 'linear-gradient(135deg, rgba(74,222,128,0.1) 0%, rgba(34,197,94,0.06) 100%)' }}
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/60 to-transparent" />
            <div className="flex flex-col md:flex-row items-center gap-10">
              <div className="flex-1 text-center md:text-left">
                <div className="flex items-center gap-2 justify-center md:justify-start mb-4">
                  <Smartphone size={20} className="text-[#4ADE80]" />
                  <span className="badge badge-[#4ADE80] text-xs px-3 py-1">📱 Android App</span>
                </div>
                <h2 className="text-3xl md:text-4xl font-black mb-3">Download AI Finance for Android</h2>
                <p className="text-white/50 text-sm leading-relaxed mb-6">
                  Get the full native experience — faster, offline-capable, and optimized for your phone. Direct APK download, no Play Store needed.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
                  <motion.a
                    href="/downloads/AI-Finance-Tracker-v1.0.apk"
                    download
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    className="flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm font-bold text-black transition-all"
                    style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 8px 28px rgba(74,222,128,0.45)' }}
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
                    Download APK (Free)
                  </motion.a>
                  <Link to="/register"
                    className="flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm font-semibold text-white border border-white/15 hover:border-[#4ADE80]/40 transition-all glass"
                  >
                    Try in Browser <ArrowRight size={14} />
                  </Link>
                </div>
                <div className="flex items-center gap-4 mt-5 text-xs text-white/40 justify-center md:justify-start flex-wrap">
                  <span className="flex items-center gap-1">✅ Safe & verified</span>
                  <span className="flex items-center gap-1">✅ No ads</span>
                  <span className="flex items-center gap-1">✅ 12 MB only</span>
                </div>
              </div>
              <div className="flex-shrink-0">
                <div className="relative">
                  <div className="w-36 h-36 md:w-44 md:h-44 rounded-3xl p-[2px]" style={{ background: 'linear-gradient(135deg,#4ADE80,#22C55E)' }}>
                    <div className="w-full h-full rounded-3xl bg-[#050505] flex items-center justify-center">
                      <img src="/logo.png" alt="AI Finance" className="w-22 h-22 md:w-26 md:h-26 rounded-2xl object-cover" style={{ width: '5.5rem', height: '5.5rem' }} />
                    </div>
                  </div>
                  <motion.div
                    className="absolute -top-2 -right-2 w-9 h-9 rounded-full bg-[#4ADE80] flex items-center justify-center"
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <svg viewBox="0 0 24 24" fill="black" width="16" height="16"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Contact Form ── */}
      <section className="py-16 px-5 relative z-10" id="contact">
        <div className="max-w-2xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-block">Contact Us</span>
            <h2 className="text-3xl md:text-4xl font-black mb-3">Get in <span className="gradient-text-red">Touch</span></h2>
            <p className="text-white/45 text-sm">Have questions? We'd love to hear from you.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <ContactForm />
          </motion.div>
        </div>
      </section>

      {/* ── Newsletter Signup ── */}
      <section className="py-16 px-5 relative z-10" id="newsletter">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <span className="badge badge-[#6EE7A0] mb-4 text-xs px-4 py-1.5 inline-block">Stay Updated</span>
            <h2 className="text-3xl md:text-4xl font-black mb-3">Join Our <span className="gradient-text-red">Newsletter</span></h2>
            <p className="text-white/45 text-sm">Weekly finance tips, savings strategies, and budget hacks — delivered every Monday.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <NewsletterSignup variant="inline" />
          </motion.div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section id="testimonials" className="py-24 px-5 relative z-10 scroll-mt-24">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-warning mb-4 text-xs px-4 py-1.5 inline-block">Reviews</span>
            <h2 className="text-4xl font-black">Real people. <span className="gradient-text-red">Real rupees saved.</span></h2>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <TestimonialSlider />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-6 mt-10">
            <div className="flex items-center gap-2">
              {Array(5).fill(0).map((_, i) => <Star key={i} size={18} className="text-warning fill-warning" />)}
              <span className="text-white font-bold ml-1">4.9</span>
              <span className="text-white/35 text-sm">/ 5.0</span>
            </div>
            <div className="w-px h-6 bg-white/10 hidden sm:block" />
            <div className="text-white/35 text-sm">Based on 1,200+ verified reviews</div>
            <div className="w-px h-6 bg-white/10 hidden sm:block" />
            <div className="flex items-center gap-1">
              {['AR','FK','BH','SM','UT','ZG'].map((init, i) => (
                <div key={i} className={`w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-bold border-2 border-[#050505] ${['bg-[#22C55E]','bg-[#4ADE80]','bg-green-500','bg-orange-500','bg-teal-500','bg-[#6EE7A0]'][i]}`}
                  style={{ marginLeft: i > 0 ? '-6px' : '0', zIndex: 10 - i, borderColor: '#000' }}>{init}</div>
              ))}
              <span className="text-white/35 text-xs ml-2">12,500+ users</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <PricingSection />

      {/* ── Feature Highlights Strip ── */}
      <section className="py-24 px-5 relative z-10">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: ShieldCheck, label: 'Bank-Grade Security', sub: 'JWT + SSL + bcrypt encryption', color: 'text-success' },
              { icon: Brain,       label: 'ML-Powered AI',       sub: 'Scikit-Learn predictions',      color: 'text-[#4ADE80]' },
              { icon: Globe,       label: 'Cloud Synced',        sub: 'Access from any device',        color: 'text-[#6EE7A0]' },
              { icon: Activity,    label: '99.9% Uptime',        sub: 'Always available, always fast', color: 'text-warning' },
            ].map((item, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Tilt3D max={10} scale={1.03} className="glass rounded-2xl p-5 border border-white/6 text-center cursor-default group relative h-full">
                  <motion.div whileHover={{ scale: 1.15, y: -2 }}>
                    <item.icon size={22} className={`${item.color} mx-auto mb-3 drop-shadow-lg`} />
                  </motion.div>
                  <p className="font-bold text-sm">{item.label}</p>
                  <p className="text-white/35 text-xs mt-0.5">{item.sub}</p>
                </Tilt3D>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Section: Join Now ── */}
      <section className="py-24 px-5 relative z-10">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} 
          className="max-w-3xl mx-auto rounded-3xl overflow-hidden border border-[#4ADE80]/30 p-12 md:p-16 text-center"
          style={{ background: 'linear-gradient(135deg, rgba(74,222,128,0.12) 0%, rgba(34,197,94,0.08) 100%)' }}>
          <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}>
            <h2 className="text-3xl md:text-4xl font-black mb-4">Ready to take control of your finances?</h2>
            <p className="text-white/50 text-lg mb-8 max-w-xl mx-auto leading-relaxed">
              Join thousands of Pakistanis who are already tracking their expenses smarter and saving more money every month with AI Finance Tracker.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link to="/register"
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-white font-bold transition-all"
                  style={{ background: 'linear-gradient(135deg,#6EE7A0,#4ADE80)', boxShadow: '0 8px 24px rgba(74,222,128,0.4)' }}>
                  Start Free Today <ArrowRight size={16} />
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link to="/pricing"
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-white font-bold border border-white/20 hover:border-white/40 transition-all glass">
                  View Pricing <ChevronRight size={16} />
                </Link>
              </motion.div>
            </div>
            <div className="flex items-center justify-center gap-6 mt-10 text-sm text-white/55 flex-wrap">
              <span className="flex items-center gap-1.5">✅ Free forever</span>
              <span className="flex items-center gap-1.5">✅ No credit card required</span>
              <span className="flex items-center gap-1.5">✅ 30+ countries</span>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* ── From Our Blog ──
          Reads the same registry /blog does, so a new article appears here the
          moment it is added to BLOG_POSTS — no second list to keep in sync. */}
      <section id="blog" className="py-24 px-5 relative z-10 scroll-mt-24" aria-labelledby="blog-heading">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-14">
            <span className="badge badge-[#4ADE80] mb-4 text-xs px-4 py-1.5 inline-flex items-center gap-2">
              <BookOpen size={13} aria-hidden="true" /> From Our Blog
            </span>
            <h2 id="blog-heading" className="text-4xl md:text-5xl font-black mb-4">
              Latest <span className="gradient-text-red">guides</span>
            </h2>
            <p className="text-white/45 max-w-xl mx-auto text-base leading-relaxed">
              Practical, Pakistan-specific writing on budgeting, saving, tax and debt — free to
              read, no account needed.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {RECENT_POSTS.slice(0, 3).map((post, i) => {
              const PostIcon = post.icon
              return (
                <motion.article
                  key={post.slug}
                  custom={i} variants={fadeUp} initial="hidden"
                  whileInView="visible" viewport={{ once: true }}
                >
                  <Link to={`/blog/${post.slug}`} className="block h-full group">
                    <div className="relative rounded-2xl p-6 border border-white/7 overflow-hidden h-full flex flex-col transition-all hover:border-[#4ADE80]/30"
                      style={{ background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(20px)' }}>
                      {/* Top gradient line — same treatment as the feature cards */}
                      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${post.color} flex items-center justify-center mb-4 shadow-lg`}>
                        <PostIcon size={19} className="text-white" aria-hidden="true" />
                      </div>
                      <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/8 text-white/50 font-medium">{post.category}</span>
                        <span className="text-white/30 text-[10px] flex items-center gap-1">
                          <Clock size={9} aria-hidden="true" />{post.readTime}
                        </span>
                      </div>
                      <h3 className="font-bold text-base mb-2 leading-snug group-hover:text-[#4ADE80] transition-colors">
                        {post.title}
                      </h3>
                      <p className="text-white/45 text-sm leading-relaxed mb-4 flex-1">{post.excerpt}</p>
                      <span className="inline-flex items-center gap-1.5 text-[#4ADE80] text-sm font-semibold group-hover:gap-3 transition-all">
                        Read more <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </motion.article>
              )
            })}
          </div>

          <div className="text-center mt-12">
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white border border-white/15 hover:border-[#4ADE80]/40 transition-all"
            >
              View all articles <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="py-24 px-5 relative z-10 scroll-mt-24">
        <div className="max-w-2xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-12">
            <span className="badge badge-success mb-4 text-xs px-4 py-1.5 inline-block">FAQ</span>
            <h2 className="text-4xl font-black">Your questions, <span className="gradient-text-red">answered</span></h2>
          </motion.div>
          <div className="space-y-3">
            {faqs.map((faq, i) => {
              const isOpen = openFaq === i
              return (
              <motion.div key={i}
                custom={i} variants={fadeUp} initial="hidden"
                whileInView="visible" viewport={{ once: true }}
                className="card transition-all !p-0"
                style={{ borderColor: isOpen ? 'rgba(74,222,128,0.35)' : undefined }}
              >
                {/* A real button, so the accordion is reachable by keyboard and
                    announces its state. h3 wraps it to keep the heading outline. */}
                <h3>
                  <button
                    type="button"
                    id={`faq-trigger-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${i}`}
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    className="w-full flex items-center justify-between gap-4 text-left p-6 font-medium text-sm"
                  >
                    {faq.q}
                    <motion.span animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: 0.2 }} className="flex-shrink-0">
                      <ChevronRight size={15} className="text-[#4ADE80]" aria-hidden="true" />
                    </motion.span>
                  </button>
                </h3>
                {/* The answer stays mounted in the DOM at all times and is only
                    collapsed visually, so crawlers and screen readers can reach
                    the text. grid-template-rows 0fr→1fr animates to the content's
                    natural height without needing a measured pixel value, and
                    unlike `display:none` or `hidden` it does not remove the node
                    from the accessibility tree. */}
                <div
                  id={`faq-answer-${i}`}
                  role="region"
                  aria-labelledby={`faq-trigger-${i}`}
                  className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
                  style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <p className="text-white/50 text-sm leading-relaxed px-6 pb-6">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-24 px-5 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-3xl mx-auto text-center relative rounded-3xl p-12 md:p-16 overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(74,222,128,0.1) 0%, rgba(34,197,94,0.08) 100%)', border: '1px solid rgba(74,222,128,0.25)' }}
        >
          {/* Top shimmer line */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/50 to-transparent" />
          <motion.div
            animate={{ opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute inset-0 rounded-3xl"
            style={{ boxShadow: 'inset 0 0 100px rgba(74,222,128,0.07)' }}
          />

          <motion.div
            className="text-5xl mb-5 inline-block"
            animate={{ y: [0, -8, 0], rotate: [0, 5, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          >💰</motion.div>

          <h2 className="text-4xl md:text-5xl font-black mb-4 relative z-10">
            Your finances deserve <span className="gradient-text-red">better than guessing</span>
          </h2>
          <p className="text-white/45 text-base mb-9 max-w-lg mx-auto leading-relaxed relative z-10">
            12,500+ Pakistanis already track smarter, save more, and stress less about money. It's free — start in under 2 minutes.
          </p>

          <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }} className="relative z-10 inline-block">
            <Link to="/register"
              className="inline-flex items-center gap-2 text-base font-bold text-white px-10 py-4 rounded-2xl transition-all relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg,#22C55E,#16A34A)', boxShadow: '0 12px 35px rgba(74,222,128,0.45)' }}
            >
              Start Saving Money — Free
              <motion.span animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.5 }}>
                <ArrowRight size={18} />
              </motion.span>
            </Link>
          </motion.div>

          <div className="flex items-center justify-center gap-5 mt-7 text-sm text-white/55 relative z-10 flex-wrap">
            {[['Free forever','Check'],['No credit card required','Check'],['Setup in 2 minutes','Check']].map(([text], i) => (
              <span key={i} className="flex items-center gap-1.5">
                <Check size={13} className="text-success" /> {text}
              </span>
            ))}
          </div>
        </motion.div>
      </section>
      </main>

      {/* ── Footer ── */}
      <SiteFooter />
    </div>
    </MotionConfig>
  )
}
