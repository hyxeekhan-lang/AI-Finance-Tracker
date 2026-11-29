import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Gift, ArrowRight } from 'lucide-react'

/**
 * Compact referral CTA banner — placed in the dashboard sidebar or profile page.
 * Encourages users to join the referral program.
 */
export default function ReferralBanner() {
  return (
    <Link to="/referral">
      <motion.div
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="relative rounded-2xl p-4 border border-[#4ADE80]/20 overflow-hidden cursor-pointer group"
        style={{
          background: 'linear-gradient(135deg, rgba(34,197,94,0.1), rgba(74,222,128,0.05), rgba(6,13,24,0.6))',
        }}
      >
        {/* Decorative glow */}
        <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full bg-[#4ADE80]/8 blur-2xl pointer-events-none" />

        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#22C55E] to-[#4ADE80] flex items-center justify-center flex-shrink-0 shadow-lg shadow-[#22C55E]/20">
            <Gift size={16} className="text-[#070e1a]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-sm leading-tight">Refer & Earn</p>
            <p className="text-white/40 text-[11px] leading-tight mt-0.5">Earn ₨50 per signup</p>
          </div>
          <ArrowRight size={14} className="text-[#4ADE80]/50 group-hover:text-[#4ADE80] group-hover:translate-x-1 transition-all flex-shrink-0" />
        </div>
      </motion.div>
    </Link>
  )
}
