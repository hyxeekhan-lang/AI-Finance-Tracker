import { Swiper, SwiperSlide } from 'swiper/react'
import { Autoplay, Pagination } from 'swiper/modules'
import { motion } from 'framer-motion'
import 'swiper/css'
import 'swiper/css/pagination'

const testimonials = [
  {
    emoji: '👨‍💼',
    name: 'Ahmed Khan',
    role: 'Software Engineer, Karachi',
    text: 'AI Finance Tracker ne meri salary manage karna easy kar diya. Ab main har mahine save kar sakta hoon!',
    rating: 5,
  },
  {
    emoji: '👩‍🎓',
    name: 'Fatima Ali',
    role: 'Student, Lahore',
    text: 'As a student, I never tracked my expenses. This app changed everything — I can see where my money goes!',
    rating: 5,
  },
  {
    emoji: '💻',
    name: 'Usman Raza',
    role: 'Freelancer, Islamabad',
    text: 'Freelancing income irregular hai, but AI Finance Tracker se budgeting bahut easy ho gayi hai.',
    rating: 5,
  },
  {
    emoji: '👩‍👧‍👦',
    name: 'Ayesha Malik',
    role: 'Housewife, Faisalabad',
    text: 'Ghar ka budget track karna ab bahut aasan hai. Zakat calculator bhi bahut useful hai!',
    rating: 5,
  },
  {
    emoji: '👨‍💻',
    name: 'Bilal Ahmed',
    role: 'Business Owner, Rawalpindi',
    text: 'Simple aur effective. Koi complicated features nahi — bas jo chahiye wo milta hai.',
    rating: 5,
  },
]

const features = [
  { emoji: '📊', title: 'PKR Tracking', desc: 'Track income & expenses in Pakistani Rupees' },
  { emoji: '🤖', title: 'AI Insights', desc: 'Get smart suggestions to save more money' },
  { emoji: '💰', title: 'Savings Goals', desc: 'Set targets and track your progress' },
  { emoji: '📱', title: 'Mobile Friendly', desc: 'Use on any device — phone, tablet, laptop' },
  { emoji: '🔒', title: 'Secure & Encrypted', desc: 'Your data is encrypted and private' },
  { emoji: '🆓', title: 'Free Forever', desc: 'No hidden charges, no premium plans' },
]

export default function FeaturesSlider() {
  return (
    <div className="space-y-16">
      {/* Testimonials Slider */}
      <div>
        <h3 className="text-xl font-bold text-center mb-6 text-white/70">What Users Say</h3>
        <Swiper
          modules={[Autoplay, Pagination]}
          autoplay={{ delay: 4000, disableOnInteraction: false }}
          pagination={{ clickable: true }}
          spaceBetween={20}
          slidesPerView={1}
          breakpoints={{
            640: { slidesPerView: 2 },
            1024: { slidesPerView: 3 },
          }}
          className="pb-12"
        >
          {testimonials.map((t, i) => (
            <SwiperSlide key={i}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="rounded-2xl p-6 h-full"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                {/* Stars */}
                <div className="flex gap-1 mb-3">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <span key={j} className="text-yellow-400">★</span>
                  ))}
                </div>
                <p className="text-white/70 text-sm mb-4 leading-relaxed">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-xl"
                    style={{ background: 'rgba(74,222,128,0.15)' }}>
                    {t.emoji}
                  </div>
                  <div>
                    <div className="font-semibold text-white text-sm">{t.name}</div>
                    <div className="text-white/40 text-xs">{t.role}</div>
                  </div>
                </div>
              </motion.div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* Features Slider */}
      <div>
        <h3 className="text-xl font-bold text-center mb-6 text-white/70">Key Features</h3>
        <Swiper
          modules={[Autoplay, Pagination]}
          autoplay={{ delay: 3000, disableOnInteraction: false }}
          pagination={{ clickable: true }}
          spaceBetween={16}
          slidesPerView={2}
          breakpoints={{
            640: { slidesPerView: 3 },
            1024: { slidesPerView: 6 },
          }}
          className="pb-12"
        >
          {features.map((f, i) => (
            <SwiperSlide key={i}>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                className="text-center rounded-2xl p-5 h-full"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <div className="text-3xl mb-3">{f.emoji}</div>
                <div className="font-semibold text-white text-sm mb-1">{f.title}</div>
                <div className="text-white/40 text-xs">{f.desc}</div>
              </motion.div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </div>
  )
}
