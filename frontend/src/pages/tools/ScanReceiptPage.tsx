import { useState, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, Upload, ScanLine, CheckCircle, RotateCcw, Sparkles, AlertCircle, Crown, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import api, { transactionAPI } from '../../services/api'
import useSeo from '../../hooks/useSeo'
import { useAuthStore } from '../../store/authStore'

const CATEGORIES = [
  ['food', 'Food & Dining'], ['transport', 'Transport'], ['shopping', 'Shopping'],
  ['bills', 'Bills & Utilities'], ['health', 'Health'], ['education', 'Education'],
  ['entertainment', 'Entertainment'], ['other', 'Other'],
]

// compress the image in the browser — stays within the serverless 4 MB limit
function compressImage(file: File, maxDim = 1280): Promise<{ b64: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(maxDim / Math.max(img.width, img.height), 1)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve({ b64: canvas.toDataURL('image/jpeg', 0.85), mime: 'image/jpeg' })
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

const SCAN_MSGS = ['Reading your receipt...', 'Extracting amount and items...', 'Detecting category...']

export default function ScanReceiptPage() {
  useSeo('Receipt Scanner (OCR) — Photo to Expense | AI Finance Tracker', 'Scan receipts with AI-powered OCR to extract amount, date, merchant and category. Free receipt scanner for Pakistan.', '/dashboard/scan-receipt', true, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Receipt Scanner', url: '/dashboard/scan-receipt' },
    ],
  })
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)
  const [saved, setSaved] = useState(false)
  const [msgIdx, setMsgIdx] = useState(0)

  const { user } = useAuthStore()
  const isPro = user?.is_pro

  const scanMut = useMutation({
    mutationFn: async (file: File) => {
      const { b64, mime } = await compressImage(file)
      setPreview(b64)
      const t = setInterval(() => setMsgIdx(i => (i + 1) % SCAN_MSGS.length), 1500)
      try {
        const r = await api.post('/ai/scan-receipt/', { image: b64, mime_type: mime }, { timeout: 30000 })
        return r.data
      } finally {
        clearInterval(t)
      }
    },
    onSuccess: (data) => setResult(data),
    onError: (e: any) => {
      toast.error(e?.response?.data?.error || 'Scan failed — please try again', { duration: 5000 })
    },
  })

  const saveMut = useMutation({
    mutationFn: () => transactionAPI.addExpense({
      amount: parseFloat(result.amount),
      category: result.category,
      date: result.date,
      description: result.description,
    }),
    onSuccess: () => {
      setSaved(true)
      toast.success('Expense added! 🎉')
      qc.invalidateQueries({ queryKey: ['expenses'] })
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
    onError: () => toast.error('Could not save expense — please try again'),
  })

  const onFile = (f: File | undefined | null) => {
    if (!f) return
    if (!f.type.startsWith('image/')) { toast.error('Image files only'); return }
    setResult(null); setSaved(false)
    scanMut.mutate(f)
  }

  const reset = () => { setPreview(null); setResult(null); setSaved(false) }

  return (
    <div className="p-5 md:p-6 max-w-4xl mx-auto">
      {/* Explanatory content for SEO & user education */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2"><Camera size={14} className="text-fuchsia-400" /> How AI Receipt Scanning Works</h2>
        <div className="space-y-2 text-white/40 text-sm leading-relaxed">
          <p>This tool uses <strong>Google Gemini Vision AI</strong> to read your receipt photo and extract structured data: <strong>amount, date, merchant name, and suggested category</strong>.</p>
          <p><strong>How to use:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-4 text-white/35 text-xs">
            <li>Tap <strong>"Take Photo"</strong> to use your camera (works best on mobile), or <strong>"From Gallery"</strong> to upload an existing image.</li>
            <li>The image is compressed client-side to 1280px max (under the 4 MB serverless limit).</li>
            <li>AI analyzes the image — this takes 3–8 seconds depending on image clarity.</li>
            <li>Review the extracted values — you can edit any field before saving.</li>
            <li>Tap <strong>"Add as Expense"</strong> to save directly to your transaction ledger.</li>
          </ul>
          <p><strong>What works best:</strong> Clear, well-lit photos of standard receipts (grocery, restaurant, fuel, pharmacy, medical bills). Handwritten receipts or crumpled paper may have lower confidence.</p>
          <p><strong>Privacy:</strong> Photos are used <strong>only for scanning</strong> and are <strong>never stored</strong> on our servers. The image is sent to Gemini Vision API, extracted data is returned, and the image is discarded.</p>
          <p><strong>Categories:</strong> Food & Dining, Transport, Shopping, Bills & Utilities, Health, Education, Entertainment, Other. You can change the suggested category before saving.</p>
          <p><strong>Low confidence warning:</strong> If the AI isn't sure (blurry image, unusual format), a yellow warning appears — double-check the values before saving.</p>
        </div>
      </motion.div>

      {/* hidden inputs */}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => onFile(e.target.files?.[0])} />

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-fuchsia-500 to-pink-600 rounded-2xl flex items-center justify-center shadow-lg shadow-fuchsia-500/25">
              <ScanLine size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">🧾</span>AI Receipt Scanner</h1>
              <p className="text-white/40 text-sm">Snap a photo — AI extracts the amount, category and date automatically</p>
            </div>
            {!isPro && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs font-semibold">
                <Crown size={11} /> Pro Feature
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Left: upload/preview */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
          {!preview ? (
            <div className="text-center py-10">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-fuchsia-500/10 border border-fuchsia-500/25 flex items-center justify-center mb-5">
                <Camera size={30} className="text-fuchsia-400" />
              </div>
              <p className="font-bold mb-1">Scan a Receipt</p>
              <p className="text-white/35 text-xs mb-6">Grocery, restaurant, fuel, medical — any receipt works</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button onClick={() => cameraRef.current?.click()}
                  className="btn-primary flex items-center justify-center gap-2">
                  <Camera size={16} /> Take Photo
                </button>
                <button onClick={() => fileRef.current?.click()}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white/70 border border-white/12 hover:bg-white/5 transition-all">
                  <Upload size={16} /> From Gallery
                </button>
              </div>
            </div>
          ) : (
            <div className="relative">
              <img src={preview} alt="Scanned receipt preview" className="w-full rounded-xl max-h-96 object-contain bg-black/40" />
              {scanMut.isPending && (
                <div className="absolute inset-0 rounded-xl bg-black/70 flex flex-col items-center justify-center gap-3"
                  style={{ backdropFilter: 'blur(3px)' }}>
                  <motion.div
                    className="w-full h-0.5 absolute bg-gradient-to-r from-transparent via-fuchsia-400 to-transparent"
                    animate={{ top: ['10%', '90%', '10%'] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  />
                  <Sparkles size={22} className="text-fuchsia-400" />
                  <motion.p key={msgIdx} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-sm text-white/70 font-medium">{SCAN_MSGS[msgIdx]}</motion.p>
                </div>
              )}
              <button onClick={reset}
                className="mt-3 flex items-center gap-1.5 text-xs text-white/40 hover:text-white transition-colors">
                <RotateCcw size={12} /> Scan another receipt
              </button>
            </div>
          )}
        </motion.div>

        {/* Right: extracted result */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
          <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
            <Sparkles size={14} className="text-fuchsia-400" /> Extracted Details
          </h2>
          <AnimatePresence mode="wait">
            {!result ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="text-center py-12 text-white/25 text-sm">
                {scanMut.isPending ? 'AI is reading your receipt...' : 'Scanned details will appear here — you can edit them before saving'}
              </motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3.5">
                {result.confidence === 'low' && (
                  <div className="flex items-start gap-2 bg-warning/10 border border-warning/25 rounded-lg p-2.5">
                    <AlertCircle size={13} className="text-warning flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-warning/85">Low confidence — please double-check the values</p>
                  </div>
                )}
                <div>
                  <label className="text-xs text-white/50 font-semibold mb-1.5 block">Amount (₨)</label>
                  <input type="number" className="input w-full text-lg font-bold" value={result.amount}
                    onChange={e => setResult({ ...result, amount: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-white/50 font-semibold mb-1.5 block">Category</label>
                  <select className="input w-full appearance-none cursor-pointer" value={result.category}
                    onChange={e => setResult({ ...result, category: e.target.value })}>
                    {CATEGORIES.map(([v, l]) => <option key={v} value={v} className="bg-slate-900">{l}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-white/50 font-semibold mb-1.5 block">Date</label>
                    <input type="date" className="input w-full" value={result.date}
                      onChange={e => setResult({ ...result, date: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-white/50 font-semibold mb-1.5 block">Merchant</label>
                    <input className="input w-full" value={result.merchant}
                      onChange={e => setResult({ ...result, merchant: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/50 font-semibold mb-1.5 block">Description</label>
                  <input className="input w-full" value={result.description}
                    onChange={e => setResult({ ...result, description: e.target.value })} />
                </div>

                {saved ? (
                  <div className="flex items-center justify-center gap-2 py-3 text-success font-bold text-sm">
                    <CheckCircle size={17} /> Expense Added!
                    <button onClick={reset} className="ml-2 text-xs text-white/40 hover:text-white underline">Scan next</button>
                  </div>
                ) : (
                  <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending || !result.amount}
                    className="btn-primary w-full mt-1 disabled:opacity-50 flex items-center justify-center gap-2">
                    {saveMut.isPending ? 'Saving...' : <><CheckCircle size={16} /> Add as Expense</>}
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
        className="text-white/20 text-[11px] text-center mt-6">
        Powered by Gemini AI · Photos are used only for scanning and are never stored
      </motion.p>

      {/* Product schema for Receipt Scanner tool */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'AI Finance Tracker — Receipt Scanner (OCR)',
            operatingSystem: 'Web',
            applicationCategory: 'FinanceApplication',
            description: 'Free AI-powered receipt scanner using Google Gemini Vision. Upload or photograph a receipt to extract amount, date, merchant, and category automatically. Never stores your photos.',
            featureList: [
              'Camera upload or gallery selection',
              'AI OCR with Gemini Vision API',
              'Extracts amount, date, merchant, category',
              'Client-side image compression (1280px max)',
              'Photos never stored on server',
              'Direct save to expense tracker',
            ],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'PKR' },
            url: 'https://aifinancepk.site/dashboard/scan-receipt',
          })
        }}
      />
    </div>
  )
}
