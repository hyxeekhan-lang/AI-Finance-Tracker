import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import {
  Eye, EyeOff, LogIn, ArrowRight,
  Shield, CheckCircle, Users,
  Sparkles, Loader2, AlertCircle,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import useSeo from '../../hooks/useSeo'
import { openConsentBanner } from '../../services/consent'
import { trackEvent } from '../../services/analytics'

const trustStats = [
  { icon: Users, label: '10K+', description: 'Active Users', color: 'var(--success, #10B981)' },
  { icon: CheckCircle, label: '98%', description: 'Satisfaction', color: 'var(--success, #10B981)' },
  { icon: Shield, label: 'Secure', description: 'Bank-Grade', color: 'var(--accent, #06B6D4)' },
]

type FormErrors = {
  email?: { message: string }
  password?: { message: string }
}

export default function LoginPage() {
  useSeo('Sign In - AI Finance Tracker', 'Sign in to your AI Finance Tracker account.', '/login', true)

  const { login, loginWithGoogle, isLoading } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const refCode = searchParams.get('ref') || ''
  const [showPass, setShowPass] = useState(false)
  const [fieldFocus, setFieldFocus] = useState<'email' | 'password' | null>(null)
  const [shakeError, setShakeError] = useState<'email' | 'password' | null>(null)
  const redirectChecked = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setError,
    clearErrors,
    trigger,
  } = useForm<{ email: string; password: string }>({
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
  })

  const emailValue = watch('email')
  const passwordValue = watch('password')

  // Auto-complete Google sign-in if returning from a redirect
  useEffect(() => {
    if (redirectChecked.current) return
    redirectChecked.current = true
    ;(async () => {
      try {
        const { handleGoogleRedirect } = await import('../../services/firebase')
        const result = await handleGoogleRedirect()
        if (result?.idToken) {
          const { postWithRetry } = await import('../../services/api')
          const payload: Record<string, string> = {
            id_token: result.idToken,
            display_name: result.displayName,
            photo_url: result.photoURL,
          }
          if (refCode) payload.referral_code = refCode
          const { data } = await postWithRetry('/auth/google/', payload)
          const { queryClient } = await import('../../queryClient')
          queryClient.clear()
          localStorage.setItem('access_token', data.tokens.access)
          localStorage.setItem('refresh_token', data.tokens.refresh)
          useAuthStore.setState({ user: data.user, isAuthenticated: true, isLoading: false })
          toast.success('Signed in with Google!')
          navigate('/dashboard')
        }
      } catch {
        // Silently ignore - user will click button if needed
      }
    })()
  }, [])

  // Clear error on user input
  const handleEmailChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (errors.email) clearErrors('email')
    if (shakeError === 'email') setShakeError(null)
  }, [errors.email, clearErrors, shakeError])

  const handlePasswordChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (errors.password) clearErrors('password')
    if (shakeError === 'password') setShakeError(null)
  }, [errors.password, clearErrors, shakeError])

  const onSubmit = async (data: { email: string; password: string }) => {
    try {
      await login(String(data.email).trim().toLowerCase(), String(data.password).trim())
      trackEvent('login')
      toast.success('Welcome back! 🎉')
      navigate('/dashboard')
    } catch (err: any) {
      const d = err?.response?.data
      const code = Array.isArray(d?.code) ? d.code[0] : d?.code
      if (code === 'EMAIL_NOT_VERIFIED') {
        toast("Please verify your email first - we have sent you a code", { icon: '🔒' })
        navigate('/verify-email', { state: { email: Array.isArray(d?.email) ? d.email[0] : d?.email || data.email } })
        return
      }
      const msg = d
        ? (d.detail || d.non_field_errors?.[0] ||
            (typeof d === 'object' ? (Object.values(d).flat()[0] as string) : String(d)))
        : (err?.message || 'Invalid email or password')

      // Shake the form and focus the relevant field
      setShakeError('email')
      setTimeout(() => setShakeError(null), 500)
      toast.error(msg, { duration: 5000 })
    }
  }

  const handleGoogleLogin = async () => {
    try {
      await loginWithGoogle(refCode || undefined)
      trackEvent('login_google')
      toast.success('Signed in with Google!')
      navigate('/dashboard')
    } catch (err: any) {
      toast.error(err?.message || 'Google login failed. Try again.', { duration: 5000 })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isLoading) {
      handleSubmit(onSubmit)(e as any)
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex overflow-hidden bg-[var(--bg-app)] transition-colors duration-300">

        {/* --- LEFT PANEL: Branding / Visual (hidden on mobile < lg) --- */}
        <div className="hidden lg:flex lg:w-1/2 xl:w-[50%] relative flex-col justify-between p-8 xl:p-16 overflow-hidden">
          {/* Deep Navy Background using CSS variables */}
          <div className="absolute inset-0 bg-[linear-gradient(135deg,var(--bg-app)_0%,var(--dark-400)_40%,var(--dark-300)_100%)] transition-colors duration-300" />

          {/* Subtle Brand Gradient Glows */}
          <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-[var(--success)]/10 rounded-full blur-[200px]" />
          <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-[var(--accent)]/8 rounded-full blur-[180px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-[var(--success)]/6 rounded-full blur-[160px]" />

          {/* Subtle Grid Pattern */}
          <div className="absolute inset-0 opacity-[0.02]" style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
            backgroundSize: '32px 32px',
          }} />

          {/* Subtle Floating Particles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: [0.06, 0.12, 0.06], scale: [0.5, 1, 0.5] }}
                transition={{ duration: 10, repeat: Infinity, delay: i * 1.5, ease: 'easeInOut' }}
                className="absolute w-1.5 h-1.5 rounded-full"
                style={{
                  left: `${15 + i * 12}%`,
                  top: `${20 + i * 10}%`,
                  background: i % 2 === 0 ? 'var(--success)' : 'var(--accent)',
                  filter: 'blur(1px)',
                }}
              />
            ))}
          </div>

          {/* LOGO - Top Left */}
          <motion.div
            initial={{ opacity: 0, x: -30, y: -10 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="relative z-10"
          >
            <Link to="/" className="inline-flex items-center gap-3" aria-label="AI Finance Tracker Home">
              <div className="w-12 h-12 rounded-xl p-[1.5px] bg-gradient-to-br from-[var(--success)] to-[var(--accent)] shadow-lg shadow-[var(--success)]/20">
                <img src="/logo.png" alt="AI Finance Tracker" className="w-full h-full rounded-[10px] object-cover" />
              </div>
              <div>
                <div className="font-bold text-lg leading-none text-[var(--text-base)]">AI Finance Tracker</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">Smart Money Management</div>
              </div>
            </Link>
          </motion.div>

          {/* CENTER: Main Heading + Illustration */}
          <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-8">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="text-center max-w-xl mb-12"
            >
              <h2 className="text-4xl xl:text-5xl xl:leading-[1.1] font-black mb-4 text-[var(--text-base)]">
                Plan Today,
                <br />
                <span className="gradient-text-red">
                  Secure Tomorrow
                </span>
              </h2>
              <p className="text-[var(--text-muted)] text-base xl:text-lg leading-relaxed max-w-md mx-auto">
                Budget smarter, save more, and achieve your financial goals with AI.
              </p>
            </motion.div>

            {/* Dark Fintech Illustration */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4, duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full max-w-md mx-auto"
            >
              <div className="relative">
                {/* Glass Money Jar */}
                <div className="relative w-64 h-80 mx-auto">
                  {/* Jar Body */}
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[240px] h-[260px] rounded-[60px_60px_20px_20px] border-2"
                    style={{
                      background: 'linear-gradient(180deg, rgba(10,17,32,0.9) 0%, rgba(7,17,31,0.7) 50%, rgba(5,11,20,0.85) 100%)',
                      borderColor: 'rgba(74,222,128,0.25)',
                      boxShadow: 'inset 0 2px 20px rgba(74,222,128,0.08), 0 0 60px rgba(74,222,128,0.12), 0 20px 40px rgba(0,0,0,0.4)',
                      backdropFilter: 'blur(20px)',
                    }}
                  />
                  {/* Jar Neck */}
                  <div className="absolute bottom-[260px] left-1/2 -translate-x-1/2 w-[120px] h-12 rounded-t-[20px] border-2 border-b-0"
                    style={{
                      background: 'linear-gradient(180deg, rgba(10,17,32,0.9) 0%, rgba(7,17,31,0.7) 100%)',
                      borderColor: 'rgba(74,222,128,0.25)',
                      boxShadow: 'inset 0 2px 10px rgba(74,222,128,0.08)',
                    }}
                  />
                  {/* Jar Lid */}
                  <div className="absolute bottom-[272px] left-1/2 -translate-x-1/2 w-[140px] h-4 rounded-t-[10px]"
                    style={{
                      background: 'linear-gradient(135deg, #0B1424 0%, #07111F 100%)',
                      border: '2px solid rgba(74,222,128,0.25)',
                      boxShadow: '0 -4px 20px rgba(74,222,128,0.1)',
                    }}
                  />

                  {/* Coins inside jar */}
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((c) => (
                    <motion.div
                      key={c}
                      initial={{ opacity: 0, y: 100, rotate: -30 }}
                      animate={{ opacity: 0.9, y: 0, rotate: 0 }}
                      transition={{ delay: 0.6 + c * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                      className="absolute w-8 h-8 rounded-full flex items-center justify-center"
                      style={{
                        left: `calc(50% + ${(c % 3 - 1) * 28}px)`,
                        bottom: `${30 + Math.floor(c / 3) * 35}px`,
                        background: 'linear-gradient(135deg, var(--success) 0%, #10B981 50%, var(--accent) 100%)',
                        boxShadow: '0 2px 8px rgba(74,222,128,0.4), inset 0 -2px 4px rgba(0,0,0,0.2)',
                      }}
                    >
                      <span className="text-[10px] font-bold" style={{ color: 'var(--bg-app)' }}>₨</span>
                    </motion.div>
                  ))}

                  {/* Growing Green Bar Chart behind jar */}
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[200px] h-[180px] flex items-end justify-center gap-2 -z-10">
                    {[35, 55, 42, 78, 65, 92, 88].map((h, i) => (
                      <motion.div
                        key={i}
                        initial={{ height: 0 }}
                        animate={{ height: `${h}%` }}
                        transition={{ delay: 0.8 + i * 0.1, duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
                        className="w-6 rounded-t-[6px]"
                        style={{
                          background: 'linear-gradient(180deg, var(--success) 0%, #10B981 100%)',
                          boxShadow: '0 0 12px rgba(74,222,128,0.5), 0 0 24px rgba(74,222,128,0.3)',
                        }}
                      />
                    ))}
                  </div>

                  {/* Upward Arrow Floating */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: [0, -8, 0] }}
                    transition={{ delay: 1.5, duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute top-[-40px] left-1/2 -translate-x-1/2 w-12 h-12 rounded-full flex items-center justify-center"
                    style={{
                      background: 'linear-gradient(135deg, rgba(74,222,128,0.2) 0%, rgba(16,185,129,0.15) 100%)',
                      border: '1px solid rgba(74,222,128,0.3)',
                      boxShadow: '0 0 30px rgba(74,222,128,0.25)',
                    }}
                  >
                    <ArrowRight size={20} style={{ color: 'var(--success)' }} />
                  </motion.div>

                  {/* Ambient Green Glow */}
                  <div className="absolute bottom-[100px] left-1/2 -translate-x-1/2 w-[300px] h-[150px] rounded-full -z-20"
                    style={{
                      background: 'radial-gradient(ellipse at center, rgba(74,222,128,0.12) 0%, transparent 70%)',
                      filter: 'blur(40px)',
                    }}
                  />
                </div>
              </div>
            </motion.div>
          </div>

          {/* BOTTOM: Trust Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="relative z-10 flex items-center justify-center gap-6 xl:gap-10 pb-4"
          >
            {trustStats.map((stat, i) => (
              <div key={i} className="flex flex-col items-center gap-2 text-center">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-300 hover:scale-105"
                  style={{
                    background: `${stat.color}1A`,
                    border: `1px solid ${stat.color}33`,
                  }}
                >
                  <stat.icon size={18} style={{ color: stat.color }} />
                </div>
                <div>
                  <p className="font-bold text-lg" style={{ color: stat.color }}>{stat.label}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{stat.description}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* --- RIGHT PANEL: Login Card --- */}
        <div className="w-full lg:w-1/2 xl:w-[50%] flex items-center justify-center px-5 py-10"
          style={{ background: 'var(--bg-app)' }}>
          <div className="relative w-full" style={{ background: 'linear-gradient(180deg, var(--bg-app) 0%, var(--dark-400) 100%)' }}>

            {/* Mobile logo - top left on mobile */}
            <div className="absolute top-5 left-4 lg:hidden">
              <Link to="/" className="inline-flex items-center gap-2" aria-label="AI Finance Tracker Home">
                <div className="w-8 h-8 rounded-lg p-[1.5px] bg-gradient-to-br from-[var(--success)] to-[var(--accent)]">
                  <img src="/logo.png" alt="AI Finance" className="w-full h-full rounded-[6px] object-cover" />
                </div>
                <span className="font-bold text-sm text-[var(--text-base)]">AI Finance</span>
              </Link>
            </div>

            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="w-full max-w-md relative"
            >
              {/* Login Card */}
              <motion.div
                className="relative"
                style={{
                  background: 'rgba(7, 17, 31, 0.95)',
                  border: '1px solid rgba(74, 222, 128, 0.12)',
                  borderRadius: '1.5rem',
                  padding: '2.5rem',
                  boxShadow: '0 0 0 1px rgba(74,222,128,0.05), 0 20px 60px rgba(0,0,0,0.5), 0 0 80px rgba(74,222,128,0.08)',
                  backdropFilter: 'blur(30px)',
                  WebkitBackdropFilter: 'blur(30px)',
                }}
                animate={{ boxShadow: isLoading
                  ? '0 0 0 1px rgba(74,222,128,0.15), 0 20px 60px rgba(0,0,0,0.5), 0 0 100px rgba(74,222,128,0.15)'
                  : '0 0 0 1px rgba(74,222,128,0.05), 0 20px 60px rgba(0,0,0,0.5), 0 0 80px rgba(74,222,128,0.08)' }}
                transition={{ duration: 0.3 }}
              >
                {/* Subtle Inner Glow */}
                <div className="absolute inset-0 rounded-[1.5rem] pointer-events-none"
                  style={{
                    background: 'radial-gradient(ellipse at top center, rgba(74,222,128,0.06) 0%, transparent 60%)',
                  }}
                />

                {/* Header */}
                <div className="relative z-10 mb-8 text-center">
                  <motion.h1
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="text-2xl xl:text-3xl font-black text-[var(--text-base)] mb-2"
                  >
                    Welcome Back <span aria-hidden="true">👋</span>
                  </motion.h1>
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="text-[var(--text-muted)] text-sm"
                  >
                    Log in to continue your financial journey
                  </motion.p>
                </div>

                {/* Form */}
                <form ref={formRef} onSubmit={handleSubmit(onSubmit)} onKeyDown={handleKeyDown} className="relative z-10 space-y-5" noValidate>
                  {/* Email Field */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className={`relative ${shakeError === 'email' ? 'animate-shake' : ''}`}
                  >
                    <label htmlFor="email" className="label">Email Address</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors duration-200 pointer-events-none"
                        style={{ color: fieldFocus === 'email' ? 'var(--success)' : errors.email ? 'var(--danger)' : 'rgba(255,255,255,0.35)' }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="2" y="4" width="20" height="16" rx="2"/>
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                        </svg>
                      </span>
                      <input
                        id="email"
                        type="email"
                        className={`input pl-11 transition-all duration-200 ${errors.email ? 'input-error' : ''} ${fieldFocus === 'email' ? 'focus-ring' : ''}`}
                        placeholder="you@example.com"
                        {...register('email', {
                          required: 'Email is required',
                          pattern: {
                            value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                            message: 'Please enter a valid email address',
                          },
                        })}
                        onChange={handleEmailChange}
                        onFocus={() => setFieldFocus('email')}
                        onBlur={() => setFieldFocus(null)}
                        autoComplete="email"
                        aria-invalid={errors.email ? 'true' : 'false'}
                        aria-describedby={errors.email ? 'email-error' : undefined}
                        disabled={isLoading}
                      />
                      {/* Validation state indicator */}
                      <AnimatePresence mode="wait">
                        {errors.email ? (
                          <motion.div
                            key="error"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute right-4 top-1/2 -translate-y-1/2"
                          >
                            <AlertCircle size={18} style={{ color: 'var(--danger)' }} />
                          </motion.div>
                        ) : emailValue && (
                          <motion.div
                            key="success"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute right-4 top-1/2 -translate-y-1/2"
                          >
                            <CheckCircle size={18} style={{ color: 'var(--success)' }} />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    {errors.email && (
                      <motion.p
                        id="email-error"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-[var(--danger)] text-xs mt-1.5 flex items-center gap-1" role="alert"
                      >
                        <span aria-hidden="true">!</span> {errors.email.message as string}
                      </motion.p>
                    )}
                  </motion.div>

                  {/* Password Field */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className={`relative ${shakeError === 'password' ? 'animate-shake' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="password" className="label mb-0">Password</label>
                      <Link to="/forgot-password" className="text-xs hover:text-[var(--success)] transition-colors duration-200" style={{ color: 'var(--success)' }}>
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors duration-200 pointer-events-none"
                        style={{ color: fieldFocus === 'password' ? 'var(--success)' : errors.password ? 'var(--danger)' : 'rgba(255,255,255,0.35)' }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                        </svg>
                      </span>
                      <input
                        id="password"
                        type={showPass ? 'text' : 'password'}
                        className={`input pl-11 pr-11 transition-all duration-200 ${errors.password ? 'input-error' : ''} ${fieldFocus === 'password' ? 'focus-ring' : ''}`}
                        placeholder="Enter your password"
                        {...register('password', { required: 'Password is required' })}
                        onChange={handlePasswordChange}
                        onFocus={() => setFieldFocus('password')}
                        onBlur={() => setFieldFocus(null)}
                        autoComplete="current-password"
                        aria-invalid={errors.password ? 'true' : 'false'}
                        aria-describedby={errors.password ? 'password-error' : undefined}
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="auth-password-toggle"
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                        aria-pressed={showPass}
                        disabled={isLoading}
                      >
                        {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                      <AnimatePresence mode="wait">
                        {errors.password ? (
                          <motion.div
                            key="error"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute right-12 top-1/2 -translate-y-1/2"
                          >
                            <AlertCircle size={18} style={{ color: 'var(--danger)' }} />
                          </motion.div>
                        ) : passwordValue && (
                          <motion.div
                            key="success"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute right-12 top-1/2 -translate-y-1/2"
                          >
                            <CheckCircle size={18} style={{ color: 'var(--success)' }} />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    {errors.password && (
                      <motion.p
                        id="password-error"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-[var(--danger)] text-xs mt-1.5 flex items-center gap-1" role="alert"
                      >
                        <span aria-hidden="true">!</span> {errors.password.message as string}
                      </motion.p>
                    )}
                  </motion.div>

                  {/* Remember Me + Forgot Password Row */}
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }} className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="auth-checkbox"
                        aria-label="Remember me for 30 days"
                      />
                      <span className="text-[var(--text-muted)] text-sm">Remember me for 30 days</span>
                    </label>
                    <Link to="/forgot-password" className="text-xs hover:text-[var(--success)] transition-colors duration-200" style={{ color: 'var(--success)' }}>
                      Forgot password?
                    </Link>
                  </motion.div>

                  {/* Submit Button */}
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="auth-btn-primary relative overflow-hidden"
                      aria-busy={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <span className="auth-spinner" aria-hidden="true" />
                          <span>Signing In...</span>
                          <Loader2 size={17} className="animate-spin" />
                        </>
                      ) : (
                        <>
                          <LogIn size={17} />
                          <span>Log In</span>
                          <ArrowRight size={15} />
                        </>
                      )}
                      {/* Ripple effect */}
                      <span className="absolute inset-0 bg-white/20 opacity-0 hover:opacity-100 active:opacity-20 transition-opacity" />
                    </button>
                  </motion.div>
                </form>

                {/* Google Login */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.38 }}
                  className="relative z-10 mt-6"
                >
                  <div className="auth-divider mb-4">
                    <div className="auth-divider-line" />
                    <span className="auth-divider-text">or continue with</span>
                    <div className="auth-divider-line" />
                  </div>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isLoading}
                    className="auth-btn-google"
                    aria-label="Continue with Google"
                  >
                    {isLoading ? (
                      <span className="auth-spinner-sm" aria-hidden="true" />
                    ) : (
                      <>
                        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                        </svg>
                        <span className="text-white/80">Continue with Google</span>
                      </>
                    )}
                  </button>
                </motion.div>

                {/* Sign Up Link */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.42 }}
                  className="relative z-10 mt-6"
                >
                  <div className="auth-divider mb-4">
                    <div className="auth-divider-line" />
                    <span className="auth-divider-text">New to AI Finance?</span>
                    <div className="auth-divider-line" />
                  </div>
                  <Link
                    to="/register"
                    className="auth-btn-secondary"
                  >
                    <Sparkles size={16} />
                    Create Free Account
                  </Link>
                </motion.div>

                {/* Footer */}
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.46 }}
                  className="relative z-10 text-center text-[var(--text-muted)] text-xs mt-8"
                >
                  By signing in, you agree to our{' '}
                  <Link to="/terms" className="text-white/40 hover:text-[var(--text-base)] transition-colors">Terms</Link>
                  {' & '}
                  <Link to="/privacy" className="text-white/40 hover:text-[var(--text-base)] transition-colors">Privacy Policy</Link>
                  {' & '}
                  <Link to="/disclaimer" className="text-white/40 hover:text-[var(--text-base)] transition-colors">Disclaimer</Link>

                  <button type="button" onClick={openConsentBanner} className="text-white/40 hover:text-[var(--text-base)] transition-colors ml-2">Cookie Settings</button>
                </motion.p>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}