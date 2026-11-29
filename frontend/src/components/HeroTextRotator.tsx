import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const slides = [
  {
    badge: "Pakistan's Smartest AI Finance Tracker",
    headline: ["Take Control.", "Make Smarter", "Choices.", "Build a Better Future."],
    highlight: "Build a Better Future.",
    sub: "AI-powered insights to track your income, manage expenses, plan budgets, and grow savings — all in one smart dashboard.",
    cta: "Start Free Today",
  },
  {
    badge: "Budget Planning Made Easy",
    headline: ["Smart Budgets", "That Actually", "Work For You.", "Save More Every Month."],
    highlight: "Save More Every Month.",
    sub: "Plan monthly budgets in PKR, track spending by category, and never run out of money before month-end.",
    cta: "Create Your Budget",
  },
  {
    badge: "Savings Goals That Motivate",
    headline: ["Set Goals.", "Track Progress.", "Watch Your", "Wealth Grow."],
    highlight: "Wealth Grow.",
    sub: "Set savings goals, track progress visually, and achieve your financial dreams — all in Pakistani Rupees.",
    cta: "Set Savings Goals",
  },
]

export default function HeroTextRotator() {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent(prev => (prev + 1) % slides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const slide = slides[current]

  return (
    <div className="text-center lg:text-left min-w-0">
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.5 }}
        >
          {/* Badge */}
          <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-xs text-[#4ADE80] mb-7 border border-[#4ADE80]/30">
            <span className="w-1.5 h-1.5 bg-[#4ADE80] rounded-full animate-pulse" />
            {slide.badge}
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl xl:text-[3.4rem] font-black leading-[1.08] tracking-tight mb-6">
            {slide.headline.map((line, i) => (
              <span key={i}>
                {line === slide.highlight ? (
                  <span className="inline-block gradient-text-red" style={{ filter: 'drop-shadow(0 0 22px rgba(74,222,128,0.35))' }}>
                    {line}
                  </span>
                ) : line}
                {i < slide.headline.length - 1 && <br />}
              </span>
            ))}
          </h1>

          {/* Sub */}
          <p className="text-lg md:text-xl text-white/55 max-w-xl mx-auto lg:mx-0 mb-9 leading-relaxed">
            {slide.sub}
          </p>

          {/* CTA */}
          <div className="flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start">
            <button className="flex items-center justify-center gap-2 text-base font-bold text-black px-9 py-4 rounded-xl transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 12px 38px rgba(74,222,128,0.42)' }}>
              {slide.cta} →
            </button>
          </div>

          {/* Dots */}
          <div className="flex gap-2 mt-6 justify-center lg:justify-start">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className={`w-2 h-2 rounded-full transition-all ${i === current ? 'bg-[#4ADE80] w-6' : 'bg-white/20'}`}
              />
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
