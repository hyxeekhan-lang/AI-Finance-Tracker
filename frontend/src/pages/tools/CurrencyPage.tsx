import { useState, useMemo, useEffect, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeftRight, RefreshCw, Globe, TrendingUp, Save, Star, StarOff } from 'lucide-react'
import useSeo from '../../hooks/useSeo'
import toast from 'react-hot-toast'
import { toolsAPI } from '../../services/api'

const CURRENCIES: Record<string, { name: string; flag: string }> = {
  PKR: { name: 'Pakistani Rupee',  flag: '🇵🇰' },
  USD: { name: 'US Dollar',        flag: '🇺🇸' },
  EUR: { name: 'Euro',             flag: '🇪🇺' },
  GBP: { name: 'British Pound',    flag: '🇬🇧' },
  SAR: { name: 'Saudi Riyal',      flag: '🇸🇦' },
  AED: { name: 'UAE Dirham',       flag: '🇦🇪' },
  CNY: { name: 'Chinese Yuan',     flag: '🇨🇳' },
  JPY: { name: 'Japanese Yen',     flag: '🇯🇵' },
  CAD: { name: 'Canadian Dollar',  flag: '🇨🇦' },
  AUD: { name: 'Australian Dollar',flag: '🇦🇺' },
  TRY: { name: 'Turkish Lira',     flag: '🇹🇷' },
  MYR: { name: 'Malaysian Ringgit',flag: '🇲🇾' },
}

export default function CurrencyPage() {
  useSeo('Currency Converter — Live PKR Exchange Rates | AI Finance Tracker', 'Convert between Pakistani Rupee and 11 major currencies with live exchange rates. Free currency converter for Pakistan.', '/dashboard/currency', true, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Currency Converter', url: '/dashboard/currency' },
    ],
  })
  const [amount, setAmount] = useState('100')
  const [from, setFrom] = useState('USD')
  const [to, setTo] = useState('PKR')
  const [favorites, setFavorites] = useState<string[]>(['USD', 'EUR', 'SAR', 'AED', 'GBP'])

  // Load user preferences
  const loadPreferences = useCallback(async () => {
    try {
      const { data } = await toolsAPI.currencyPreference()
      if (data) {
        setFrom(data.base_currency || 'USD')
        setTo(data.target_currency || 'PKR')
        if (data.favorite_currencies && data.favorite_currencies.length > 0) {
          setFavorites(data.favorite_currencies)
        }
      }
    } catch (e) {
      // Silently ignore - user may not be logged in
    }
  }, [])

  useEffect(() => {
    loadPreferences()
  }, [loadPreferences])

  // free, no-key API — rates vs USD
  const { data, isLoading, isError, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['fx-rates'],
    queryFn: async () => {
      const r = await fetch('https://open.er-api.com/v6/latest/USD')
      if (!r.ok) throw new Error('rates fetch failed')
      return r.json()
    },
    staleTime: 30 * 60 * 1000,
    retry: 2,
  })

  const rates: Record<string, number> = data?.rates || {}

  const converted = useMemo(() => {
    const amt = parseFloat(amount) || 0
    if (!rates[from] || !rates[to]) return null
    return (amt / rates[from]) * rates[to]
  }, [amount, from, to, rates])

  const unitRate = rates[from] && rates[to] ? (1 / rates[from]) * rates[to] : null

  const popularVsPkr = favorites
    .filter(c => rates[c] && rates['PKR'])
    .map(c => ({ code: c, rate: (1 / rates[c]) * rates['PKR'] }))

  const swap = () => { setFrom(to); setTo(from) }

  const savePreferences = async () => {
    try {
      await toolsAPI.updateCurrencyPreference({
        base_currency: from,
        target_currency: to,
        favorite_currencies: favorites,
      })
      toast.success('Preferences saved! 💾')
    } catch (e: any) {
      if (e?.response?.status === 401) {
        toast.error('Please log in to save preferences')
      } else {
        toast.error('Failed to save — try again')
      }
    }
  }

  const toggleFavorite = (code: string) => {
    setFavorites(prev => prev.includes(code)
      ? prev.filter(c => c !== code)
      : [...prev, code]
    )
  }

  const Select = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select value={value} onChange={e => onChange(e.target.value)} className="input w-full appearance-none cursor-pointer">
      {Object.entries(CURRENCIES).map(([code, c]) => (
        <option key={code} value={code} className="bg-slate-900">{c.flag} {code} — {c.name}</option>
      ))}
    </select>
  )

  return (
    <>
      <div className="p-5 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <Globe size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-black"><span aria-hidden="true" className="mr-1.5 text-xl leading-none align-middle">💱</span>Currency Converter</h1>
              <p className="text-white/40 text-sm">Live exchange rates — PKR aur 11 major currencies</p>
            </div>
          </div>
          <button onClick={() => refetch()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#06B6D4] border border-[#06B6D4]/30 bg-[#06B6D4]/[0.07] hover:bg-[#06B6D4]/15 transition-all">
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} /> Refresh Rates
          </button>
        </div>
      </motion.div>

      {/* Explanatory content for SEO & user education */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card mb-6">
        <h2 className="font-bold text-sm mb-3 flex items-center gap-2"><Globe size={14} className="text-[#06B6D4]" /> How the Currency Converter Works</h2>
        <div className="space-y-2 text-white/40 text-sm leading-relaxed">
          <p>This converter fetches <strong>live mid-market exchange rates</strong> from <a href="https://open.er-api.com/" target="_blank" rel="noopener noreferrer" className="underline text-[#06B6D4] hover:text-[#06B6D4]/80">open.er-api.com</a> — a free, no-API-key service. Rates are refreshed every 30 minutes (cached) or on-demand via the "Refresh Rates" button.</p>
          <p><strong>Mid-market vs bank rates:</strong> The rates shown are interbank (mid-market) rates — the midpoint between buy/sell. Your bank, money changer, or card network (Visa/Mastercard) will apply a margin (typically 1–3% for cards, higher for cash). Always check with your provider for the exact rate you'll get.</p>
          <p><strong>For Pakistan users:</strong> PKR rates reflect the open market. The State Bank of Pakistan (SBP) publishes an official rate, but open-market rates (used by currency exchangers, EasyPaisa, JazzCash) often differ by 1–3%. For remittances (SAR, AED, USD → PKR), banks typically offer slightly better rates than cash exchangers.</p>
          <p><strong>Saving preferences:</strong> Log in to save your base/target currencies and favorite list — they sync across devices. Favorites appear in the "Popular Rates — PKR" table for quick reference.</p>
          <p><strong>Supported currencies:</strong> PKR, USD, EUR, GBP, SAR, AED, CNY, JPY, CAD, AUD, TRY, MYR. Covers major remittance corridors for Pakistan (Gulf, US, UK, Europe, Malaysia, China, Turkey).</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Converter */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card lg:col-span-3">
          <h2 className="font-bold text-sm mb-4">Convert</h2>

          <label className="text-xs text-white/50 font-semibold mb-1.5 block">Amount</label>
          <input type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} className="input w-full mb-4" placeholder="100" />

          <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-end mb-5">
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">From</label>
              <Select value={from} onChange={setFrom} />
            </div>
            <motion.button whileHover={{ rotate: 180 }} transition={{ duration: 0.3 }} onClick={swap}
              className="w-10 h-10 mb-0.5 rounded-xl bg-[#06B6D4]/15 border border-[#06B6D4]/30 flex items-center justify-center text-[#06B6D4] hover:bg-[#06B6D4]/25 transition-colors">
              <ArrowLeftRight size={16} />
            </motion.button>
            <div>
              <label className="text-xs text-white/50 font-semibold mb-1.5 block">To</label>
              <Select value={to} onChange={setTo} />
            </div>
          </div>

          {/* Result */}
          <div className="glass rounded-2xl p-5 border border-[#06B6D4]/20 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#06B6D4]/60 to-transparent" />
            {isLoading ? (
              <p className="text-white/40 text-sm py-3">Loading live rates...</p>
            ) : isError ? (
              <p className="text-danger text-sm py-3">Could not load rates — try Refresh</p>
            ) : converted != null ? (
              <>
                <p className="text-white/40 text-xs mb-1">
                  {CURRENCIES[from].flag} {parseFloat(amount || '0').toLocaleString()} {from} =
                </p>
                <p className="text-3xl md:text-4xl font-black mb-1"
                  style={{ background: 'linear-gradient(135deg,#06B6D4,#3B82F6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  {CURRENCIES[to].flag} {converted.toLocaleString(undefined, { maximumFractionDigits: 2 })} {to}
                </p>
                {unitRate && <p className="text-white/30 text-xs">1 {from} = {unitRate.toLocaleString(undefined, { maximumFractionDigits: 4 })} {to}</p>}
              </>
            ) : null}
          </div>

          {dataUpdatedAt > 0 && (
            <p className="text-white/20 text-[10px] text-center mt-3">
              Rates updated: {new Date(dataUpdatedAt).toLocaleString()} · source: open.er-api.com
            </p>
          )}
        </motion.div>

        {/* Popular vs PKR */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={15} className="text-success" />
              <h2 className="font-bold text-sm">Popular Rates — PKR</h2>
            </div>
            <button onClick={savePreferences} className="btn-secondary text-xs flex items-center gap-1.5">
              <Save size={12} /> Save Preferences
            </button>
          </div>
          <div className="space-y-2">
            {popularVsPkr.map((r, i) => (
              <motion.div key={r.code}
                initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.06 }}
                className="flex items-center justify-between glass px-3.5 py-3 rounded-xl border border-white/5">
                <span className="flex items-center gap-2 text-sm text-white/70 font-medium">
                  <span className="text-base">{CURRENCIES[r.code].flag}</span> 1 {r.code}
                  <button onClick={() => toggleFavorite(r.code)} className="p-1" aria-label={favorites.includes(r.code) ? 'Remove from favorites' : 'Add to favorites'}>
                    {favorites.includes(r.code) ? <Star size={13} className="text-yellow-400" /> : <StarOff size={13} className="text-white/20" />}
                  </button>
                </span>
                <span className="font-black text-sm">₨{r.rate.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
              </motion.div>
            ))}
            {popularVsPkr.length === 0 && !isLoading && (
              <p className="text-white/25 text-xs text-center py-6">Could not load rates</p>
            )}
          </div>
        </motion.div>
      </div>
    </div>

    {/* Product schema for Currency Converter tool */}
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'AI Finance Tracker — Currency Converter',
          operatingSystem: 'Web',
          applicationCategory: 'FinanceApplication',
          description: 'Free live currency converter for Pakistan. Convert between PKR and 11 major currencies (USD, EUR, GBP, SAR, AED, CNY, JPY, CAD, AUD, TRY, MYR) with real-time exchange rates.',
          featureList: [
            'Live exchange rates from open.er-api.com',
            '12 currencies including PKR, USD, EUR, GBP, SAR, AED',
            'Instant conversion with swap functionality',
            'Popular PKR rates reference table',
          ],
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'PKR' },
          url: 'https://aifinancepk.site/dashboard/currency',
        })
      }}
    />
    </>
  )
}
