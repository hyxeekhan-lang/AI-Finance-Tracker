import { Shield } from 'lucide-react'
import type { BlogPost } from './types'

const post: BlogPost = {
  slug: 'zakat-calculation-guide-pakistan',
  title: 'How to Calculate Zakat on Savings, Gold and Business: A Clear Guide',
  excerpt: 'A practical step-by-step guide to calculating your zakat correctly — nisab, zakatable assets, liabilities, and common mistakes.',
  category: 'Islamic Finance',
  readTime: '7 min read',
  date: 'July 14, 2026',
  icon: Shield,
  color: 'from-[#10B981] to-[#34D399]',
  content: `
## Before Anything Else

This article explains the commonly followed method for calculating zakat so you can approach the task with confidence rather than guesswork. It is not a religious ruling.

Rulings differ across schools of thought, and individual circumstances — business structures, debts, inherited assets, jointly held property — genuinely change the answer. For your own situation, confirm with a qualified scholar or mufti. The purpose here is to help you arrive at that conversation already understanding the framework and holding the right numbers.

## The Basics: 2.5% Above Nisab

Zakat is 2.5% of your zakatable wealth, payable once every lunar year, provided your net wealth remains above the nisab threshold for that full year — a period known as the hawl.

Two conditions therefore matter: **how much** you hold, and **for how long** you have held it.

## What is Nisab?

Nisab is the minimum threshold below which no zakat is due. It is defined by two classical measures:

- **Gold nisab** — 87.48 grams of gold
- **Silver nisab** — 612.36 grams of silver

Because silver is far cheaper per gram, the silver nisab produces a much lower rupee threshold. Most contemporary scholars recommend using the silver nisab, on the reasoning that a lower threshold means more people qualify to give and more poor people benefit.

To find today's nisab in rupees, multiply 612.36 by the current per-gram silver rate. Because metal prices move constantly, this figure must be recalculated each year rather than reused.

## The Lunar Year Matters

The Islamic year is roughly eleven days shorter than the Gregorian year. Two practical consequences:

- **Your zakat date shifts earlier** by about eleven days each solar year. Fix your date in the Hijri calendar, not on a Gregorian anniversary, or you will gradually drift into paying late.
- **Pick a date and keep it.** Many households choose a date in Ramadan, both for the spiritual weight of the month and because it is simply easier to remember. Any date works so long as it is consistent.

A common concern: does wealth dipping below nisab mid-year reset the clock? Under the majority view, brief fluctuations do not — what matters is that you held nisab at the start and at the end of the lunar year. If your wealth fell below nisab and genuinely stayed there, the reckoning restarts when you next cross it. This is precisely the kind of detail worth confirming for your own case.

## What Counts as Zakatable Wealth

- **Cash** — in hand, in bank accounts, in mobile wallets
- **Gold and silver** — including jewellery, valued at today's market rate
- **Business inventory** — stock held for resale, at current market value
- **Investments** — shares, mutual fund units, savings certificates
- **Money lent out** — loans you reasonably expect to recover
- **Committee (BC) contributions** — amounts you have paid in but not yet received
- **Prize bonds** — at face value
- **Rental income accumulated** — the saved cash, not the property itself

### What is not zakatable

- Your home, car, furniture, clothing and other personal-use items
- Business equipment and machinery not held for resale — the shop's ovens, the tailor's machines, the delivery van
- A property you live in, however valuable
- Money you owe and must pay imminently

The organising principle: zakat falls on wealth that grows or circulates, not on things you use.

## Valuing Gold Correctly

For most Pakistani households, gold is the largest zakatable asset, and it is also where most errors occur.

- **Use today's market rate**, not what you paid. Gold bought years ago is worth considerably more now, and the current value is what counts.
- **Value by weight and purity.** A 22-karat ornament is not valued at the 24-karat rate. Jewellers will weigh and assess purity, usually without charge.
- **Exclude making charges.** You are valuing the metal, not what the craftsmanship cost.
- **Jewellery counts even if worn regularly.** This is the most commonly missed item in the entire calculation. Under the majority view, women's gold jewellery is zakatable regardless of whether it is used.
- **Include gold held for daughters' weddings.** Set aside for a future purpose is still owned today.

## The Calculation, Step by Step

1. **Add all zakatable assets** at today's value.
2. **Subtract immediate liabilities** — debts due now, outstanding bills, this month's obligations.
3. **Compare the net against nisab.** If it exceeds nisab and did so across the lunar year, zakat is due.
4. **Multiply by 2.5%.**

### A worked example

Cash of Rs 300,000, plus gold currently worth Rs 500,000, plus Rs 80,000 already paid into a committee, gives Rs 880,000 in zakatable assets.

Subtract a Rs 80,000 debt payable now, leaving Rs 800,000 net.

Zakat due: Rs 800,000 multiplied by 2.5% equals **Rs 20,000**.

## Handling Debts Properly

This trips up almost everyone with a car loan or house financing.

The widely followed position is that you deduct only the **instalments currently due**, not the entire outstanding balance. Someone with Rs 3,000,000 remaining on house financing does not deduct Rs 3,000,000 — they deduct what is presently payable.

Deducting the full long-term balance would eliminate zakat for most financed households entirely, which is not the intent. Again: worth confirming for your specific arrangement.

## Common Mistakes

- **Forgetting jewellery**, where much of Pakistani household wealth actually sits
- **Using purchase price instead of current value** for gold
- **Ignoring committee money** already contributed but not yet received
- **Deducting the entire long-term loan** rather than the instalments due
- **Tracking the Gregorian date** and drifting later each year
- **Overlooking foreign currency** held in accounts or at home
- **Forgetting money lent to relatives** that you do expect back
- **Waiting for a convenient month** — zakat becomes due on its date, not when it suits the payer

## Who Can Receive It

The Quran specifies eight categories of recipient. In practice, most zakat in Pakistan goes to the poor and needy, and giving to close relatives in need — excluding those you are already obliged to maintain, such as your own parents, spouse and children — is generally regarded as especially meritorious.

If you give through an organisation, ask directly whether they operate a segregated zakat fund and how it is distributed. Reputable institutions answer this readily.

## Make the Arithmetic Easy

The free Zakat Calculator inside AI Finance Tracker lets you enter your assets, liabilities and the current silver rate. It applies the nisab check and computes the 2.5% for you, and because your assets are already tracked in the app, next year's calculation starts from real figures rather than memory.

A practical habit worth adopting: budget for zakat monthly. Dividing your expected annual amount by twelve and setting it aside means the obligation arrives funded rather than as a sudden demand on your savings.

## Final Thought

Zakat is worship performed through wealth, and it deserves the same care as any obligation of that weight. Calculate it deliberately rather than estimating, keep a written record of how you arrived at the figure, and take genuinely uncertain cases to someone qualified to rule on them.

The arithmetic is straightforward once the framework is clear. The part that matters is doing it honestly, and on time.
  `,
}

export default post
