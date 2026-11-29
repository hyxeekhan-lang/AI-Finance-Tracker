import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TrendingUp, Brain, Target, Users, Shield, Zap, BookOpen, Mail, Github } from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

export default function AboutPage() {
  // The photo lives in public/. If it is ever missing the <img> would render
  // broken on a public page, so fall back to initials rather than ship a dead image.
  const [photoOk, setPhotoOk] = useState(true)
  useSeo('About Us — AI Finance Tracker Pakistan', 'About AI Finance Tracker — an AI-powered personal finance app built for Pakistan.', '/about', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'About', url: '/about' },
    ],
  })

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>
      {/* Nav */}
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-5 py-14">

        {/* Hero */}
        <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80] text-sm font-medium mb-5">
            <Users size={14} /> About Us
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-5">
            Built for Pakistan.<br />
            <span style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Powered by AI.
            </span>
          </h1>
          <p className="text-white/50 text-lg max-w-2xl mx-auto leading-relaxed">
            AI Finance Tracker is a free, AI-powered personal finance management platform built specifically for Pakistanis who want to take control of their money.
          </p>
        </motion.header>

        {/* Mission */}
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="rounded-2xl p-8 border border-[#4ADE80]/20 mb-10"
          style={{ background: 'linear-gradient(135deg,rgba(34,197,94,0.08),rgba(74,222,128,0.05))' }}>
          <h2 className="text-2xl font-black text-white mb-4">Our Mission</h2>
          <p className="text-white/60 leading-relaxed text-base">
            Financial literacy and smart money management should not be a privilege reserved for the wealthy. Our mission is to give every Pakistani — student, professional, business owner, or homemaker — access to the same powerful financial tools that were previously only available to the rich.
          </p>
          <p className="text-white/60 leading-relaxed text-base mt-3">
            We believe that with the right tools and information, every person can build financial security for themselves and their family — regardless of their starting point.
          </p>
        </motion.section>

        {/* Features grid */}
        <section className="mb-14" aria-labelledby="what-sets-us-apart">
        <h2 id="what-sets-us-apart" className="text-2xl font-black text-white mb-5">What Sets AI Finance Tracker Apart</h2>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: Brain,
              color: 'from-[#16A34A] to-purple-600',
              title: 'AI-Powered Insights',
              desc: 'Machine Learning algorithms analyze your spending patterns and predict future expenses with remarkable accuracy using Polynomial Regression.',
            },
            {
              icon: Shield,
              color: 'from-success to-emerald-600',
              title: 'Secure & Private',
              desc: 'Your financial data is protected with JWT authentication, encrypted storage, and never shared with third parties.',
            },
            {
              icon: Zap,
              color: 'from-warning to-amber-500',
              title: 'Free Forever',
              desc: 'Core features including expense tracking, budgets, savings goals, and AI insights are completely free — no credit card required.',
            },
            {
              icon: Target,
              color: 'from-danger to-rose-600',
              title: 'Goal-Based Savings',
              desc: 'Set specific savings goals with deadlines and track your progress month by month with visual progress indicators.',
            },
            {
              icon: TrendingUp,
              color: 'from-[#22C55E] to-[#34D399]',
              title: 'Smart Predictions',
              desc: 'Get 3-month expense forecasts and personalized recommendations based on your actual spending history.',
            },
            {
              icon: BookOpen,
              color: 'from-accent to-cyan-600',
              title: 'Financial Education',
              desc: 'Learn budgeting, saving, and investment strategies through our blog articles written specifically for Pakistan.',
            },
          ].map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.07 }}
              className="rounded-2xl p-5 border border-white/8"
              style={{ background: 'rgba(15,23,42,0.6)' }}
            >
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-4 shadow-lg`}>
                <f.icon size={18} className="text-white" />
              </div>
              <h3 className="font-black text-white mb-2">{f.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
        </section>

      {/* Ezoic ad — between features and author section */}
      <section className="py-16 px-5">
        <div className="max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-center"
          >
          </motion.div>
        </div>
      </section>

        {/* Who runs this */}
        <motion.section id="author" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="rounded-2xl p-8 border border-white/8 mb-10" style={{ background: 'rgba(15,23,42,0.6)' }}>
          <h2 className="text-2xl font-black text-white mb-6">Who Is Behind AI Finance Tracker</h2>

          {/* Author card */}
          <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start mb-7 pb-7 border-b border-white/8">
            <div className="flex-shrink-0">
              {photoOk ? (
                <picture>
                  <source srcSet="/author-hamid.avif" type="image/avif" />
                  <source srcSet="/author-hamid.webp" type="image/webp" />
                  <img
                    src="/author-hamid.jpg"
                    alt="Muhammad Hamid, founder of AI Finance Tracker"
                    loading="lazy"
                    onError={() => setPhotoOk(false)}
                    className="w-full max-w-28 h-full rounded-2xl object-cover border-2 border-[#4ADE80]/30"
                  />
                </picture>
              ) : (
                <div className="w-28 h-28 rounded-2xl flex items-center justify-center text-3xl font-black text-white border-2 border-[#4ADE80]/30"
                  style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}>
                  MH
                </div>
              )}
            </div>
            <div className="text-center sm:text-left">
              <h3 className="text-xl font-black text-white">Muhammad Hamid</h3>
              <p className="text-[#4ADE80] text-sm font-medium mt-0.5">
                Founder &amp; Developer — Faisalabad, Pakistan
              </p>
              <p className="text-white/55 text-sm leading-relaxed mt-3">
                Muhammad Hamid holds a Bachelor's degree (BS) from Riphah International University,
                Faisalabad, and works as a web developer building modern web applications with
                JavaScript, React and Python. He designed, built and maintains every part of AI
                Finance Tracker — the interface, the API and the machine-learning models behind
                the spending predictions.
              </p>
              <p className="text-white/40 text-xs leading-relaxed mt-3">
                He is a software developer, not a licensed financial advisor or tax consultant.
                The guides on this site explain how money management works in a Pakistani context
                and are educational, not personalised financial advice — please read our{' '}
                <Link to="/disclaimer" className="text-white/60 underline hover:text-white transition-colors">Disclaimer</Link>.
              </p>
              <div className="flex flex-wrap gap-2.5 justify-center sm:justify-start mt-4">
                <a
                  href="https://github.com/jutthamid148-svg"
                  target="_blank"
                  rel="noopener noreferrer me"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white/70 border border-white/12 hover:text-white hover:border-white/25 transition-colors"
                >
                  <Github size={13} /> GitHub
                </a>
                <a
                  href="mailto:jutthamid148@gmail.com"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white/70 border border-white/12 hover:text-white hover:border-white/25 transition-colors"
                >
                  <Mail size={13} /> jutthamid148@gmail.com
                </a>
              </div>
            </div>
          </div>

          <p className="text-white/60 leading-relaxed text-base">
            AI Finance Tracker is an independent project. It is not backed by a bank, a lender, or any
            financial institution. There is no sales team and no one is paid commission to recommend a
            product to you.
          </p>
          <p className="text-white/60 leading-relaxed text-base mt-3">
            The project started from a simple observation: most personal finance apps assume card-based
            spending, automatic bank feeds, and a way of life that does not match how money actually moves in
            a Pakistani household. Cash is still everywhere. Committees (BC) are a real savings system.
            Zakat is an annual obligation that needs planning. Family support is a fixed monthly expense,
            not discretionary giving. None of that fits neatly into software designed for another market.
          </p>
          <p className="text-white/60 leading-relaxed text-base mt-3">
            If you find something wrong, confusing, or missing, writing in genuinely helps — most of what
            has been added since launch came from user messages. You can reach us at jutthamid148@gmail.com.
          </p>
        </motion.section>

        {/* How this is funded */}
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="rounded-2xl p-8 border border-white/8 mb-14" style={{ background: 'rgba(15,23,42,0.6)' }}>
          <h2 className="text-2xl font-black text-white mb-4">How We Make Money</h2>
          <p className="text-white/60 leading-relaxed text-base">
            Running the servers, the database and the AI processing costs money every month, so it is fair
            that you know where the funding comes from. There are exactly two sources:
          </p>
          <ul className="mt-4 space-y-2.5">
            {[
              ['Advertising', 'The free plan shows third-party ads served by Google. These use cookies, which is explained in our Privacy Policy along with how to opt out.'],
              ['Pro subscriptions', 'An optional paid plan removes limits and unlocks the full AI feature set. Nobody is required to upgrade to use the core tools.'],
            ].map(([t, d]) => (
              <li key={t} className="flex items-start gap-2.5 text-white/60 text-sm leading-relaxed">
                <span className="text-[#4ADE80] mt-1.5 flex-shrink-0">•</span>
                <span><strong className="text-white font-semibold">{t}</strong> — {d}</span>
              </li>
            ))}
          </ul>
          <p className="text-white/60 leading-relaxed text-base mt-4">
            What we do not do: we never sell your personal information, and the financial records you enter —
            your income, expenses, budgets and savings goals — are never shared with advertisers or used to
            target ads at you.
          </p>
        </motion.section>

        {/* Tech stack */}
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="rounded-2xl p-7 border border-white/8 mb-10"
          style={{ background: 'rgba(15,23,42,0.6)' }}>
          <h2 className="text-xl font-black text-white mb-5">Technology Stack</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: 'React 18', desc: 'Frontend UI library', color: '#61DAFB' },
              { name: 'TypeScript', desc: 'Type-safe JavaScript', color: '#3178C6' },
              { name: 'Django REST', desc: 'Backend API framework', color: '#092E20' },
              { name: 'Python 3.11', desc: 'Backend language', color: '#3776AB' },
              { name: 'Scikit-Learn', desc: 'Machine Learning', color: '#F89939' },
              { name: 'PostgreSQL', desc: 'Production database', color: '#4169E1' },
              { name: 'Vercel', desc: 'Frontend & API hosting', color: '#000000' },
              { name: 'Supabase', desc: 'Managed database', color: '#3ECF8E' },
            ].map((t, i) => (
              <div key={i} className="glass rounded-xl p-3 border border-white/5 text-center">
                <p className="font-bold text-sm text-white">{t.name}</p>
                <p className="text-white/35 text-[10px] mt-0.5">{t.desc}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Contact CTA */}
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}
          className="text-center rounded-2xl p-8 border border-[#4ADE80]/20"
          style={{ background: 'linear-gradient(135deg,rgba(34,197,94,0.08),rgba(74,222,128,0.05))' }}>
          <Mail size={28} className="text-[#4ADE80] mx-auto mb-3" />
          <h2 className="text-xl font-black text-white mb-2">Get in Touch</h2>
          <p className="text-white/50 text-sm mb-5">Have questions, feedback, or want to collaborate? We would love to hear from you.</p>
          <Link to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white mr-3"
            style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}>
            Contact Us
          </Link>
          <Link to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white/70 border border-white/15 hover:text-white transition-colors">
            Try for Free
          </Link>
        </motion.section>
      </main>

      <SiteFooter />
    </div>
  )
}
