import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MailCheck, Loader, RefreshCw, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { authAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import useSeo from '../../hooks/useSeo'

export default function VerifyEmailPage() {
  useSeo('Verify Email — AI Finance Tracker', 'Verify your email address and get into your dashboard.', '/verify-email', true)

  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore(s => s.setSession)

  const email: string = location.state?.email || sessionStorage.getItem('pending_verify_email') || ''
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(60)

  useEffect(() => {
    if (email) sessionStorage.setItem('pending_verify_email', email)
    else navigate('/register')
  }, [email, navigate])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const verify = async () => {
    if (otp.trim().length !== 6) {
      toast.error('Enter the 6-digit code')
      return
    }
    setLoading(true)
    try {
      const { data } = await authAPI.verifyEmailOtp(email, otp.trim())
      sessionStorage.removeItem('pending_verify_email')
      setSession(data)
      toast.success('Email verified! Welcome 🎉')
      navigate('/dashboard')
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Incorrect code — please try again', { duration: 4000 })
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    setResending(true)
    try {
      await authAPI.resendVerification(email)
      toast.success('A new code has been sent 📧')
      setCooldown(60)
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Please try again in a moment')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: '#050505' }}>
      {/* Glow blobs */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-[#4ADE80]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-0 right-1/4 w-80 h-80 bg-[#22C55E]/8 rounded-full blur-[100px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative w-full max-w-md glass-card p-8 rounded-2xl border border-white/10"
        style={{ background: 'rgba(10,15,10,0.9)' }}
      >
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#4ADE80]/12 border border-[#4ADE80]/30 flex items-center justify-center mb-5">
          <MailCheck size={26} className="text-[#4ADE80]" />
        </div>

        <h1 className="text-2xl font-black text-center mb-2">Verify Your Email</h1>
        <p className="text-white/45 text-sm text-center mb-1">
          We have sent a 6-digit verification code to:
        </p>
        <p className="text-[#4ADE80] font-bold text-center text-sm mb-6 break-all">{email}</p>

        <input
          value={otp}
          onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onKeyDown={e => e.key === 'Enter' && verify()}
          placeholder="000000"
          inputMode="numeric"
          autoFocus
          className="w-full bg-white/5 border border-white/12 focus:border-[#4ADE80]/60 rounded-xl px-4 py-4 text-center text-3xl font-black tracking-[0.5em] text-white outline-none mb-5 placeholder:text-white/15"
        />

        <button
          onClick={verify}
          disabled={loading || otp.length !== 6}
          className="w-full py-3.5 rounded-xl font-bold text-black flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:translate-y-0 mb-4"
          style={{ background: 'linear-gradient(135deg, #6EE7A0, #4ADE80)', boxShadow: '0 8px 24px rgba(74,222,128,0.3)' }}
        >
          {loading ? <><Loader size={16} className="animate-spin" /> Verifying...</> : 'Verify & Continue'}
        </button>

        <div className="text-center">
          {cooldown > 0 ? (
            <p className="text-white/30 text-xs">You can request a new code in {cooldown}s</p>
          ) : (
            <button onClick={resend} disabled={resending}
              className="text-[#4ADE80] text-sm font-semibold hover:text-[#6EE7A0] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50">
              <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
              Resend code
            </button>
          )}
        </div>

        <div className="mt-6 pt-5 border-t border-white/8 text-center space-y-2">
          <p className="text-white/30 text-xs">
            Didn't get the email? Check your spam or junk folder.
          </p>
          <Link to="/register" className="text-white/40 hover:text-white text-xs inline-flex items-center gap-1 transition-colors">
            <ArrowLeft size={12} /> Wrong email address? Register again
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
