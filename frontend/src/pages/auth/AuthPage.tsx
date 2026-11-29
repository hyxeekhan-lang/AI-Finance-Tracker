import { useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import useSeo from '../../hooks/useSeo'
import { openConsentBanner } from '../../services/consent'
import { trackEvent } from '../../services/analytics'

interface AuthPageProps {
  embedded?: boolean
  refCode?: string
}

export default function AuthPage({ embedded = false, refCode: propRefCode }: AuthPageProps = {}) {
  useSeo('Sign In — AI Finance Tracker', 'Sign in to your AI Finance Tracker account.', '/login', true)

  const { loginWithGoogle, isLoading } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const refCode = propRefCode || searchParams.get('ref') || ''
  const redirectChecked = useRef(false)

  useEffect(() => {
    if (redirectChecked.current) return
    redirectChecked.current = true
    ;(async () => {
      try {
        const { handleGoogleRedirect } = await import('../../services/firebase')
        const result = await handleGoogleRedirect()
        if (result?.idToken) {
          // Exchange Firebase idToken for our backend tokens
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
      } catch { /* ignore — user hasn't signed in via redirect */ }
    })()
  }, [])

  const handleGoogle = async () => {
    try {
      trackEvent('login_google')
      await loginWithGoogle(refCode || undefined)
      toast.success('Signed in with Google!')
      navigate('/dashboard')
    } catch (err: any) {
      toast.error(err?.message || 'Google login failed. Try again.', { duration: 5000 })
    }
  }

  // Embedded mode (inside modal)
  if (embedded) {
    return (
      <div className="w-full max-w-md mx-auto">
        <AuthCard handleGoogle={handleGoogle} isLoading={isLoading} refCode={refCode} />
      </div>
    )
  }

  // Full page — centered card, dark theme
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden" style={{ background: '#050c18' }}>
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-48 -right-48 w-96 h-96 bg-green-500/8 rounded-full blur-[120px]" />
        <div className="absolute -bottom-48 -left-48 w-96 h-96 bg-emerald-500/6 rounded-full blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-green-500/3 rounded-full blur-[150px]" />
      </div>

      <div className="w-full max-w-[420px] relative z-10">
        <AuthCard handleGoogle={handleGoogle} isLoading={isLoading} refCode={refCode} />
      </div>
    </div>
  )
}

// ── AuthCard Component ──
function AuthCard({ handleGoogle, isLoading, refCode }: { handleGoogle: () => Promise<void>; isLoading: boolean; refCode: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-[28px] p-10 sm:p-12 relative overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #0f1a2e 0%, #0b1220 100%)',
        boxShadow: '0 25px 80px rgba(0,0,0,0.5), 0 0 60px rgba(74,222,128,0.04)',
      }}
    >
      {/* Content */}
      <div className="relative z-10">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center justify-center gap-3 mb-10"
        >
          <div className="relative">
            <svg width="40" height="40" viewBox="0 0 48 48" fill="none">
              <rect x="4" y="28" width="8" height="16" rx="2.5" fill="#22C55E" />
              <rect x="14" y="20" width="8" height="24" rx="2.5" fill="#4ADE80" />
              <rect x="24" y="12" width="8" height="32" rx="2.5" fill="#22C55E" />
              <path d="M8 26L18 16L28 10L40 4" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" />
              <path d="M36 4L42 4L42 10" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span
            className="text-[28px] font-extrabold tracking-tight"
            style={{
              background: 'linear-gradient(135deg, #22C55E 0%, #4ADE80 50%, #86EFAC 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >AIFinancePK</span>
        </motion.div>

        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="text-center mb-8"
        >
          <h1 className="text-[30px] sm:text-[34px] font-bold text-white mb-2 tracking-tight">Welcome Back!</h1>
          <p className="text-[14px] text-white/40">Sign in to continue to your dashboard</p>
        </motion.div>

        {/* Google Button */}
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          type="button"
          onClick={handleGoogle}
          disabled={isLoading}
          className="w-full py-4.5 rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-3 transition-all duration-300 cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed relative overflow-hidden group"
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
            color: '#fff',
            height: '56px',
          }}
          whileHover={{ scale: 1.015, boxShadow: '0 0 40px rgba(74,222,128,0.12)' }}
          whileTap={{ scale: 0.98 }}
        >
          {/* Hover gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-green-500/6 via-emerald-500/6 to-green-500/6 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          {isLoading ? (
            <Loader2 size={20} className="animate-spin text-white/70 relative z-10" />
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 48 48" className="relative z-10">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span className="relative z-10">Continue with Google</span>
            </>
          )}
        </motion.button>

        {/* Divider */}
        <div className="flex items-center gap-4 my-7">
          <div className="flex-1 h-px bg-white/8" />
          <span className="text-[11px] text-white/30 uppercase tracking-[0.12em] font-medium">Secure Login</span>
          <div className="flex-1 h-px bg-white/8" />
        </div>

        {/* Referral notice */}
        {refCode && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-6 px-4 py-3.5 rounded-2xl flex items-center gap-3"
            style={{
              background: 'linear-gradient(135deg, rgba(74,222,128,0.08) 0%, rgba(34,197,94,0.03) 100%)',
              border: '1px solid rgba(74,222,128,0.15)',
            }}
          >
            <span className="text-xl">🎉</span>
            <div>
              <span className="text-sm font-semibold text-[#4ADE80] block">Referral Bonus!</span>
              <span className="text-xs text-white/50">You were referred. You'll both earn rewards.</span>
            </div>
          </motion.div>
        )}

        {/* Footer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="text-center mt-8 space-y-1"
        >
          <p className="text-[12px] leading-relaxed text-white/30">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="text-[#4ADE80]/80 hover:text-[#4ADE80] transition-colors underline underline-offset-2 decoration-[#4ADE80]/25 hover:decoration-[#4ADE80]/60">Terms</Link> &{' '}
            <Link to="/privacy" className="text-[#4ADE80]/80 hover:text-[#4ADE80] transition-colors underline underline-offset-2 decoration-[#4ADE80]/25 hover:decoration-[#4ADE80]/60">Privacy Policy</Link>
          </p>
          <button type="button" onClick={openConsentBanner} className="text-[12px] underline underline-offset-2 decoration-[#4ADE80]/25 hover:decoration-[#4ADE80]/60 text-[#4ADE80]/80 hover:text-[#4ADE80] transition-colors">Cookie Settings</button>
        </motion.div>
      </div>
    </motion.div>
  )
}
