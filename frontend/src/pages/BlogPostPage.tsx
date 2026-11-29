import { useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Clock, Calendar, AlertTriangle } from 'lucide-react'
import { getPostBySlug, getRelatedPosts } from '../content/blog'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'
import { ArticleMainAd } from '../components/ads'
import NewsletterSignup from '../components/NewsletterSignup'
import AffiliateCard from '../components/AffiliateCard'
import { POST_AFFILIATES } from '../components/affiliates'

function renderMarkdown(text: string) {
  const lines = text.trim().split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trim()

    if (!line) { i++; continue }

    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={i} className="text-xl font-black text-white mt-11 mb-4">
          {line.replace('## ', '')}
        </h2>
      )
    } else if (line.startsWith('### ')) {
      elements.push(
        <h3 key={i} className="text-base font-bold text-white/90 mt-8 mb-3">
          {line.replace('### ', '')}
        </h3>
      )
    } else if (line.startsWith('- ')) {
      const items: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('- ')) {
        items.push(lines[i].trim().replace('- ', ''))
        i++
      }
      elements.push(
        <ul key={`ul-${i}`} className="space-y-2.5 my-5 ml-2">
          {items.map((item, j) => {
            const parts = item.split(/\*\*(.*?)\*\*/)
            return (
              <li key={j} className="flex items-start gap-2 text-white/60 text-sm leading-relaxed">
                <span className="text-[#4ADE80] mt-1.5 flex-shrink-0">•</span>
                <span>
                  {parts.map((p, k) => k % 2 === 1 ? <strong key={k} className="text-white font-semibold">{p}</strong> : p)}
                </span>
              </li>
            )
          })}
        </ul>
      )
      continue
    } else if (line.match(/^\d+\./)) {
      const items: string[] = []
      while (i < lines.length && lines[i].trim().match(/^\d+\./)) {
        items.push(lines[i].trim().replace(/^\d+\.\s*/, ''))
        i++
      }
      elements.push(
        <ol key={`ol-${i}`} className="space-y-2.5 my-5 ml-2">
          {items.map((item, j) => {
            const parts = item.split(/\*\*(.*?)\*\*/)
            return (
              <li key={j} className="flex items-start gap-2 text-white/60 text-sm leading-relaxed">
                <span className="text-[#4ADE80] font-bold flex-shrink-0 w-5">{j + 1}.</span>
                <span>
                  {parts.map((p, k) => k % 2 === 1 ? <strong key={k} className="text-white font-semibold">{p}</strong> : p)}
                </span>
              </li>
            )
          })}
        </ol>
      )
      continue
    } else {
      const parts = line.split(/\*\*(.*?)\*\*/)
      elements.push(
        <p key={i} className="text-white/60 text-sm leading-relaxed my-4">
          {parts.map((p, k) => k % 2 === 1 ? <strong key={k} className="text-white font-semibold">{p}</strong> : p)}
        </p>
      )
    }
    i++
  }

  return elements
}

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>()
  const post = getPostBySlug(slug)

  // "June 1, 2026" -> "2026-06-01" for schema.org and <time dateTime>.
  // Must be declared before useSeo call (which uses isoDate) and before
  // conditional return (React hooks rule).
  const parsedDate = new Date(post?.date ?? '')
  const isoDate = Number.isNaN(parsedDate.getTime())
    ? undefined
    : parsedDate.toISOString().slice(0, 10)

  // Must be declared before any conditional return (React hooks rule).
  const [photoOk, setPhotoOk] = useState(true)

  // This hook must run before the conditional return. Without that, every
  // post's canonical URL pointed at the homepage, so Google treated the posts
  // as homepage duplicates and left them out of the index.
  useSeo(
    post ? `${post.title} — AI Finance Tracker` : 'Blog — AI Finance Tracker',
    post?.excerpt,
    post ? `/blog/${post.slug}` : '/blog',
    false, // noindex = false for public blog posts
    {
      ogType: 'article',
      ogImage: 'https://aifinancepk.site/og-image.png',
      articleAuthor: 'https://aifinancepk.site/about#author',
      articlePublishedTime: isoDate,
      articleModifiedTime: isoDate,
      articleSection: post?.category,
      articleTags: post?.category ? [post.category] : [],
      breadcrumbs: [
        { name: 'Home', url: '/' },
        { name: 'Blog', url: '/blog' },
        { name: post?.title ?? 'Post', url: post ? `/blog/${post.slug}` : '/blog' },
      ],
    }
  )

  if (!post) return <Navigate to="/blog" replace />

  const related = getRelatedPosts(slug)

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    articleSection: post.category,
    inLanguage: 'en-PK',
    ...(isoDate ? { datePublished: isoDate, dateModified: isoDate } : {}),
    // Points at the full Person node declared once in index.html (@id
    // .../about#author), so the education, location and profiles there attach
    // to every article instead of being repeated per post.
    author: {
      '@type': 'Person',
      '@id': 'https://aifinancepk.site/about#author',
      name: 'Muhammad Hamid',
      url: 'https://aifinancepk.site/about',
    },
    publisher: {
      '@type': 'Organization',
      name: 'AI Finance Tracker',
      logo: { '@type': 'ImageObject', url: 'https://aifinancepk.site/logo.png' },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://aifinancepk.site/blog/${post.slug}`,
    },
  }

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>
      {/* Nav */}
      <SiteHeader />

      <main className="max-w-3xl mx-auto px-5 py-12">
        {/* Back */}
        <Link to="/blog" className="inline-flex items-center gap-2 text-white/40 hover:text-white text-sm transition-colors mb-8">
          <ArrowLeft size={15} /> Back to Blog
        </Link>

        <article>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
        />
        {/* Article header */}
        <motion.header initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3 mb-5">
            <span className="text-xs px-2.5 py-1 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] font-medium">{post.category}</span>
            <span className="text-white/30 text-xs flex items-center gap-1"><Clock size={11} />{post.readTime}</span>
            <time dateTime={isoDate} className="text-white/30 text-xs flex items-center gap-1"><Calendar size={11} />{post.date}</time>
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-white mb-5 leading-tight">{post.title}</h1>
          <p className="text-white/55 text-lg leading-relaxed mb-8 pb-8 border-b border-white/8">{post.excerpt}</p>
        </motion.header>

        {/* Ezoic ad — near beginning of main content */}
        {/* Article body */}
        <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}
          className="prose-finance">
          {renderMarkdown(post.content)}
        </motion.section>

        {/* Newsletter signup — after article content */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}
          className="my-10"
        >
          <NewsletterSignup variant="blog" />
        </motion.div>

        {/* In-article ad — placed after newsletter, before author box */}
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
          className="my-10"
        >
          <ArticleMainAd className="mx-auto max-w-3xl" />
        </motion.div>

        {/* Author box — closes out every article */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="mt-14 pt-8 border-t border-white/8"
        >
          <h2 className="text-xs font-semibold tracking-wide text-white/35 uppercase mb-4">About the Author</h2>
          <div className="flex items-start gap-4">
            {photoOk ? (
              <img
                src="/author-hamid.jpg"
                alt="Muhammad Hamid"
                onError={() => setPhotoOk(false)}
                className="w-14 h-14 rounded-xl object-cover object-top flex-shrink-0"
                style={{ boxShadow: '0 0 0 2px rgba(74,222,128,0.3)' }}
              />
            ) : (
              <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 font-black text-sm text-white"
                style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}>
                MH
              </div>
            )}
            <div className="min-w-0">
              <p className="font-black text-white text-base">Muhammad Hamid</p>
              <p className="text-[#4ADE80] text-xs font-medium mb-3">
                Founder — <Link to="/about" className="hover:underline">AI Finance Tracker</Link>
              </p>
              <p className="text-white/55 text-sm leading-relaxed">
                Muhammad Hamid is a web developer from Faisalabad, Pakistan, and the founder of AI Finance
                Tracker. He holds a Bachelor's degree (BS) from Riphah International University, Faisalabad,
                and built this platform after finding that global budgeting apps do not handle PKR, cash-first
                spending, or committee (BC) savings the way Pakistani households actually use them.
              </p>
              <p className="text-white/55 text-sm leading-relaxed mt-2.5">
                He writes these guides from hands-on experience building the product, not as a licensed
                financial advisor — read more on the{' '}
                <Link to="/about" className="text-[#4ADE80] hover:underline">About page</Link>.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Article disclaimer — sits directly beneath the author box */}
        <motion.aside
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}
          className="mt-7 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-5 py-5"
        >
          <div className="flex items-center gap-2 mb-2.5">
            <AlertTriangle size={15} className="text-amber-400 flex-shrink-0" />
            <h2 className="font-bold text-white text-sm">Disclaimer</h2>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            This article is provided for educational purposes only and should not be considered financial,
            investment, tax, accounting, or legal advice.
          </p>
          <p className="text-white/55 text-sm leading-relaxed mt-2.5">
            Always evaluate your own financial situation and consult a qualified professional before making
            important financial decisions.
          </p>
        </motion.aside>

        {/* Affiliate recommendations — relevant to this post's topic */}
        {slug && POST_AFFILIATES[slug] && (
          <motion.section
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="mt-8"
          >
            <h2 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4">Recommended for You</h2>
            <div className="space-y-3">
              {POST_AFFILIATES[slug].map((aff) => (
                <AffiliateCard key={aff.name} {...aff} />
              ))}
            </div>
          </motion.section>
        )}
        </article>

        {/* CTA box */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="mt-12 rounded-2xl p-7 border border-[#4ADE80]/25 text-center"
          style={{ background: 'linear-gradient(135deg,rgba(34,197,94,0.1),rgba(74,222,128,0.07))' }}
        >
          <div className="text-3xl mb-3">📊</div>
          <h3 className="text-xl font-black text-white mb-2">Start Tracking Your Finances Today</h3>
          <p className="text-white/50 text-sm mb-5">
            AI Finance Tracker is free. Track expenses, set budgets, and get AI-powered insights to build wealth.
          </p>
          <Link to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white"
            style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)', boxShadow: '0 6px 20px rgba(34,197,94,0.4)' }}>
            Create Free Account
          </Link>
        </motion.div>

        {/* Related articles */}
        {related.length > 0 && (
          <aside className="mt-14" aria-labelledby="more-articles">
            <h2 id="more-articles" className="text-lg font-black text-white mb-5">More Articles</h2>
            <div className="space-y-3">
              {related.map((r, i) => (
                <motion.article key={r.slug} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.07 }}>
                  <Link to={`/blog/${r.slug}`}>
                    <div className="flex items-center gap-4 p-4 rounded-xl border border-white/8 hover:border-white/20 transition-all group"
                      style={{ background: 'rgba(15,23,42,0.5)' }}>
                      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${r.color} flex items-center justify-center flex-shrink-0`}>
                        <r.icon size={15} className="text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-white group-hover:text-[#4ADE80] transition-colors truncate">{r.title}</h3>
                        <p className="text-xs text-white/35">{r.category} · {r.readTime}</p>
                      </div>
                      <ArrowLeft size={14} className="text-white/30 rotate-180 flex-shrink-0" />
                    </div>
                  </Link>
                </motion.article>
              ))}
            </div>
          </aside>
        )}

        {/* Ezoic ad — near bottom of long-form content */}
      </main>

      <SiteFooter />
    </div>
  )
}
