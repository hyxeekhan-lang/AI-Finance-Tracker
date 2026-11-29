import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Check, X, Loader2, MessageCircle, Sparkles, TrendingUp, TrendingDown, Clock, Trash2, Lightbulb } from 'lucide-react'
import { whatsappAPI } from '../../services/api'
import toast from 'react-hot-toast'

interface ParsedTxn {
  is_transaction: boolean
  type: 'income' | 'expense' | 'unknown'
  amount: number
  date: string
  description: string
  category: string
  sender: string
  currency: string
  recurring: boolean
}

interface ChatMessage {
  id: string
  role: 'user' | 'system' | 'success' | 'error'
  text: string
  parsed?: ParsedTxn
  timestamp: Date
  confirmed?: boolean
}

const EXAMPLE_MESSAGES = [
  'Spent PKR 500 on biryani',
  'Paid Rs. 1500 rent to Ahmed',
  'Rs. 300 spent on tea today',
  'Received Rs. 5000 salary from company',
  'Sent Rs. 200 to Ali for groceries',
  'Monthly subscription Rs 800 paid Netflix',
  'Freelance ka 10000 PKR mila',
  'Uber ka Rs. 350 laga',
]

const CATEGORY_ICONS: Record<string, string> = {
  food: '🍔', transport: '🚗', shopping: '🛒', bills: '💡',
  health: '🏥', education: '📚', entertainment: '🎬', salary: '💰',
  freelance: '💻', business: '🏪', investment: '📈', gift: '🎁', other: '📌',
}

function generateId() {
  return Math.random().toString(36).substring(2, 10)
}

function formatTime(date: Date) {
  return date.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })
}

function formatNumber(n: number) {
  return new Intl.NumberFormat('en-PK').format(n)
}

export default function WhatsAppChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'system',
      text: 'Type your transaction in natural language (English or Roman Urdu). I\'ll auto-detect the amount, type, and category.',
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState('')
  const [isParsing, setIsParsing] = useState(false)
  const [isAdding, setIsAdding] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  const handleParse = async () => {
    const text = input.trim()
    if (!text || isParsing) return

    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      text,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsParsing(true)

    try {
      const res = await whatsappAPI.parse(text)
      const data = res.data
      const parsed: ParsedTxn = data.parsed

      if (parsed.is_transaction && parsed.amount > 0) {
        const previewMsg: ChatMessage = {
          id: generateId(),
          role: 'system',
          text: `Detected: ${parsed.type === 'income' ? '📈 Income' : '📉 Expense'} of ₨${formatNumber(parsed.amount)}`,
          parsed,
          timestamp: new Date(),
        }
        setMessages(prev => [...prev, previewMsg])
      } else {
        setMessages(prev => [...prev, {
          id: generateId(),
          role: 'error',
          text: 'Could not detect a transaction. Try something like "Spent PKR 500 on lunch" or "Received Rs. 1000 from Ali".',
          timestamp: new Date(),
        }])
      }
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.response?.data?.error || 'Failed to parse message'
      setMessages(prev => [...prev, {
        id: generateId(),
        role: 'error',
        text: errMsg,
        timestamp: new Date(),
      }])
    } finally {
      setIsParsing(false)
      inputRef.current?.focus()
    }
  }

  const handleConfirm = async (msgId: string, text: string) => {
    setIsAdding(msgId)
    try {
      const res = await whatsappAPI.quickAdd(text)
      const data = res.data

      setMessages(prev => prev.map(m =>
        m.id === msgId ? { ...m, confirmed: true } : m
      ))

      setMessages(prev => [...prev, {
        id: generateId(),
        role: 'success',
        text: data.message || `₨${formatNumber(data.transaction.amount)} ${data.transaction.type} recorded!`,
        timestamp: new Date(),
      }])

      toast.success(data.message || 'Transaction recorded!')
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || 'Failed to add transaction'
      setMessages(prev => [...prev, {
        id: generateId(),
        role: 'error',
        text: errMsg,
        timestamp: new Date(),
      }])
      toast.error(errMsg)
    } finally {
      setIsAdding(null)
    }
  }

  const handleExample = (example: string) => {
    setInput(example)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleParse()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 rounded-t-2xl" style={{ background: 'var(--bg-card)' }}>
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-success to-emerald-600 flex items-center justify-center shadow-lg shadow-success/20">
          <MessageCircle size={18} className="text-white" />
        </div>
        <div className="flex-1">
          <h1 className="font-bold text-sm text-white">Quick Add Transaction</h1>
          <p className="text-[10px] text-white/35">Type in English or Roman Urdu — auto-parsed & recorded</p>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
          <span className="text-[10px] text-success/70">Active</span>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3" style={{ background: 'var(--bg-app)' }}>
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.2 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {/* User message bubble */}
              {msg.role === 'user' && (
                <div className="max-w-[80%]">
                  <div className="bg-gradient-to-br from-primary to-secondary text-white px-4 py-2.5 rounded-2xl rounded-br-md shadow-lg shadow-primary/10">
                    <p className="text-sm leading-relaxed">{msg.text}</p>
                  </div>
                  <p className="text-[9px] text-white/20 mt-1 text-right">{formatTime(msg.timestamp)}</p>
                </div>
              )}

              {/* System preview with confirm button */}
              {msg.role === 'system' && msg.parsed && !msg.confirmed && (
                <div className="max-w-[85%]">
                  <div className="glass rounded-2xl rounded-bl-md border border-white/8 overflow-hidden shadow-lg">
                    {/* Type badge + amount */}
                    <div className={`px-4 py-3 ${msg.parsed.type === 'income' ? 'bg-success/8' : 'bg-danger/8'}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {msg.parsed.type === 'income'
                            ? <TrendingUp size={16} className="text-success" />
                            : <TrendingDown size={16} className="text-danger" />
                          }
                          <span className={`text-xs font-bold ${msg.parsed.type === 'income' ? 'text-success' : 'text-danger'}`}>
                            {msg.parsed.type === 'income' ? 'Income' : 'Expense'}
                          </span>
                        </div>
                        <span className={`text-lg font-black ${msg.parsed.type === 'income' ? 'text-success' : 'text-danger'}`}>
                          ₨{formatNumber(msg.parsed.amount)}
                        </span>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="px-4 py-3 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-white/50">
                        <span>{CATEGORY_ICONS[msg.parsed.category] || '📌'}</span>
                        <span className="capitalize">{msg.parsed.category}</span>
                        <span className="text-white/20">•</span>
                        <Clock size={10} />
                        <span>{msg.parsed.date || 'Today'}</span>
                      </div>
                      {msg.parsed.description && (
                        <p className="text-[11px] text-white/35 truncate">{msg.parsed.description}</p>
                      )}
                      {msg.parsed.sender && msg.parsed.sender !== 'WhatsApp' && (
                        <p className="text-[10px] text-white/25">
                          {msg.parsed.type === 'income' ? 'From' : 'To'}: {msg.parsed.sender}
                        </p>
                      )}
                    </div>

                    {/* Confirm / Cancel buttons */}
                    <div className="px-4 py-2.5 border-t border-white/5 flex gap-2">
                      <button
                        onClick={() => handleConfirm(msg.id, msg.text)}
                        disabled={isAdding === msg.id}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                          msg.parsed.type === 'income'
                            ? 'bg-success/15 text-success hover:bg-success/25 border border-success/20'
                            : 'bg-danger/15 text-danger hover:bg-danger/25 border border-danger/20'
                        }`}
                      >
                        {isAdding === msg.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Check size={12} />
                        )}
                        {isAdding === msg.id ? 'Adding...' : 'Confirm & Add'}
                      </button>
                      <button
                        onClick={() => setMessages(prev => prev.map(m =>
                          m.id === msg.id ? { ...m, confirmed: true } : m
                        ))}
                        className="px-3 py-2 rounded-xl text-xs text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="text-[9px] text-white/20 mt-1">{formatTime(msg.timestamp)}</p>
                </div>
              )}

              {/* Confirmed system message */}
              {msg.role === 'system' && msg.parsed && msg.confirmed && (
                <div className="max-w-[80%]">
                  <div className="glass rounded-2xl rounded-bl-md border border-white/5 px-4 py-2.5 opacity-60">
                    <div className="flex items-center gap-2">
                      <Check size={12} className="text-white/30" />
                      <p className="text-xs text-white/40 line-through">{msg.text}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* System text message (no parsed data) */}
              {msg.role === 'system' && !msg.parsed && (
                <div className="max-w-[80%]">
                  <div className="glass rounded-2xl rounded-bl-md border border-white/5 px-4 py-2.5">
                    <div className="flex items-start gap-2">
                      <Sparkles size={12} className="text-primary mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-white/50 leading-relaxed">{msg.text}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Success message */}
              {msg.role === 'success' && (
                <div className="max-w-[80%]">
                  <div className="bg-success/10 border border-success/20 rounded-2xl rounded-bl-md px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <Check size={14} className="text-success" />
                      <p className="text-xs text-success font-medium">{msg.text}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Error message */}
              {msg.role === 'error' && (
                <div className="max-w-[80%]">
                  <div className="bg-danger/10 border border-danger/20 rounded-2xl rounded-bl-md px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <X size={14} className="text-danger" />
                      <p className="text-xs text-danger/80">{msg.text}</p>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Parsing indicator */}
        {isParsing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="glass rounded-2xl rounded-bl-md border border-white/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-[10px] text-white/30">Parsing...</span>
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Examples (show only when few messages) */}
      {messages.length <= 2 && (
        <div className="px-4 py-2 border-t border-white/5" style={{ background: 'var(--bg-card)' }}>
          <div className="flex items-center gap-1.5 mb-2">
            <Lightbulb size={10} className="text-warning" />
            <span className="text-[10px] text-white/30 font-medium">Try an example:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_MESSAGES.slice(0, 4).map((ex, i) => (
              <button
                key={i}
                onClick={() => handleExample(ex)}
                className="text-[10px] px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white/70 border border-white/5 transition-all"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className="px-4 py-3 border-t border-white/5 rounded-b-2xl" style={{ background: 'var(--bg-card)' }}>
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder='e.g. "Spent PKR 500 on biryani"'
            disabled={isParsing}
            className="flex-1 bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-sm text-white/80 placeholder-white/25 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20 transition-all"
          />
          <button
            onClick={handleParse}
            disabled={!input.trim() || isParsing}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              input.trim() && !isParsing
                ? 'bg-gradient-to-br from-primary to-secondary text-white shadow-lg shadow-primary/20 hover:shadow-primary/40'
                : 'bg-white/5 text-white/20 cursor-not-allowed'
            }`}
          >
            {isParsing ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
          </button>
        </div>
        <p className="text-[9px] text-white/20 mt-1.5 text-center">
          Supports English & Roman Urdu • PKR amounts • Auto category detection
        </p>
      </div>
    </div>
  )
}
