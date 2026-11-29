import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, MessageSquare, Github, Send, CheckCircle } from 'lucide-react'
import { useState } from 'react'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import { trackEvent } from '../services/analytics'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

export default function ContactPage() {
  useSeo('Contact Us — AI Finance Tracker', 'Questions or feedback? Get in touch with the AI Finance Tracker team.', '/contact', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Contact', url: '/contact' },
    ],
  })

  // ContactPage schema
  const contactSchema = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: 'Contact Us — AI Finance Tracker',
    description: 'Questions or feedback? Get in touch with the AI Finance Tracker team.',
    url: 'https://aifinancepk.site/contact',
    mainEntity: {
      '@type': 'Organization',
      name: 'AI Finance Tracker',
      url: 'https://aifinancepk.site',
      email: 'jutthamid148@gmail.com',
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: '', // Not published; contact is via email
        contactType: 'customer service',
        availableLanguage: ['English', 'Urdu'],
        areaServed: 'PK',
      },
      sameAs: [
        'https://www.facebook.com/AIFinancePK',
        'https://github.com/jutthamid148-svg',
      ],
    },
    hasPart: {
      '@type': 'WebPageElement',
      name: 'Contact Form',
      description: 'Contact form that opens your email client with a pre-filled message to jutthamid148@gmail.com',
      cssSelector: 'form',
    },
  }

  const [sent, setSent] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Opens default mail client with pre-filled message
    const mailto = `mailto:jutthamid148@gmail.com?subject=${encodeURIComponent(form.subject || 'AI Finance Tracker Inquiry')}&body=${encodeURIComponent(`Name: ${form.name}\nEmail: ${form.email}\n\n${form.message}`)}`
    window.location.href = mailto
    setSent(true)
    // Privacy-safe: only flag the submission (the message itself goes via mailto);
    // neither the visitor's name nor email is stored in analytics.
    trackEvent('contact_submission')
  }

  return (
    <div style={{ background: '#060d18', minHeight: '100vh' }}>

      {/* ContactPage Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactSchema) }}
      />

      {/* Nav */}
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-5 py-14">

        {/* Header */}
        <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-14">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80] text-sm font-medium mb-5">
            <MessageSquare size={14} /> Contact Us
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4">Get in Touch</h1>
          <p className="text-white/50 text-lg max-w-xl mx-auto">
            Have a question, feedback, or want to report an issue? We typically respond within 24 hours.
          </p>
        </motion.header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

          {/* Contact form */}
          <motion.section aria-label="Contact form" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
            {sent ? (
              <div className="rounded-2xl p-8 border border-success/30 text-center"
                style={{ background: 'rgba(16,185,129,0.07)' }}>
                <CheckCircle size={40} className="text-success mx-auto mb-4" />
                <h2 className="text-xl font-black text-white mb-2">Message Sent!</h2>
                <p className="text-white/50 text-sm">Your email client opened with the message pre-filled. We will get back to you soon.</p>
                <button onClick={() => setSent(false)}
                  className="mt-5 text-sm text-[#4ADE80] hover:text-white transition-colors">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Your Name</label>
                  <input
                    required
                    className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20"
                    placeholder="Your Name"
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Email Address</label>
                  <input
                    required
                    type="email"
                    className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Subject</label>
                  <input
                    required
                    className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20"
                    placeholder="Question about budgeting feature"
                    value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Message</label>
                  <textarea
                    required
                    rows={5}
                    className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20 resize-none"
                    placeholder="Tell us how we can help..."
                    value={form.message}
                    onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                  style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)', boxShadow: '0 6px 20px rgba(34,197,94,0.4)' }}
                >
                  <Send size={15} /> Send Message
                </button>
              </form>
            )}
          </motion.section>

          {/* Contact info */}
          <motion.section aria-label="Contact details" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}
            className="space-y-5">

            <div className="rounded-2xl p-6 border border-white/8" style={{ background: 'rgba(15,23,42,0.6)' }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#22C55E] to-[#34D399] flex items-center justify-center">
                  <Mail size={16} className="text-white" />
                </div>
                <h2 className="font-bold text-white">Email</h2>
              </div>
              <a href="mailto:jutthamid148@gmail.com"
                className="text-[#4ADE80] text-sm hover:text-white transition-colors">
                jutthamid148@gmail.com
              </a>
              <p className="text-white/35 text-xs mt-1">We reply within 24 hours</p>
            </div>

            <div className="rounded-2xl p-6 border border-white/8" style={{ background: 'rgba(15,23,42,0.6)' }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-success to-emerald-600 flex items-center justify-center">
                  <Github size={16} className="text-white" />
                </div>
                <h2 className="font-bold text-white">GitHub</h2>
              </div>
              <p className="text-white/50 text-sm">Open source contributions and bug reports are welcome on our GitHub repository.</p>
            </div>

            <div className="rounded-2xl p-6 border border-white/8" style={{ background: 'rgba(15,23,42,0.6)' }}>
              <h2 className="font-bold text-white mb-3">Frequently Asked</h2>
              <div className="space-y-3">
                {[
                  { q: 'Is AI Finance Tracker free?', a: 'Yes, core features are completely free forever.' },
                  { q: 'Is my data secure?', a: 'Yes, all data is encrypted and never shared with third parties.' },
                  { q: 'Can I export my data?', a: 'Yes, export reports as PDF or Excel from the Reports page.' },
                ].map((item, i) => (
                  <div key={i} className="border-b border-white/5 pb-3 last:border-0 last:pb-0">
                    <p className="text-white/80 text-xs font-semibold mb-0.5">{item.q}</p>
                    <p className="text-white/40 text-xs">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl p-5 border border-[#4ADE80]/20 text-center"
              style={{ background: 'linear-gradient(135deg,rgba(34,197,94,0.08),rgba(74,222,128,0.05))' }}>
              <p className="text-white/60 text-sm mb-3">Ready to start tracking your finances?</p>
              <Link to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
                style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}>
                Create Free Account
              </Link>
              <p className="text-white/40 text-xs mt-3">Or explore <Link to="/pricing" className="text-[#4ADE80] hover:underline">pricing plans</Link> and <Link to="/blog" className="text-[#4ADE80] hover:underline">finance guides</Link></p>
            </div>
          </motion.section>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
