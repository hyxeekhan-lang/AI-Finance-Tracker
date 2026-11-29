/**
 * RunAnalysisModal — medium-sized AI analysis modal for the Dashboard.
 *
 * Uses Gemini to deep-analyze the user's real financial data and renders
 * the results with inline charts (spending breakdown, trend, risk, savings).
 *
 * Pro gating follows the same 402-pattern used throughout the app.
 */
import { useState, useEffect, useRef, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  PieChart, Pie, Cell, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line, Legend,
} from 'recharts'
import {
  Brain, Sparkles, X, TrendingUp, TrendingDown,
  ShieldCheck, AlertTriangle, PiggyBank, Lightbulb,
  Target, ChevronRight, CheckCircle2, Loader2,
  RefreshCw, ArrowUpRight, Crown,
} from 'lucide-react'
import { aiAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import toast from 'react-hot-toast'

const GEMINI_COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899', '#64748B']

interface CategoryDatum { name: string; amount: number; color?: string }
interface SpendTrendDatum { month: string; expenses: number; income?: number }

export default function RunAnalysisModal({ onClose }: { onClose: () => void }) {
  const { user } = useAuthStore()
  const isPro = user?.is_pro
  const navigate = useNavigate()
  const [geminiResult, setGeminiResult] = useState<any>(null)
  const [geminiLoading, setGeminiLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)
  const [geminiError, setGeminiError] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    return () => { mountedRef.current = false }
  }, [])

  const { data: insights, isLoading: insightsLoading, error: insightsError } = useQuery({
    queryKey: ['run-analysis-insights'],
    queryFn: () => aiAPI.insights().then(r => r.data),
    retry: 0,
  })

  const { data: monthlyData } = useQuery({
    queryKey: ['run-analysis-monthly'],
    queryFn: () => aiAPI.financialInsights().then(r => r.data),
    enabled: !!insights && !geminiLoading,
    retry: 0,
  })

  // Pro-gated Gemini deep analysis
  const runGemini = async () => {
    if (!isPro) {
      toast.error('Upgrade to Pro to unlock Gemini AI analysis.')
      navigate('/dashboard/ai-insights')
      return
    }
    setGeminiLoading(true)
    setGeminiError(null)
    setDone(false)
    setStep(0)
    try {
      const res = await aiAPI.geminiAnalysis()
      if (mountedRef.current) setGeminiResult(res.data)
    } catch (e: any) {
      if (mountedRef.current) {
        if (e?.response?.status === 402) {
          toast.error('Pro upgrade required for Gemini analysis.')
          navigate('/dashboard/ai-insights')
        } else {
          setGeminiError('Gemini analysis could not be completed. Your ML insights are still available below.')
        }
      }
    } finally {
      if (mountedRef.current) setGeminiLoading(false)
    }
  }

  useEffect(() => {
    if (geminiLoading) {
      const timers = [0, 1, 2, 3, 4].map(i => setTimeout(() => { if (mountedRef.current) setStep(i + 1) }, i * 500))
      const doneTimer = setTimeout(() => { if (mountedRef.current) { setDone(true); setStep(5) } }, 2800)
      return () => { timers.forEach(clearTimeout); clearTimeout(doneTimer) }
    }
  }, [geminiLoading])

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Derived data
  const catBreak: CategoryDatum[] = useMemo(() => {
    const raw = insights?.spending_analysis?.category_breakdown || geminiResult?.analysis?.categoryAnalysis || []
    return raw.map((c: any) => ({
      name: c.category || c.name || 'Unknown',
      amount: c.amount || c.value || 0,
      color: GEMINI_COLORS[raw.indexOf(c) % GEMINI_COLORS.length],
    }))
  }, [insights, geminiResult])

  const trendData: SpendTrendDatum[] = useMemo(() => {
    const hist = insights?.historical_data || monthlyData?.history || []
    if (hist.length > 0) {
      return hist.slice(-6).map((m: any) => ({
        month: m.month || m.name || '',
        expenses: m.expenses || m.total || 0,
        income: m.income || undefined,
      }))
    }
    // fallback: generate from category totals
    const total = catBreak.reduce((s, c) => s + c.amount, 0)
    return [{ month: 'This Month', expenses: total }]
  }, [insights, monthlyData, catBreak])

  const healthScore = insights?.health_score?.score || geminiResult?.analysis?.healthScore || null
  const savingsRate = insights?.spending_analysis?.savings_rate || geminiResult?.analysis?.savingsRate || null
  const totalExp = insights?.spending_analysis?.total_expenses || geminiResult?.analysis?.totalExpenses || 0
  const totalInc = insights?.spending_analysis?.monthly_income || geminiResult?.analysis?.monthlyIncome || 0
  const tips = geminiResult?.analysis?.personalizedTips || insights?.recommendations || []
  const opportunities = geminiResult?.analysis?.savingsOpportunities || insights?.saving_opportunities || []
  const risk = geminiResult?.analysis?.riskAssessment || insights?.risk || null
  const spendingPatterns = geminiResult?.analysis?.spendingPatterns || []

  const isLoading = insightsLoading || geminiLoading

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(10px)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 16 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl flex flex-col"
        style={{
          background: 'linear-gradient(135deg, #0c0c1e 0%, #080812 100%)',
          maxHeight: '92vh',
        }}
      >
        {/* ── Header ── */}
        <div className="px-6 py-4 border-b border-white/6 flex-shrink-0 flex items-center justify-between"
          style={{ background: 'linear-gradient(90deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
              <Brain size={20} className="text-white" />
            </div>
            <div>
              <h2 className="font-black text-base text-white">
                {geminiLoading ? 'Analyzing Your Finances…' : done ? 'Analysis Complete' : 'Run AI Analysis'}
              </h2>
              <p className="text-white/35 text-xs">
                {geminiLoading ? 'Gemini AI · Deep Financial Analysis' : done && geminiResult?.ai_available ? 'Google Gemini · Personalized Insights' : 'Powered by your transaction data'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isPro && (
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/25">
                Pro Feature
              </span>
            )}
            <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white hover:bg-white/10 transition-all">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">

          {/* ── Step Progress ── */}
          {geminiLoading && (
            <div className="space-y-2">
              {['Parsing your transactions', 'Identifying spending patterns', 'Detecting money leaks', 'Generating insights', 'Crafting recommendations'].map((label, i) => {
                const isActive = i === step
                const isPast = i < step
                return (
                  <div key={i} className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all ${isActive ? 'border border-primary/40 bg-primary/[0.06]' : 'border border-transparent'}`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs ${isPast ? 'bg-success/20 text-success' : isActive ? 'bg-primary/30 text-white shadow-md shadow-primary/20' : 'bg-white/5 text-white/30'}`}>
                      {isPast ? <CheckCircle2 size={12} /> : <Loader2 size={12} className={isActive ? 'animate-spin' : ''} />}
                    </div>
                    <span className={`text-xs ${isActive ? 'text-white font-medium' : 'text-white/30'}`}>{label}</span>
                    {isActive && <div className="flex gap-0.5 ml-auto"><div className="w-1 h-1 rounded-full bg-primary/60 animate-pulse" /><div className="w-1 h-1 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: '100ms' }} /><div className="w-1 h-1 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: '200ms' }} /></div>}
                  </div>
                )
              })}
              <div className="mt-2 w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all duration-500" style={{ width: `${Math.min((step / 4) * 100, 100)}%` }} />
              </div>
            </div>
          )}

          {/* ── Gemini Error ── */}
          {geminiError && !isLoading && (
            <div className="glass rounded-xl p-4 border border-warning/20">
              <p className="text-xs text-white/60">{geminiError}</p>
            </div>
          )}

          {/* ── Summary Cards ── */}
          {!isLoading && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="glass rounded-xl p-3 border border-white/6">
                <p className="text-white/30 text-[10px] mb-0.5">Total Expenses</p>
                <p className="text-base font-black text-danger">₨{totalExp > 0 ? (totalExp / 1000).toFixed(1) + 'k' : '—'}</p>
              </div>
              <div className="glass rounded-xl p-3 border border-white/6">
                <p className="text-white/30 text-[10px] mb-0.5">Monthly Income</p>
                <p className="text-base font-black text-success">₨{totalInc > 0 ? (totalInc / 1000).toFixed(1) + 'k' : '—'}</p>
              </div>
              {healthScore != null && (
                <div className="glass rounded-xl p-3 border border-white/6">
                  <p className="text-white/30 text-[10px] mb-0.5">Health Score</p>
                  <p className={`text-base font-black ${healthScore >= 70 ? 'text-success' : healthScore >= 40 ? 'text-warning' : 'text-danger'}`}>{healthScore}/100</p>
                </div>
              )}
              {savingsRate != null && (
                <div className="glass rounded-xl p-3 border border-white/6">
                  <p className="text-white/30 text-[10px] mb-0.5">Savings Rate</p>
                  <p className="text-base font-black text-emerald-400">{savingsRate}%</p>
                </div>
              )}
            </div>
          )}

          {/* ── Spending Breakdown Chart ── */}
          {catBreak.length > 0 && !geminiLoading && (
            <div className="glass rounded-xl p-4 border border-white/6">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">Spending Breakdown</p>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="w-full sm:w-1/2" style={{ height: 180 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={catBreak} dataKey="amount" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40} paddingAngle={2}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}
                        style={{ fontSize: 10 }}>
                        {catBreak.map((entry, i) => <Cell key={i} fill={entry.color || GEMINI_COLORS[i % GEMINI_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#0c0c1e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-1.5">
                  {catBreak.sort((a, b) => b.amount - a.amount).map((c, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: c.color || GEMINI_COLORS[i % GEMINI_COLORS.length] }} />
                        <span className="text-white/60 capitalize">{c.name}</span>
                      </div>
                      <span className="text-white font-medium">₨{c.amount > 0 ? (c.amount / 1000).toFixed(1) + 'k' : '0'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Income vs Expense Trend ── */}
          {trendData.length > 0 && !geminiLoading && (
            <div className="glass rounded-xl p-4 border border-white/6">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-3">Monthly Trend</p>
              <ResponsiveContainer width="100%" height={150}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.30)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₨${(v / 1000).toFixed(0)}k`} width={36} />
                  <Tooltip contentStyle={{ background: '#0c0c1e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 11 }} />
                  <Line type="monotone" dataKey="expenses" stroke="#EF4444" strokeWidth={2} dot={{ fill: '#EF4444', r: 3 }} name="Expenses" />
                  {trendData[0]?.income !== undefined && (
                    <Line type="monotone" dataKey="income" stroke="#10B981" strokeWidth={2} dot={{ fill: '#10B981', r: 3 }} name="Income" />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── Gemini AI Insights ── */}
          {done && geminiResult?.ai_available && geminiResult?.analysis && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider flex items-center gap-2">
                <Sparkles size={12} className="text-primary" /> Gemini AI Insights
              </p>

              {/* Overview */}
              <div className="glass rounded-xl p-4 border border-primary/20">
                <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">AI Overview</p>
                <p className="text-sm text-white/80 leading-relaxed">{geminiResult.analysis.overview}</p>
              </div>

              {/* Risk Assessment */}
              {risk && (
                <div className={`glass rounded-xl p-4 border ${
                  risk.level === 'high' ? 'border-red-500/30' : risk.level === 'medium' ? 'border-amber-500/30' : 'border-green-500/30'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck size={14} className={risk.level === 'high' ? 'text-red-400' : risk.level === 'medium' ? 'text-amber-400' : 'text-green-400'} />
                    <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">Risk: {risk.level.toUpperCase()}</p>
                  </div>
                  {(risk.reasons || []).map((r: string, i: number) => <p key={i} className="text-xs text-white/60 mb-0.5">• {r}</p>)}
                  {(risk.mitigations || []).map((m: string, i: number) => <p key={i} className="text-xs text-green-400/70 mt-0.5">✓ {m}</p>)}
                </div>
              )}

              {/* Category Analysis */}
              {(geminiResult.analysis.categoryAnalysis || []).length > 0 && (
                <div className="glass rounded-xl p-4 border border-white/8">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">Category Analysis</p>
                  <div className="space-y-2">
                    {geminiResult.analysis.categoryAnalysis.map((cat: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${cat.assessment === 'critical' ? 'bg-red-400' : cat.assessment === 'warning' ? 'bg-amber-400' : 'bg-green-400'}`} />
                          <span className="text-white/70 capitalize">{cat.category}</span>
                        </div>
                        <span className="text-white/40">{cat.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Spending Patterns */}
              {(spendingPatterns || []).length > 0 && (
                <div className="glass rounded-xl p-4 border border-white/8">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">Spending Patterns</p>
                  {spendingPatterns.map((p: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 py-1">
                      <TrendingUp size={11} className="text-cyan-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-white/60">{p}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Savings Opportunities */}
              {(opportunities || []).length > 0 && (
                <div className="glass rounded-xl p-4 border border-green-500/15">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">💰 Savings Opportunities</p>
                  <div className="space-y-2">
                    {opportunities.slice(0, 3).map((o: any, i: number) => (
                      <div key={i} className="flex items-start gap-2 py-1">
                        <PiggyBank size={11} className="text-green-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-white/70 capitalize">{o.area || o.category}: {o.potentialSaving}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Personalized Tips */}
              {(tips || []).length > 0 && (
                <div className="glass rounded-xl p-4 border border-amber-500/15">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">💡 Personalized Tips</p>
                  {tips.slice(0, 4).map((tip: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 py-1">
                      <Lightbulb size={11} className="text-amber-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-white/60">{tip}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Plan */}
              {geminiResult.analysis.actionPlan && geminiResult.analysis.actionPlan.length > 0 && (
                <div className="glass rounded-xl p-4 border border-primary/20">
                  <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">🎯 Action Plan</p>
                  <div className="space-y-2">
                    {geminiResult.analysis.actionPlan.map((a: any, i: number) => (
                      <div key={i} className={`flex items-start gap-2 py-1.5 px-2 rounded-lg ${a.priority === 'high' ? 'bg-red-500/5' : a.priority === 'medium' ? 'bg-amber-500/5' : 'bg-white/3'}`}>
                        <Target size={11} className={`mt-0.5 flex-shrink-0 ${a.priority === 'high' ? 'text-red-400' : a.priority === 'medium' ? 'text-amber-400' : 'text-blue-400'}`} />
                        <div className="flex-1">
                          <p className="text-xs text-white/70">{a.action}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[9px] text-white/30">{a.deadline}</span>
                            <span className="text-[9px] text-green-400/60">{a.expectedImpact}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ── Fallback Recommendations (ML) ── */}
          {!geminiLoading && !geminiResult?.ai_available && !isLoading && (insights?.recommendations?.length > 0 || insights?.saving_opportunities?.length > 0) && (
            <div className="space-y-3">
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider">ML Recommendations</p>
              {(insights?.recommendations || []).slice(0, 4).map((rec: string, i: number) => (
                <div key={i} className="flex items-start gap-2 glass px-3 py-2 rounded-xl border border-warning/15 animate-fade-right">
                  <Lightbulb size={11} className="text-amber-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-white/60 leading-relaxed">{rec}</p>
                </div>
              ))}
              {(insights?.saving_opportunities || []).slice(0, 3).map((o: any, i: number) => (
                <div key={i} className="flex items-start gap-2 glass px-3 py-2 rounded-xl border border-green-500/15">
                  <PiggyBank size={11} className="text-green-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-white/70 capitalize">{o.category}: ~₨{Math.round(o.monthly_saving).toLocaleString()}/mo — {o.difficulty}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Upgrade Prompt ── */}
          {!isPro && !geminiLoading && (
            <div className="glass rounded-xl p-4 border border-amber-500/20 bg-amber-500/5">
              <div className="flex items-start gap-3">
                <Crown size={16} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-400 mb-1">Unlock Gemini AI Analysis — Upgrade to Pro</p>
                  <p className="text-white/40 text-[11px] leading-relaxed mb-3">Get deep AI insights, personalized recommendations, risk assessments, and action plans powered by Google Gemini.</p>
                  <button onClick={() => { onClose(); navigate('/dashboard/ai-insights') }}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs hover:shadow-lg hover:shadow-amber-500/25 transition-all">
                    Upgrade to Pro
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Run Again Button ── */}
          {!isLoading && (
            <button onClick={runGemini} disabled={geminiLoading}
              className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)', boxShadow: '0 6px 20px rgba(99,102,241,0.4)' }}>
              <RefreshCw size={14} className={geminiLoading ? 'animate-spin' : ''} />
              {geminiLoading ? 'Analyzing…' : done ? 'Re-run Analysis' : 'Run Analysis Again'}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
