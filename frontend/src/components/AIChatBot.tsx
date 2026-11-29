import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Brain, X, Send, Sparkles, ChevronDown, Trash2, Lock, Crown, ArrowRight } from 'lucide-react'
import { aiAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import UpgradeModal from './UpgradeModal'

interface Message {
  id: number
  role: 'user' | 'ai'
  text: string
  time: string
}

const QUICK_CHIPS = [
  '💰 How can I save more money?',
  '📊 Where am I spending the most?',
  '🔮 Forecast for next month?',
  '⚠️ Am I overspending?',
  '🏆 What is my financial health score?',
  '📋 Give me this month\'s summary',
  '🎯 Help me plan a savings goal',
  '📈 How can I grow my savings?',
]

const INITIAL_MESSAGE: Message = {
  id: 0,
  role: 'ai',
  text: '👋 Hi! I\'m your AI Finance Assistant.\n\nAsk me anything about your spending, savings, or predictions. Try one of the quick questions below!',
  time: '',
}

function now() {
  return new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-4 py-3">
      {[0, 1, 2].map(i => (
        <motion.div
          key={i}
          className="w-2 h-2 rounded-full bg-primary/60"
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  )
}

// Render **bold**, _italic_, • bullets, and line breaks
function RichText({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <>
      {lines.map((line, i) => {
        const isBullet = line.startsWith('• ') || line.startsWith('- ')
        const content = isBullet ? line.slice(2) : line

        // Parse **bold** and _italic_ inline
        const tokens = content.split(/(\*\*[^*]+\*\*|_[^_]+_)/g)
        const rendered = tokens.map((tok, j) => {
          if (tok.startsWith('**') && tok.endsWith('**'))
            return <strong key={j} className="font-bold text-white">{tok.slice(2, -2)}</strong>
          if (tok.startsWith('_') && tok.endsWith('_'))
            return <em key={j} className="italic text-white/60">{tok.slice(1, -1)}</em>
          return <span key={j}>{tok}</span>
        })

        return (
          <span key={i}>
            {isBullet && <span className="text-primary mr-1.5">•</span>}
            {rendered}
            {i < lines.length - 1 && <br />}
          </span>
        )
      })}
    </>
  )
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user'
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-2`}
    >
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center flex-shrink-0 mr-2 mt-0.5 shadow-md shadow-primary/30">
          <Brain size={13} className="text-white" />
        </div>
      )}
      <div className={`max-w-[80%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div
          className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
            isUser
              ? 'bg-gradient-to-br from-primary to-secondary text-white rounded-br-sm'
              : 'bg-white/[0.06] border border-white/10 text-white/85 rounded-bl-sm'
          }`}
        >
          {isUser ? msg.text : <RichText text={msg.text} />}
        </div>
        {msg.time && <p className="text-white/20 text-[9px] mt-1 px-1">{msg.time}</p>}
      </div>
    </motion.div>
  )
}

export default function AIChatBot() {
  const { user } = useAuthStore()
  const [open, setOpen]         = useState(false)
  const [input, setInput]       = useState('')
  const [messages, setMessages] = useState<Message[]>([
    { ...INITIAL_MESSAGE, time: now() },
  ])
  const [typing, setTyping]     = useState(false)
  const [unread, setUnread]     = useState(0)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const bottomRef               = useRef<HTMLDivElement>(null)
  const inputRef                = useRef<HTMLInputElement>(null)
  const nextId                  = useRef(1)

  const isPro = user?.is_pro === true

  useEffect(() => {
    if (open) {
      setUnread(0)
      setTimeout(() => inputRef.current?.focus(), 200)
    }
  }, [open])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  function clearChat() {
    setMessages([{ ...INITIAL_MESSAGE, time: now() }])
    nextId.current = 1
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || typing) return
    setInput('')

    const userMsg: Message = { id: nextId.current++, role: 'user', text: trimmed, time: now() }
    setMessages(prev => [...prev, userMsg])
    setTyping(true)

    try {
      const res = await aiAPI.chat(trimmed)
      const aiMsg: Message = {
        id: nextId.current++,
        role: 'ai',
        text: res.data.response || 'Sorry, I could not process that.',
        time: now(),
      }
      setMessages(prev => [...prev, aiMsg])
      if (!open) setUnread(u => u + 1)
    } catch {
      setMessages(prev => [
        ...prev,
        { id: nextId.current++, role: 'ai', text: '⚠️ Could not reach AI service. Make sure the backend is running.', time: now() },
      ])
    } finally {
      setTyping(false)
    }
  }

  return (
    <>
      {/* Holographic ring keyframes */}
      <style>{`
        @keyframes aichat-ring-pulse1 {
          0% { transform: translate(-50%,-50%) scale(0.7); opacity: 0.55; }
          50% { transform: translate(-50%,-50%) scale(1.15); opacity: 0.18; }
          100% { transform: translate(-50%,-50%) scale(0.7); opacity: 0.55; }
        }
        @keyframes aichat-ring-pulse2 {
          0% { transform: translate(-50%,-50%) scale(0.85); opacity: 0.4; }
          50% { transform: translate(-50%,-50%) scale(1.3); opacity: 0.1; }
          100% { transform: translate(-50%,-50%) scale(0.85); opacity: 0.4; }
        }
        @keyframes aichat-ring-pulse3 {
          0% { transform: translate(-50%,-50%) scale(1); opacity: 0.3; }
          50% { transform: translate(-50%,-50%) scale(1.5); opacity: 0.06; }
          100% { transform: translate(-50%,-50%) scale(1); opacity: 0.3; }
        }
        @keyframes aichat-ring-spin {
          from { transform: translate(-50%,-50%) rotate(0deg); }
          to { transform: translate(-50%,-50%) rotate(360deg); }
        }
      `}</style>

      {/* ── Chat Panel ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1,    y: 0  }}
            exit  ={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="fixed inset-0 rounded-none sm:inset-auto sm:right-5 sm:bottom-24 sm:w-[370px] sm:h-[540px] sm:rounded-2xl border-0 sm:border border-white/[0.08] shadow-2xl shadow-black/70 z-[60] flex flex-col overflow-hidden"
            style={{ background: 'linear-gradient(180deg, #0c0c1a 0%, #080810 100%)' }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3 flex-shrink-0 border-b border-white/[0.06]"
              style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.10))' }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30 relative">
                  <Brain size={16} className="text-white" />
                  {!isPro && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-[#0c0c1a]" />}
                  {isPro && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0c0c1a]" />}
                </div>
                <div>
                  <p className="font-bold text-sm text-white leading-tight">AI Finance Assistant</p>
                  <p className="text-[10px] text-white/40">{isPro ? 'Gemini AI · Real-time data' : 'Upgrade to unlock'}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {isPro && (
                  <button
                    onClick={clearChat}
                    title="Clear chat"
                    className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center transition-colors"
                  >
                    <Trash2 size={12} className="text-white/40 hover:text-white/70" />
                  </button>
                )}
                <button
                  onClick={() => setOpen(false)}
                  className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center transition-colors"
                >
                  <ChevronDown size={14} className="text-white/50" />
                </button>
              </div>
            </div>

            {/* ── Upgrade Prompt (Free Users) ── */}
            {!isPro ? (
              <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.1 }}
                  className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center mb-5"
                >
                  <Lock size={32} className="text-amber-400" />
                </motion.div>

                <motion.h3
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-lg font-black text-white mb-2"
                >
                  Upgrade to Use AI Chat
                </motion.h3>

                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="text-sm text-white/45 leading-relaxed mb-6 max-w-[260px]"
                >
                  AI Finance Assistant is a <span className="text-amber-400 font-semibold">Pro feature</span>. Upgrade now to get AI-powered insights about your money.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="space-y-2 w-full max-w-[260px] mb-5"
                >
                  {[
                    '💬 Chat in any language (Urdu, English…)',
                    '📊 Real-time spending analysis',
                    '🔮 AI-powered predictions',
                    '🎯 Personalized savings tips',
                  ].map((feature, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-white/50">
                      <span>{feature}</span>
                    </div>
                  ))}
                </motion.div>

                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  onClick={() => setShowUpgrade(true)}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-sm shadow-lg shadow-amber-500/25 hover:shadow-xl hover:shadow-amber-500/30 transition-shadow"
                >
                  <Crown size={16} />
                  Upgrade Now
                  <ArrowRight size={14} />
                </motion.button>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="text-[10px] text-white/20 mt-3"
                >
                  Starting from ₨499/month
                </motion.p>
              </div>
            ) : (
              <>
                {/* ── Chat Messages (Pro Users) ── */}
                <div className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                  {messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)}
                  {typing && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-start"
                    >
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center mr-2 flex-shrink-0 shadow-md shadow-primary/30">
                        <Brain size={13} className="text-white" />
                      </div>
                      <div className="bg-white/[0.06] border border-white/10 rounded-2xl rounded-bl-sm">
                        <TypingDots />
                      </div>
                    </motion.div>
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Quick chips — horizontal scroll */}
                <div className="px-3 pb-2 flex-shrink-0">
                  <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-0.5" style={{ scrollbarWidth: 'none' }}>
                    {QUICK_CHIPS.map((chip, i) => (
                      <button
                        key={i}
                        onClick={() => sendMessage(chip)}
                        disabled={typing}
                        className="flex-shrink-0 text-[10px] px-2.5 py-1.5 rounded-xl border border-primary/25 text-primary/80 hover:bg-primary/10 hover:border-primary/50 transition-all disabled:opacity-40 whitespace-nowrap"
                        style={{ background: 'rgba(99,102,241,0.05)' }}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Input */}
                <div className="flex-shrink-0 px-3 pb-3 pt-1 border-t border-white/[0.06]">
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.10] px-3 py-2.5 transition-all focus-within:border-primary/40"
                    style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <input
                      ref={inputRef}
                      value={input}
                      onChange={e => setInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
                      placeholder="Ask me anything, in any language..."
                      className="flex-1 bg-transparent text-base sm:text-xs text-white placeholder-white/25 outline-none"
                    />
                    <motion.button
                      onClick={() => sendMessage(input)}
                      disabled={!input.trim() || typing}
                      whileTap={{ scale: 0.9 }}
                      className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center flex-shrink-0 disabled:opacity-30 hover:shadow-md hover:shadow-primary/30 transition-all"
                    >
                      <Send size={12} className="text-white" />
                    </motion.button>
                  </div>
                  <p className="text-center text-white/15 text-[9px] mt-1.5">Powered by your real financial data</p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Floating Button ── */}
      <motion.button
        onClick={() => setOpen(o => !o)}
        className="fixed z-50 flex items-center justify-center cursor-pointer"
        style={{
          bottom: 'max(1rem, env(safe-area-inset-bottom, 1rem))',
          right: 'max(1rem, env(safe-area-inset-right, 1rem))',
          width: 'clamp(56px, 8vw, 72px)',
          height: 'clamp(56px, 8vw, 72px)',
          background: 'transparent',
          border: 'none',
          padding: 0,
        }}
        animate={!open ? {
          y: [0, -8, 0],
          rotate: [0, -3, 0, 3, 0],
        } : {}}
        transition={!open ? {
          y: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
        } : {}}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        title={isPro ? 'AI Finance Assistant' : 'Upgrade to unlock AI Chat'}
      >
        {/* Holographic rings — behind the robot */}
        {!open && (
          <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 0 }}>
            <div style={{
              position: 'absolute', top: '50%', left: '50%',
              width: '130%', height: '130%',
              borderRadius: '50%',
              border: '1.5px solid rgba(0, 255, 220, 0.45)',
              boxShadow: '0 0 12px 2px rgba(0, 255, 220, 0.15), inset 0 0 12px 2px rgba(0, 255, 220, 0.08)',
              animation: 'aichat-ring-pulse1 3s ease-in-out infinite',
            }} />
            <div style={{
              position: 'absolute', top: '50%', left: '50%',
              width: '165%', height: '165%',
              borderRadius: '50%',
              border: '1px solid rgba(57, 255, 100, 0.3)',
              boxShadow: '0 0 16px 3px rgba(57, 255, 100, 0.1), inset 0 0 10px 2px rgba(57, 255, 100, 0.05)',
              animation: 'aichat-ring-pulse2 4s ease-in-out infinite 0.8s',
            }} />
            <div style={{
              position: 'absolute', top: '50%', left: '50%',
              width: '200%', height: '200%',
              borderRadius: '50%',
              border: '0.8px solid rgba(0, 220, 180, 0.2)',
              boxShadow: '0 0 20px 4px rgba(0, 220, 180, 0.07)',
              animation: 'aichat-ring-pulse3 5s ease-in-out infinite 1.6s',
            }} />
            <div style={{
              position: 'absolute', top: '50%', left: '50%',
              width: '200%', height: '200%',
              borderRadius: '50%',
              border: '0.5px solid rgba(0, 255, 200, 0.08)',
              animation: 'aichat-ring-spin 20s linear infinite',
            }} />
          </div>
        )}

        <AnimatePresence mode="wait">
          {open ? (
            <motion.div key="close" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="relative" style={{ zIndex: 1 }}>
              <img src="/guide-robot.png" alt="Close chat" className="w-full h-full object-contain" />
              <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-red-500 flex items-center justify-center shadow-lg">
                <X size={14} className="text-white" />
              </span>
            </motion.div>
          ) : (
            <motion.div key="bot" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} style={{ zIndex: 1 }}>
              <img src="/guide-robot.png" alt="AI Finance Assistant" className="w-full h-full object-contain" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unread badge */}
        <AnimatePresence>
          {unread > 0 && !open && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center border-2 border-black"
              style={{ zIndex: 2 }}
            >
              {unread}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* ── Upgrade Modal ── */}
      <AnimatePresence>
        {showUpgrade && (
          <UpgradeModal plan="pro" onClose={() => setShowUpgrade(false)} />
        )}
      </AnimatePresence>
    </>
  )
}
