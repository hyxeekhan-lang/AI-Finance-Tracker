import { useState, type FormEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, Check, Loader2, Send } from 'lucide-react'

export default function ContactForm() {
  const [sent, setSent] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.name || !form.email || !form.message) {
      setError('Please fill in all fields.')
      return
    }
    setLoading(true)
    setError('')
    try {
      // Opens default mail client with pre-filled message
      const mailto = `mailto:jutthamid148@gmail.com?subject=${encodeURIComponent(form.subject || 'AI Finance Tracker Inquiry')}&body=${encodeURIComponent(`Name: ${form.name}\nEmail: ${form.email}\n\n${form.message}`)}`
      window.location.href = mailto
      setSent(true)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-2xl border border-white/8 p-6 sm:p-8" style={{ background: 'rgba(15,23,42,0.5)' }}>
      <AnimatePresence mode="wait">
        {sent ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-6"
          >
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#22C55E] to-[#4ADE80] flex items-center justify-center mx-auto mb-4">
              <Check size={28} className="text-[#070e1a]" strokeWidth={3} />
            </div>
            <h3 className="text-xl font-black text-white mb-2">Message Sent!</h3>
            <p className="text-white/50 text-sm">Your email client opened with the message pre-filled. We will get back to you soon.</p>
            <button onClick={() => setSent(false)} className="mt-5 text-sm text-[#4ADE80] hover:text-white transition-colors">
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            {error && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-xs flex items-center gap-1">
                ⚠️ {error}
              </motion.p>
            )}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Your Name</label>
              <input
                required
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20"
                placeholder="Your Name"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Email Address</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Subject</label>
              <input
                required
                value={form.subject}
                onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20"
                placeholder="Question about budgeting feature"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-1.5">Message</label>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                className="w-full glass rounded-xl px-4 py-3 text-sm border border-white/10 focus:border-[#4ADE80]/50 outline-none bg-transparent placeholder:text-white/20 resize-none"
                placeholder="Tell us how we can help..."
              />
            </div>
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)', boxShadow: '0 6px 20px rgba(34,197,94,0.4)' }}
            >
              {loading ? <><Loader2 size={15} className="animate-spin" /> Sending...</> : <><Send size={15} /> Send Message</>}
            </motion.button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
