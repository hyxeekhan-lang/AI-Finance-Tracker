/**
 * Affiliate program registry.
 *
 * Each entry maps a blog-post slug to the affiliate cards that should render
 * at the bottom of that post. Cards are displayed in array order.
 *
 * To add a new affiliate:
 *   1. Add an entry below with the program details.
 *   2. Replace placeholder URLs with your real referral/affiliate links.
 *   3. The AffiliateCard component handles disclosure, external linking,
 *      and styling automatically.
 *
 * Disclosure: All links below are affiliate/referral links. We earn a
 * commission if you sign up — at no extra cost to you.
 */

export interface AffiliateEntry {
  name: string
  description: string
  href: string
  cta?: string
  badge?: string
  emoji?: string
}

/** Maps blog post slug → affiliate cards to show at the bottom of the post */
export const POST_AFFILIATES: Record<string, AffiliateEntry[]> = {

  // ── Digital Wallets ──────────────────────────────────────────────
  'digital-wallets-pakistan-guide': [
    {
      name: 'JazzCash',
      description: 'Pakistan\'s largest mobile wallet. Send money, pay bills, and shop online — all from your phone.',
      href: 'https://jazzcash.onelink.me/6wyU/lnhi7jfb',
      badge: 'Recommended',
      emoji: '💳',
    },
    {
      name: 'NayaPay',
      description: 'Digital wallet with instant bank transfers, QR payments, and a free Visa debit card.',
      href: 'https://nayapay.com/dl',
      badge: 'Recommended',
      emoji: '📱',
    },
  ],

  // ── Halal Investing ─────────────────────────────────────────────
  'halal-investing-pakistan-options': [
    {
      name: 'Meezan Bank',
      description: 'Pakistan\'s largest Islamic bank. Open a Mudarabah savings account or invest in Meezan Camel Fund.',
      href: 'https://www.meezanbank.com', // TODO: replace with affiliate link
      badge: 'Top Pick',
      emoji: '🏦',
    },
  ],

  // ── Roshan Digital Account ──────────────────────────────────────
  'roshan-digital-account-pakistan': [
    {
      name: 'HBL Roshan Digital Account',
      description: 'Open a bank account in Pakistan from abroad. Invest in PSX, real estate, and government securities.',
      href: 'https://www.hbl.com/personal-banking/roshan-digital-account', // TODO: replace with affiliate link
      badge: 'Popular',
      emoji: '🌍',
    },
  ],

  // ── Mutual Funds ────────────────────────────────────────────────
  'mutual-funds-vs-national-savings-pakistan': [
    {
      name: 'Meezan Camel Fund',
      description: 'Diversified Islamic fund — stocks, gold, and money market. Consistent top performer.',
      href: 'https://www.meezanbank.com', // TODO: replace
      badge: 'Recommended',
      emoji: '📈',
    },
  ],

  // ── First Salary / Budget ───────────────────────────────────────
  'first-salary-money-guide-pakistan': [
    {
      name: 'JazzCash',
      description: 'Start your financial journey with Pakistan\'s largest mobile wallet. No minimum balance.',
      href: 'https://jazzcash.onelink.me/6wyU/lnhi7jfb',
      emoji: '💳',
    },
    {
      name: 'Clever Fox Budget Planner',
      description: 'Physical budget planner to track expenses, set savings goals, and manage your monthly budget.',
      href: 'https://amzn.to/3T4ikg0',
      badge: 'Best Seller',
      emoji: '📒',
    },
  ],

  'how-to-budget-salary-pakistan': [
    {
      name: 'JazzCash',
      description: 'Track your spending with Pakistan\'s most popular mobile wallet. Pay bills, send money, shop online.',
      href: 'https://jazzcash.onelink.me/6wyU/lnhi7jfb',
      emoji: '💳',
    },
    {
      name: 'Clever Fox Budget Planner',
      description: 'Physical budget planner to track expenses, set savings goals, and manage your monthly budget.',
      href: 'https://amzn.to/3T4ikg0',
      badge: 'Best Seller',
      emoji: '📒',
    },
  ],

  // ── Savings Goals ───────────────────────────────────────────────
  'savings-goals-how-to-achieve-them': [
    {
      name: 'Meezan Savings Account',
      description: 'Shariah-compliant savings with profit rates of 5-8% per year. No interest — halal savings.',
      href: 'https://www.meezanbank.com', // TODO: replace
      emoji: '🏦',
    },
  ],

  // ── Emergency Fund ──────────────────────────────────────────────
  'emergency-fund-pakistan-guide': [
    {
      name: 'Meezan Savings Account',
      description: 'Keep your emergency fund in a Shariah-compliant savings account. Profit rates: 5-8% per year.',
      href: 'https://www.meezanbank.com', // TODO: replace
      emoji: '🏦',
    },
  ],

  // ── Freelancer ──────────────────────────────────────────────────
  'freelancer-money-management-pakistan': [
    {
      name: 'JazzCash',
      description: 'Accept payments, send money, and manage your freelance income — all from your phone.',
      href: 'https://jazzcash.onelink.me/6wyU/lnhi7jfb',
      badge: 'Best for Freelancers',
      emoji: '💳',
    },
  ],

  // ── Gold vs Real Estate ─────────────────────────────────────────
  'gold-vs-real-estate-pakistan': [
    {
      name: 'HBL Gold Savings Account',
      description: 'Invest in gold through your bank account. No physical storage needed.',
      href: 'https://www.hbl.com', // TODO: replace
      emoji: '🥇',
    },
  ],

  // ── Grocery Budget ──────────────────────────────────────────────
  'grocery-budget-inflation-pakistan': [
    {
      name: 'Daraz Affiliate',
      description: 'Shop groceries and household items online. Compare prices before you buy.',
      href: 'https://www.daraz.pk', // TODO: replace with affiliate link
      emoji: '🛒',
    },
  ],

  // ── Income Tax ──────────────────────────────────────────────────
  'income-tax-slabs-pakistan-salary-guide': [
    {
      name: 'FBR Tax Portal',
      description: 'File your income tax return online through FBR\'s Iris portal.',
      href: 'https://iris.fbr.gov.pk', // government link, not affiliate
      cta: 'Visit FBR',
      emoji: '🏛️',
    },
  ],

  // ── Debt / Udhaar ──────────────────────────────────────────────
  'get-out-of-debt-udhaar-pakistan': [
    {
      name: 'JazzCash',
      description: 'Track your spending and manage your finances with Pakistan\'s most popular mobile wallet.',
      href: 'https://jazzcash.onelink.me/6wyU/lnhi7jfb',
      emoji: '💳',
    },
  ],

  // ── Inflation ──────────────────────────────────────────────────
  'understanding-inflation-savings-pakistan': [
    {
      name: 'Meezan Bank Savings',
      description: 'Beat inflation with Shariah-compliant savings accounts offering 5-8% returns.',
      href: 'https://www.meezanbank.com', // TODO: replace
      emoji: '🏦',
    },
  ],

  // ── AI Personal Finance ────────────────────────────────────────
  'ai-personal-finance-guide-pakistan': [
    {
      name: 'AI Finance Tracker',
      description: 'Track your income, expenses, and savings goals with AI-powered insights. Free to use.',
      href: 'https://aifinancepk.site/dashboard',
      cta: 'Try Free',
      badge: 'Our Product',
      emoji: '🤖',
    },
  ],

  // ── Zakat ──────────────────────────────────────────────────────
  'zakat-calculation-guide-pakistan': [
    {
      name: 'AI Finance Zakat Calculator',
      description: 'Calculate your Zakat instantly with our free online calculator.',
      href: 'https://aifinancepk.site/dashboard/tools/zakat',
      cta: 'Calculate Now',
      badge: 'Free Tool',
      emoji: '🧮',
    },
  ],

  // ── Track Expenses ──────────────────────────────────────────────
  'track-expenses-build-wealth-pakistan': [
    {
      name: 'AI Finance Tracker',
      description: 'Log every expense in PKR. AI categorizes your spending automatically.',
      href: 'https://aifinancepk.site/dashboard',
      cta: 'Start Tracking',
      badge: 'Free',
      emoji: '📊',
    },
  ],

  // ── Committee / BC ─────────────────────────────────────────────
  'committee-bc-system-pakistan-guide': [
    {
      name: 'AI Finance Tracker',
      description: 'Track your committee payments and savings goals in one place.',
      href: 'https://aifinancepk.site/dashboard',
      cta: 'Try Free',
      emoji: '🤝',
    },
  ],

  // ── 5 Ways to Save ─────────────────────────────────────────────
  '5-ways-to-save-money-pakistan-2026': [
    {
      name: 'JazzCash',
      description: 'Start saving with Pakistan\'s most popular mobile wallet. No fees, no minimum balance.',
      href: 'https://jazzcash.onelink.me/6wyU/lnhi7jfb',
      emoji: '💳',
    },
    {
      name: 'Clever Fox Budget Planner',
      description: 'Physical budget planner to track expenses, set savings goals, and manage your monthly budget.',
      href: 'https://amzn.to/3T4ikg0',
      badge: 'Best Seller',
      emoji: '📒',
    },
  ],
}
