import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, FileText, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'
import { transactionAPI } from '../../services/api'

interface Props {
  type: 'expense' | 'income'
  onClose: () => void
}

type ParsedRow = { date: string; amount: number; description: string; category: string; valid: boolean; error?: string }

const EXPENSE_CATS = ['food','transport','shopping','bills','health','education','entertainment','other']
const INCOME_SRCS  = ['salary','freelance','business','investment','gift','other']

function parseCSV(text: string, type: 'expense' | 'income'): ParsedRow[] {
  const lines = text.trim().split('\n').filter(l => l.trim())
  if (lines.length < 2) return []
  const headers = lines[0].toLowerCase().split(',').map(h => h.trim().replace(/"/g, ''))
  const dateIdx   = headers.findIndex(h => h.includes('date'))
  const amountIdx = headers.findIndex(h => h.includes('amount') || h.includes('price'))
  const descIdx   = headers.findIndex(h => h.includes('desc') || h.includes('note') || h.includes('narration'))
  const catIdx    = headers.findIndex(h => h.includes('cat') || h.includes('source') || h.includes('type'))

  return lines.slice(1).map(line => {
    const cols = line.split(',').map(c => c.trim().replace(/"/g, ''))
    const dateRaw   = dateIdx   >= 0 ? cols[dateIdx]   : ''
    const amountRaw = amountIdx >= 0 ? cols[amountIdx] : ''
    const descRaw   = descIdx   >= 0 ? cols[descIdx]   : cols[1] || ''
    const catRaw    = catIdx    >= 0 ? cols[catIdx]     : ''

    const amount  = parseFloat(amountRaw.replace(/[^0-9.]/g, ''))
    const validCats = type === 'expense' ? EXPENSE_CATS : INCOME_SRCS
    const category  = validCats.find(c => catRaw.toLowerCase().includes(c)) || validCats[0]

    let dateStr = ''
    try {
      const d = new Date(dateRaw)
      if (!isNaN(d.getTime())) dateStr = d.toISOString().split('T')[0]
    } catch { /* */ }

    const valid = !isNaN(amount) && amount > 0 && !!dateStr && !!descRaw
    return { date: dateStr || dateRaw, amount: isNaN(amount) ? 0 : amount, description: descRaw || 'Imported', category, valid, error: !valid ? (!dateStr ? 'Invalid date' : !descRaw ? 'No description' : 'Invalid amount') : undefined }
  })
}

export default function CSVImport({ type, onClose }: Props) {
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [rows, setRows]     = useState<ParsedRow[]>([])
  const [fileName, setFileName] = useState('')
  const [importing, setImporting] = useState(false)
  const [done, setDone]     = useState(0)

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = ev => {
      const text = ev.target?.result as string
      const parsed = parseCSV(text, type)
      setRows(parsed)
    }
    reader.readAsText(file)
  }

  const validRows = rows.filter(r => r.valid)

  const handleImport = async () => {
    if (!validRows.length) return
    setImporting(true)
    let count = 0
    for (const row of validRows) {
      try {
        if (type === 'expense') {
          await transactionAPI.addExpense({ amount: row.amount, category: row.category, description: row.description, date: row.date })
        } else {
          await transactionAPI.addIncome({ amount: row.amount, source: row.category, description: row.description, date: row.date })
        }
        count++
        setDone(count)
      } catch { /* skip failed rows */ }
    }
    qc.invalidateQueries({ queryKey: [type === 'expense' ? 'expenses' : 'income'] })
    qc.invalidateQueries({ queryKey: ['dashboard-stats'] })
    toast.success(`${count} ${type === 'expense' ? 'expenses' : 'income records'} imported!`)
    setImporting(false)
    onClose()
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.93, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.93, y: 20 }}
        className="glass-card w-full max-w-2xl p-6 max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between mb-5 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)' }}>
              <Upload size={16} className="text-white" />
            </div>
            <div>
              <h2 className="font-bold">Import from CSV</h2>
              <p className="text-white/35 text-xs">Bulk import {type === 'expense' ? 'expenses' : 'income'}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={18} /></button>
        </div>

        {/* Upload area */}
        {rows.length === 0 && (
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-white/15 rounded-2xl p-10 flex flex-col items-center gap-3 cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all">
            <Upload size={32} className="text-white/25" />
            <p className="font-semibold text-white/60">Click to upload CSV file</p>
            <p className="text-white/30 text-xs text-center">Columns: <code className="bg-white/5 px-1.5 py-0.5 rounded">date, amount, description, category</code><br />Any order, flexible header names</p>
            <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFile} />
          </div>
        )}

        {/* Template hint */}
        {rows.length === 0 && (
          <div className="mt-3 glass rounded-xl p-3 border border-white/8">
            <p className="text-xs text-white/35 font-semibold mb-1">Example CSV format:</p>
            <code className="text-[11px] text-white/50 block whitespace-pre">
{`date,amount,description,category
2026-06-01,5000,Groceries,food
2026-06-05,3000,Petrol,transport
2026-06-10,1500,Netflix,entertainment`}
            </code>
          </div>
        )}

        {/* Preview */}
        {rows.length > 0 && (
          <>
            <div className="flex items-center gap-3 mb-3 flex-shrink-0">
              <FileText size={15} className="text-white/40" />
              <span className="text-sm text-white/60">{fileName}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-success/15 text-success border border-success/25">{validRows.length} valid</span>
              {rows.length - validRows.length > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-danger/15 text-danger border border-danger/25">{rows.length - validRows.length} invalid</span>
              )}
              <button onClick={() => { setRows([]); setFileName('') }} className="ml-auto text-white/30 hover:text-white text-xs flex items-center gap-1">
                <X size={12} /> Change file
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 min-h-0 mb-4">
              {rows.slice(0, 50).map((row, i) => (
                <div key={i} className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs ${row.valid ? 'glass border border-white/5' : 'bg-danger/5 border border-danger/20'}`}>
                  {row.valid ? <CheckCircle size={13} className="text-success flex-shrink-0" /> : <AlertCircle size={13} className="text-danger flex-shrink-0" />}
                  <span className="text-white/50 w-20 flex-shrink-0">{row.date}</span>
                  <span className="font-semibold text-white/80 w-20 flex-shrink-0">₨{row.amount.toLocaleString()}</span>
                  <span className="flex-1 truncate text-white/60">{row.description}</span>
                  <span className="text-white/35 capitalize">{row.category}</span>
                  {row.error && <span className="text-danger/70">{row.error}</span>}
                </div>
              ))}
              {rows.length > 50 && <p className="text-center text-xs text-white/30 py-2">+ {rows.length - 50} more rows</p>}
            </div>

            <div className="flex gap-2.5 flex-shrink-0">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold glass border border-white/10 text-white/60 hover:text-white transition-colors">Cancel</button>
              <button onClick={handleImport} disabled={importing || validRows.length === 0}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)' }}>
                {importing
                  ? <><RefreshCw size={14} className="animate-spin" /> {done}/{validRows.length}</>
                  : <><Upload size={14} /> Import {validRows.length} Rows</>}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
