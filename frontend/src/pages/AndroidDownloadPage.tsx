import { motion } from 'framer-motion'
import { Smartphone, Shield, ChevronRight, Download, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react'

const APK_URL = '/downloads/AI-Finance-Tracker-v1.1.apk'

const steps = [
  {
    num: 1,
    title: 'Download the APK',
    desc: 'Tap the download button below. Chrome may show a warning — this is normal for apps outside the Play Store.',
    detail: 'Tap "Download anyway" when prompted.',
    icon: Download,
    color: 'text-blue-400',
  },
  {
    num: 2,
    title: 'Open the downloaded file',
    desc: 'Pull down the notification bar and tap the downloaded file, or go to your Downloads folder.',
    detail: 'File name: AI-Finance-v1.1.apk',
    icon: ChevronRight,
    color: 'text-purple-400',
  },
  {
    num: 3,
    title: 'Allow installation',
    desc: 'If asked "Install from unknown source", tap "Settings" and allow your browser to install apps.',
    detail: 'This is a one-time setting. You can turn it off after installing.',
    icon: AlertTriangle,
    color: 'text-amber-400',
  },
  {
    num: 4,
    title: 'Install & enjoy!',
    desc: 'Tap "Install" and wait a few seconds. AI Finance Tracker is ready to use.',
    detail: 'You can now disable "Unknown sources" in settings if you want.',
    icon: CheckCircle2,
    color: 'text-green-400',
  },
]

export default function AndroidDownloadPage() {
  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(180deg, #060d18 0%, #0c1a2e 100%)' }}>
      {/* Hero */}
      <div className="max-w-2xl mx-auto px-4 pt-16 pb-10 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="w-20 h-20 mx-auto mb-5 rounded-3xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
            <Smartphone size={36} className="text-white" />
          </div>
          <h1 className="text-3xl font-black text-white mb-2">
            Download AI Finance <span className="text-primary">Tracker</span>
          </h1>
          <p className="text-white/50 text-sm">Pakistan's smartest personal finance app — powered by AI</p>
        </motion.div>

        {/* Safety badge */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/20 mb-8">
          <Shield size={14} className="text-green-400" />
          <span className="text-green-400 text-xs font-semibold">100% Safe & Secure — Open Source</span>
        </motion.div>

        {/* Download Button */}
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}>
          <a href={APK_URL} download
            className="inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold text-lg hover:shadow-xl hover:shadow-green-500/25 transition-all active:scale-95">
            <Download size={22} />
            Download APK (38 MB)
          </a>
          <p className="text-white/30 text-xs mt-3">Version 1.1 • Android 7.0+</p>
        </motion.div>
      </div>

      {/* Install Steps */}
      <div className="max-w-2xl mx-auto px-4 pb-16">
        <motion.h2 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
          className="text-lg font-bold text-white mb-6 text-center">
          How to Install (Step by Step)
        </motion.h2>

        <div className="space-y-4">
          {steps.map((s, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.1 }}
              className="flex gap-4 p-5 rounded-2xl border border-white/8"
              style={{ background: 'rgba(255,255,255,0.03)' }}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-white/5`}>
                <s.icon size={18} className={s.color} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-white/30">STEP {s.num}</span>
                  <h3 className="text-sm font-bold text-white">{s.title}</h3>
                </div>
                <p className="text-xs text-white/50 leading-relaxed">{s.desc}</p>
                <p className="text-[11px] text-primary/70 mt-1 font-medium">{s.detail}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* About the warning */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}
          className="mt-8 p-5 rounded-2xl border border-amber-500/15 bg-amber-500/5">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={14} className="text-amber-400" />
            <h3 className="text-sm font-bold text-amber-400">About the "Harmful File" Warning</h3>
          </div>
          <p className="text-xs text-white/50 leading-relaxed">
            Chrome shows this warning for <strong className="text-white/70">ALL APK files</strong> downloaded outside the Play Store — it's a general security precaution, not specific to our app.
            AI Finance Tracker is <strong className="text-white/70">completely safe</strong>. We don't collect any personal data beyond what you enter in the app.
            The app is open source and all code is publicly auditable.
          </p>
        </motion.div>

        {/* QR Code alternative */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}
          className="mt-6 text-center">
          <p className="text-white/30 text-xs mb-3">Or open this page on your phone to download directly</p>
          <a href="https://aifinancepk.site/android" target="_blank" rel="noopener"
            className="inline-flex items-center gap-1.5 text-primary text-xs font-semibold hover:underline">
            aifinancepk.site/android <ExternalLink size={11} />
          </a>
        </motion.div>
      </div>
    </div>
  )
}
