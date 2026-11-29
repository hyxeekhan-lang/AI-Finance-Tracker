import { Link, useLocation } from 'react-router-dom'
import { Github, Facebook, Download, Play } from 'lucide-react'
import { openConsentBanner } from '../../services/consent'
import NewsletterSignup from '../NewsletterSignup'

// Only the two accounts that actually exist. The landing page footer used to
// also link Twitter, Instagram, LinkedIn and github.com/aifinancepk — none of
// those were ever created, and a footer full of dead links is exactly the kind
// of thing an ad reviewer flags. Add an entry here once a profile is really live.
const SOCIALS = [
  { href: 'https://www.facebook.com/AIFinancePK', label: 'Facebook', Icon: Facebook },
  { href: 'https://github.com/jutthamid148-svg', label: 'GitHub', Icon: Github },
]

/**
 * One footer for every public page.
 *
 * Each page used to carry its own hand-written footer, and they had drifted:
 * the Privacy page did not link to Disclaimer, the Terms page did not link to
 * Terms, Blog did not link to Pricing, and only the landing page linked to
 * Contact. Policy pages now reach each other from anywhere on the site, which
 * is what both readers and ad reviewers expect.
 */
export default function SiteFooter() {
  const { pathname } = useLocation()

  // The feature/FAQ anchors only exist on the landing page. From anywhere else
  // they need the leading "/" so the browser loads home first, then jumps.
  const onHome = pathname === '/'
  const anchor = (hash: string) => (onHome ? hash : `/${hash}`)

  const product: Array<[string, string]> = [
    [anchor('#features'), 'Features'],
    [anchor('#how-it-works'), 'How It Works'],
    [anchor('#faq'), 'FAQ'],
  ]

  const company: Array<[string, string]> = [
    ['/about', 'About Us'],
    ['/blog', 'Blog'],
    ['/guides', 'Guides'],
    ['/pricing', 'Pricing'],
    ['/advertise', 'Advertise With Us'],
    ['/contact', 'Contact'],
  ]

  const resources: Array<[string, string]> = [
    ['/dashboard/tools/zakat', 'Zakat Calculator'],
    ['/dashboard/tools/currency', 'Currency Converter'],
    ['/dashboard/tools/wallet-connect', 'SMS Statement Scan'],
    ['/dashboard/scan-receipt', 'AI Receipt Scanner'],
  ]

  const legal: Array<[string, string]> = [
    ['/privacy', 'Privacy Policy'],
    ['/terms', 'Terms of Service'],
    ['/disclaimer', 'Disclaimer'],
    ['/editorial-policy', 'Editorial Policy'],
  ]

  const linkClass = 'block text-xs text-white/45 hover:text-white transition-colors'

  return (
    <footer className="border-t border-white/[0.06] px-5 pt-14 pb-6 mt-24" style={{ background: 'rgba(6,13,24,0.85)' }}>
      <div className="max-w-7xl mx-auto">

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-12 mb-10">

          {/* Brand + Newsletter */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 mb-4 w-fit">
              <div className="w-9 h-9 rounded-xl p-[1.5px] flex-shrink-0"
                style={{ background: 'linear-gradient(135deg,#4ADE80,#16A34A)', boxShadow: '0 3px 12px rgba(74,222,128,0.3)' }}>
                <picture>
                  <source srcSet="/logo.avif" type="image/avif" />
                  <source srcSet="/logo.webp" type="image/webp" />
                  <img src="/logo.png" alt="AI Finance Tracker" width={32} height={32} className="w-full h-full rounded-[6px] object-cover" loading="eager" fetchPriority="high" />
                </picture>
              </div>
              <span className="font-bold text-sm text-white">AI Finance Tracker</span>
            </Link>
            <p className="text-white/35 text-xs leading-relaxed max-w-xs mb-4">
              A free, AI-powered personal finance tracker built for Pakistan. Record income and
              expenses in PKR, plan monthly budgets, and set savings goals.
            </p>
            {/* Newsletter signup */}
            <NewsletterSignup variant="footer" className="mt-3" />
            {/* Socials */}
            <div className="flex flex-wrap gap-2 mt-4">
              {SOCIALS.map(({ href, label, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                  aria-label={`${label} — AI Finance Tracker`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/45 hover:text-white hover:bg-white/5 border border-white/10 transition-all">
                  <Icon size={14} />
                </a>
              ))}
            </div>
          </div>

          {/* Product */}
          <nav aria-label="Product">
            <h2 className="text-[11px] font-bold text-white/50 uppercase tracking-wider mb-4">Product</h2>
            <div className="space-y-2.5">
              {product.map(([href, label]) => (
                <a key={label} href={href} className={linkClass}>{label}</a>
              ))}
            </div>
          </nav>

          {/* Company */}
          <nav aria-label="Company">
            <h2 className="text-[11px] font-bold text-white/50 uppercase tracking-wider mb-4">Company</h2>
            <div className="space-y-2.5">
              {company.map(([to, label]) => (
                <Link key={to} to={to} className={linkClass}>{label}</Link>
              ))}
            </div>
          </nav>

          {/* Resources */}
          <nav aria-label="Resources">
            <h2 className="text-[11px] font-bold text-white/50 uppercase tracking-wider mb-4">Resources</h2>
            <div className="space-y-2.5">
              {resources.map(([to, label]) => (
                <Link key={to} to={to} className={linkClass}>{label}</Link>
              ))}
            </div>
          </nav>

          {/* Legal */}
          <nav aria-label="Legal">
            <h2 className="text-[11px] font-bold text-white/50 uppercase tracking-wider mb-4">Legal</h2>
            <div className="space-y-2.5">
              {legal.map(([to, label]) => (
                <Link key={to} to={to} className={linkClass}>{label}</Link>
              ))}
              <button type="button" onClick={openConsentBanner} className={`${linkClass} text-left`}>
                Cookie Settings
              </button>
            </div>
          </nav>
        </div>

        {/* Honest standing disclosure — a finance site should carry this on every page, not
            only on /disclaimer, which is the one page a reader is least likely to open. */}
        <p className="text-white/45 text-[11px] leading-relaxed border-t border-white/[0.06] pt-6 mb-6">
          AI Finance Tracker is a budgeting and expense-tracking tool. It is not a bank, lender,
          broker or investment adviser, and nothing on this site is personalised financial advice.
          Figures such as tax slabs and zakat nisab change over time — verify them with FBR or a
          qualified professional before acting. Read the full{' '}
          <Link to="/disclaimer" className="text-white/60 underline hover:text-white transition-colors">Disclaimer</Link>.
        </p>

        {/* Get the App — direct APK download (no Play Store needed) */}
        <div className="rounded-2xl px-5 py-4 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{ background: 'linear-gradient(135deg, rgba(74,222,128,0.10), rgba(99,102,241,0.08))', border: '1px solid rgba(74,222,128,0.18)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.3)' }}>
              <Play size={18} className="text-[#4ADE80]" fill="#4ADE80" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Get the Android App</p>
              <p className="text-[11px] text-white/45">Install directly — v1.0, ~4.5 MB, no Play Store needed</p>
            </div>
          </div>
          <a href="/downloads/AI-Finance-Tracker-v1.0.apk" download="AI-Finance-Tracker-v1.0.apk" rel="noopener"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#070e1a] transition-all hover:brightness-110 active:scale-95"
            style={{ background: 'linear-gradient(135deg,#4ADE80,#16A34A)' }}>
            <Download size={16} /> Download APK
          </a>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-white/45 text-xs">
          <p>© {new Date().getFullYear()} AI Finance Tracker. All rights reserved.</p>
          <div className="flex items-center gap-2">
            <span>Built in</span>
            <span className="text-[#4ADE80]">Faisalabad</span>
            <span>, Pakistan by</span>
            <Link to="/about" className="text-white/70 hover:text-white transition-colors font-medium">Muhammad Hamid</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
