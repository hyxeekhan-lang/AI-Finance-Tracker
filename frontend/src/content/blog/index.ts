/**
 * Blog registry — the single source of truth for which articles exist.
 *
 * To publish a new article:
 *   1. Add src/content/blog/<slug>.ts, copying the shape of any existing file.
 *      The file name must equal the post's `slug`.
 *   2. Import it below and add it to BLOG_POSTS.
 *   3. Add https://aifinancepk.site/blog/<slug> to public/sitemap.xml.
 *
 * Step 3 is easy to forget and fails silently, because prerendering reads its
 * route list from the sitemap rather than from this file — an article missing
 * there is never prerendered and never indexed. `npm run check:blog` (which
 * also runs as part of the production build) fails the build when this list and
 * the sitemap disagree, so the mistake surfaces before it ships.
 *
 * Order matters: BLOG_POSTS[0] is rendered as the featured post on /blog.
 */
import type { BlogPost } from './types'

import budgetSalaryPakistan from './how-to-budget-salary-pakistan'
import waysToSaveMoney from './5-ways-to-save-money-pakistan-2026'
import trackExpensesBuildWealth from './track-expenses-build-wealth-pakistan'
import understandingInflation from './understanding-inflation-savings-pakistan'
import aiPersonalFinanceGuide from './ai-personal-finance-guide-pakistan'
import savingsGoals from './savings-goals-how-to-achieve-them'
import committeeBcSystem from './committee-bc-system-pakistan-guide'
import incomeTaxSlabs from './income-tax-slabs-pakistan-salary-guide'
import zakatCalculationGuide from './zakat-calculation-guide-pakistan'
import emergencyFund from './emergency-fund-pakistan-guide'
import freelancerMoneyManagement from './freelancer-money-management-pakistan'
import getOutOfDebtUdhaar from './get-out-of-debt-udhaar-pakistan'
import mutualFundsVsNationalSavings from './mutual-funds-vs-national-savings-pakistan'
import groceryBudgetInflation from './grocery-budget-inflation-pakistan'
import firstSalaryGuide from './first-salary-money-guide-pakistan'
import digitalWalletsPakistan from './digital-wallets-pakistan-guide'
import goldVsRealEstate from './gold-vs-real-estate-pakistan'
import roshanDigitalAccount from './roshan-digital-account-pakistan'
import halalInvestingPakistan from './halal-investing-pakistan-options'

export const BLOG_POSTS: BlogPost[] = [
  budgetSalaryPakistan,
  waysToSaveMoney,
  trackExpensesBuildWealth,
  understandingInflation,
  aiPersonalFinanceGuide,
  savingsGoals,
  committeeBcSystem,
  incomeTaxSlabs,
  zakatCalculationGuide,
  emergencyFund,
  freelancerMoneyManagement,
  getOutOfDebtUdhaar,
  mutualFundsVsNationalSavings,
  groceryBudgetInflation,
  firstSalaryGuide,
  digitalWalletsPakistan,
  goldVsRealEstate,
  roshanDigitalAccount,
  halalInvestingPakistan,
]

/** The post rendered in the featured slot at the top of /blog. */
export const FEATURED_POST = BLOG_POSTS[0]

/** Every post except the featured one, in registry order. */
export const OTHER_POSTS = BLOG_POSTS.slice(1)

/**
 * Newest first by publication date, independent of registry order — the
 * registry is ordered for the /blog featured slot, not chronologically.
 * `date` is long form ("July 25, 2026") and documented as parseable, so
 * Date.parse is safe here; anything unparseable sorts last rather than
 * throwing off the whole list.
 */
export const RECENT_POSTS: BlogPost[] = [...BLOG_POSTS].sort((a, b) => {
  const ta = Date.parse(a.date)
  const tb = Date.parse(b.date)
  if (Number.isNaN(ta)) return 1
  if (Number.isNaN(tb)) return -1
  return tb - ta
})

export function getPostBySlug(slug: string | undefined): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug)
}

/** Up to `limit` other posts, used for the "More Articles" list. */
export function getRelatedPosts(slug: string | undefined, limit = 3): BlogPost[] {
  return BLOG_POSTS.filter((p) => p.slug !== slug).slice(0, limit)
}

export type { BlogPost }
