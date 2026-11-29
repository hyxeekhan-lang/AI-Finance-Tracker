import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import {
  Eye, EyeOff, TrendingUp, UserPlus,
  Check, ArrowRight, Sparkles,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import useSeo from '../../hooks/useSeo'
import { openConsentBanner } from '../../services/consent'
import { trackEvent } from '../../services/analytics'

const steps = [
  { label: 'Track Expenses', desc: 'Add, edit, delete with categories', emoji: '$' },
  { label: 'Set Budgets', desc: 'Monthly limits with alerts', emoji: '$' },
  { label: 'AI Insights', desc: 'ML-powered spending analysis', emoji: 'AI' },
  { label: 'Predict Future', desc: 'Linear regression forecasts', emoji: '📊' },
  { label: 'Export Reports', desc: 'PDF & Excel downloads', emoji: '#' },
]

export default function RegisterPage() {
  useSeo('Create Free Account — AI Finance Tracker', 'Create a free account — start AI-powered expense tracking in two minutes.', '/register', true)

  const { register: registerUser, loginWithGoogle, isLoading } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const refCode = searchParams.get('ref') || ''
  const [showPass, setShowPass] = useState(false)
  const redirectChecked = useRef(false)
  const { register, handleSubmit, watch, formState: { errors } } = useForm()
  const password = watch('password')

  // Cloudflare Turnstile (signup only) — render the widget once the API loads.
  // Public site key comes from VITE_TURNSTILE_SITE_KEY; the secret stays server-side only.
  const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAEPwdc2naBjrUO3B'
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileWidgetRef = useRef<HTMLDivElement>(null)
  const turnstileRendered = useRef(false)
  const turnstileWidgetId = useRef<string | null>(null)

  useEffect(() => {
    // Official explicit-render flow: render only once window.turnstile is
    // fully ready, and guard against double-rendering into the same element
    // (a second render() throws and can leave the container blank).
    const renderWidget = () => {
      const w = window as unknown as {
        turnstile?: {
          ready: (cb: () => void) => void
          render: (el: HTMLElement, opts: Record<string, unknown>) => string
        }
      }
      if (!w.turnstile || !turnstileWidgetRef.current || turnstileRendered.current) return
      w.turnstile.ready(() => {
        if (!turnstileWidgetRef.current || turnstileRendered.current) return
        turnstileWidgetId.current = w.turnstile!.render(turnstileWidgetRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (token: string) => setTurnstileToken(token),
          'expired-callback': () => setTurnstileToken(''),
          'error-callback': () => setTurnstileToken(''),
        })
        turnstileRendered.current = true
      })
    }
    if ((window as unknown as { turnstile?: unknown }).turnstile) {
      renderWidget()
      return
    }
    const existing = document.querySelector('script[src*="turnstile/v0/api.js"]')
    if (existing) {
      existing.addEventListener('load', renderWidget)
      return
    }
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    // Explicitly NON-async: dynamically inserted scripts default to async=true,
    // which makes Cloudflare's turnstile.ready() throw. Force async=false so the
    // official explicit-render flow runs.
    s.async = false
    s.addEventListener('load', renderWidget)
    document.body.appendChild(s)
  }, [])

  // Force a fresh challenge after a single-use token is consumed (success or
  // failure), so the widget returns to its unsolved state instead of looking
  // "stuck". Mirrors the existing "single-use" intent.
  const resetTurnstile = () => {
    setTurnstileToken('')
    const w = window as unknown as {
      turnstile?: { reset: (id: string) => void }
    }
    if (w.turnstile && turnstileWidgetId.current) {
      try { w.turnstile.reset(turnstileWidgetId.current) } catch { /* noop */ }
    }
  }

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

  const onSubmit = async (data: any) => {
    trackEvent('register_clicked')
    if (!turnstileToken) {
      toast.error('Please complete the security check before registering.', { duration: 5000 })
      return
    }
    try {
      const payload = { ...data, cf_turnstile_response: turnstileToken }
      if (refCode) payload.referral_code = refCode
      const res = await registerUser(payload)
      resetTurnstile()  // single-use: force a fresh challenge next time
      toast.success('Account created! Enter the code we sent to your email')
      navigate('/verify-email', { state: { email: res?.email || data.email } })
    } catch (err: any) {
      resetTurnstile()  // challenge spent — user must re-solve on retry
      const d = err?.response?.data
      const msg = d
        ? (typeof d === 'object'
            ? (Object.values(d).flat()[0] as string)
            : String(d))
        : (err?.message || 'Registration failed')
      toast.error(msg, { duration: 5000 })
    }
  }

  const handleGoogleSignup = async () => {
    try {
      await loginWithGoogle(refCode || undefined)
      toast.success('Account created with Google!')
      navigate('/dashboard')
    } catch (err: any) {
      toast.error(err?.message || 'Google signup failed. Try again.', { duration: 5000 })
    }
  }

  return (
    <div className="min-h-screen flex overflow-hidden" style={{ background: '#060d18' }}>

      {/* ── Left Panel ── */}
      <div className="hidden lg:flex lg:w-[42%] xl:w-[40%] relative flex-col p-12 overflow-hidden">
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(135deg, #0a0f1e 0%, #0d1526 50%, #111b35 100%)',
        }} />
        <div className="absolute -top-20 -left-20 w-80 h-80 bg-[#10B981]/12 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 right-0 w-72 h-72 bg-[#4ADE80]/12 rounded-full blur-[90px]" />
        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
          backgroundSize: '28px 28px',
        }} />

        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="relative z-10 mb-auto"
        >
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl p-[1.5px]" style={{ background: 'linear-gradient(135deg,#4ADE80,#16A34A)' }}>
              <img src="/logo.png" alt="AI Finance Tracker" className="w-full h-full rounded-[10px] object-cover" />
            </div>
            <div>
              <div className="font-bold text-base leading-none">AI Finance Tracker</div>
              <div className="text-[10px] text-white/35 mt-0.5">Smart finance management</div>
            </div>
          </Link>
        </motion.div>

        {/* Center */}
        <div className="relative z-10 flex-1 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center gap-2 mb-4">
              <Sparkles size={16} className="text-[#4ADE80]" />
              <span className="text-[#4ADE80] text-xs font-semibold tracking-wide uppercase">Free Forever</span>
            </div>
            <h2 className="text-3xl xl:text-4xl font-black leading-tight mb-4">
              Everything you need to
              <br />
              <span className="gradient-text">master your money</span>
            </h2>
            <p className="text-white/40 text-sm mb-8 leading-relaxed">
              Join thousands of Pakistanis who track smarter, save more, and achieve their financial goals with AI.
            </p>

            {/* Feature steps */}
            <div className="space-y-3">
              {steps.map((s, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -15 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.35 + i * 0.08 }}
                  className="auth-feature"
                >
                  <div className="auth-feature-icon glass border border-white/8 flex items-center justify-center text-sm flex-shrink-0">
                    {s.emoji}
                  </div>
                  <div className="flex-1">
                    <p className="text-white/75 text-sm font-medium leading-none">{s.label}</p>
                    <p className="text-white/30 text-xs mt-0.5">{s.desc}</p>
                  </div>
                  <Check size={13} className="text-success ml-auto flex-shrink-0" />
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Bottom badge */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
          className="relative z-10 auth-glass px-4 py-3 rounded-xl flex items-center gap-3"
        >
          <div className="w-8 h-8 bg-success/20 rounded-lg flex items-center justify-center">
            <Check size={14} className="text-success" />
          </div>
          <div>
            <p className="text-white/60 text-xs font-medium">100% Free · No Credit Card</p>
            <p className="text-white/30 text-[10px]">Secure with JWT + bcrypt encryption</p>
          </div>
        </motion.div>
      </div>

      {/* ── Right Panel (form) ── */}
      <div className="w-full lg:w-[58%] xl:w-[60%] flex items-center justify-center px-5 py-10"
        style={{ background: 'rgba(10,15,28,0.98)' }}>

        {/* Mobile logo */}
        <div className="absolute top-6 left-5 lg:hidden">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg p-[1.5px]" style={{ background: 'linear-gradient(135deg,#4ADE80,#16A34A)' }}>
              <img src="/logo.png" alt="AI Finance" className="w-full h-full rounded-[6px] object-cover" />
            </div>
            <span className="font-bold text-sm">AI Finance</span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-lg"
        >
          <div className="mb-7">
            <motion.h1
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-3xl font-black mb-2"
            >
              Create your account
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-white/40 text-sm"
            >
              Start tracking smarter today — completely free!
            </motion.p>

            {refCode && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="mt-3 px-4 py-2.5 rounded-xl border border-[#4ADE80]/20 bg-[#4ADE80]/5 flex items-center gap-2"
              >
                <span className="text-lg">🎉</span>
                <span className="text-[#4ADE80] text-sm font-medium">
                  You were referred! You'll both earn rewards.
                </span>
              </motion.div>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

            {/* Name row */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }}
              className="grid grid-cols-2 gap-3"
            >
              <div>
                <label className="label">First Name</label>
                <input className={`input ${errors.first_name ? 'input-error' : ''}`}
                  placeholder="Muhammad"
                  {...register('first_name', { required: 'Required' })}
                  aria-invalid={errors.first_name ? 'true' : 'false'}
                  aria-describedby={errors.first_name ? 'first_name-error' : undefined}
                />
                {errors.first_name && (
                  <p id="first_name-error" className="text-danger text-xs mt-1" role="alert">
                    <span aria-hidden="true">⚠</span> {errors.first_name.message as string}
                  </p>
                )}
              </div>
              <div>
                <label className="label">Last Name</label>
                <input className={`input ${errors.last_name ? 'input-error' : ''}`}
                  placeholder="Hamid"
                  {...register('last_name', { required: 'Required' })}
                  aria-invalid={errors.last_name ? 'true' : 'false'}
                  aria-describedby={errors.last_name ? 'last_name-error' : undefined}
                />
                {errors.last_name && (
                  <p id="last_name-error" className="text-danger text-xs mt-1" role="alert">
                    <span aria-hidden="true">⚠</span> {errors.last_name.message as string}
                  </p>
                )}
              </div>
            </motion.div>

            {/* Email */}
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.27 }}>
              <label className="label">Email Address</label>
              <input type="email" className={`input ${errors.email ? 'input-error' : ''}`}
                placeholder="you@example.com"
                {...register('email', { required: 'Email is required' })}
                autoComplete="email"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
              {errors.email && (
                <p id="email-error" className="text-danger text-xs mt-1" role="alert">
                  <span aria-hidden="true">⚠</span> {errors.email.message as string}
                </p>
              )}
            </motion.div>

            {/* Phone */}
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.31 }}>
              <label className="label">
                Phone <span className="text-white/20 normal-case font-normal">(optional)</span>
              </label>
              <input className="input"
                placeholder="03XX-XXXXXXX"
                {...register('phone')}
              />
            </motion.div>

            {/* Password */}
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
              <label className="label">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPass ? 'text' : 'password'}
                  className={`input pr-11 ${errors.password ? 'input-error' : ''}`}
                  placeholder="Min 8 characters"
                  {...register('password', {
                    required: 'Password required',
                    minLength: { value: 8, message: 'Min 8 characters' },
                  })}
                  autoComplete="new-password"
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="auth-password-toggle"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  aria-pressed={showPass}
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password && (
                <p id="password-error" className="text-danger text-xs mt-1" role="alert">
                  <span aria-hidden="true">⚠</span> {errors.password.message as string}
                </p>
              )}
            </motion.div>

            {/* Confirm Password */}
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.39 }}>
              <label className="label">Confirm Password</label>
              <input
                type="password"
                className={`input ${errors.password2 ? 'input-error' : ''}`}
                placeholder="Re-enter password"
                {...register('password2', {
                  required: 'Please confirm password',
                  validate: v => v === password || 'Passwords do not match',
                })}
                autoComplete="new-password"
                aria-invalid={errors.password2 ? 'true' : 'false'}
                aria-describedby={errors.password2 ? 'password2-error' : undefined}
              />
              {errors.password2 && (
                <p id="password2-error" className="text-danger text-xs mt-1" role="alert">
                  <span aria-hidden="true">⚠</span> {errors.password2.message as string}
                </p>
              )}
            </motion.div>

            {/* Cloudflare Turnstile — signup only */}
            <div ref={turnstileWidgetRef} className="min-h-[65px]" aria-label="Security check" />

            {/* Submit */}
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.43 }}
              className="pt-1">
              <button
                type="submit"
                disabled={isLoading}
                className="auth-btn-primary"
              >
                {isLoading ? (
                  <>
                    <span className="auth-spinner" aria-hidden="true" />
                    Creating Account...
                  </>
                ) : (
                  <>
                    <UserPlus size={17} />
                    Create Free Account
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </motion.div>
          </form>

          {/* Google Signup */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46 }} className="mt-4">
            <div className="auth-divider mb-4">
              <div className="auth-divider-line" />
              <span className="auth-divider-text">OR SIGN UP WITH</span>
              <div className="auth-divider-line" />
            </div>
            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={isLoading}
              className="auth-btn-google"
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

          {/* Divider */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
            className="auth-divider my-5"
          >
            <div className="auth-divider-line" />
            <span className="auth-divider-text">Already have an account?</span>
            <div className="auth-divider-line" />
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.52 }}>
            <Link
              to="/login"
              className="auth-btn-secondary"
            >
              Sign In Instead
            </Link>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55 }}
            className="text-center text-white/20 text-xs mt-6"
          >
            By creating an account you agree to our{' '}
            <Link to="/terms" className="text-white/35 hover:text-white transition-colors">Terms</Link>
            {' & '}
            <Link to="/privacy" className="text-white/35 hover:text-white transition-colors">Privacy Policy</Link>
            {' & '}
            <Link to="/disclaimer" className="text-white/35 hover:text-white transition-colors">Disclaimer</Link>
            <button type="button" onClick={openConsentBanner} className="text-white/35 hover:text-white transition-colors">Cookie Settings</button>
          </motion.p>
        </motion.div>
      </div>
    </div>
  )
}