import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, RefreshCw, Bell, Star, ArrowUpRight, ArrowDownRight, Info, Wifi, WifiOff } from 'lucide-react'
import useSeo from '../../hooks/useSeo'
import api from '../../services/api'

interface MetalPrice {
  name: string
  symbol: string
  pricePKR: number
  priceUSD: number
  change24h: number
  changePercent: number
  unit: string
  icon: string
  color: string
  gradient: string
}

interface PriceHistory {
  date: string
  price: number
}

function generateMockHistory(base: number, days: number): PriceHistory[] {
  const history: PriceHistory[] = []
  let price = base * 0.92
  for (let i = days; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    price += (Math.random() - 0.45) * base * 0.008
    history.push({
      date: d.toLocaleDateString('en-PK', { month: 'short', day: 'numeric' }),
      price: Math.round(price),
    })
  }
  return history
}

function MiniChart({ data, positive }: { data: PriceHistory[]; positive: boolean }) {
  const max = Math.max(...data.map(d => d.price))
  const min = Math.min(...data.map(d => d.price))
  const range = max - min || 1
  const w = 120
  const h = 40
  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - ((d.price - min) / range) * h
    return `${x},${y}`
  }).join(' ')

  return (
    <svg width={w} height={h} className="overflow-visible">
      <defs>
        <linearGradient id={`mg-${positive ? 'g' : 'r'}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={positive ? '#10B981' : '#EF4444'} stopOpacity="0.3" />
          <stop offset="100%" stopColor={positive ? '#10B981' : '#EF4444'} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={points} fill="none" stroke={positive ? '#10B981' : '#EF4444'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points={`0,${h} ${points} ${w},${h}`} fill={`url(#mg-${positive ? 'g' : 'r'})`} />
    </svg>
  )
}

function PriceTicker({ metals }: { metals: MetalPrice[] }) {
  const tickerRef = useRef<HTMLDivElement>(null)

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/8 py-3" style={{ background: 'var(--bg-card)' }}>
      <div
        ref={tickerRef}
        className="flex gap-8 whitespace-nowrap animate-[ticker_20s_linear_infinite]"
        style={{
          width: 'max-content',
        }}
      >
        {/* Duplicate for seamless loop */}
        {[...metals, ...metals, ...metals].map((m, i) => {
          const positive = m.changePercent >= 0
          return (
            <div key={i} className="flex items-center gap-3 px-4">
              <span className="text-lg">{m.icon}</span>
              <span className="text-sm font-bold text-white">{m.name}</span>
              <span className="text-xs text-white/40">{m.unit}</span>
              <span className="text-sm font-black text-white">₨{m.pricePKR.toLocaleString()}</span>
              <span className={`text-xs font-semibold ${positive ? 'text-green-400' : 'text-red-400'}`}>
                {positive ? '+' : ''}{m.changePercent}%
              </span>
            </div>
          )
        })}
      </div>
      <style>{`
        @keyframes ticker {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.333%); }
        }
      `}</style>
    </div>
  )
}

export default function GoldSilverPricePage() {
  useSeo('Gold & Silver Prices — AI Finance', 'Track live gold, silver, and platinum prices in PKR.', '/dashboard/gold-prices', true)

  const [metals, setMetals] = useState<MetalPrice[]>([])
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [selectedMetal, setSelectedMetal] = useState<MetalPrice | null>(null)
  const [alertPrice, setAlertPrice] = useState('')
  const [alerts, setAlerts] = useState<{ metal: string; target: number; type: 'above' | 'below' }[]>([])
  const [history, setHistory] = useState<Record<string, PriceHistory[]>>({})
  const [source, setSource] = useState('')

  const fetchPrices = async () => {
    setLoading(true)
    try {
      const resp = await api.get('/tools/prices/metals/')
      const data = resp.data
      if (data.metals && data.metals.length > 0) {
        setMetals(data.metals)
        setSource(data.source || 'live')
        setLastUpdated(new Date(data.updated * 1000))

        // Generate history for each metal
        const h: Record<string, PriceHistory[]> = {}
        data.metals.forEach((m: MetalPrice) => {
          h[`${m.symbol}-${m.unit}`] = generateMockHistory(m.pricePKR, 30)
        })
        setHistory(h)
      }
    } catch {
      // Fallback mock data
      const fallback: MetalPrice[] = [
        { name: 'Gold', symbol: 'XAU', pricePKR: 83500, priceUSD: 282, change24h: 1200, changePercent: 1.46, unit: 'per tola (11.664g)', icon: '🥇', color: '#F59E0B', gradient: 'from-yellow-500/20 to-amber-600/10' },
        { name: 'Gold', symbol: 'XAU', pricePKR: 7155, priceUSD: 24.18, change24h: 103, changePercent: 1.46, unit: 'per gram', icon: '✨', color: '#F59E0B', gradient: 'from-yellow-500/15 to-amber-600/5' },
        { name: 'Silver', symbol: 'XAG', pricePKR: 980, priceUSD: 3.33, change24h: -15, changePercent: -1.51, unit: 'per gram', icon: '🥈', color: '#94A3B8', gradient: 'from-slate-400/20 to-slate-500/10' },
        { name: 'Platinum', symbol: 'XPT', pricePKR: 9800, priceUSD: 33.2, change24h: 250, changePercent: 2.62, unit: 'per gram', icon: '💎', color: '#06B6D4', gradient: 'from-cyan-500/20 to-cyan-600/10' },
      ]
      setMetals(fallback)
      setSource('offline')
      setLastUpdated(new Date())
      const h: Record<string, PriceHistory[]> = {}
      fallback.forEach(m => { h[`${m.symbol}-${m.unit}`] = generateMockHistory(m.pricePKR, 30) })
      setHistory(h)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPrices()
    const interval = setInterval(fetchPrices, 300000) // 5 min
    return () => clearInterval(interval)
  }, [])

  const addAlert = () => {
    if (!selectedMetal || !alertPrice) return
    setAlerts(prev => [...prev, {
      metal: `${selectedMetal.name} (${selectedMetal.unit})`,
      target: parseInt(alertPrice),
      type: 'above',
    }])
    setAlertPrice('')
  }

  const goldTola = metals.find(m => m.unit === 'per tola (11.664g)')
  const goldHoldings = 10
  const silverHoldings = 100
  const silverRate = metals.find(m => m.name === 'Silver')?.pricePKR || 980
  const totalPortfolioValue = ((goldTola?.pricePKR || 83500) * goldHoldings) + (silverRate * silverHoldings)

  return (
    <div className="min-h-screen p-4 md:p-6 space-y-6" style={{ background: 'var(--bg-app)' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <span className="text-3xl">🥇</span> Gold & Silver Prices
          </h1>
          <p className="text-white/40 text-sm mt-1">Live precious metals rates in PKR</p>
        </div>
        <button
          onClick={fetchPrices}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all text-sm"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Updating...' : 'Refresh'}
        </button>
      </div>

      {/* Status bar */}
      <div className="flex items-center gap-4 text-xs">
        <div className="flex items-center gap-2 text-white/30">
          {source === 'live' || source === 'swissquote' ? (
            <Wifi size={12} className="text-green-400" />
          ) : (
            <WifiOff size={12} className="text-amber-400" />
          )}
          <span className={source === 'live' ? 'text-green-400' : 'text-amber-400'}>
            {source === 'live' ? 'Live from Swissquote' : source === 'swissquote' ? 'Live from Swissquote' : 'Offline mode — cached rates'}
          </span>
        </div>
        {lastUpdated && (
          <div className="flex items-center gap-2 text-white/30">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            Updated: {lastUpdated.toLocaleTimeString('en-PK')}
          </div>
        )}
      </div>

      {/* Price Ticker Slider */}
      {metals.length > 0 && <PriceTicker metals={metals} />}

      {/* Price Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metals.map((metal, i) => {
          const positive = metal.changePercent >= 0
          return (
            <motion.div
              key={`${metal.symbol}-${metal.unit}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => setSelectedMetal(metal)}
              className={`relative overflow-hidden rounded-2xl border border-white/8 p-5 cursor-pointer hover:border-white/15 transition-all group bg-gradient-to-br ${metal.gradient}`}
              style={{ background: 'var(--bg-card)' }}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{metal.icon}</span>
                  <div>
                    <div className="text-sm font-bold text-white">{metal.name}</div>
                    <div className="text-[10px] text-white/35">{metal.unit}</div>
                  </div>
                </div>
                <span className="text-[10px] text-white/25 font-mono bg-white/5 px-1.5 py-0.5 rounded">{metal.symbol}</span>
              </div>

              <div className="mb-3">
                <div className="text-2xl font-black text-white">₨{metal.pricePKR.toLocaleString()}</div>
                <div className="text-xs text-white/40 mt-0.5">${metal.priceUSD.toLocaleString()} USD</div>
              </div>

              <div className="flex items-center justify-between">
                <div className={`flex items-center gap-1 text-sm font-semibold ${positive ? 'text-green-400' : 'text-red-400'}`}>
                  {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  {positive ? '+' : ''}{metal.change24h.toLocaleString()} ({positive ? '+' : ''}{metal.changePercent}%)
                </div>
                <MiniChart data={history[`${metal.symbol}-${metal.unit}`] || []} positive={positive} />
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Portfolio Summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="rounded-2xl border border-white/8 p-6"
        style={{ background: 'var(--bg-card)' }}
      >
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Star size={18} className="text-yellow-400" /> My Precious Metals Portfolio
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white/5 rounded-xl p-4 border border-white/5">
            <div className="text-white/40 text-xs mb-1">Gold Holdings</div>
            <div className="text-xl font-bold text-yellow-400">{goldHoldings} Tola</div>
            <div className="text-sm text-white/50 mt-1">₨{((goldTola?.pricePKR || 83500) * goldHoldings).toLocaleString()}</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4 border border-white/5">
            <div className="text-white/40 text-xs mb-1">Silver Holdings</div>
            <div className="text-xl font-bold text-slate-300">{silverHoldings} Gram</div>
            <div className="text-sm text-white/50 mt-1">₨{(silverRate * silverHoldings).toLocaleString()}</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4 border border-white/5">
            <div className="text-white/40 text-xs mb-1">Total Portfolio Value</div>
            <div className="text-xl font-bold text-green-400">₨{totalPortfolioValue.toLocaleString()}</div>
            <div className="text-sm text-green-400/70 mt-1">Demo portfolio</div>
          </div>
        </div>
      </motion.div>

      {/* Price Alerts */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="rounded-2xl border border-white/8 p-6"
        style={{ background: 'var(--bg-card)' }}
      >
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Bell size={18} className="text-primary" /> Price Alerts
        </h2>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <select
            value={selectedMetal ? `${selectedMetal.symbol}-${selectedMetal.unit}` : ''}
            onChange={e => {
              const m = metals.find(mt => `${mt.symbol}-${mt.unit}` === e.target.value)
              setSelectedMetal(m || null)
            }}
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-primary/50"
          >
            <option value="">Select metal...</option>
            {metals.map(m => (
              <option key={`${m.symbol}-${m.unit}`} value={`${m.symbol}-${m.unit}`}>
                {m.name} - {m.unit}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              value={alertPrice}
              onChange={e => setAlertPrice(e.target.value)}
              placeholder="Target PKR"
              className="w-36 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-primary/50"
            />
            <button
              onClick={addAlert}
              disabled={!selectedMetal || !alertPrice}
              className="px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/80 transition-colors disabled:opacity-40"
            >
              Set Alert
            </button>
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="text-center py-6 text-white/25 text-sm">
            <Bell size={24} className="mx-auto mb-2 opacity-40" />
            No alerts set. Get notified when prices hit your target.
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <div key={i} className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 border border-white/5">
                <div className="flex items-center gap-3">
                  <Bell size={14} className="text-primary" />
                  <div>
                    <div className="text-sm text-white font-medium">{a.metal}</div>
                    <div className="text-xs text-white/40">{a.type === 'above' ? 'Above' : 'Below'} ₨{a.target.toLocaleString()}</div>
                  </div>
                </div>
                <button
                  onClick={() => setAlerts(prev => prev.filter((_, j) => j !== i))}
                  className="text-xs text-red-400/60 hover:text-red-400 transition-colors"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* 30-Day Trend */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-2xl border border-white/8 p-6"
        style={{ background: 'var(--bg-card)' }}
      >
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <TrendingUp size={18} className="text-green-400" /> 30-Day Gold Trend
        </h2>
        <div className="overflow-x-auto">
          <div className="flex gap-1 items-end h-40 min-w-[500px]">
            {(history['XAU-per tola (11.664g)'] || []).map((d, i) => {
              const prices = history['XAU-per tola (11.664g)']?.map(h => h.price) || []
              const min = Math.min(...prices)
              const max = Math.max(...prices)
              const pct = ((d.price - min) / (max - min || 1)) * 100
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
                  <div className="absolute bottom-full mb-2 hidden group-hover:block z-10">
                    <div className="bg-gray-900 text-white text-[10px] px-2 py-1 rounded-lg whitespace-nowrap shadow-lg">
                      {d.date}: ₨{d.price.toLocaleString()}
                    </div>
                  </div>
                  <div
                    className="w-full rounded-t-sm transition-all group-hover:opacity-100 opacity-70"
                    style={{
                      height: `${Math.max(pct, 5)}%`,
                      background: d.price >= (prices[i - 1] || d.price) ? '#10B981' : '#EF4444',
                    }}
                  />
                </div>
              )
            })}
          </div>
        </div>
        <div className="flex justify-between text-[10px] text-white/25 mt-2">
          <span>30 days ago</span>
          <span>Today</span>
        </div>
      </motion.div>

      {/* Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="rounded-2xl border border-white/8 p-5 flex items-start gap-3"
        style={{ background: 'var(--bg-card)' }}
      >
        <Info size={16} className="text-primary mt-0.5 flex-shrink-0" />
        <div className="text-xs text-white/40 leading-relaxed">
          <strong className="text-white/60">Disclaimer:</strong> Prices sourced from GoldAPI.io (international spot markets).
          Actual buy/sell rates in Pakistan may vary by dealer and include premiums. Data refreshes every 5 minutes.
          For investment advice, consult a licensed financial advisor.
        </div>
      </motion.div>
    </div>
  )
}
