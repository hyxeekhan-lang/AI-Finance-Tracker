import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Cookie } from 'lucide-react'
import {
  type ConsentChoice,
  getConsent,
  getConsentDate,
  setConsent,
  onConsentBannerOpen,
} from '../services/consent'

export default function CookieConsent() {
  const [visible, setVisible] = useState(false)
  // Set when the banner is reopened from a footer link, so the copy can
  // acknowledge the existing choice instead of asking as if for the first time.
  const [current, setCurrent] = useState<ConsentChoice | null>(null)

  useEffect(() => {
    if (!getConsent()) {
      const t = setTimeout(() => setVisible(true), 1200)
      return () => clearTimeout(t)
    }
  }, [])

  // Reopened from the "Cookie Settings" link in the footers.
  useEffect(
    () =>
      onConsentBannerOpen(() => {
        setCurrent(getConsent())
        setVisible(true)
      }),
    [],
  )

  const choose = (value: ConsentChoice) => {
    setConsent(value)
    setVisible(false)
    setCurrent(null)
  }

  const consentDate = current ? getConsentDate() : null
  const formattedDate = consentDate
    ? new Date(consentDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : null

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Cookie preferences"
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[90] rounded-2xl border border-[#4ADE80]/20 p-5 shadow-2xl"
          style={{ background: 'rgba(8, 14, 9, 0.97)', backdropFilter: 'blur(16px)' }}
        >
          <div className="flex items-start gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-[#4ADE80]/12 border border-[#4ADE80]/25 flex items-center justify-center flex-shrink-0">
              <Cookie size={17} className="text-[#4ADE80]" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-white mb-1">
                {current ? 'Your cookie preferences' : 'We value your privacy'}
              </p>
              <p className="text-white/45 text-xs leading-relaxed">
                We use cookies to keep you signed in, remember preferences, and show relevant ads
                that keep this app free. Read our{' '}
                <Link to="/privacy" className="text-[#4ADE80] hover:underline">Privacy Policy</Link>.
              </p>
              {current && (
                <p className="text-white/30 text-[11px] leading-relaxed mt-2">
                  You currently allow{' '}
                  <span className="text-white/50 font-semibold">
                    {current === 'all' ? 'all cookies' : 'essential cookies only'}
                  </span>
                  {formattedDate ? `, chosen on ${formattedDate}` : ''}. Choosing again replaces that.
                </p>
              )}
            </div>
          </div>
          <div className="flex gap-2.5">
            <button
              onClick={() => choose('essential')}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-white/60 border border-white/12 hover:bg-white/5 hover:text-white transition-all"
            >
              Essential Only
            </button>
            <button
              onClick={() => choose('all')}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-black transition-all hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #6EE7A0, #4ADE80)', boxShadow: '0 6px 18px rgba(74,222,128,0.3)' }}
            >
              Accept All Cookies
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
