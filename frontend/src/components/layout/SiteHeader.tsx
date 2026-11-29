import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Menu, X } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

/**
 * One header for every public page.
 *
 * Each page used to hand-write its own header and the menus had drifted —
 * the landing page was missing Contact, Blog was missing Pricing and Contact,
 * About and Contact were missing Pricing, and Pricing carried no site links at
 * all. Sharing a single component (like SiteFooter) keeps the menu identical
 * site-wide, so a reader can reach any section from anywhere.
 *
 * On the landing page the primary items are in-page section anchors; from any
 * other page they get a leading "/" so the browser loads home first, then jumps
 * to the section — the same convention SiteFooter uses.
 */
const NAV: Array<{ to: string; label: string }> = [
  { to: '/', label: 'Home' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/blog', label: 'Blog' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

const SECTIONS: Array<[string, string]> = [
  ['#features', 'Features'],
  ['#how-it-works', 'Solutions'],
  ['#preview', 'Preview'],
  ['#faq', 'FAQ'],
]

export default function SiteHeader() {
  const { user } = useAuthStore()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const onHome = pathname === '/'
  const anchor = (hash: string) => (onHome ? hash : `/${hash}`)

  const active = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to))

  return (
    <header
      className="sticky top-0 z-50 border-b border-white/[0.06] px-5 py-4"
      style={{ background: 'rgba(6,13,24,0.95)', backdropFilter: 'blur(24px)' }}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div
            className="w-9 h-9 rounded-xl p-[1.5px] flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#4ADE80,#16A34A)', boxShadow: '0 3px 12px rgba(74,222,128,0.3)' }}
          >
            <img src="/logo.png" alt="AI Finance Tracker" width={36} height={36} className="w-full h-full rounded-[10px] object-cover" />
          </div>
          <div className="hidden sm:block">
            <div className="font-bold text-sm leading-none text-white">AI <span style={{ color: '#4ADE80' }}>Finance</span></div>
            <div className="text-[9px] text-white/30 mt-0.5">Smart Personal Finance</div>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm">
          {SECTIONS.map(([hash, label]) => (
            <a key={hash} href={anchor(hash)} className="text-white/45 hover:text-white transition-colors">{label}</a>
          ))}
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={`transition-colors ${active(item.to) ? 'text-[#4ADE80] font-medium' : 'text-white/45 hover:text-white'}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Auth */}
        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <Link
              to="/dashboard"
              className="flex items-center gap-1.5 text-sm font-bold text-black px-5 py-2.5 rounded-xl transition-all"
              style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 4px 16px rgba(74,222,128,0.35)' }}
            >
              Dashboard <ArrowRight size={14} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="text-sm text-white/50 hover:text-white transition-colors px-4 py-2">
                Sign In
              </Link>
              <Link
                to="/register"
                className="flex items-center gap-1.5 text-sm font-bold text-black px-5 py-2.5 rounded-xl transition-all"
                style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)', boxShadow: '0 4px 16px rgba(74,222,128,0.35)' }}
              >
                Get Started Free <ArrowRight size={14} />
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button onClick={() => setOpen(o => !o)} className="md:hidden text-white/60 hover:text-white p-1" aria-label="Toggle menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-white/5 px-5 py-4 flex flex-col gap-4 overflow-hidden"
            style={{ background: 'rgba(6,13,24,0.98)' }}
          >
            {SECTIONS.map(([hash, label]) => (
              <a key={hash} href={anchor(hash)} className="text-white/55 hover:text-white transition-colors text-sm" onClick={() => setOpen(false)}>
                {label}
              </a>
            ))}
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} className="text-white/55 hover:text-white transition-colors text-sm" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
              {user ? (
                <Link
                  to="/dashboard"
                  onClick={() => setOpen(false)}
                  className="text-sm font-bold text-black text-center py-2.5 rounded-xl"
                  style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)' }}
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setOpen(false)} className="text-center text-sm py-2.5 text-white/50 hover:text-white transition-colors">
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setOpen(false)}
                    className="text-sm font-bold text-black text-center py-2.5 rounded-xl"
                    style={{ background: 'linear-gradient(135deg,#5EE05E,#4ADE80)' }}
                  >
                    Get Started Free
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
