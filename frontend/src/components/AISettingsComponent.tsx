import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Settings, Save, RotateCcw, AlertCircle, CheckCircle,
  Brain, TrendingUp, Bell, Target, Zap, BarChart2,
} from 'lucide-react'
import { aiAPI } from '../services/api'

interface AISettings {
  id: string
  overspending_threshold: number
  spending_alert_threshold: number
  ai_sensitivity: 'low' | 'medium' | 'high'
  focus_categories: string
  savings_goal: number
  budget_target: number
  enable_predictions: boolean
  prediction_months_ahead: 1 | 3 | 6
  enable_overspending_alerts: boolean
  enable_goal_alerts: boolean
  enable_budget_alerts: boolean
}

export default function AISettingsComponent() {
  const queryClient = useQueryClient()
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<Partial<AISettings> | null>(null)

  // Fetch current settings
  const { data: settings, isLoading, error } = useQuery({
    queryKey: ['aiSettings'],
    queryFn: async () => {
      const res = await aiAPI.get('/ai/settings/')
      return res.data as AISettings
    },
  })

  // Update settings mutation
  const { mutate: updateSettings, isPending } = useMutation({
    mutationFn: async (data: Partial<AISettings>) => {
      const res = await aiAPI.put('/ai/settings/', data)
      return res.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['aiSettings'], data)
      setFormData(null)
      setIsEditing(false)
      toast.success('AI settings updated successfully!')
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error || 'Failed to update settings'
      toast.error(message)
    },
  })

  // Initialize form when settings load
  useEffect(() => {
    if (settings && !formData) {
      setFormData(settings as Partial<AISettings>)
    }
  }, [settings])

  const handleChange = (field: string, value: any) => {
    setFormData(prev => prev ? { ...prev, [field]: value } : null)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (formData) {
      updateSettings(formData)
    }
  }

  const handleReset = () => {
    setFormData(settings as Partial<AISettings>)
    setIsEditing(false)
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="card h-24 bg-white/5 animate-pulse" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="card bg-danger/10 border border-danger/30 px-4 py-3 flex items-center gap-3"
      >
        <AlertCircle size={18} className="text-danger flex-shrink-0" />
        <p className="text-sm text-white/60">Failed to load AI settings</p>
      </motion.div>
    )
  }

  if (!settings || !formData) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
            <Brain size={20} className="text-white" />
          </div>
          <div>
            <h2 className="font-bold">AI Analysis Settings</h2>
            <p className="text-white/40 text-xs">Configure how AI analyzes your finances</p>
          </div>
        </div>
        {!isEditing && (
          <button
            onClick={() => setIsEditing(true)}
            className="btn btn-sm btn-ghost gap-2"
          >
            <Settings size={14} />
            Edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* AI Sensitivity */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card space-y-3"
        >
          <div className="flex items-center gap-2 mb-1">
            <Zap size={16} className="text-warning" />
            <label className="font-semibold text-sm">AI Sensitivity</label>
          </div>
          <p className="text-xs text-white/40 mb-3">How responsive should AI be to spending changes?</p>

          {isEditing ? (
            <div className="space-y-2">
              {['low', 'medium', 'high'].map(level => (
                <label key={level} className="flex items-center gap-2 cursor-pointer glass px-3 py-2 rounded-lg border border-white/10 hover:border-white/20 transition-colors">
                  <input
                    type="radio"
                    name="ai_sensitivity"
                    value={level}
                    checked={formData.ai_sensitivity === level}
                    onChange={(e) => handleChange('ai_sensitivity', e.target.value)}
                    className="accent-primary"
                  />
                  <span className="text-sm capitalize font-medium">
                    {level === 'low' && '🟢 Low - Only major anomalies'}
                    {level === 'medium' && '🟡 Medium - Normal alerts'}
                    {level === 'high' && '🔴 High - All variations detected'}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <div className="glass px-3 py-2 rounded-lg border border-white/10">
              <span className="text-sm font-medium capitalize">
                {formData.ai_sensitivity === 'low' && '🟢 Low - Only major anomalies'}
                {formData.ai_sensitivity === 'medium' && '🟡 Medium - Normal alerts'}
                {formData.ai_sensitivity === 'high' && '🔴 High - All variations detected'}
              </span>
            </div>
          )}
        </motion.div>

        {/* Thresholds */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="card space-y-3"
        >
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp size={16} className="text-success" />
            <label className="font-semibold text-sm">Spending Thresholds</label>
          </div>

          <div className="space-y-3">
            {/* Overspending Threshold */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-white/60">Overspending Alert Threshold</label>
                <span className="text-sm font-bold text-primary">{formData.overspending_threshold}%</span>
              </div>
              {isEditing ? (
                  <input
                  type="range"
                  min="5"
                  max="50"
                    value={formData.overspending_threshold ?? 15}
                  onChange={(e) => handleChange('overspending_threshold', parseInt(e.target.value))}
                  className="w-full"
                />
              ) : (
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-secondary"
                    style={{ width: `${((formData.overspending_threshold ?? 15) / 50) * 100}%` }}
                  />
                </div>
              )}
              <p className="text-xs text-white/30 mt-1">Alert when spending increases by {formData.overspending_threshold}% from last month</p>
            </div>

            {/* Spending Alert Threshold */}
            <div className="pt-2 border-t border-white/5">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-white/60">Spending Limit Alert</label>
                <span className="text-sm font-bold text-warning">{formData.spending_alert_threshold}%</span>
              </div>
              {isEditing ? (
                  <input
                  type="range"
                  min="30"
                  max="100"
                    value={formData.spending_alert_threshold ?? 50}
                  onChange={(e) => handleChange('spending_alert_threshold', parseInt(e.target.value))}
                  className="w-full"
                />
              ) : (
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-warning to-danger"
                    style={{ width: `${((formData.spending_alert_threshold ?? 50) / 100) * 100}%` }}
                  />
                </div>
              )}
              <p className="text-xs text-white/30 mt-1">Alert when total spending reaches {formData.spending_alert_threshold}% of income</p>
            </div>
          </div>
        </motion.div>

        {/* Financial Goals */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card space-y-3"
        >
          <div className="flex items-center gap-2 mb-1">
            <Target size={16} className="text-success" />
            <label className="font-semibold text-sm">Financial Goals</label>
          </div>

          <div className="space-y-3">
            {/* Savings Goal */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-white/60">Target Savings Rate</label>
                <span className="text-sm font-bold text-success">{formData.savings_goal}%</span>
              </div>
              {isEditing ? (
                  <input
                  type="range"
                  min="0"
                  max="60"
                    value={formData.savings_goal ?? 20}
                  onChange={(e) => handleChange('savings_goal', parseInt(e.target.value))}
                  className="w-full"
                />
              ) : (
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-success"
                    style={{ width: `${((formData.savings_goal ?? 20) / 60) * 100}%` }}
                  />
                </div>
              )}
              <p className="text-xs text-white/30 mt-1">Aim to save at least {formData.savings_goal}% of your monthly income</p>
            </div>

            {/* Monthly Budget Target */}
            <div className="pt-2 border-t border-white/5">
              <label className="text-xs font-medium text-white/60 block mb-2">Monthly Budget Target</label>
              {isEditing ? (
                <input
                  type="number"
                  value={formData.budget_target}
                  onChange={(e) => handleChange('budget_target', parseInt(e.target.value))}
                  placeholder="0 = No limit"
                  className="input input-bordered w-full"
                />
              ) : (
                <div className="glass px-3 py-2 rounded-lg border border-white/10">
                  <span className="text-sm font-medium">
                    {(formData.budget_target ?? 0) === 0 ? 'No budget limit set' : `₨${(formData.budget_target ?? 0).toLocaleString()}`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Predictions Settings */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="card space-y-3"
        >
          <div className="flex items-center gap-2 mb-1">
            <BarChart2 size={16} className="text-info" />
            <label className="font-semibold text-sm">Predictions & Forecasting</label>
          </div>

          <div className="space-y-3">
            {/* Enable Predictions */}
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enable_predictions}
                onChange={(e) => handleChange('enable_predictions', e.target.checked)}
                disabled={!isEditing}
                className="checkbox checkbox-primary"
              />
              <span className="text-sm font-medium">Enable AI Predictions</span>
            </label>

            {/* Prediction Months */}
            <div className="pt-2 border-t border-white/5">
              <label className="text-xs font-medium text-white/60 block mb-2">Forecast Period</label>
              {isEditing ? (
                <div className="space-y-2">
                  {[1, 3, 6].map(months => (
                    <label key={months} className="flex items-center gap-2 cursor-pointer glass px-3 py-2 rounded-lg border border-white/10 hover:border-white/20 transition-colors">
                      <input
                        type="radio"
                        name="prediction_months"
                        value={months}
                        checked={formData.prediction_months_ahead === months}
                        onChange={(e) => handleChange('prediction_months_ahead', parseInt(e.target.value))}
                        className="accent-primary"
                      />
                      <span className="text-sm font-medium">{months} Month{months !== 1 ? 's' : ''}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="glass px-3 py-2 rounded-lg border border-white/10">
                  <span className="text-sm font-medium">
                    {formData.prediction_months_ahead} Month{formData.prediction_months_ahead !== 1 ? 's' : ''} Ahead
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Notifications */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card space-y-3"
        >
          <div className="flex items-center gap-2 mb-1">
            <Bell size={16} className="text-warning" />
            <label className="font-semibold text-sm">Alerts & Notifications</label>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enable_overspending_alerts}
                onChange={(e) => handleChange('enable_overspending_alerts', e.target.checked)}
                disabled={!isEditing}
                className="checkbox checkbox-primary"
              />
              <span className="text-sm font-medium">Overspending Alerts</span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enable_goal_alerts}
                onChange={(e) => handleChange('enable_goal_alerts', e.target.checked)}
                disabled={!isEditing}
                className="checkbox checkbox-primary"
              />
              <span className="text-sm font-medium">Goal Achievement Alerts</span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enable_budget_alerts}
                onChange={(e) => handleChange('enable_budget_alerts', e.target.checked)}
                disabled={!isEditing}
                className="checkbox checkbox-primary"
              />
              <span className="text-sm font-medium">Budget Limit Alerts</span>
            </label>
          </div>
        </motion.div>

        {/* Focus Categories */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="card space-y-3"
        >
          <label className="font-semibold text-sm">Focus Categories</label>
          <p className="text-xs text-white/40">Which categories should AI focus most on? (comma-separated)</p>
              {isEditing ? (
            <input
              type="text"
              value={formData.focus_categories ?? ''}
              onChange={(e) => handleChange('focus_categories', e.target.value)}
              placeholder="food,transport,shopping,bills"
              className="input input-bordered w-full"
            />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(formData.focus_categories ?? '').split(',').filter(Boolean).map(cat => (
                <span key={cat} className="badge badge-primary text-xs capitalize">
                  {cat.trim()}
                </span>
              ))}
            </div>
          )}
        </motion.div>

        {/* Action Buttons */}
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-2 pt-2"
          >
            <button
              type="submit"
              disabled={isPending}
              className="btn btn-primary gap-2 flex-1"
            >
              {isPending ? (
                <>
                  <span className="loading loading-spinner loading-sm" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Save Settings
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isPending}
              className="btn btn-ghost gap-2"
            >
              <RotateCcw size={16} />
              Cancel
            </button>
          </motion.div>
        )}
      </form>

      {/* Success Message */}
      {!isEditing && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass px-3 py-2 rounded-lg border border-success/20 flex items-center gap-2"
        >
          <CheckCircle size={14} className="text-success flex-shrink-0" />
          <p className="text-xs text-success">Your AI analysis is configured and active</p>
        </motion.div>
      )}
    </motion.div>
  )
}
