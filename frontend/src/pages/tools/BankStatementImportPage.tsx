import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Upload, FileText, CheckCircle2, AlertCircle, Download } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

interface ParsedRow {
  date: string
  description: string
  amount: number
  type: 'income' | 'expense'
}

export default function BankStatementImportPage() {
  useSeo('Bank Statement Import — Upload CSV/Excel | AI Finance Tracker', 'Import your bank statement CSV or Excel file. Auto-categorize transactions from HBL, UBL, Meezan, and all Pakistani banks.', '/bank-import')

  const [file, setFile] = useState<File | null>(null)
  const [parsed, setParsed] = useState<ParsedRow[]>([])
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  const parseCSV = useCallback((text: string) => {
    const lines = text.split('\n').filter(l => l.trim())
    if (lines.length < 2) { setError('File appears empty'); return }

    // Try to detect columns
    const header = lines[0].toLowerCase()
    const rows: ParsedRow[] = []

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''))
      if (cols.length < 3) continue

      // Heuristic: find date, description, amount columns
      const date = cols.find(c => /\d{2}[\/-]\d{2}[\/-]\d{2,4}/.test(c)) || cols[0]
      const amountCol = cols.find(c => /[-+]?\d+[\d,]*\.?\d*/.test(c) && Math.abs(parseFloat(c.replace(/,/g, ''))) > 0)
      const descCol = cols.find(c => c.length > 3 && !/^\d/.test(c) && c !== date)

      if (amountCol) {
        const amt = parseFloat(amountCol.replace(/,/g, ''))
        rows.push({
          date: date || new Date().toLocaleDateString(),
          description: descCol || 'Transaction',
          amount: Math.abs(amt),
          type: amt >= 0 ? 'income' : 'expense',
        })
      }
    }
    if (rows.length === 0) setError('Could not parse any transactions. Check the file format.')
    setParsed(rows)
  }, [])

  const handleFile = (f: File) => {
    setFile(f)
    setError('')
    setParsed([])
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      if (f.name.endsWith('.csv') || f.name.endsWith('.txt')) {
        parseCSV(text)
      } else {
        setError('Only CSV files are currently supported. Export your bank statement as CSV.')
      }
    }
    reader.readAsText(f)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25">
            <Upload size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🏦 Bank Statement Import</h1>
            <p className="text-white/40 text-sm">Upload your bank CSV — auto-import transactions</p>
          </div>
        </div>
      </motion.div>

      {/* Supported banks */}
      <div className="card mb-6">
        <h2 className="font-bold text-sm mb-2">Supported Banks</h2>
        <div className="flex flex-wrap gap-2">
          {['HBL', 'UBL', 'Meezan Bank', 'Allied Bank', 'MCB', 'NBP', 'Askari', 'Faysal Bank', 'Bank Alfalah', 'Standard Chartered'].map(b => (
            <span key={b} className="text-xs px-3 py-1.5 rounded-full bg-white/5 border border-white/8 text-white/50">{b}</span>
          ))}
        </div>
      </div>

      {/* Drop zone */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className={`card border-2 border-dashed ${dragging ? 'border-cyan-400 bg-cyan-500/5' : 'border-white/10'} transition-all cursor-pointer mb-6`}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => document.getElementById('csv-input')?.click()}
      >
        <input id="csv-input" type="file" accept=".csv,.txt" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
        <div className="text-center py-8">
          <Upload size={32} className="text-white/25 mx-auto mb-3" />
          {file ? (
            <p className="text-sm text-white/60"><FileText size={14} className="inline mr-1" />{file.name}</p>
          ) : (
            <>
              <p className="text-sm text-white/50 mb-1">Drop your CSV here or click to browse</p>
              <p className="text-xs text-white/30">Export from your bank's online portal as .csv</p>
            </>
          )}
        </div>
      </motion.div>

      {/* Error */}
      {error && (
        <div className="card border border-red-500/20 mb-4 flex items-center gap-2">
          <AlertCircle size={16} className="text-red-400" />
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Parsed results */}
      {parsed.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              {parsed.length} Transactions Found
            </h2>
            <button className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1">
              <Download size={12} /> Import All
            </button>
          </div>
          <div className="space-y-1 max-h-80 overflow-y-auto">
            {parsed.slice(0, 50).map((row, i) => (
              <div key={i} className="flex items-center gap-3 py-1.5 border-b border-white/5 last:border-0">
                <span className="text-white/30 text-xs w-20 flex-shrink-0">{row.date}</span>
                <span className="text-sm flex-1 truncate">{row.description}</span>
                <span className={`text-sm font-bold ${row.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {row.type === 'income' ? '+' : '-'}₨{row.amount.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}
