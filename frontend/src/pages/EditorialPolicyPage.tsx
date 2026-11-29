import { motion } from 'framer-motion'
import useSeo from '../hooks/useSeo'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

export default function EditorialPolicyPage() {
  useSeo(
    'Editorial Policy — AI Finance Tracker',
    'Our editorial policy for financial content: how we research, write, fact-check, and update guides for Pakistanis. Independent, transparent, and ad-free advice.',
    '/editorial-policy',
    false
  )

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-5 py-16">
        <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4">Editorial Policy</h1>
          <p className="text-white/50 text-lg">
            Last updated: August 19, 2025
          </p>
        </motion.header>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="prose-finance mt-10"
        >
          <div className="space-y-8 text-white/65 text-sm leading-relaxed">
            <p>
              The content on AI Finance Tracker — including guides, blog posts, calculators, and tools — is
              written to help people in Pakistan make better informed financial decisions. This page explains
              how we operate so you know what to expect from us.
            </p>

            <h2 className="text-xl font-bold text-white pt-4">Independence</h2>
            <p>
              We are not a bank, lender, broker, or investment adviser. Nothing on this site is personalised
              financial advice. Every article is general educational content. You should consider your own
              circumstances and, where appropriate, speak with a qualified professional before acting.
            </p>

            <h2 className="text-xl font-bold text-white pt-4">How we write</h2>
            <ul className="space-y-2 ml-5">
              <li>
                <strong>One author, no AI ghostwriting.</strong> Every guide is written by Muhammad Hamid, the
                founder of AI Finance Tracker, or a small team of named contributors. AI assistance is never
                used to generate the final content or figures without explicit human review and sign-off.
              </li>
              <li>
                <strong>Pakistan focus.</strong> We prioritise content that is actually relevant to people living
                and working in Pakistan: PKR amounts, local tax rules, Pakistani banking products, and
                shariah-compliant options where interest-free finance is required.
              </li>
              <li>
                <strong>Practical over theoretical.</strong> We test procedures ourselves wherever possible —
                opening bank accounts, filing tax returns, comparing fund fact sheets — so the steps we describe
                actually work in the Pakistani context.
              </li>
            </ul>

            <h2 className="text-xl font-bold text-white pt-4">Fact-checking &amp; sources</h2>
            <p>
              We cite data to its primary source wherever possible: State Bank of Pakistan (SBP), Federal Board
              of Revenue (FBR), Pakistan Stock Exchange (PSX), SECP, mutual fund fact sheets, and official
              government documents. Numbers that change frequently — tax slabs, profit rates, nisab thresholds —
              carry a "Last updated" date at the bottom of each page and are reviewed at least every quarter.
            </p>
            <p>
              Currency conversions, when shown, use the State Bank of Pakistan's reference rate for the stated
              date. Past performance is shown for context only and is <u>not</u> a guarantee of future results.
            </p>

            <h2 className="text-xl font-bold text-white pt-4">Corrections</h2>
            <p>
              If you spot an error, outdated figure, or broken link, please{' '}
              <a
                href="https://wa.me/923174895199"
                className="text-[#4ADE80] hover:underline"
              >get in touch</a
              >. We publish corrections at the top of the affected page with a visible changelog note, and we
              credit the reader who reported it (with your permission).
            </p>

            <h2 className="text-xl font-bold text-white pt-4">Advertising &amp; monetization</h2>
            <p>
              We run display advertising through Google AdSense. AdSense ads are clearly labelled and are
              placed away from editorial content so they do not influence what we write. We do <strong>not</strong>{' '}
              accept paid sponsorships, native advertising, guest posts from companies, or affiliate links that
              pay commissions. The recommendations in our guides reflect what we believe is genuinely useful,
              not what pays us.
            </p>

            <h2 className="text-xl font-bold text-white pt-4">Conflicts of interest</h2>
            <p>
              The founder holds personal investments in shariah-compliant mutual funds and gold. These holdings
              are not disclosed in individual articles because they are too small to move markets and because
              the same funds are recommended to every reader regardless of the author's personal choices. We
              commit to never writing about a specific stock, fund, or product in which we have an ownership
              stake beyond index-tracking exposure.
            </p>

            <h2 className="text-xl font-bold text-white pt-4">Community &amp; comments</h2>
            <p>
              We do not run open comment sections. Comments on social media posts are moderated for spam and
              abusive language before they are shown. Our contact email is published above so readers can ask
              questions or suggest topics directly.
            </p>

            <h2 className="text-xl font-bold text-white pt-4">Contact</h2>
            <p>
              Editorial questions:{' '}
              <a
                href="mailto:jutthamid148@gmail.com"
                className="text-[#4ADE80] hover:underline"
              >
                jutthamid148@gmail.com
              </a>
            </p>
            <p>
              Postal: AI Finance Tracker, Faisalabad, Pakistan
            </p>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-16 pt-8 border-t border-white/[0.06]">
          <p className="text-white/35 text-xs">
            AI Finance Tracker is a free personal finance tool and content site for people in Pakistan. All
            content is for educational purposes only and is not personal financial advice. See our{' '}
            <a href="/disclaimer" className="text-white/50 hover:text-white underline">Disclaimer</a>
            {' '}and{' '}
            <a href="/privacy" className="text-white/50 hover:text-white underline">Privacy Policy</a>.
          </p>
        </motion.div>
      </main>
      <SiteFooter />
    </div>
  )
}
