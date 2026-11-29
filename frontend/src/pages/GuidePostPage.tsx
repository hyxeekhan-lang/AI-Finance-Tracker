import { useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Clock, Calendar, AlertTriangle } from 'lucide-react'
import { getGuideBySlug, getAllGuideSlugs } from '../content/guides'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'
import { ArticleMainAd } from '../components/ads'
import NewsletterSignup from '../components/NewsletterSignup'

// Render the simple markdown subset used by guide content.
// Mirrors the BlogPostPage renderer for visual consistency.
function renderMarkdown(text: string): React.ReactNode {
  const lines = text.trim().split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trim()

    if (!line) {
      i++
      continue
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={i} id={slugify(line.replace('## ', ''))} className="text-2xl font-black text-white mt-14 mb-5 pb-2 border-b border-white/8">
          {line.replace('## ', '')}
        </h2>
      )
    } else if (line.startsWith('### ')) {
      elements.push(
        <h3 key={i} id={slugify(line.replace('### ', ''))} className="text-xl font-bold text-white/90 mt-10 mb-4">
          {line.replace('### ', '')}
        </h3>
      )
    } else if (line.startsWith('|') && line.includes('|---') === false && !line.startsWith('|---')) {
      // table row — group consecutive | lines into a table
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|') && !lines[i].trim().startsWith('|---')) {
        rows.push(
          lines[i]
            .trim()
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim())
        )
        i++
      }
      // skip separator line if present
      if (i < lines.length && lines[i].trim().startsWith('|---')) i++

      elements.push(
        <div key={`table-${i}`} className="my-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {rows[0]?.map((cell, j) => (
                  <th key={j} className="text-left font-bold text-white/80 pb-3 pr-4 whitespace-nowrap">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, r) => (
                <tr key={r}>
                  {row.map((cell, j) => (
                    <td key={j} className="text-white/55 pb-2.5 pr-4 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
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
                  {parts.map((p, k) =>
                    k % 2 === 1 ? (
                      <strong key={k} className="text-white font-semibold">
                        {p}
                      </strong>
                    ) : (
                      p
                    )
                  )}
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
                  {parts.map((p, k) =>
                    k % 2 === 1 ? (
                      <strong key={k} className="text-white font-semibold">
                        {p}
                      </strong>
                    ) : (
                      p
                    )
                  )}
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
          {parts.map((p, k) =>
            k % 2 === 1 ? (
              <strong key={k} className="text-white font-semibold">
                {p}
              </strong>
            ) : (
              p
            )
          )}
        </p>
      )
    }
    i++
  }

  return elements
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default function GuidePostPage() {
  const { slug } = useParams<{ slug: string }>()
  const post = getGuideBySlug(slug)

  // Date conversion for schema.org and <time dateTime>.
  const parsedDate = new Date(post?.date ?? '')
  const isoDate = Number.isNaN(parsedDate.getTime())
    ? undefined
    : parsedDate.toISOString().slice(0, 10)

  // Photo fallback for author box.
  const [photoOk, setPhotoOk] = useState(true)

  useSeo(
    post ? `${post.title} — AI Finance Tracker` : 'Guide — AI Finance Tracker',
    post?.description,
    post ? `/guides/${post.slug}` : '/guides',
    false,
    {
      ogType: 'article',
      ogImage: 'https://aifinancepk.site/og-image.png',
      articleAuthor: 'https://aifinancepk.site/about#author',
      articlePublishedTime: isoDate,
      articleModifiedTime: post?.lastUpdated ?? isoDate,
      articleSection: post?.category,
      breadcrumbs: [
        { name: 'Home', url: '/' },
        { name: 'Guides', url: '/guides' },
        { name: post?.title ?? 'Guide', url: post ? `/guides/${post.slug}` : '/guides' },
      ],
    }
  )

  if (!post) return <Navigate to="/guides" replace />

  const allGuides = getAllGuideSlugs()
  const currentIndex = allGuides.indexOf(post.slug)
  const nextGuide = currentIndex < allGuides.length - 1 ? allGuides[currentIndex + 1] : null
  const prevGuide = currentIndex > 0 ? allGuides[currentIndex - 1] : null

  const guideSchema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: post.title,
    description: post.description,
    step: post.toc
      .filter((t) => t.level === 2)
      .map((t) => ({
        '@type': 'HowToStep',
        name: t.text,
        url: `https://aifinancepk.site/guides/${post.slug}#${t.id}`,
      })),
    totalTime: `PT${post.readTime.match(/\d+/)?.[0] || '15'}M`,
  }

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: post.faq.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  }

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-5 py-12">
        {/* Back link */}
        <Link
          to="/guides"
          className="inline-flex items-center gap-2 text-white/40 hover:text-white text-sm transition-colors mb-8"
        >
          <ArrowLeft size={15} /> Back to all Guides
        </Link>

        <article>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(guideSchema) }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
          />

          {/* Guide header */}
          <motion.header initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-3 mb-5">
              <span className="text-xs px-2.5 py-1 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] font-medium">
                {post.category}
              </span>
              <span className="text-white/30 text-xs flex items-center gap-1">
                <Clock size={11} /> {post.readTime}
              </span>
              <time dateTime={isoDate} className="text-white/30 text-xs flex items-center gap-1">
                <Calendar size={11} /> Published {post.date}
              </time>
            </div>

            <h1 className="text-3xl md:text-4xl font-black text-white mb-5 leading-tight">
              {post.title}
            </h1>
            <p className="text-white/55 text-lg leading-relaxed mb-8 pb-8 border-b border-white/8">
              {post.description}
            </p>
          </motion.header>

          {/* Table of Contents (desktop sidebar) */}
          {post.toc.length > 0 && (
            <motion.nav
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="mb-10"
              aria-label="Table of contents"
            >
              <div className="rounded-2xl border border-white/8 p-6" style={{ background: 'rgba(15,23,42,0.5)' }}>
                <h2 className="text-sm font-semibold text-white/35 uppercase mb-4">Contents</h2>
                <ul className="space-y-2 text-sm">
                  {post.toc.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className={`block py-1.5 text-white/50 hover:text-white transition-colors ${
                          item.level === 3 ? 'ml-4' : ''
                        }`}
                      >
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.nav>
          )}

          {/* Ezoic ad — near beginning of main content */}
          {/* Guide body */}
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="prose-finance"
          >
            {renderMarkdown(post.content)}
          </motion.section>

          {/* In-content ad */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="my-12"
          >
            <ArticleMainAd className="mx-auto max-w-3xl" />
          </motion.div>

          {/* Newsletter signup */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22 }}
            className="my-10"
          >
            <NewsletterSignup variant="inline" />
          </motion.div>

          {/* FAQ Section */}
          {post.faq.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="my-14"
            >
              <h2 className="text-2xl font-black text-white mb-6">Frequently Asked Questions</h2>
              <div className="space-y-4">
                {post.faq.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 + i * 0.05 }}
                    className="rounded-xl border border-white/8 p-5"
                    style={{ background: 'rgba(15,23,42,0.5)' }}
                  >
                    <h3 className="font-bold text-white text-sm mb-2">{item.question}</h3>
                    <p className="text-white/55 text-sm leading-relaxed">{item.answer}</p>
                  </motion.div>
                ))}
              </div>
            </motion.section>
          )}

          {/* Author box */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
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
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 font-black text-sm text-white"
                  style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}
                >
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
                  Tracker. He built this platform after finding that global financial tools do not handle PKR,
                  cash-first spending, or committee (BC) savings the way Pakistani households actually use them.
                </p>
              </div>
            </div>
          </motion.div>

          {/* Guide disclaimer */}
          <motion.aside
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-7 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-5 py-5"
          >
            <div className="flex items-center gap-2 mb-2.5">
              <AlertTriangle size={15} className="text-amber-400 flex-shrink-0" />
              <h2 className="font-bold text-white text-sm">Disclaimer</h2>
            </div>
            <p className="text-white/55 text-sm leading-relaxed">
              This guide is provided for educational purposes only and should not be considered financial,
              investment, tax, accounting, or legal advice. The information reflects data available as of
              {post.lastUpdated ? ` ${post.lastUpdated}` : ''} and may change.
            </p>
            <p className="text-white/55 text-sm leading-relaxed mt-2.5">
              Always evaluate your own financial situation and consult a qualified professional before making
              important financial decisions. Results may vary based on individual circumstances.
            </p>
          </motion.aside>
        </article>

        {/* Next / Previous Guide Navigation */}
        {(nextGuide || prevGuide) && (
          <motion.nav
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {prevGuide && (
              <Link to={`/guides/${prevGuide}`}>
                <div className="rounded-xl border border-white/8 p-4 hover:border-[#4ADE80]/30 transition-all group cursor-pointer">
                  <div className="text-xs text-white/35 mb-1">← Previous Guide</div>
                  {(() => {
                    const prev = getGuideBySlug(prevGuide)
                    if (!prev) return null
                    return <div className="font-semibold text-white group-hover:text-[#4ADE80] transition-colors">{prev.title}</div>
                  })()}
                </div>
              </Link>
            )}
            {nextGuide && (
              <Link to={`/guides/${nextGuide}`} className="md:text-right">
                <div className="rounded-xl border border-white/8 p-4 hover:border-[#4ADE80]/30 transition-all group cursor-block">
                  <div className="text-xs text-white/35 mb-1">Next Guide →</div>
                  {(() => {
                    const next = getGuideBySlug(nextGuide)
                    if (!next) return null
                    return <div className="font-semibold text-white group-hover:text-[#4ADE80] transition-colors">{next.title}</div>
                  })()}
                </div>
              </Link>
            )}
          </motion.nav>
        )}

        {/* Ezoic ad — near bottom of long-form content */}
        {/* CTA box */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-14 rounded-2xl p-8 border border-[#4ADE80]/25 text-center"
          style={{
            background: 'linear-gradient(135deg, rgba(34,197,94,0.1), rgba(74,222,128,0.07))',
          }}
        >
          <div className="text-3xl mb-3">📊</div>
          <h3 className="text-xl font-black text-white mb-2">Ready to track your finances?</h3>
          <p className="text-white/50 text-sm mb-5">
            AI Finance Tracker is free — no credit card required. Track expenses, set budgets, and get
            AI-powered insights tailored for Pakistan.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white"
            style={{
              background: 'linear-gradient(135deg, #22C55E, #4ADE80)',
              boxShadow: '0 6px 20px rgba(34,197,94,0.4)',
            }}
          >
            Start Free Today
          </Link>
        </motion.div>
      </main>

      <SiteFooter />
    </div>
  )
}
