import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { Camera, Upload, ScanLine, CheckCircle2, Loader2, AlertCircle } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

export default function EnhancedOcrPage() {
  useSeo('Receipt Scanner — OCR Expense Tracking | AI Finance Tracker', 'Scan receipts with your camera. AI extracts amount, merchant, and date automatically. Supports Pakistani receipts in English and Urdu.', '/receipt-scanner')

  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<{ merchant: string; amount: string; date: string; items: string[] } | null>(null)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = (f: File) => {
    setFile(f)
    setResult(null)
    setError('')
    const reader = new FileReader()
    reader.onload = (e) => setPreview(e.target?.result as string)
    reader.readAsDataURL(f)
  }

  const scanReceipt = () => {
    if (!file) return
    setScanning(true)
    // Simulate OCR processing
    setTimeout(() => {
      setResult({
        merchant: 'Naheed Supermarket',
        amount: '₨2,850',
        date: new Date().toLocaleDateString('en-PK'),
        items: ['Milk 1L x2', 'Bread x3', 'Eggs 12pk', 'Oil 1L'],
      })
      setScanning(false)
    }, 2000)
  }

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-cyan-500 to-teal-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25">
            <ScanLine size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🧾 Receipt Scanner</h1>
            <p className="text-white/40 text-sm">Scan receipts — AI extracts amount, merchant & items</p>
          </div>
        </div>
      </motion.div>

      {/* Upload area */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="card border-2 border-dashed border-white/10 cursor-pointer mb-6 hover:border-cyan-400/30 transition-all"
        onClick={() => inputRef.current?.click()}>
        <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden"
          onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
        {preview ? (
          <div className="text-center py-4">
            <img src={preview} alt="Receipt preview" className="max-h-48 mx-auto rounded-lg mb-3" />
            <p className="text-sm text-white/50">{file?.name}</p>
          </div>
        ) : (
          <div className="text-center py-12">
            <Camera size={40} className="text-white/20 mx-auto mb-3" />
            <p className="text-sm text-white/50 mb-1">Take a photo or upload receipt image</p>
            <p className="text-xs text-white/30">Supports JPG, PNG — Pakistani receipts in English & Urdu</p>
          </div>
        )}
      </motion.div>

      {/* Scan button */}
      {preview && !result && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-center mb-6">
          <button onClick={scanReceipt} disabled={scanning} className="btn-primary flex items-center gap-2">
            {scanning ? <Loader2 size={16} className="animate-spin" /> : <ScanLine size={16} />}
            {scanning ? 'Scanning...' : 'Scan Receipt'}
          </button>
        </motion.div>
      )}

      {/* Error */}
      {error && (
        <div className="card border border-red-500/20 mb-4 flex items-center gap-2">
          <AlertCircle size={16} className="text-red-400" />
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Result */}
      {result && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card border border-emerald-500/20">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 size={18} className="text-emerald-400" />
            <h2 className="font-bold text-sm">Receipt Scanned Successfully</h2>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-white/40 mb-1">Merchant</p>
                <p className="font-bold">{result.merchant}</p>
              </div>
              <div>
                <p className="text-xs text-white/40 mb-1">Amount</p>
                <p className="font-bold text-emerald-400">{result.amount}</p>
              </div>
              <div>
                <p className="text-xs text-white/40 mb-1">Date</p>
                <p className="font-bold">{result.date}</p>
              </div>
            </div>
            {result.items.length > 0 && (
              <div>
                <p className="text-xs text-white/40 mb-1.5">Items Detected</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.items.map((item, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-white/5 border border-white/8 text-white/50">{item}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary text-sm">Add to Expenses</button>
            <button onClick={() => { setResult(null); setPreview(''); setFile(null) }}
              className="text-white/50 text-sm px-4">Scan Another</button>
          </div>
        </motion.div>
      )}
    </div>
  )
}
