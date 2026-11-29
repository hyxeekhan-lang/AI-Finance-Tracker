import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Clock, ArrowRight } from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { GUIDES } from '../content/guides'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'
import { ArticleMainAd } from '../components/ads'
import type { GuidePost } from '../content/guides/types'

export default function GuidesPage() {
  useSeo(
    'Financial Guides Pakistan — Tax, Investing, Property, Retirement | AI Finance',
    'Comprehensive financial guides written for Pakistanis: income tax filing, emergency fund building, halal investing, property buying, freelancer finance, and retirement planning.',
    '/guides',
    false,
    {
      ogType: 'website',
      ogImage: 'https://aifinancepk.site/og-image.png',
      breadcrumbs: [
        { name: 'Home', url: '/' },
        { name: 'Guides', url: '/guides' },
      ],
    }
  )

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>
      <SiteHeader />

      <main className="max-w-6xl mx-auto px-5 py-14">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-14"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80] text-sm font-medium mb-5">
            <BookOpen size={14} /> Finance Guides
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4">
            Master Your Money
            <br />
            <span
              style={{
                background: 'linear-gradient(135deg, #22C55E, #4ADE80)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              with Pakistan-Specific Guides
            </span>
          </h1>
          <p className="text-white/50 text-lg max-w-2xl mx-auto">
            In-depth, actionable guides written for the realities of the Pakistani market — from income tax
            slabs to halal investing, emergency funds to property buying, retirement planning, and freelancer
            finance. All free. All practical. All updated for 2026.
          </p>
        </motion.header>

        {/* Featured Guide (first in registry) */}
        {GUIDES.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-12"
          >
            {(() => {
              const featured = GUIDES[0]
              const FeaturedIcon = featured.icon
              return (
                <Link to={`/guides/${featured.slug}`}>
                  <div className="rounded-2xl p-8 border border-[#4ADE80]/20 hover:border-[#4ADE80]/40 transition-all group cursor-pointer relative overflow-hidden">
                    <div
                      className="absolute top-0 left-0 right-0 h-px"
                      style={{
                        background: 'linear-gradient(90deg, transparent, rgba(34, 197, 94, 0.6), transparent)',
                      }}
                    />
                    <div className="absolute inset-0 opacity-[0.03]" style={{ background: `linear-gradient(135deg, ${featured.color})` }} />
                    <div className="flex items-start gap-6">
                      <div
                        className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${featured.color} flex items-center justify-center flex-shrink-0 shadow-lg`}
                      >
                        <FeaturedIcon size={24} className="text-white" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-xs px-2.5 py-1 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] font-medium">
                            {featured.category}
                          </span>
                          <span className="text-white/30 text-xs flex items-center gap-1">
                            <Clock size={11} /> {featured.readTime}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded bg-warning/20 text-warning font-medium ml-auto">
                            Featured
                          </span>
                        </div>
                        <h2 className="text-2xl font-black text-white mb-2 group-hover:text-[#4ADE80] transition-colors">
                          {featured.title}
                        </h2>
                        <p className="text-white/55 leading-relaxed">{featured.description}</p>
                        <div className="flex items-center gap-1.5 mt-4 text-[#4ADE80] text-sm font-semibold group-hover:gap-3 transition-all">
                          Read guide <ArrowRight size={15} />
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              )
            })()}
          </motion.div>
        )}

        {/* Guide Grid */}
        <section aria-labelledby="all-guides">
          <h2 id="all-guides" className="sr-only">
            All guides
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {GUIDES.slice(1).map((guide, i) => (
              <motion.article
                key={guide.slug}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.07 }}
              >
                <Link to={`/guides/${guide.slug}`}>
                  <div className="rounded-2xl p-6 border border-white/8 hover:border-white/20 transition-all group h-full flex flex-col cursor-pointer">
                    <div
                      className={`w-12 h-12 rounded-xl bg-gradient-to-br ${guide.color} flex items-center justify-center mb-4 shadow-lg flex-shrink-0`}
                    >
                      <guide.icon size={20} className="text-white" />
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/8 text-white/50 font-medium">
                        {guide.category}
                      </span>
                      <span className="text-white/25 text-[10px] flex items-center gap-1">
                        <Clock size={9} /> {guide.readTime}
                      </span>
                    </div>
                    <h3 className="font-black text-sm text-white mb-2 group-hover:text-[#4ADE80] transition-colors leading-snug flex-1">
                      {guide.title}
                    </h3>
                    <p className="text-white/40 text-xs leading-relaxed line-clamp-2 mb-3 flex-1">
                      {guide.description}
                    </p>
                    <div className="flex items-center gap-1 text-[#4ADE80] text-xs font-semibold">
                      Read guide <ArrowRight size={11} />
                    </div>
                  </div>
                </Link>
              </motion.article>
            ))}
          </div>
        </section>

        {/* Ezoic ad — between guide grid and CTA */}
        <section className="py-16 px-5">
          <div className="max-w-3xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="text-center"
            >
            </motion.div>
          </div>
        </section>

        {/* Newsletter / CTA before ads */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-14 rounded-2xl p-8 border border-[#4ADE80]/25 text-center"
          style={{
            background: 'linear-gradient(135deg, rgba(34,197,94,0.1), rgba(74,222,128,0.07))',
          }}
        >
          <div className="text-3xl mb-3">📊</div>
          <h3 className="text-xl font-black text-white mb-2">Start Tracking Your Finances Today</h3>
          <p className="text-white/50 text-sm mb-5">
            AI Finance Tracker is free. Track expenses, set budgets, and get AI-powered insights to build wealth
            — all in PKR.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white"
            style={{
              background: 'linear-gradient(135deg, #22C55E, #4ADE80)',
              boxShadow: '0 6px 20px rgba(34,197,94,0.4)',
            }}
          >
            Create Free Account
          </Link>
        </motion.div>

        {/* In-content ad */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="my-10">
          <ArticleMainAd className="mx-auto max-w-3xl" />
        </motion.div>
      </main>

      <SiteFooter />
    </div>
  )
}
