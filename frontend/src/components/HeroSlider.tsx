import { Swiper, SwiperSlide } from 'swiper/react'
import { Autoplay, Pagination, EffectFade } from 'swiper/modules'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import 'swiper/css'
import 'swiper/css/pagination'
import 'swiper/css/effect-fade'

const slides = [
  {
    emoji: '🤖',
    badge: 'AI-Powered',
    title: 'Track Your Money\nWith AI',
    subtitle: 'Pakistan\'s smartest personal finance tracker. Record income & expenses in PKR with AI-powered insights.',
    cta: 'Start Tracking Free',
    ctaLink: '/login',
    gradient: 'from-emerald-500/20 to-blue-500/10',
    accent: '#10B981',
  },
  {
    emoji: '📊',
    badge: 'Budget Planning',
    title: 'Smart Budgets\nThat Work',
    subtitle: 'Plan monthly budgets, track spending by category, and never run out of money before month-end.',
    cta: 'Create Your Budget',
    ctaLink: '/login',
    gradient: 'from-blue-500/20 to-purple-500/10',
    accent: '#3B82F6',
  },
  {
    emoji: '💰',
    badge: 'Savings Goals',
    title: 'Save More,\nWorry Less',
    subtitle: 'Set savings goals, track progress, and watch your wealth grow — all in Pakistani Rupees.',
    cta: 'Set Savings Goals',
    ctaLink: '/login',
    gradient: 'from-purple-500/20 to-pink-500/10',
    accent: '#8B5CF6',
  },
]

export default function HeroSlider() {
  return (
    <Swiper
      modules={[Autoplay, Pagination, EffectFade]}
      effect="fade"
      autoplay={{ delay: 5000, disableOnInteraction: false }}
      pagination={{ clickable: true }}
      loop
      className="w-full"
    >
      {slides.map((slide, i) => (
        <SwiperSlide key={i}>
          <div className={`relative py-20 md:py-28 px-4 overflow-hidden`}>
            {/* Background gradient */}
            <div className={`absolute inset-0 bg-gradient-to-br ${slide.gradient} opacity-50`} />

            {/* Decorative circles */}
            <div className="absolute top-10 right-10 w-72 h-72 rounded-full blur-[120px] opacity-20"
              style={{ background: slide.accent }} />
            <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full blur-[150px] opacity-10"
              style={{ background: slide.accent }} />

            {/* Content */}
            <div className="relative max-w-6xl mx-auto flex flex-col md:flex-row items-center gap-12">
              {/* Left */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
                className="flex-1 text-center md:text-left"
              >
                <span className="inline-block px-4 py-2 rounded-full text-sm font-semibold mb-6"
                  style={{ background: `${slide.accent}22`, color: slide.accent }}>
                  {slide.badge}
                </span>
                <h1 className="text-4xl md:text-6xl font-extrabold text-white mb-6 whitespace-pre-line leading-tight">
                  {slide.title}
                </h1>
                <p className="text-lg text-gray-400 mb-8 max-w-lg">
                  {slide.subtitle}
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start">
                  <Link
                    to={slide.ctaLink}
                    className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-bold transition-all hover:scale-105"
                    style={{ background: slide.accent, color: '#070e1a' }}
                  >
                    {slide.cta} →
                  </Link>
                  <Link
                    to="/blog"
                    className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-semibold text-white border border-white/10 hover:bg-white/5 transition-all"
                  >
                    Read Blog
                  </Link>
                </div>
              </motion.div>

              {/* Right — Feature Cards */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="flex-1 hidden md:block"
              >
                <div className="relative">
                  {/* Main card */}
                  <div className="rounded-2xl p-6 backdrop-blur-xl"
                    style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div className="text-6xl mb-4">{slide.emoji}</div>
                    <div className="space-y-3">
                      {['PKR Currency', 'AI Insights', 'Budget Tracking', 'Savings Goals'].map((f, j) => (
                        <div key={j} className="flex items-center gap-3 text-white/70 text-sm">
                          <div className="w-2 h-2 rounded-full" style={{ background: slide.accent }} />
                          {f}
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* Floating badge */}
                  <div className="absolute -top-4 -right-4 px-4 py-2 rounded-xl text-sm font-bold"
                    style={{ background: slide.accent, color: '#070e1a' }}>
                    100% Free
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </SwiperSlide>
      ))}
    </Swiper>
  )
}
