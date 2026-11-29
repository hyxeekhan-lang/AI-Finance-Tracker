import type { LucideIcon } from 'lucide-react'

export interface BlogPost {
  /** URL segment: /blog/<slug>. Must match the file name, which is what the
   *  sitemap check in scripts/check-blog-routes.mjs compares against. */
  slug: string
  title: string
  /** Shown on the blog index and used as the meta description and the
   *  schema.org description for the article. Keep it under ~160 characters so
   *  search results do not truncate it. */
  excerpt: string
  category: string
  /** Free text, e.g. "6 min read". */
  readTime: string
  /** Long form, e.g. "June 1, 2026". Parsed into an ISO date for
   *  <time dateTime> and the BlogPosting schema, so keep it parseable. */
  date: string
  icon: LucideIcon
  /** Tailwind gradient classes for the article's icon tile. */
  color: string
  /** Article body. Supports the subset of Markdown that renderMarkdown in
   *  BlogPostPage handles: ## and ### headings, - and 1. lists, **bold**, and
   *  paragraphs. Lines must not be indented — leading whitespace is preserved
   *  verbatim and would show up in the rendered output. */
  content: string
}
