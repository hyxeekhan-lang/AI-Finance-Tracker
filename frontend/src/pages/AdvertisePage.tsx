import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'

const adSlots = [
  {
    name: 'Header Banner',
    size: '728 × 90',
    position: 'Top of every page',
    price: '$15/month',
    pricePKR: 'PKR 4,200/month',
    description: 'Prime visibility — every visitor sees this ad first.',
  },
  {
    name: 'Sidebar Banner',
    size: '300 × 250',
    position: 'Right sidebar on blog pages',
    price: '$10/month',
    pricePKR: 'PKR 2,800/month',
    description: 'High engagement — sits next to your content.',
  },
  {
    name: 'In-Article Ad',
    size: '300 × 250',
    position: 'Between blog paragraphs',
    price: '$8/month',
    pricePKR: 'PKR 2,200/month',
    description: 'Native placement — readers see it while reading.',
  },
  {
    name: 'Sponsored Blog Post',
    size: 'Full Article',
    position: 'Published on our blog',
    price: '$30/post',
    pricePKR: 'PKR 8,400/post',
    description: 'Full article about your product or service.',
  },
]

const stats = [
  { label: 'Monthly Readers', value: '10,000+' },
  { label: 'Page Views', value: '25,000+' },
  { label: 'Top Country', value: 'Pakistan 🇵🇰' },
  { label: 'Niche', value: 'Personal Finance' },
]

const audience = [
  { icon: '👨‍💼', label: 'Young Professionals', detail: 'Ages 22-35, first job, learning to manage money' },
  { icon: '👩‍🎓', label: 'Students', detail: 'University students, part-time workers, freelancers' },
  { icon: '👨‍👩‍👧‍👦', label: 'Families', detail: 'Households managing budgets, saving for goals' },
  { icon: '💻', label: 'Freelancers', detail: 'Online earners looking to manage irregular income' },
]

export default function AdvertisePage() {
  return (
    <div className="min-h-screen" style={{ background: '#060d18' }}>
      {/* Hero */}
      <section className="relative overflow-hidden py-20 px-4">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-20 left-10 w-72 h-72 bg-emerald-500 rounded-full blur-[120px]" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-blue-500 rounded-full blur-[120px]" />
        </div>
        <div className="relative max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-block px-4 py-2 rounded-full text-sm font-semibold mb-6"
              style={{ background: 'rgba(16,185,129,0.15)', color: '#10B981' }}>
              📢 Advertise With Us
            </span>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-6">
              Reach <span style={{ color: '#10B981' }}>10,000+</span> Pakistani Readers
            </h1>
            <p className="text-lg text-gray-400 max-w-2xl mx-auto">
              Advertise on Pakistan's growing personal finance website. Targeted audience,
              affordable rates, and measurable results.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="rounded-xl p-4 text-center"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <div className="text-2xl font-bold" style={{ color: '#10B981' }}>{stat.value}</div>
                <div className="text-sm text-gray-400 mt-1">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Audience */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-white text-center mb-8">Who Reads Our Website?</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {audience.map((a, i) => (
              <motion.div
                key={a.label}
                initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="flex items-start gap-4 rounded-xl p-5"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <span className="text-3xl">{a.icon}</span>
                <div>
                  <div className="font-semibold text-white">{a.label}</div>
                  <div className="text-sm text-gray-400 mt-1">{a.detail}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Ad Slots */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-white text-center mb-8">Ad Slots & Pricing</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {adSlots.map((slot, i) => (
              <motion.div
                key={slot.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.15, duration: 0.5 }}
                className="rounded-xl p-6"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-bold text-white">{slot.name}</h3>
                  <span className="text-sm px-3 py-1 rounded-full font-semibold"
                    style={{ background: 'rgba(16,185,129,0.15)', color: '#10B981' }}>
                    {slot.price}
                  </span>
                </div>
                <div className="text-sm text-gray-400 mb-1">Size: {slot.size}</div>
                <div className="text-sm text-gray-400 mb-1">Position: {slot.position}</div>
                <div className="text-sm text-gray-400 mt-3">{slot.description}</div>
                <div className="mt-3 font-semibold" style={{ color: '#10B981' }}>{slot.pricePKR}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Advertise */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-white text-center mb-8">Why Advertise With Us?</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: '🎯', title: 'Targeted Audience', desc: '100% Pakistan-based readers interested in finance and saving.' },
              { icon: '💰', title: 'Affordable Rates', desc: 'Starting from PKR 2,200/month — best ROI for small businesses.' },
              { icon: '📊', title: 'Monthly Reports', desc: 'Get impression and click reports every month.' },
              { icon: '🔒', title: 'Safe & Brand-Friendly', desc: 'Your ad appears next to quality, original content.' },
              { icon: '⚡', title: 'Quick Setup', desc: 'Your ad goes live within 24 hours of payment.' },
              { icon: '🤝', title: 'Direct Communication', desc: 'No middleman — deal directly with the website owner.' },
            ].map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="text-center rounded-xl p-6"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <div className="text-3xl mb-3">{item.icon}</div>
                <h3 className="font-bold text-white mb-2">{item.title}</h3>
                <p className="text-sm text-gray-400">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl p-10"
            style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(6,13,24,1))', border: '1px solid rgba(16,185,129,0.2)' }}
          >
            <h2 className="text-2xl font-bold text-white mb-4">Ready to Advertise?</h2>
            <p className="text-gray-400 mb-6">
              Contact us directly — no middleman, no hassle.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href="mailto:jutthamid148@gmail.com?subject=Advertising%20Inquiry%20-%20AI%20Finance%20Pakistan"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white transition-all"
                style={{ background: '#10B981' }}
              >
                📧 Email Us
              </a>
              <a
                href="https://wa.me/923174895199?text=Hi!%20I%20want%20to%20advertise%20on%20your%20website."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white transition-all"
                style={{ background: '#25D366' }}
              >
                💬 WhatsApp Us
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 text-center text-gray-500 text-sm" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <Link to="/" className="hover:text-white transition-colors">← Back to AI Finance Tracker</Link>
      </footer>
    </div>
  )
}
