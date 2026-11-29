import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Calculator, Info } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

const fmt = (v: number) => `₨${Math.round(v).toLocaleString()}`

// FBR slabs for salaried individuals 2024-25
const SLABS = [
  { min: 0, max: 600000, rate: 0 },
  { min: 600000, max: 1200000, rate: 0.05 },
  { min: 1200000, max: 2200000, rate: 0.15 },
  { min: 2200000, max: 3200000, rate: 0.25 },
  { min: 3200000, max: 4100000, rate: 0.30 },
  { min: 4100000, max: Infinity, rate: 0.35 },
]

export default function TaxEstimationPage() {
  useSeo('Tax Estimation — Pakistan Income Tax Calculator | AI Finance Tracker', 'Estimate your annual income tax liability based on FBR slabs for salaried individuals in Pakistan. Updated for Tax Year 2025.', '/tax-estimation')

  const [annualIncome, setAnnualIncome] = useState('')
  const [monthlyProvidentFund, setMonthlyProvidentFund] = useState('')
  const [annualMedical, setAnnualMedical] = useState('')

  const income = Math.max(parseFloat(annualIncome) || 0, 0)
  const pf = Math.max(parseFloat(monthlyProvidentFund) || 0, 0) * 12
  const medical = Math.max(parseFloat(annualMedical) || 0, 0)

  const result = useMemo(() => {
    if (income === 0) return null
    const taxableIncome = Math.max(income - pf - medical, 0)
    let tax = 0
    let prevMax = 0
    for (const slab of SLABS) {
      if (taxableIncome <= slab.min) break
      const applicable = Math.min(taxableIncome, slab.max) - slab.min
      tax += applicable * slab.rate
      prevMax = slab.max
    }
    const effectiveRate = income > 0 ? (tax / income) * 100 : 0
    const monthlyTax = tax / 12
    const monthlyTakeHome = (income - tax - pf) / 12
    return { taxableIncome, tax, effectiveRate, monthlyTax, monthlyTakeHome }
  }, [income, pf, medical])

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-violet-500/25">
            <Calculator size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">🧮 Tax Estimation</h1>
            <p className="text-white/40 text-sm">Estimate income tax based on FBR slabs (Tax Year 2025)</p>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Inputs */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card space-y-4">
          <h2 className="font-bold text-sm">Your Income Details</h2>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1 block">Annual Gross Income</label>
            <input type="number" min="0" value={annualIncome} onChange={e => setAnnualIncome(e.target.value)}
              placeholder="e.g. 1200000" className="input w-full" />
          </div>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1 block">Monthly Provident Fund (EPF)</label>
            <input type="number" min="0" value={monthlyProvidentFund} onChange={e => setMonthlyProvidentFund(e.target.value)}
              placeholder="e.g. 5000" className="input w-full" />
          </div>
          <div>
            <label className="text-xs text-white/50 font-semibold mb-1 block">Annual Medical Allowance</label>
            <input type="number" min="0" value={annualMedical} onChange={e => setAnnualMedical(e.target.value)}
              placeholder="e.g. 60000" className="input w-full" />
          </div>
        </motion.div>

        {/* Results */}
        {result && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="space-y-4">
            <div className="card">
              <h2 className="font-bold text-sm mb-4">Tax Breakdown</h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between"><span className="text-white/45">Gross Income</span><span className="font-bold">{fmt(income)}</span></div>
                <div className="flex justify-between"><span className="text-white/45">Deductions (PF + Medical)</span><span className="font-bold">− {fmt(pf + medical)}</span></div>
                <div className="flex justify-between pt-2 border-t border-white/5"><span className="text-white/60 font-semibold">Taxable Income</span><span className="font-black">{fmt(result.taxableIncome)}</span></div>
              </div>
            </div>

            <div className="card border border-violet-500/30 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-purple-600/5" />
              <div className="relative text-center py-3">
                <p className="text-white/45 text-xs font-semibold uppercase tracking-widest mb-2">Annual Tax</p>
                <p className="text-4xl font-black text-violet-400 mb-1">{fmt(result.tax)}</p>
                <p className="text-white/35 text-xs">Effective rate: {result.effectiveRate.toFixed(1)}%</p>
              </div>
            </div>

            <div className="card">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between"><span className="text-white/45">Monthly Tax</span><span className="font-bold text-violet-400">{fmt(result.monthlyTax)}</span></div>
                <div className="flex justify-between"><span className="text-white/45">Monthly Take-Home (est.)</span><span className="font-bold text-emerald-400">{fmt(result.monthlyTakeHome)}</span></div>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* FBR slabs reference */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="card mt-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2"><Info size={14} className="text-[#06B6D4]" /> FBR Income Tax Slabs (Salaried — TY 2025)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-white/40 text-xs">
              <th className="text-left py-1.5">Income Range</th><th className="text-right py-1.5">Tax Rate</th>
            </tr></thead>
            <tbody className="text-white/60">
              {SLABS.filter(s => s.max !== Infinity).map((s, i) => (
                <tr key={i} className="border-t border-white/5">
                  <td className="py-1.5">{fmt(s.min)} – {fmt(s.max)}</td>
                  <td className="text-right py-1.5 font-semibold">{s.rate * 100}%</td>
                </tr>
              ))}
              <tr className="border-t border-white/5">
                <td className="py-1.5">Above {fmt(4100000)}</td>
                <td className="text-right py-1.5 font-semibold text-violet-400">35%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  )
}
