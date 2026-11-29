/**
 * Guides registry — pillar content for AdSense approval.
 * Each guide is a comprehensive 3000+ word resource.
 */
import type { GuidePost } from './types'

import taxGuidePakistan from './tax-guide-pakistan-2026'
import emergencyFundGuide from './emergency-fund-guide-pakistan'
import halalInvestingGuide from './halal-investing-guide-pakistan'
import freelancerFinanceGuide from './freelancer-finance-guide-pakistan'
import propertyBuyingGuide from './property-buying-guide-pakistan'
import retirementPlanningGuide from './retirement-planning-guide-pakistan'

export const GUIDES: GuidePost[] = [
  taxGuidePakistan,
  emergencyFundGuide,
  halalInvestingGuide,
  freelancerFinanceGuide,
  propertyBuyingGuide,
  retirementPlanningGuide,
]

export function getGuideBySlug(slug: string | undefined): GuidePost | undefined {
  return GUIDES.find((g) => g.slug === slug)
}

export function getAllGuideSlugs(): string[] {
  return GUIDES.map((g) => g.slug)
}

export type { GuidePost }