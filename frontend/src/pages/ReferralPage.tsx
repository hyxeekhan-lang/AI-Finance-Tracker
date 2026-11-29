import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Copy, Share2, Gift, Users, TrendingUp, CheckCircle,
  Clock, AlertCircle, ExternalLink, Wallet, ArrowRight,
  Percent, Star, Sparkles, Shield,
} from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { useAuthStore } from '../store/authStore'
import { authAPI } from '../services/api'

interface ReferralStats {
  code: string
  referral_link: string
  total_referrals: number
  successful_referrals: number
  pending_referrals: number
  total_earned: string
}

interface ReferralHistory {
  id: string
  referee_email: string
  status: string
  reward_amount: string | null
  created_at: string
  rewarded_at: string | null
}

const STATUS_MAP: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  pending:   { label: 'Pending',     color: '#F59E0B', bg: 'rgba(245,158,11,0.12)',  icon: Clock },
  rewarded:  { label: 'Rewarded',    color: '#10B981', bg: 'rgba(16,185,129,0.12)',  icon: CheckCircle },
  fraud:     { label: 'Invalid',     color: '#EF4444', bg: 'rgba(239,68,68,0.12)',   icon: AlertCircle },
}

export default function ReferralPage() {
  useSeo('Referral Program — Earn ₨50 Per Referral', 'Invite friends and earn ₨50 for each successful referral.', '/referral')

  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuthStore()

  const [stats, setStats] = useState<ReferralStats | null>(null)
  const [history, setHistory] = useState<ReferralHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    loadReferralData()
  }, [isAuthenticated])

  const loadReferralData = async () => {
    try {
      setLoading(true)
      const { data } = await authAPI.referralStats()
      setStats(data.stats)
      setHistory(data.history)
    } catch (err) {
      console.error('Failed to load referral data:', err)
      toast.error('Failed to load referral data')
    } finally {
      setLoading(false)
    }
  }

  const handleCopyLink = () => {
    if (!stats?.referral_link) return
    navigator.clipboard.writeText(stats.referral_link)
    setCopied(true)
    toast.success('Referral link copied!', { icon: '📋' })
    setTimeout(() => setCopied(false), 2000)
  }

  const handleShare = async () => {
    if (!stats?.referral_link) return
    try {
      await navigator.share({
        title: 'AI Finance Tracker — Pakistan\'s #1 Finance App',
        text: `Join AI Finance Tracker using my referral link and start tracking your finances with AI! 🚀\n\nI earn ₨50 when you sign up and complete your first payment.`,
        url: stats.referral_link,
      })
    } catch {
      // User cancelled or share not supported
      navigator.clipboard.writeText(stats.referral_link)
      toast.success('Link copied to clipboard!')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#10B981]/20 border-t-[#10B981] rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/40 text-sm">Loading referral data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* ── Hero Banner ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl p-8"
        style={{
          background: 'linear-gradient(135deg, #0d1f15 0%, #0a1628 50%, #1a0d2e 100%)',
          border: '1px solid rgba(16,185,129,0.2)',
        }}
      >
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-[#10B981]/15 rounded-full blur-[60px]" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-[#8B5CF6]/10 rounded-full blur-[50px]" />

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 flex items-center justify-center">
              <Gift size={20} className="text-[#10B981]" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white">Referral Program</h1>
              <p className="text-white/40 text-xs">Invite friends — earn together</p>
            </div>
          </div>

          <p className="text-white/50 text-sm mb-6 max-w-lg">
            Share your unique referral link. When a friend signs up and verifies their email,
            you both earn rewards! Track everything in real-time.
          </p>

          {/* Referral Link */}
          {stats?.referral_link && (
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
                <ExternalLink size={16} className="text-[#10B981] flex-shrink-0" />
                <span className="text-white/70 text-sm font-mono truncate flex-1">
                  {stats.referral_link}
                </span>
              </div>
              <button
                onClick={handleCopyLink}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm transition-all"
                style={{
                  background: copied ? 'rgba(16,185,129,0.2)' : '#10B981',
                  color: copied ? '#10B981' : '#000',
                  border: copied ? '1px solid rgba(16,185,129,0.3)' : 'none',
                }}
              >
                {copied ? <CheckCircle size={16} /> : <Copy size={16} />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                onClick={handleShare}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-white/10 border border-white/10 text-white hover:bg-white/15 transition-all"
              >
                <Share2 size={16} />
                Share
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {/* ── Stats Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Referrals', value: stats?.total_referrals || 0, icon: Users, color: '#3B82F6' },
          { label: 'Successful', value: stats?.successful_referrals || 0, icon: CheckCircle, color: '#10B981' },
          { label: 'Pending', value: stats?.pending_referrals || 0, icon: Clock, color: '#F59E0B' },
          { label: 'Total Earned', value: `₨${Number(stats?.total_earned || 0).toLocaleString()}`, icon: TrendingUp, color: '#8B5CF6' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.05 }}
            className="glass rounded-xl p-4 border border-white/5"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: `${s.color}18` }}>
                <s.icon size={15} style={{ color: s.color }} />
              </div>
              <span className="text-white/35 text-xs">{s.label}</span>
            </div>
            <p className="text-xl font-black text-white">{s.value}</p>
          </motion.div>
        ))}
      </div>

      {/* ── How It Works ── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="glass rounded-2xl p-6 border border-white/5"
      >
        <h2 className="text-lg font-bold text-white mb-4">How It Works</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { step: 1, title: 'Share Your Link', desc: 'Copy and share your unique referral link with friends and family.', icon: Share2, color: '#3B82F6' },
            { step: 2, title: 'Friend Signs Up', desc: 'Your friend creates an account and verifies their email using your link.', icon: Users, color: '#8B5CF6' },
            { step: 3, title: 'You Earn ₨50', desc: 'When they make their first payment, you receive ₨50 reward.', icon: Gift, color: '#10B981' },
          ].map((item, i) => (
            <div key={item.step} className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-3"
                style={{ background: `${item.color}18`, border: `1px solid ${item.color}30` }}>
                <item.icon size={20} style={{ color: item.color }} />
              </div>
              <span className="text-xs text-white/30 mb-1">Step {item.step}</span>
              <h3 className="text-sm font-bold text-white mb-1">{item.title}</h3>
              <p className="text-white/40 text-xs leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* ── Referral History ── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="glass rounded-2xl border border-white/5 overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Referral History</h2>
          <span className="text-white/30 text-xs">{history.length} referral{history.length !== 1 ? 's' : ''}</span>
        </div>

        {history.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Users size={28} className="text-white/20" />
            </div>
            <p className="text-white/40 text-sm mb-2">No referrals yet</p>
            <p className="text-white/25 text-xs">Share your link to start earning!</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {history.map((ref, i) => {
              const st = STATUS_MAP[ref.status] || STATUS_MAP.pending
              return (
                <motion.div
                  key={ref.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className="px-6 py-4 flex items-center gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: st.bg }}>
                    <st.icon size={16} style={{ color: st.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{ref.referee_email}</p>
                    <p className="text-white/30 text-xs">
                      {new Date(ref.created_at).toLocaleDateString('en-PK', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                      style={{ background: st.bg, color: st.color }}>
                      {st.label}
                    </span>
                    {ref.reward_amount && (
                      <p className="text-[#10B981] text-xs font-bold mt-1">₨{Number(ref.reward_amount).toLocaleString()}</p>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </motion.div>

      {/* ── Terms ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="glass rounded-2xl p-6 border border-white/5"
      >
        <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Shield size={14} className="text-[#10B981]" />
          Program Terms
        </h2>
        <ul className="space-y-2 text-white/35 text-xs leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Reward of ₨50 is credited when a referred user signs up, verifies email, and completes their first payment.
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Self-referrals and fraudulent sign-ups are automatically detected and blocked.
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            Each referral code can only be used once per new account.
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#10B981] mt-1">•</span>
            AI Finance reserves the right to modify or terminate the referral program at any time.
          </li>
        </ul>
      </motion.div>

    </div>
  )
}
