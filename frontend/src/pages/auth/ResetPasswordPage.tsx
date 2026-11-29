import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { TrendingUp, ShieldCheck, Eye, EyeOff, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react'
import { authAPI } from '../../services/api'
import useSeo from '../../hooks/useSeo'

type PageState = 'verifying' | 'ready' | 'invalid' | 'done'

export default function ResetPasswordPage() {
  useSeo('Reset Password — AI Finance Tracker', 'Reset your password for AI Finance Tracker.', '/reset-password', true)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const email = params.get('email') || ''
  const token = params.get('token') || ''

  const [pageState, setPageState]     = useState<PageState>('verifying')
  const [newPass, setNewPass]         = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showPass, setShowPass]       = useState(false)
  const [loading, setLoading]         = useState(false)

  useEffect(() => {
    if (!email || !token) { setPageState('invalid'); return }
    authAPI.verifyOTP(email, token)
      .then(() => setPageState('ready'))
      .catch(() => setPageState('invalid'))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPass.length < 8) return toast.error('Password must be at least 8 characters')
    if (newPass !== confirmPass) return toast.error('Passwords do not match')
    setLoading(true)
    try {
      await authAPI.resetPassword({ email, otp: token, new_password: newPass })
      setPageState('done')
      toast.success('Password reset successfully!')
      setTimeout(() => navigate('/login'), 2000)
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-animated flex items-center justify-center px-4">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">

        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <img src="/logo.png" alt="AI Finance Tracker" className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-[#4ADE80]/30" />
            <span className="font-bold text-xl">AI Finance Tracker</span>
          </Link>
        </div>

        <div className="card">

          {/* Verifying link */}
          {pageState === 'verifying' && (
            <div className="text-center py-8">
              <RefreshCw size={36} className="animate-spin text-[#4ADE80] mx-auto mb-4" />
              <p className="text-white/60">Verifying your reset link...</p>
            </div>
          )}

          {/* Invalid or expired */}
          {pageState === 'invalid' && (
            <div className="text-center py-8">
              <div className="w-14 h-14 bg-danger/10 border border-danger/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={28} className="text-danger" />
              </div>
              <h2 className="text-xl font-bold mb-2">Link Expired or Invalid</h2>
              <p className="text-white/45 text-sm mb-6">
                Password reset links expire after 15 minutes.<br />
                Please request a new one.
              </p>
              <Link to="/forgot-password" className="btn-green inline-flex items-center gap-2">
                Request New Link
              </Link>
            </div>
          )}

          {/* Password form */}
          {pageState === 'ready' && (
            <motion.form initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              onSubmit={handleSubmit} className="space-y-4">
              <div className="text-center mb-5">
                <div className="w-12 h-12 bg-gradient-to-br from-[#22C55E]/20 to-[#34D399]/20 border border-[#4ADE80]/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
                  <ShieldCheck size={22} className="text-[#4ADE80]" />
                </div>
                <h1 className="text-2xl font-black mb-1">Set New Password</h1>
                <p className="text-white/45 text-sm">{email}</p>
              </div>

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

          {/* Success */}
          {pageState === 'done' && (
            <div className="text-center py-8">
              <div className="w-14 h-14 bg-success/10 border border-success/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={28} className="text-success" />
              </div>
              <h2 className="text-xl font-bold mb-2">Password Reset Successfully!</h2>
              <p className="text-white/45 text-sm">Redirecting to login...</p>
            </div>
          )}

        </div>
      </motion.div>
    </div>
  )
}