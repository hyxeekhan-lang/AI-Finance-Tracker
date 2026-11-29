import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { TrendingUp, Mail, ArrowLeft, KeyRound, ShieldCheck, Eye, EyeOff, RefreshCw } from 'lucide-react'
import { authAPI } from '../../services/api'
import useSeo from '../../hooks/useSeo'

type Step = 'email' | 'otp' | 'password'

export default function ForgotPasswordPage() {
  useSeo('Forgot Password — AI Finance Tracker', 'Reset your password for AI Finance Tracker.', '/forgot-password', true)
  const navigate = useNavigate()
  const [step, setStep]               = useState<Step>('email')
  const [email, setEmail]             = useState('')
  const [otp, setOtp]                 = useState(['', '', '', '', '', ''])
  const [newPass, setNewPass]         = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showPass, setShowPass]       = useState(false)
  const [loading, setLoading]         = useState(false)
  const [resending, setResending]     = useState(false)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  // Step 1
  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return toast.error('Please enter your email')
    setLoading(true)
    try {
      await authAPI.forgotPassword(email.trim().toLowerCase())
      toast.success('Code sent! Check your email.')
      setStep('otp')
    } catch {
      toast.error('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setResending(true)
    try {
      await authAPI.forgotPassword(email.trim().toLowerCase())
      toast.success('New code sent!')
      setOtp(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } catch {
      toast.error('Please try again.')
    } finally {
      setResending(false)
    }
  }

  // Step 2
  const handleOtpChange = (i: number, val: string) => {
    if (!/^\d*$/.test(val)) return
    const next = [...otp]
    next[i] = val.slice(-1)
    setOtp(next)
    if (val && i < 5) inputRefs.current[i + 1]?.focus()
  }

  const handleOtpKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) inputRefs.current[i - 1]?.focus()
  }

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted.length === 6) {
      setOtp(pasted.split(''))
      inputRefs.current[5]?.focus()
    }
  }

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    const code = otp.join('')
    if (code.length < 6) return toast.error('Please enter the 6-digit code')
    setLoading(true)
    try {
      await authAPI.verifyOTP(email, code)
      toast.success('Code verified!')
      setStep('password')
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Invalid code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Step 3
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPass.length < 8) return toast.error('Password must be at least 8 characters')
    if (newPass !== confirmPass) return toast.error('Passwords do not match')
    setLoading(true)
    try {
      await authAPI.resetPassword({ email, otp: otp.join(''), new_password: newPass })
      toast.success('Password reset successfully!')
      setTimeout(() => navigate('/login'), 1500)
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Reset failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const stepConfig = {
    email:    { icon: Mail,        title: 'Forgot Password', sub: 'Enter your email to receive a reset code' },
    otp:      { icon: KeyRound,    title: 'Enter Code',      sub: `Code sent to ${email}` },
    password: { icon: ShieldCheck, title: 'New Password',    sub: 'Set your new password' },
  }

  const cfg  = stepConfig[step]
  const Icon = cfg.icon
  const STEPS: Step[] = ['email', 'otp', 'password']

  return (
    <div className="min-h-screen bg-animated flex items-center justify-center px-4">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <img src="/logo.png" alt="AI Finance Tracker" className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-[#4ADE80]/30" />
            <span className="font-bold text-xl">AI Finance Tracker</span>
          </Link>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-2 mb-5">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  step === s
                    ? 'bg-[#4ADE80] text-white shadow-lg shadow-[#4ADE80]/40'
                    : STEPS.indexOf(step) > i
                    ? 'bg-success text-white'
                    : 'bg-white/10 text-white/30'
                }`}>
                  {STEPS.indexOf(step) > i ? '✓' : i + 1}
                </div>
                {i < 2 && (
                  <div className={`w-8 h-0.5 rounded-full transition-all ${
                    STEPS.indexOf(step) > i ? 'bg-success' : 'bg-white/10'
                  }`} />
                )}
              </div>
            ))}
          </div>

          <div className="w-12 h-12 bg-gradient-to-br from-[#22C55E]/20 to-[#34D399]/20 border border-[#4ADE80]/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Icon size={22} className="text-[#4ADE80]" />
          </div>
          <h1 className="text-2xl font-black mb-1">{cfg.title}</h1>
          <p className="text-white/45 text-sm">{cfg.sub}</p>
        </div>

        <div className="card">
          <AnimatePresence mode="wait">

            {/* Step 1 — Email */}
            {step === 'email' && (
              <motion.form key="email"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                onSubmit={handleSendOTP} className="space-y-5">
                <div>
                  <label className="label">Email Address</label>
                  <input type="email" className="input" placeholder="your@email.com"
                    value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
                </div>
                <button type="submit" disabled={loading}
                  className="btn-green w-full flex items-center justify-center gap-2">
                  {loading
                    ? <><RefreshCw size={16} className="animate-spin" /> Sending...</>
                    : <><Mail size={16} /> Send Reset Code</>}
                </button>
                <Link to="/login"
                  className="flex items-center justify-center gap-1.5 text-sm text-white/40 hover:text-white transition-colors">
                  <ArrowLeft size={13} /> Back to Login
                </Link>
              </motion.form>
            )}

            {/* Step 2 — OTP */}
            {step === 'otp' && (
              <motion.form key="otp"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                onSubmit={handleVerifyOTP} className="space-y-5">
                <div>
                  <label className="label text-center block mb-3">6-Digit Code</label>
                  <div className="flex gap-2.5 justify-center" onPaste={handleOtpPaste}>
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        ref={el => { inputRefs.current[i] = el }}
                        type="text" inputMode="numeric" maxLength={1}
                        value={digit}
                        onChange={e => handleOtpChange(i, e.target.value)}
                        onKeyDown={e => handleOtpKeyDown(i, e)}
                        style={{ height: '52px', width: '44px' }}
                        className={`text-center text-xl font-black rounded-xl border outline-none transition-all bg-transparent
                          ${digit ? 'border-[#4ADE80] bg-[#4ADE80]/10 text-white' : 'border-white/15 text-white/60'}
                          focus:border-[#4ADE80] focus:bg-[#4ADE80]/10`}
                        autoFocus={i === 0}
                      />
                    ))}
                  </div>
                  <p className="text-center text-xs text-white/30 mt-3">
                    Didn't receive the code?{' '}
                    <button type="button" onClick={handleResend} disabled={resending}
                      className="text-[#4ADE80] hover:text-[#6EE7A0] transition-colors font-semibold">
                      {resending ? 'Sending...' : 'Resend'}
                    </button>
                  </p>
                </div>
                <button type="submit" disabled={loading || otp.join('').length < 6}
                  className="btn-green w-full flex items-center justify-center gap-2 disabled:opacity-50">
                  {loading
                    ? <><RefreshCw size={16} className="animate-spin" /> Verifying...</>
                    : <><ShieldCheck size={16} /> Verify Code</>}
                </button>
                <button type="button" onClick={() => setStep('email')}
                  className="flex items-center justify-center gap-1.5 text-sm text-white/40 hover:text-white transition-colors w-full">
                  <ArrowLeft size={13} /> Change email
                </button>
              </motion.form>
            )}

            {/* Step 3 — New Password */}
            {step === 'password' && (
              <motion.form key="password"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="label">New Password</label>
                  <div className="relative">
                    <input type={showPass ? 'text' : 'password'} className="input pr-10"
                      placeholder="At least 8 characters"
                      value={newPass} onChange={e => setNewPass(e.target.value)} required autoFocus />
                    <button type="button" onClick={() => setShowPass(p => !p)}
                      className="auth-password-toggle"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      aria-pressed={showPass}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {newPass.length > 0 && newPass.length < 8 && (
                    <p className="text-danger text-xs mt-1">At least 8 characters required</p>
                  )}
                </div>
                <div>
                  <label className="label">Confirm Password</label>
                  <input type={showPass ? 'text' : 'password'} className="input"
                    placeholder="Repeat your password"
                    value={confirmPass} onChange={e => setConfirmPass(e.target.value)} required />
                  {confirmPass && newPass !== confirmPass && (
                    <p className="text-danger text-xs mt-1">Passwords do not match</p>
                  )}
                  {confirmPass && newPass === confirmPass && newPass.length >= 8 && (
                    <p className="text-success text-xs mt-1">✓ Passwords match</p>
                  )}
                </div>
                <button type="submit"
                  disabled={loading || newPass.length < 8 || newPass !== confirmPass}
                  className="btn-green w-full flex items-center justify-center gap-2 disabled:opacity-50 mt-2">
                  {loading
                    ? <><RefreshCw size={16} className="animate-spin" /> Resetting...</>
                    : <><ShieldCheck size={16} /> Reset Password</>}
                </button>
              </motion.form>
            )}

          </AnimatePresence>
        </div>

      </motion.div>
    </div>
  )
}