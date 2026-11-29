import { motion } from 'framer-motion'
import { WifiOff, Wifi, RefreshCw, CheckCircle2, Database } from 'lucide-react'
import useSeo from '../../hooks/useSeo'

export default function OfflineModePage() {
  useSeo('Offline Mode — Track Expenses Without Internet | AI Finance Tracker', 'Use AI Finance offline. Add transactions, view history, and track spending even without an internet connection. Data syncs when you reconnect.', '/offline-mode')

  const features = [
    { title: 'Add Transactions', desc: 'Log expenses and income even when offline', icon: '✏️' },
    { title: 'View History', desc: 'Browse your complete transaction history', icon: '📋' },
    { title: 'Dashboard Overview', desc: 'See summary cards and budget status', icon: '📊' },
    { title: 'Auto-Sync', desc: 'Data syncs automatically when back online', icon: '🔄' },
  ]

  const syncSteps = [
    { step: 1, title: 'Make changes offline', desc: 'Add or edit transactions while disconnected' },
    { step: 2, title: 'Connect to internet', desc: 'Once reconnected, the app detects the network' },
    { step: 3, title: 'Auto-sync', desc: 'Pending changes are uploaded in the background' },
    { step: 4, title: 'Conflict resolution', desc: 'If the same transaction was edited on two devices, you choose which to keep' },
  ]

  return (
    <div className="p-5 md:p-6 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-slate-500 to-gray-600 rounded-2xl flex items-center justify-center shadow-lg shadow-slate-500/25">
            <WifiOff size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black">📴 Offline Mode</h1>
            <p className="text-white/40 text-sm">Track expenses without internet — data syncs later</p>
          </div>
        </div>
      </motion.div>

      {/* Status card */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="card border border-emerald-500/20 mb-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center">
          <Wifi size={22} className="text-emerald-400" />
        </div>
        <div>
          <p className="font-bold text-sm text-emerald-400">Online</p>
          <p className="text-white/40 text-xs">All changes are being synced in real-time</p>
        </div>
      </motion.div>

      {/* Features grid */}
      <div className="grid grid-cols-2 gap-3 mb-8">
        {features.map((f, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="card">
            <span className="text-2xl mb-2 block">{f.icon}</span>
            <p className="font-bold text-sm mb-1">{f.title}</p>
            <p className="text-white/40 text-xs">{f.desc}</p>
          </motion.div>
        ))}
      </div>

      {/* How sync works */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card">
        <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
          <RefreshCw size={14} className="text-[#06B6D4]" /> How Offline Sync Works
        </h2>
        <div className="space-y-4">
          {syncSteps.map((s, i) => (
            <div key={i} className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0 text-xs font-bold text-white/50">{s.step}</div>
              <div>
                <p className="font-semibold text-sm">{s.title}</p>
                <p className="text-white/40 text-xs">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Storage info */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
        className="card mt-4 flex items-center gap-3">
        <Database size={16} className="text-white/25" />
        <p className="text-white/40 text-xs">Offline data is stored in your browser's IndexedDB. It does not take up phone storage and is cleared when you clear browser data.</p>
      </motion.div>
    </div>
  )
}
