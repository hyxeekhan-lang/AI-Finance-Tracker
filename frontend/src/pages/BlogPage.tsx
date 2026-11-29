import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Clock, ArrowRight } from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { FEATURED_POST, OTHER_POSTS } from '../content/blog'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

export default function BlogPage() {
  useSeo('Personal Finance Blog Pakistan — Money Tips & Guides | AI Finance', 'Practical guides on saving money, budgeting and building wealth in Pakistan.', '/blog', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Blog', url: '/blog' },
    ],
  })

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>
      {/* Nav */}
      <SiteHeader />

      <main className="max-w-6xl mx-auto px-5 py-14">
        {/* Header */}
        <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-14">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80] text-sm font-medium mb-5">
            <BookOpen size={14} /> Finance Blog
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4">
            Personal Finance Tips<br />
            <span style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              for Pakistan
            </span>
          </h1>
          <p className="text-white/50 text-lg max-w-2xl mx-auto">
            Practical guides on budgeting, saving, investing, and building wealth — written specifically for Pakistanis.
          </p>
        </motion.header>

        {/* Featured post */}
        <motion.article initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-10">
          {(() => { const featured = FEATURED_POST; const FeaturedIcon = featured.icon; return (
          <Link to={`/blog/${featured.slug}`}>
            <div className="rounded-2xl p-8 border border-[#4ADE80]/20 hover:border-[#4ADE80]/40 transition-all group cursor-pointer relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg, rgba(34,197,94,0.1), rgba(74,222,128,0.06))' }}>
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg,transparent,rgba(34,197,94,0.6),transparent)' }} />
              <div className="flex items-start gap-6">
                <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${featured.color} flex items-center justify-center flex-shrink-0 shadow-lg`}>
                  <FeaturedIcon size={24} className="text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] font-medium">{featured.category}</span>
                    <span className="text-white/30 text-xs flex items-center gap-1"><Clock size={11} />{featured.readTime}</span>
                    <span className="text-white/25 text-xs">{featured.date}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-warning/20 text-warning font-medium ml-auto">Featured</span>
                  </div>
                  <h2 className="text-2xl font-black text-white mb-2 group-hover:text-[#4ADE80] transition-colors">{featured.title}</h2>
                  <p className="text-white/55 leading-relaxed">{featured.excerpt}</p>
                  <div className="flex items-center gap-1.5 mt-4 text-[#4ADE80] text-sm font-semibold group-hover:gap-3 transition-all">
                    Read article <ArrowRight size={15} />
                  </div>
                </div>
              </div>
            </div>
          </Link>
          )})()}
        </motion.article>

        {/* Grid */}
        <section aria-labelledby="all-articles">
        <h2 id="all-articles" className="sr-only">All articles</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {OTHER_POSTS.map((post, i) => (
            <motion.article
              key={post.slug}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.07 }}
            >
              <Link to={`/blog/${post.slug}`}>
                <div className="rounded-2xl p-5 border border-white/8 hover:border-white/20 transition-all group cursor-pointer h-full flex flex-col"
                  style={{ background: 'rgba(15,23,42,0.6)' }}>
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${post.color} flex items-center justify-center mb-4 shadow-lg`}>
                    <post.icon size={18} className="text-white" />
                  </div>
                  <div className="flex items-center gap-2 mb-2.5">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/8 text-white/50 font-medium">{post.category}</span>
                    <span className="text-white/25 text-[10px] flex items-center gap-1"><Clock size={9} />{post.readTime}</span>
                  </div>
                  <h3 className="font-black text-sm text-white mb-2 group-hover:text-[#4ADE80] transition-colors leading-snug flex-1">{post.title}</h3>
                  <p className="text-white/40 text-xs leading-relaxed mb-3 line-clamp-2">{post.excerpt}</p>
                  <div className="flex items-center gap-1 text-[#4ADE80] text-xs font-semibold">
                    Read more <ArrowRight size={11} />
                  </div>
                </div>
              </Link>
            </motion.article>
          ))}
        </div>
        </section>
      </main>

      {/* Footer */}
      <SiteFooter />
    </div>
  )
}
