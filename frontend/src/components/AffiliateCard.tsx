import { ExternalLink, Shield } from 'lucide-react'

export interface AffiliateCardProps {
  /** Product/service name */
  name: string
  /** Short description */
  description: string
  /** Affiliate URL (will open in new tab with noopener) */
  href: string
  /** Optional CTA text */
  cta?: string
  /** Commission disclosure text — required for compliance */
  disclosure?: string
  /** Optional badge text, e.g. "Recommended" or "Best Rate" */
  badge?: string
  /** Icon emoji */
  emoji?: string
  className?: string
}

/**
 * Disclosure-compliant affiliate recommendation card.
 *
 * Every card carries a visible "Affiliate disclosure" line so readers know
 * the link may earn a commission. This satisfies both Google AdSense policy
 * and general FTC/SECP guidelines.
 *
 * Usage:
 *   <AffiliateCard
 *     name="SadaPay"
 *     description="No-fee debit card for online payments"
 *     href="https://sadasystems.com/ref/xxx"
 *     badge="Recommended"
 *   />
 */
export default function AffiliateCard({
  name,
  description,
  href,
  cta = 'Learn More',
  disclosure = 'This is an affiliate link — we may earn a commission at no extra cost to you.',
  badge,
  emoji = '💳',
  className = '',
}: AffiliateCardProps) {
  return (
    <div
      className={`rounded-2xl border border-white/10 p-5 my-6 hover:border-[#4ADE80]/25 transition-all group ${className}`}
      style={{ background: 'rgba(15,23,42,0.5)' }}
    >
      <div className="flex items-start gap-3 mb-3">
        <span className="text-2xl flex-shrink-0">{emoji}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-white font-bold text-sm">{name}</h4>
            {badge && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#4ADE80]/15 text-[#4ADE80] font-medium">
                {badge}
              </span>
            )}
          </div>
          <p className="text-white/50 text-sm mt-1 leading-relaxed">{description}</p>
        </div>
      </div>

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-[#070e1a] transition-all hover:brightness-110 active:scale-95"
        style={{ background: 'linear-gradient(135deg,#22C55E,#4ADE80)' }}
      >
        {cta} <ExternalLink size={13} />
      </a>

      <div className="flex items-center gap-1.5 mt-3">
        <Shield size={10} className="text-white/25 flex-shrink-0" />
        <p className="text-white/25 text-[10px] leading-tight">{disclosure}</p>
      </div>
    </div>
  )
}
