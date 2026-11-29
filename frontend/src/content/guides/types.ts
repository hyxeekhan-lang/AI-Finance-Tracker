import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

/** Shape of a pillar guide post. */
export interface GuidePost {
  /** URL slug — e.g., "tax-guide-pakistan-2026" */
  slug: string

  /** Page title (used in <title>, og:title, h1) */
  title: string

  /** One-sentence summary for meta description / social cards */
  description: string

  /** Category for grouping in the guides index */
  category: string

  /** Estimated read time, e.g., "12 min read" */
  readTime: string

  /** Publication date in long form — "July 25, 2026" */
  date: string

  /** Lucide icon component for the guide card */
  icon: LucideIcon

  /** Gradient for the icon background, e.g., "from-[#22C55E] to-[#34D399]" */
  color: string

  /** Full HTML/Markdown content of the guide */
  content: string

  /** Table of contents entries (auto-generated from h2/h3 in content) */
  toc: TocEntry[]

  /** FAQ entries for FAQPage schema */
  faq: FaqEntry[]

  /** Last updated date (ISO) for freshness signal */
  lastUpdated: string
}

export interface TocEntry {
  id: string
  text: string
  level: 2 | 3
}

export interface FaqEntry {
  question: string
  answer: string
}

/** Helper to extract TOC from markdown content */
export function extractToc(content: string): TocEntry[] {
  const toc: TocEntry[] = []
  const lines = content.split('\n')
  for (const line of lines) {
    const h2Match = line.match(/^##\s+(.+)$/)
    const h3Match = line.match(/^###\s+(.+)$/)
    if (h2Match) {
      const text = h2Match[1].trim()
      toc.push({ id: slugify(text), text, level: 2 })
    } else if (h3Match) {
      const text = h3Match[1].trim()
      toc.push({ id: slugify(text), text, level: 3 })
    }
  }
  return toc
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}