import { useState, useMemo, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Moon, Info, Coins, Wallet, Landmark, Gem, TrendingUp, HeartHandshake, Save, Download, Upload, Clock } from 'lucide-react'
import useSeo from '../../hooks/useSeo'
import toast from 'react-hot-toast'
import { toolsAPI } from '../../services/api'

// Nisab: 87.48g gold / 612.36g silver — the user can adjust these values.
const DEFAULT_SILVER_RATE = 3200   // ₨ per gram (approx — user editable)

const fmt = (v: number) => `₨${Math.round(v || 0).toLocaleString()}`

function Field({ label, icon: Icon, value, onChange, hint }: {
  label: string; icon: any; value: string; onChange: (v: string) => void; hint?: string
}) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs text-white/50 font-semibold mb-1.5">
        <Icon size={13} className="text-[#06B6D4]" /> {label}
      </label>
      <input
        type="number" min="0" value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="0"
        className="input w-full"
      />
      {hint && <p className="text-white/25 text-[10px] mt-1">{hint}</p>}
    </div>
  )
}

export default function ZakatPage() {
  useSeo('Zakat Calculator — Silver Nisab 612.36g | AI Finance Tracker', 'Calculate your Zakat using silver nisab (612.36g). Free Zakat calculator for Pakistan with adjustable silver rate. 2.5% on net wealth.', '/dashboard/zakat', true, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Zakat Calculator', url: '/dashboard/zakat' },
    ],
  })
  const [cash, setCash] = useState('')
  const [bank, setBank] = useState('')
  const [gold, setGold] = useState('')
  const [silver, setSilver] = useState('')
  const [investments, setInvestments] = useState('')
  const [business, setBusiness] = useState('')
  const [liabilities, setLiabilities] = useState('')
  const [silverRate, setSilverRate] = useState(String(DEFAULT_SILVER_RATE))

  const n = (s: string) => Math.max(parseFloat(s) || 0, 0)

  const { totalAssets, netWealth, nisab, isEligible, zakatDue } = useMemo(() => {
    const totalAssets = n(cash) + n(bank) + n(gold) + n(silver) + n(investments) + n(business)
    const netWealth = Math.max(totalAssets - n(liabilities), 0)
    const nisab = 612.36 * n(silverRate)   // silver nisab (lower threshold — safer for payer)
    const isEligible = netWealth >= nisab && nisab > 0
    const zakatDue = isEligible ? netWealth * 0.025 : 0
    return { totalAssets, netWealth, nisab, isEligible, zakatDue }
  }, [cash, bank, gold, silver, investments, business, liabilities, silverRate])

  // Load latest calculation on mount
  const loadLatest = useCallback(async () => {
    try {
      const { data } = await toolsAPI.latestZakat()
      if (data) {
        setCash(String(data.cash || ''))
        setBank(String(data.bank_balance || ''))
        setGold(String(data.gold_value || ''))
        setSilver(String(data.silver_value || ''))
        setInvestments(String(data.investments || ''))
        setBusiness(String(data.business_assets || ''))
        setLiabilities(String(data.liabilities || ''))
        setSilverRate(String(data.silver_rate || DEFAULT_SILVER_RATE))
      }
    } catch (e) {
      // Silently ignore - user may not be logged in or no history
    }
  }, [])

  useEffect(() => {
    loadLatest()
  }, [loadLatest])

  const saveCalculation = async () => {
    try {
      await toolsAPI.saveZakat({
        cash: n(cash),
        bank_balance: n(bank),
        gold_value: n(gold),
        silver_value: n(silver),
        investments: n(investments),
        business_assets: n(business),
        liabilities: n(liabilities),
        silver_rate: n(silverRate),
      })
      toast.success('Calculation saved! 📝')
    } catch (e: any) {
      if (e?.response?.status === 401) {
        toast.error('Please log in to save calculations')
      } else {
        toast.error('Failed to save — try again')
      }
    }
  }

  const clearForm = () => {
    setCash('')
    setBank('')
    setGold('')
    setSilver('')
    setInvestments('')
    setBusiness('')
    setLiabilities('')
    setSilverRate(String(DEFAULT_SILVER_RATE))
  }

  return (
    <>
      <div className="p-5 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
            <Moon size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">💰</span>Zakat Calculator</h1>
            <p className="text-white/40 text-sm">Calculate zakat on your assets — 2.5% of net wealth</p>
          </div>
        </div>
      </motion.div>

      {/* Explanatory content for SEO & user education */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2"><Info size={14} className="text-[#06B6D4]" /> How Zakat Calculation Works</h2>
        <div className="space-y-2 text-white/40 text-sm leading-relaxed">
          <p>This calculator uses the <strong>silver nisab standard (612.36 grams)</strong>, which is the more cautious opinion among scholars because it sets a lower threshold — meaning more wealth becomes zakatable, fulfilling the obligation more safely.</p>
          <p><strong>What counts as zakatable assets:</strong> cash in hand, bank balances, gold & silver (at market value), investment portfolios, committee/BC funds, and business stock (maal-e-tijarat). The value should reflect what you could sell it for today.</p>
          <p><strong>Liabilities you can deduct:</strong> debts you owe that are due within the year (personal loans, credit cards, pending bills). Long-term debts like mortgages are typically only deducted for the upcoming 12 months of payments.</p>
          <p><strong>The lunar year (hawl) requirement:</strong> Zakat becomes obligatory only after your net wealth has stayed above the nisab for one complete Islamic (lunar) year. If your wealth dips below nisab during the year, the clock resets. Use this tool to check if you're above the threshold now — for the exact due date, track when you first crossed nisab.</p>
          <p><strong>Silver rate:</strong> Enter today's silver price per gram in PKR. The default (₨3,200/g) is approximate — check <a href="https://www.pakistanilver.pk/" target="_blank" rel="noopener noreferrer" className="underline text-[#06B6D4] hover:text-[#06B6D4]/80">live rates</a> for accuracy. Gold nisab (87.48g) gives a higher threshold; silver is preferred for caution.</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Inputs */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card space-y-4">
          <h2 className="font-bold text-sm mb-1">Your Assets (at today’s value)</h2>
          <Field label="Cash in Hand" icon={Wallet} value={cash} onChange={setCash} />
          <Field label="Bank Balance" icon={Landmark} value={bank} onChange={setBank} />
          <Field label="Gold (total value)" icon={Gem} value={gold} onChange={setGold} hint="Total value of your gold at today's rate" />
          <Field label="Silver (total value)" icon={Gem} value={silver} onChange={setSilver} />
          <Field label="Investments / Shares / Committee" icon={TrendingUp} value={investments} onChange={setInvestments} />
          <Field label="Business Stock (maal-e-tijarat)" icon={Coins} value={business} onChange={setBusiness} />
          <div className="pt-2 border-t border-white/5">
            <Field label="Liabilities (debts you owe)" icon={HeartHandshake} value={liabilities} onChange={setLiabilities} hint="Subtracted from your total" />
          </div>
          <div className="pt-2 border-t border-white/5">
            <Field label="Silver Rate (₨ per gram)" icon={Coins} value={silverRate} onChange={setSilverRate}
              hint="Nisab is based on silver (612.36g) — enter today's rate" />
          </div>
        </motion.div>

        {/* Results */}
        <div className="space-y-4">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
            <h2 className="font-bold text-sm mb-4">Calculation</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between"><span className="text-white/45">Total Assets</span><span className="font-bold">{fmt(totalAssets)}</span></div>
              <div className="flex justify-between"><span className="text-white/45">Liabilities</span><span className="font-bold text-danger">− {fmt(n(liabilities))}</span></div>
              <div className="flex justify-between pt-2 border-t border-white/5"><span className="text-white/60 font-semibold">Net Zakatable Wealth</span><span className="font-black">{fmt(netWealth)}</span></div>
              <div className="flex justify-between"><span className="text-white/45">Nisab Threshold (silver)</span><span className="font-bold text-warning">{fmt(nisab)}</span></div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}
            className={`card relative overflow-hidden border ${isEligible ? 'border-emerald-500/30' : 'border-white/10'}`}
          >
            <div className={`absolute inset-0 opacity-[0.06] bg-gradient-to-br ${isEligible ? 'from-emerald-500 to-teal-600' : 'from-white to-white'}`} />
            <div className="relative text-center py-3">
              {isEligible ? (
                <>
                  <p className="text-white/45 text-xs font-semibold uppercase tracking-widest mb-2">Zakat Payable (2.5%)</p>
                  <p className="text-4xl font-black text-emerald-400 mb-2">{fmt(zakatDue)}</p>
                  <p className="text-white/35 text-xs">Your net wealth is above the nisab threshold, so zakat is obligatory</p>
                </>
              ) : (
                <>
                  <p className="text-white/45 text-xs font-semibold uppercase tracking-widest mb-2">Zakat Status</p>
                  <p className="text-2xl font-black text-white/70 mb-2">{netWealth > 0 ? 'Below nisab' : 'Enter your values'}</p>
                  <p className="text-white/35 text-xs">{netWealth > 0 ? 'Zakat is not due — your net wealth is below nisab' : 'Enter your asset values above'}</p>
                </>
              )}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
            className="glass rounded-xl p-4 border border-white/8 flex gap-2.5">
            <Info size={14} className="text-[#06B6D4] flex-shrink-0 mt-0.5" />
            <p className="text-white/40 text-xs leading-relaxed">
              Zakat is due on assets that have stayed above the nisab threshold for a full
              <b className="text-white/60"> lunar year (hawl)</b>. This calculator applies the silver nisab
              (612.36g), the more cautious of the two standards because it results in a lower threshold and
              therefore a slightly higher obligation. For rulings on your specific situation, consult a
              qualified scholar or mufti.
            </p>
          </motion.div>

          {/* Actions */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
            className="flex flex-wrap gap-2">
            <button onClick={saveCalculation}
              className="btn-primary flex items-center gap-2 text-sm">
              <Save size={15} /> Save Calculation
            </button>
            <button onClick={clearForm}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white/70 border border-white/12 hover:bg-white/5 transition-all">
              <Upload size={15} /> Clear Form
            </button>
          </motion.div>
        </div>
      </div>
    </div>

    {/* Product schema for Zakat Calculator tool */}
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'AI Finance Tracker — Zakat Calculator',
          operatingSystem: 'Web',
          applicationCategory: 'FinanceApplication',
          description: 'Free Zakat calculator for Pakistan using silver nisab (612.36g). Calculate 2.5% zakat on net wealth with adjustable silver rate per gram. Includes lunar year (hawl) guidance.',
          featureList: [
            'Silver nisab threshold (612.36g)',
            'Adjustable silver rate per gram',
            '2.5% zakat calculation on net wealth',
            'Supports cash, bank, gold, silver, investments, business assets',
            'Liability deduction',
            'Lunar year (hawl) guidance',
          ],
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'PKR' },
          url: 'https://aifinancepk.site/dashboard/zakat',
        })
      }}
    />
    </>
  )
}
