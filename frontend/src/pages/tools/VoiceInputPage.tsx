import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Mic, MicOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

interface Transcript {
  id: number
  text: string
  amount?: string
  category?: string
  timestamp: Date
}

export default function VoiceInputPage() {
  useSeo('Voice Input — Speak Your Expenses | AI Finance Tracker', 'Log expenses by speaking in English or Urdu. AI-powered voice recognition for Pakistani finance tracking.', '/voice-input')

  const [isListening, setIsListening] = useState(false)
  const [transcripts, setTranscripts] = useState<Transcript[]>([])
  const [interimText, setInterimText] = useState('')
  const [supported, setSupported] = useState(true)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      setSupported(false)
      return
    }
    const recognition = new SpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-PK'

    recognition.onresult = (event: any) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          const amountMatch = transcript.match(/(\d+[\d,]*)\s*(rupees|rs|peesay|rupay)?/i)
          setTranscripts(prev => [...prev, {
            id: Date.now(),
            text: transcript,
            amount: amountMatch ? amountMatch[1] : undefined,
            timestamp: new Date(),
          }])
          setInterimText('')
        } else {
          interim += transcript
        }
      }
      setInterimText(interim)
    }

    recognition.onerror = () => setIsListening(false)
    recognition.onend = () => setIsListening(false)
    recognitionRef.current = recognition

    return () => { recognition.abort() }
  }, [])

  const toggleListening = () => {
    if (!recognitionRef.current) return
    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      recognitionRef.current.start()
      setIsListening(true)
    }
  }

  const examplePhrases = [
    '"Chai 50 rupees"',
    '"Lunch 350"',
    '"Uber ride 200pees"',
    '"Grocery 1200"',
  ]

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-rose-500 to-pink-600 rounded-2xl flex items-center justify-center shadow-lg shadow-rose-500/25">
            <Mic size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🎙️ Voice Input</h1>
            <p className="text-white/40 text-sm">Speak your expenses — AI listens and logs</p>
          </div>
        </div>
      </motion.div>

      {!supported && (
        <div className="card border border-red-500/20 mb-6">
          <div className="flex items-center gap-3 text-red-400">
            <AlertCircle size={18} />
            <p className="text-sm">Voice input is not supported in this browser. Try Chrome or Edge.</p>
          </div>
        </div>
      )}

      {/* Mic button */}
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center mb-8">
        <button
          onClick={toggleListening}
          disabled={!supported}
          className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 ${
            isListening
              ? 'bg-red-500/20 border-2 border-red-500 shadow-lg shadow-red-500/30 animate-pulse'
              : 'bg-white/5 border-2 border-white/15 hover:border-white/30 hover:bg-white/8'
          }`}
        >
          {isListening ? <MicOff size={36} className="text-red-400" /> : <Mic size={36} className="text-white/70" />}
        </button>
        <p className="text-white/40 text-sm mt-3">
          {isListening ? 'Listening... tap to stop' : 'Tap to start speaking'}
        </p>
      </motion.div>

      {/* Interim text */}
      {interimText && (
        <div className="card border border-white/10 mb-4">
          <div className="flex items-center gap-2">
            <Loader2 size={14} className="text-amber-400 animate-spin" />
            <p className="text-white/50 text-sm italic">{interimText}</p>
          </div>
        </div>
      )}

      {/* Example phrases */}
      {transcripts.length === 0 && !interimText && (
        <div className="card mb-6">
          <h2 className="font-bold text-sm mb-3">Try saying:</h2>
          <div className="flex flex-wrap gap-2">
            {examplePhrases.map((phrase, i) => (
              <span key={i} className="text-xs px-3 py-1.5 rounded-full bg-white/5 border border-white/8 text-white/50">{phrase}</span>
            ))}
          </div>
        </div>
      )}

      {/* Transcripts */}
      {transcripts.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-bold text-sm mb-3 text-white/60">Logged Expenses</h2>
          {transcripts.map(t => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="card flex items-center gap-3">
              <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{t.text}</p>
                {t.amount && <p className="text-xs text-emerald-400 font-bold">₨{t.amount}</p>}
              </div>
              <span className="text-white/25 text-xs flex-shrink-0">{t.timestamp.toLocaleTimeString()}</span>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
