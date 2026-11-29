import { BarChart3 } from 'lucide-react'
import type { BlogPost } from './types'

const post: BlogPost = {
  slug: 'income-tax-slabs-pakistan-salary-guide',
  title: 'Income Tax on Salary in Pakistan: A Simple Guide to Slabs and Savings',
  excerpt: 'Confused by salary tax deductions? Understand how progressive tax slabs work in Pakistan and legal ways to reduce your tax bill.',
  category: 'Tax',
  readTime: '7 min read',
  date: 'July 12, 2026',
  icon: BarChart3,
  color: 'from-[#F59E0B] to-[#FBBF24]',
  content: `
## How Salary Tax Actually Works

Pakistan taxes salaried individuals using a progressive slab system. You do not pay one flat rate on your whole salary. You pay increasing rates only on the portions of income that fall into each successive slab.

This is the most misunderstood idea in personal taxation, and the misunderstanding causes real anxiety every appraisal season.

## The Point Almost Everyone Gets Wrong

People believe that crossing into a higher slab taxes their entire salary at the higher rate. It does not.

Suppose a slab boundary sits at Rs. 2,200,000 annually, and income above it is taxed at a higher rate. If you earn Rs. 2,250,000, only the Rs. 50,000 above the boundary is taxed at that higher rate. Everything below it continues to be taxed exactly as before.

The practical consequence: **a raise never reduces your take-home pay.** You keep less of each additional rupee as you move up, but you always keep some of it. Refusing a promotion to "stay in a lower slab" is based on a misunderstanding of how the system works.

## The Structure in Concept

Exact figures change with every Federal Budget, so what follows is the shape rather than the numbers:

- The first portion of annual income is **entirely exempt**
- The next portion is taxed at a **low rate**
- Each subsequent portion is taxed at **progressively higher rates**
- Very high salaries may attract an **additional surcharge** on top

Your employer computes this and deducts it monthly before paying you. That deduction is the main reason your take-home differs from the figure in your offer letter — along with provident fund and EOBI contributions where applicable.

### Verify the current year's slabs

Slabs are announced in the Federal Budget each June and apply from 1 July. Any specific rate quoted in an article — including this one — may be out of date by the time you read it.

Check the FBR website, use the FBR tax calculator, or ask your HR department for the current tax year before doing any calculation that matters.

## Read Your Salary Slip Properly

Most people never examine the deductions line. It is worth thirty minutes once:

- **Gross salary** — the total before anything is removed
- **Income tax deducted** — your monthly share of the annual liability
- **Provident fund** — your contribution, if your employer runs a scheme. This is not a tax; it is your money being saved on your behalf
- **EOBI** — old-age benefits contribution where applicable
- **Net salary** — what actually reaches your account

If the tax deducted looks wrong, ask HR to show the calculation. Errors do occur, particularly after a mid-year raise or when someone changes jobs partway through a tax year.

## Why Becoming a Filer Saves Real Money

Being on the Active Taxpayer List is not only legal compliance. For a salaried person whose tax is already deducted at source, filing is largely about accessing lower rates elsewhere:

- **Lower withholding tax** on bank transactions and on profit from savings accounts
- **Substantially lower rates** on vehicle registration and annual token fees
- **Lower advance tax** on property purchases and sales
- **Avoiding non-filer penalty rates** applied across a wide range of transactions

The gap between filer and non-filer rates has widened over recent years, and for anyone who buys a vehicle or transacts in property, it is easily the largest single tax saving available.

Registration on FBR's IRIS portal is free and can be completed online using your CNIC.

### Filing when tax is already deducted

Many salaried people assume that because their employer deducted tax, they have no obligation. Deduction and filing are separate things. Your employer handled the payment; the annual return is still yours to submit, and it is what places you on the ATL.

## Legal Ways to Reduce What You Pay

1. **Claim available tax credits.** Contributions to an approved pension fund under the Voluntary Pension System have historically carried a credit. The list of eligible credits has been narrowed in recent Finance Acts, so confirm what currently applies before planning around it.
2. **Understand how your salary is structured.** Certain allowances and benefits are treated differently for tax purposes. This is a legitimate conversation to have with HR, and it is not the same as concealing income.
3. **File on time.** Late filing can keep you off the ATL and expose you to higher withholding rates across unrelated transactions.
4. **Keep records of tax already collected from you.** Withholding on bank profit, on mobile top-ups, on vehicle tokens — some of this is adjustable against your liability when you file. Without records, you simply forfeit it.
5. **Claim a refund if you overpaid.** If deductions exceeded your actual liability — common when someone works part of a year — the return is the mechanism for reclaiming it.

Aggressive schemes promising to eliminate salary tax are not worth the exposure. Salary income is reported by your employer; it is the most visible income there is.

## What Actually Happens If You Never File

Worth stating plainly rather than vaguely:

- You remain off the ATL, paying higher withholding rates on ordinary transactions indefinitely
- Notices can be issued for non-filing, with penalties attached
- Vehicle and property transactions cost meaningfully more
- Visa applications and loan approvals frequently request tax returns

None of this is catastrophic in a single year. Over a decade of car purchases, property transactions and bank profit, the cumulative cost is significant.

## Budget the Take-Home, Not the Offer Letter

Whatever your gross figure is, your household runs on the net amount. Build your budget on the number that actually arrives in your account.

This sounds obvious and is routinely ignored — people plan around the salary they negotiated and are short every month. Track your actual received salary for two months and the real number becomes clear, along with whatever deductions you had not accounted for.

## Common Questions

### I changed jobs mid-year. Is my tax right?

Often not. Each employer calculates as though they were your only one for the year, which can under-deduct overall. Filing a return reconciles it — and it is better to discover a shortfall yourself than to receive a notice.

### Is provident fund deduction a tax?

No. It is your own savings, held for you, generally with an employer contribution alongside. Reducing it to increase take-home pay is usually a poor trade.

### Does bank profit get taxed separately?

Tax is withheld on profit paid by banks, at different rates for filers and non-filers. Keep the certificates your bank issues — they matter at filing time.

## Final Thought

Tax is not something to fear; it is something to understand once. Thirty minutes learning how slabs actually work, plus registering as a filer, saves a salaried Pakistani a genuinely meaningful amount every year — and removes the vague dread that makes people avoid the subject entirely.
  `,
}

export default post
