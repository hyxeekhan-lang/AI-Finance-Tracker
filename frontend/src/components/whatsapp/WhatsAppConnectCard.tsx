import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { createPortal } from 'react-dom'
import {
  MessageCircle, Smartphone, Copy, ExternalLink, Check,
  X, Loader2, Wifi, WifiOff, Settings, Shield, Info,
  ArrowRight, AlertCircle, CheckCircle2,
} from 'lucide-react'
import { whatsappAPI } from '../../services/api'
import toast from 'react-hot-toast'

const PROVIDER_OPTIONS = [
  { value: 'meta', label: 'Meta WhatsApp Business', icon: '📱' },
  { value: 'twilio', label: 'Twilio (Coming Soon)', icon: '💬' },
]

interface WhatsAppConnection {
  id: string
  phone_number_id: string
  phone_number: string
  business_account_id: string
  provider: string
  is_active: boolean
  last_webhook_at?: string
  created_at: string
  updated_at: string
}

interface ParsedMessagePreview {
  is_transaction: boolean
  type: 'income' | 'expense'
  amount: number
  date: string
  description: string
  category: string
  sender: string
  currency: string
  recurring: boolean
}

export default function WhatsAppConnectCard() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [showConnectModal, setShowConnectModal] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [previewMsg, setPreviewMsg] = useState<ParsedMessagePreview | null>(null)
  const [copiedToken, setCopiedToken] = useState(false)

  const goToChat = () => {
    navigate('/dashboard/whatsapp-chat')
  }

  // Fetch connections — with error handling so component never crashes
  const { data: connectionsData, isLoading: connectionsLoading } = useQuery({
    queryKey: ['whatsapp-connections'],
    queryFn: async () => {
      try {
        const r = await whatsappAPI.connections()
        return r.data
      } catch { return [] }
    },
    staleTime: 1000 * 60 * 2,
  })

  // Fetch providers list — with error handling
  const { data: providersData } = useQuery({
    queryKey: ['whatsapp-providers'],
    queryFn: async () => {
      try {
        const r = await whatsappAPI.providers()
        return r.data
      } catch { return [] }
    },
    staleTime: 1000 * 60 * 10,
  })

  // Fetch recent messages — with error handling
  const { data: messagesData, isLoading: messagesLoading } = useQuery({
    queryKey: ['whatsapp-messages'],
    queryFn: async () => {
      try {
        const r = await whatsappAPI.messages()
        return r.data
      } catch { return [] }
    },
    staleTime: 1000 * 60 * 2,
  })

  // Fetch recent transactions created from WhatsApp — with error handling
  const { data: transactionsData } = useQuery({
    queryKey: ['whatsapp-transactions'],
    queryFn: async () => {
      try {
        const r = await whatsappAPI.transactions()
        return r.data
      } catch { return [] }
    },
    staleTime: 1000 * 60 * 2,
  })

  // Connect mutation
  const connectMutation = useMutation({
    mutationFn: (data: any) => whatsappAPI.connect(data),
    onSuccess: () => {
      toast.success('WhatsApp connection created! Configure the webhook to receive messages.')
      qc.invalidateQueries({ queryKey: ['whatsapp-connections'] })
      setShowConnectModal(false)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Failed to create connection')
    },
  })

  // Delete connection mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => whatsappAPI.deleteConnection(id),
    onSuccess: () => {
      toast.success('Connection removed')
      qc.invalidateQueries({ queryKey: ['whatsapp-connections'] })
    },
    onError: () => toast.error('Failed to remove connection'),
  })

  const connections: WhatsAppConnection[] = (connectionsData as any)?.results || connectionsData || []
  const messages = (messagesData as any)?.results || messagesData || []
  const transactions = (transactionsData as any)?.results || transactionsData || []
  const activeConnection = connections.find(c => c.is_active)

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    if (label === 'webhook_token') {
      setCopiedToken(true)
      setTimeout(() => setCopiedToken(false), 2000)
    } else {
      toast.success(`${label} copied!`)
    }
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleDateString('en-PK', {
      month: 'short', day: 'numeric', year: 'numeric',
    })
  }

  const formatNumber = (n: number) => {
    return new Intl.NumberFormat('en-PK').format(n)
  }

  return (
    <div className="card">
      {/* Header — entire header navigates to chat */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <button
          type="button"
          onClick={goToChat}
          className="flex items-center gap-2.5 flex-1 min-w-0 text-left bg-transparent border-none p-0 m-0 cursor-pointer"
        >
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
            activeConnection
              ? 'bg-gradient-to-br from-success to-emerald-600 shadow-lg shadow-success/20'
              : 'bg-gradient-to-br from-primary to-secondary shadow-lg shadow-primary/20'
          }`}>
            {activeConnection ? <CheckCircle2 size={16} className="text-white" /> : <MessageCircle size={16} className="text-white" />}
          </div>
          <div>
            <h2 className="font-bold text-sm">WhatsApp Finance</h2>
            <p className="text-white/35 text-xs">
              {activeConnection
                ? `Connected • ${activeConnection.phone_number || 'Ready to receive'}`
                : 'Tap here to add transactions via chat — auto-parsed & recorded'}
            </p>
          </div>
        </button>
        {activeConnection ? (
          <button
            onClick={() => setShowConnectModal(true)}
            className="text-[10px] font-medium px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 transition-colors flex items-center gap-1"
            title="Change connection"
          >
            <Settings size={10} /> Settings
          </button>
        ) : (
          <button
            type="button"
            onClick={goToChat}
            className="text-[10px] font-semibold px-3 py-1.5 rounded-lg bg-gradient-to-r from-success to-emerald-600 text-white hover:shadow-lg hover:shadow-success/25 transition-all flex items-center gap-1"
          >
            <Smartphone size={10} /> Open Chat
          </button>
        )}
      </div>

      {/* Status */}
      {activeConnection && (
        <div className="mb-4">
          <div className="flex items-center gap-2.5 glass px-3 py-2.5 rounded-xl border border-white/5">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-white/30">Status</p>
              <p className="text-xs font-medium text-success">Connected & listening</p>
            </div>
            {activeConnection.last_webhook_at && (
              <div className="text-[10px] text-white/20 text-right">
                <p>Last message</p>
                <p>{formatDate(activeConnection.last_webhook_at)}</p>
              </div>
            )}
            {(activeConnection as any).has_app_secret && (
              <div className="flex items-center gap-1 text-[9px] text-success">
                <Shield size={10} />
                <span>Signature validated</span>
              </div>
            )}
          </div>

          {/* Webhook URL + Verify Token card */}
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-2 glass p-3 rounded-xl border border-white/5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Info size={12} className="text-white/30" />
                <span className="text-[10px] font-semibold text-white/40 uppercase tracking-wider">Webhook Configuration</span>
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(window.location.origin + '/api/whatsapp/webhook/' + activeConnection.id)}
                className="text-[9px] text-white/30 hover:text-white transition-colors"
                title="Copy webhook URL"
              >
                Copy URL
              </button>
            </div>
            <input
              readOnly
              className="w-full text-[9px] bg-black/20 border border-white/5 rounded px-2 py-1 text-white/60 focus:outline-none break-all"
              value={`${window.location.origin}/api/whatsapp/webhook/${activeConnection.id}`}
            />
            <div className="mt-2 flex items-center gap-2">
              <input
                readOnly
                type="password"
                className="flex-1 text-[9px] bg-black/20 border border-white/5 rounded px-2 py-1 text-white/60 focus:outline-none font-mono"
                value={activeConnection.id}
              />
              <button
                onClick={() => copyToClipboard(activeConnection.id, 'webhook_url')}
                className="px-1.5 h-5 rounded bg-white/5 hover:bg-white/10 text-white/30 hover:text-white transition-colors"
                title="Copy"
              >
                {copiedToken ? <Check size={9} className="text-success" /> : <Copy size={9} />}
              </button>
            </div>
            <p className="text-[9px] text-white/20 mt-1.5">
              1. Add this URL to your WhatsApp Business webhook settings
              <br />
              2. Set the verify token to your connection webhook token
            </p>
          </motion.div>
        </div>
      )}

      {/* Example messages + Quick parse */}
      <div className="mb-4">
        <details className="group">
          <summary className="flex items-center justify-between cursor-pointer text-xs text-white/50 hover:text-white/70 transition-colors">
            <span className="flex items-center gap-1.5">
              <Info size={11} /> Example WhatsApp messages
            </span>
            <ArrowRight size={11} className="transition-transform group-open:rotate-90 text-white/20" />
          </summary>
          <div className="mt-2 space-y-1.5 text-[10px] text-white/30">
            <div className="glass p-2 rounded-lg border border-white/5">
              "PKR 500 received from Ali for dinner yesterday"
              <span className="block mt-0.5 text-success">→ Income: Rs.500 · Category: income</span>
            </div>
            <div className="glass p-2 rounded-lg border border-white/5">
              "Sent Rs. 1,500 to Ahmed for rent"
              <span className="block mt-0.5 text-danger">→ Expense: Rs.1,500 · Category: bills</span>
            </div>
            <div className="glass p-2 rounded-lg border border-white/5">
              "Aaj 300 Rupay milay hain neighbour se"
              <span className="block mt-0.5 text-success">→ Income: Rs.300 · Category: income (Roman Urdu)</span>
            </div>
          </div>
        </details>
      </div>

      {/* Recent WhatsApp Transactions */}
      {transactions && transactions.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-white/50">Recent WhatsApp Transactions</p>
            <span className="text-[9px] text-white/20">{transactions.length} total</span>
          </div>
          <div className="space-y-2">
            {(transactions as any[]).slice(0, 5).map((t: any) => {
              const isIncome = t.transaction_type === 'income'
              return (
                <div key={t.id} className="flex items-center gap-2.5 py-2 px-2.5 rounded-xl border border-white/5 hover:bg-white/[0.02] transition-colors">
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    isIncome ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
                  }`}>
                    {isIncome ? '↑' : '↓'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white/75 truncate">{t.description || t.category_or_source}</p>
                    <p className="text-[9px] text-white/30">{formatDate(t.date)}</p>
                  </div>
                  <span className={`text-xs font-bold flex-shrink-0 ${isIncome ? 'text-success' : 'text-danger'}`}>
                    {isIncome ? '+' : '-'}Rs.{formatNumber(parseFloat(t.amount))}
                  </span>
                </div>
              )
            })}
          </div>
          {transactions.length > 5 && (
            <button
              onClick={() => navigate('/dashboard/whatsapp-chat')}
              className="text-[10px] text-primary hover:text-secondary transition-colors mt-2 w-full"
            >
              View all →
            </button>
          )}
        </div>
      )}

      {/* Recent messages */}
      {messages && messages.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-white/50">Recent Messages</p>
            <span className="text-[9px] text-white/20">{messages.length} total</span>
          </div>
          <div className="space-y-1.5">
            {(messages as any[]).slice(0, 4).map((m: any) => {
              const parsed = m.parsed_amount
              return (
                <div key={m.id} className="glass p-2.5 rounded-xl border border-white/5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] text-white/40 truncate">{m.body || '(media message)'}</p>
                    <span className="text-[9px] text-white/20 flex-shrink-0">{formatDate(m.received_at)}</span>
                  </div>
                  {parsed && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded ${
                        m.transaction_type === 'income' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
                      }`}>
                        {m.transaction_type} · Rs.{formatNumber(parseFloat(m.parsed_amount))}
                      </span>
                      {m.transaction_created && (
                        <span className="text-[9px] text-success">✓ Transaction created</span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!activeConnection && !connectionsLoading && (
        <div className="text-center py-6 text-white/20">
          <MessageCircle size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-xs">No WhatsApp connection yet.</p>
          <p className="text-[10px] mt-1">
            Type transactions in chat — auto-parsed & recorded!
          </p>
          <button
            type="button"
            onClick={goToChat}
            className="inline-flex items-center gap-1.5 mt-3 text-[11px] font-semibold px-4 py-2 rounded-xl bg-gradient-to-r from-success to-emerald-600 text-white hover:shadow-lg hover:shadow-success/25 transition-all"
          >
            <Smartphone size={12} /> Open Chat Now
          </button>
        </div>
      )}

      {connectionsLoading && (
        <div className="flex items-center justify-center py-6 text-white/20">
          <Loader2 size={16} className="animate-spin mr-2" />
          <span className="text-xs">Loading connections...</span>
        </div>
      )}

      {!transactions && !messages && activeConnection && (
        <div className="text-center py-4 text-white/20">
          <p className="text-xs">No transactions yet. Send a message to your WhatsApp number!</p>
        </div>
      )}

      {/* Connect Modal */}
      <AnimatePresence>
        {showConnectModal && createPortal(
          <ConnectModal
            key="connect-modal"
            show={showConnectModal}
            onClose={() => setShowConnectModal(false)}
            onSubmit={(data: any) => connectMutation.mutate(data)}
            isSubmitting={connectMutation.isPending}
            activeConnection={activeConnection}
          />,
          document.body
        )}
      </AnimatePresence>
    </div>
  )
}

// --- Connect Modal ---

interface ConnectModalProps {
  show: boolean
  onClose: () => void
  onSubmit: (data: any) => void
  isSubmitting: boolean
  activeConnection: WhatsAppConnection | undefined
}

function ConnectModal({ show, onClose, onSubmit, isSubmitting, activeConnection }: ConnectModalProps) {
  const [phone, setPhone] = useState('')
  const [phoneId, setPhoneId] = useState('')
  const [businessId, setBusinessId] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [provider, setProvider] = useState('meta')

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={() => !isSubmitting && onClose()}
    >
      <motion.div
        initial={{ scale: 0.92, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, y: 20 }}
        className="card w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 px-5 py-4 border-b border-white/5">
          <h3 className="font-bold text-sm">
            {activeConnection ? 'Reconfigure WhatsApp' : 'Connect WhatsApp'}
          </h3>
          <button onClick={() => !isSubmitting && onClose()} className="text-white/30 hover:text-white">
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {activeConnection && (
            <div className="glass p-2.5 rounded-xl border border-success/20">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-success" />
                <span className="text-xs text-success">Currently connected: {activeConnection.phone_number}</span>
              </div>
              <p className="text-[9px] text-white/30 mt-1">
                Reconnecting will deactivate your current connection.
              </p>
            </div>
          )}

          <div>
            <label className="label text-xs">Provider</label>
            <select
              value={provider}
              onChange={e => setProvider(e.target.value)}
              className="input text-sm"
            >
              <option value="meta">Meta WhatsApp Business</option>
              <option value="twilio" disabled>Twilio (Coming Soon)</option>
            </select>
          </div>

          <div>
            <label className="label text-xs">Phone Number (E.164)</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              className="input text-sm"
              placeholder="+923001234567"
            />
            <p className="text-[10px] text-white/30 mt-1">
              Your WhatsApp Business phone number, including country code.
            </p>
          </div>

          <div>
            <label className="label text-xs">Phone Number ID</label>
            <input
              type="text"
              value={phoneId}
              onChange={e => setPhoneId(e.target.value)}
              className="input text-sm"
              placeholder="123456789012345"
            />
            <p className="text-[10px] text-white/30 mt-1">
              From Meta Business Manager → WhatsApp Accounts → Phone Numbers.
            </p>
          </div>

          <div>
            <label className="label text-xs">Business Account ID</label>
            <input
              type="text"
              value={businessId}
              onChange={e => setBusinessId(e.target.value)}
              className="input text-sm"
              placeholder="123456789012345"
            />
            <p className="text-[10px] text-white/30 mt-1">
              From Meta Business Manager → WhatsApp Accounts.
            </p>
          </div>

          <div>
            <label className="label text-xs">App Secret (Optional)</label>
            <input
              type="password"
              value={appSecret}
              onChange={e => setAppSecret(e.target.value)}
              className="input text-sm"
              placeholder="Meta App Secret from Business Manager → Settings → Basic"
            />
            <p className="text-[10px] text-white/30 mt-1">
              Enables webhook signature validation (X-Hub-Signature-256). Recommended for production.
            </p>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-warning/5 border border-warning/10">
            <AlertCircle size={14} className="text-warning flex-shrink-0" />
            <p className="text-[10px] text-warning/80">
              After connecting, configure your Meta webhook to point to the URL shown in your dashboard.
            </p>
          </div>
        </div>

        <div className="flex gap-3 px-5 py-4 border-t border-white/5">
          <button
            onClick={() => !isSubmitting && onClose()}
            className="btn-secondary flex-1 text-sm py-2.5"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              if (!phone || !phoneId || !businessId) {
                toast.error('Please fill in all fields')
                return
              }
              onSubmit({
                phone_number: phone,
                phone_number_id: phoneId,
                business_account_id: businessId,
                provider: provider,
                app_secret: appSecret,
              })
            }}
            disabled={isSubmitting}
            className="btn-primary flex-1 text-sm py-2.5"
          >
            {isSubmitting ? (
              <div className="flex items-center justify-center gap-1.5">
                <Loader2 size={12} className="animate-spin" />
                Connecting...
              </div>
            ) : 'Create Connection'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
