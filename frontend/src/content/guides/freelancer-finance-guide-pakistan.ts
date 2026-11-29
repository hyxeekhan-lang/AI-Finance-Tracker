import { Laptop } from 'lucide-react'
import type { GuidePost } from './types'

const content = `
## Overview: Why Freelancers in Pakistan Need a Different Money Playbook

Pakistan's freelancing economy is one of the largest in the world. Platforms like Upwork, Fiverr, and Toptal host hundreds of thousands of Pakistani developers, designers, writers, and digital marketers earning in US dollars, euros, and pounds. The State Bank of Pakistan (SBP) estimates that freelancers bring in well over **$2–3 billion** in annual remittances, and the government actively promotes IT exports through the **IT/ITeS Export Policy** and the **Pakistan Software Export Board (PSEB)**.

Yet most freelancers manage their money the same way a salaried employee would — which is a mistake. A salaried person in Lahore or Karachi gets a predictable paycheck on the first of every month, has tax silently deducted by their employer under Section 149, and never touches foreign exchange. A freelancer in Sialkot, Islamabad, or Multan gets paid $1,200 one month, $300 the next, and $0 the month after because a client ghosted them. They receive that money in dollars, convert it through a maze of banks and fintech apps, and are then expected to figure out their own tax — with no employer to do it for them.

This guide is the complete, practical playbook for managing personal finance as a freelancer in Pakistan in 2025–2026. We cover the unique challenges you face, every realistic banking and withdrawal route for your dollars, exactly how income tax works for self-employed people, how to survive irregular income, where to save and invest, what you can deduct, and the mistakes that quietly drain thousands of rupees from freelancers every year.

> **Who this is for:** Freelancers, remote contractors, solopreneurs, and gig workers in Pakistan who earn foreign currency (USD/EUR/GBP) from overseas clients — whether through Upwork, Fiverr, direct clients, or their own agency.

---

## The Three Core Challenges Every Pakistani Freelancer Faces

### 1. Irregular Income (The "Feast or Famine" Problem)

A salaried employee earning 150,000 PKR/month knows with near certainty what lands in their account on the 1st. A freelancer does not. Consider Ayesha, a graphic designer:

| Month | Client Work | Earnings (USD) | Approx. PKR @ 280 |
|-------|-------------|----------------|-------------------|
| January | 3 steady clients | 1,100 | 308,000 |
| February | 1 client + gap | 420 | 117,600 |
| March | New project surge | 1,800 | 504,000 |
| April | Client paused contract | 150 | 42,000 |
| May | 2 clients resume | 950 | 266,000 |
| June | Big retainer signed | 2,200 | 616,000 |

Her **average** is about 1,320 USD/month (369,600 PKR), but no single month matched the average. If she budgets as if 369,000 PKR lands every month, she will be broke by April. Irregular income is the #1 reason freelancers fall into debt and miss tax payments.

### 2. Foreign Exchange Risk

You earn in USD but spend in PKR. The exchange rate is not stable. At 1 USD = 280 PKR, a 1,000 USD month is 280,000 PKR. If the rupee strengthens to 270, that same 1,000 USD is only 270,000 PKR — a 10,000 PKR (3.6%) drop you did nothing to cause. Freelancers who convert immediately on every payment absorb this volatility. Those who plan conversions strategically keep more.

### 3. Tax Confusion

There is no employer cutting your tax. You are legally responsible for:
- Determining if you are a "filer" or "non-filer"
- Tracking business income in PKR (even though earned in USD)
- Paying advance tax quarterly if liable
- Filing an annual return (Form IT-1 or business return)
- Keeping documentation proving the income is an **export of services** (which can carry major tax advantages)

Most freelancers either ignore tax entirely (risky, and you lose filer benefits) or overpay because they don't know about exemptions. Both are expensive mistakes. We cover tax in detail below.

---

## Banking Options: Where Should Your Dollars Land?

Choosing the right account structure is the single most impactful financial decision a Pakistani freelancer makes. The wrong setup means frozen incoming wires, terrible conversion rates, or months of waiting for a debit card.

### Option 1: Standard Local Bank Account (PKR or USD)

Most freelancers start here — a regular rupee account at HBL, UBL, MCB, Allied, or a similar scheduled bank.

- **Incoming USD:** You *can* receive wire transfers from overseas clients, but banks are cautious. Large or frequent incoming wires can be flagged, and you'll be asked for invoices, contracts, and proof of service. Some branches are unfamiliar with freelancer inflows and may delay or reject them.
- **USD account vs PKR account:** A separate **FCY (foreign currency) account** lets you hold dollars, but many freelancers don't realize they can open one. Holding USD protects you from rupee depreciation but you cannot easily spend from it domestically.
- **Conversion rate:** Local banks often offer rates 1–3 PKR below the interbank rate, which on a 2,000 USD withdrawal is a 2,000–6,000 PKR invisible fee.
- **Debit card:** Works for international SaaS subscriptions (ChatGPT, Adobe, GitHub) but with foreign transaction fees and occasional SBP limits on international card spending.

**Verdict:** Workable as a starting point, but not optimal for high-volume freelancers because of conversion spreads and incoming-wire friction.

### Option 2: Roshan Digital Account (RDA)

The **RDA** is an SBP initiative letting overseas Pakistanis and eligible expatriates open digital accounts in Pakistan remotely. Important nuance: strictly, RDAs are for **non-resident Pakistanis**. Many freelancers living in Pakistan do *not* qualify. But for freelancers who have emigrated, hold dual status, or are genuinely non-resident, the RDA offers:

- USD/PKR accounts opened fully online from abroad
- Competitive exchange rates
- Access to Naya Pakistan Certificates (NPCs) for USD-denominated, government-backed returns
- No need to visit a branch

**Verdict:** Excellent for non-resident freelancers; generally **not available** to freelancers physically residing in Pakistan. Don't assume you qualify.

### Option 3: Payoneer + Linked Bank Withdrawal

**Payoneer** is the workhorse of Pakistani freelancing. It gives you:
- A **receiving account** in USD (US bank details), EUR, GBP — so Upwork, Fiverr, and direct clients can pay you like a local
- A **Payoneer Mastercard** for online spending
- Direct withdrawal to your local Pakistani bank account in PKR

**Withdrawal mechanics:**
| Method | Speed | Typical Cost |
|--------|-------|--------------|
| Payoneer → Local bank (PKR) | 1–3 days | ~2% currency conversion + up to $3 fee |
| Payoneer card (spend USD) | Instant | Card FX fee ~3% |
| Payoneer → Payoneer (client pays you) | Minutes | Free between Payoneer accounts |

**FBR angle:** Payoneer is registered and shares data with Pakistani authorities. The money you pull into your local bank appears as a normal credit — you *must* document it as export of services. Always keep Payoneer statements as proof.

**Verdict:** Best all-rounder. Every serious Pakistani freelancer should have a Payoneer account.

### Option 4: Wise (formerly TransferWise) + Withdrawal

**Wise** offers mid-market exchange rates (usually the best available) and transparent fees. You get local receiving accounts in 10+ currencies.

- **Receiving:** Get a USD account number (via Wise's US partner) to receive client payments
- **Conversion:** Wise uses the real interbank rate + a small transparent fee (~0.5–1%), far better than banks' 1–3 PKR spread
- **Withdrawal to Pakistan:** You can send USD to your Pakistani bank's USD account, or convert to PKR. Wise added PKR capability but availability and limits shift — verify current status before relying on it
- **Limitation:** Wise has historically restricted some Pakistan corridors; balances and transfers can be subject to review. Keep backup options

**Verdict:** Best for getting the *highest conversion rate* on your dollars. Pair it with a local USD account so you control when to convert to PKR.

### Option 5: SadaPay / NayaPay (For Receiving & Local Spending)

**SadaPay** and **NayaPay** are Pakistani fintech wallets (not full banks) offering:
- Free or low-cost local transfers
- Virtual and physical debit cards for international subscriptions
- Easy expense tracking

Crucially, **they are not designed to receive large international wire transfers from clients directly**. You typically use them as the *final hop* — pull money from Payoneer/Wise/bank into SadaPay for day-to-day spending, bill payment, and clean categorization of personal vs business expenses. Their card FX rates for subscriptions are often better than traditional bank cards.

**Verdict:** Excellent for *spending and organizing* money once it's in Pakistan; not a primary receiving channel for foreign client payments.

### Option 6: Freelance Platforms Direct Withdrawal (Upwork, Fiverr)

Both platforms let you withdraw directly:

| Platform | Withdrawal Method | Fee | Speed |
|----------|-------------------|-----|-------|
| **Upwork** | Direct to local bank (USD) | $0 (bank may charge) | 2–5 days |
| Upwork | Payoneer | $2 | 1 day |
| Upwork | PayPal (then transfer) | Limited in PK | N/A |
| **Fiverr** | Payoneer (Fiverr Revenue Card retired) | ~$3 | 1–2 days |
| Fiverr | Direct to bank (USD wire) | Bank fees apply | 2–7 days |

Most freelancers route platform earnings through Payoneer for speed and simplicity, then onward to a local bank or SadaPay.

### Recommended Stack (Most Freelancers)

1. **Payoneer** — primary receiving + bridge to local bank
2. **Wise** — for best USD→PKR conversion on larger sums (if corridor active)
3. **Local scheduled bank USD account** — to hold dollars and choose conversion timing
4. **SadaPay or NayaPay** — daily spending, subscriptions, and clean expense tracking

---

## Tax for Freelancers in Pakistan

This is where most freelancers either panic or procrastinate. The good news: Pakistan's tax framework actually *favors* documented IT/ITeS service exports in several ways. The bad news: you have to do the paperwork yourself.

### Tax Year & Who Files What

- **Tax Year:** July 1 – June 30 (same as salaried)
- **Freelancers are "business/profession" income**, not salary, unless you have a single employer relationship (rare). You generally file the **business/individual return** in IRIS, not the pure salaried IT-1 — though many small freelancers use IT-1 with "income from business" schedule.
- **NTN required:** Get a National Tax Number from the FBR portal before filing.
- **Deadline:** November 30 for business individuals (later than the September 30 salaried date).

### Income Tax Slabs (Tax Year 2026 — July 2025 to June 2026)

These slabs apply to **all individuals** (salaried and business) on taxable income:

| Annual Taxable Income (PKR) | Rate | Calculation |
|------------------------------|------|-------------|
| Up to 600,000 | 0% | 0 |
| 600,001 – 1,200,000 | 5% | 5% of excess over 600,000 |
| 1,200,001 – 1,600,000 | 10% | 30,000 + 10% of excess over 1.2M |
| 1,600,001 – 3,200,000 | 15% | 70,000 + 15% of excess over 1.6M |
| 3,200,001 – 5,600,000 | 20% | 310,000 + 20% of excess over 3.2M |
| 5,600,001 – 10,000,000 | 25% | 790,000 + 25% of excess over 5.6M |
| Above 10,000,000 | 35% | 1,890,000 + 35% of excess over 10M |

**Example:** Bilal earns net 2,000,000 PKR/year from freelancing (after deducting expenses). His tax:
- First 600,000: 0
- 600,001–1,200,000 (600,000 @ 5%): 30,000
- 1,200,001–1,600,000 (400,000 @ 10%): 40,000
- 1,600,001–2,000,000 (400,000 @ 15%): 60,000
- **Total: 130,000 PKR** (effective ~6.5%)

### Filer vs Non-Filer Rates

Being an **active taxpayer (filer)** on the ATL (Active Taxpayers List) is one of the highest-ROI moves a freelancer can make. Non-filers face:
- **Higher withholding** on bank withdrawals (Section 231A): filers ~0.6%, non-filers up to 0.6% but with additional surcharges — and notably non-filers cannot get refunds and pay more on vehicle/property transactions
- **No tax refunds** if over-withheld
- **Higher rates** on many transactions (buying property, vehicles, contracts)
- Difficulty opening certain business bank accounts or getting client verification

**Key filer benefit for freelancers:** Lower withholding on a wide range of transactions and the ability to claim the **export of services** advantages cleanly.

### Section 149 Withholding

Even as a business, you may face **withholding taxes** deducted at source:
- On bank profit/interest (Section 151)
- On international remittances in some cases
- On certain payments you make (e.g., to contractors, rent)

Section 149 is the general withholding provision. Withheld tax is a **credit** against your final liability — if too much is withheld, you claim a **refund** when filing.

### Freelance Income Documentation

To prove your dollars are legitimate **export of services**, maintain:
- **Contracts / Upwork-Fiverr statements** showing client and amount
- **Invoices** you issued (even for platform work, keep monthly summaries)
- **Payoneer / Wise / bank statements** showing USD in, PKR out
- **Conversion record** (rate used, date)
- **PSEB registration** if you register your freelance business (recommended — see below)

Keep these for **6 years** (FBR can query returns up to 5–6 years back on revision/assessment).

### Export of Services Exemption

This is the big one. Income from **export of IT/ITeS services** can qualify for significant tax relief:
- Under various Finance Acts, export of services income has enjoyed reduced rates and, in some regimes, near-zero final tax treatment via special provisions / presumptive/reduced schemes for the IT sector
- The **IT/ITeS export regime** has at times allowed a flat reduced rate or exemption on qualifying export income, distinct from normal slabs
- PSEB-registered companies and individuals often access these benefits; even sole proprietors can document export income

> **Action:** If your freelance income is genuinely export of services, investigate the current reduced/flat rate scheme for IT exports in the Finance Act in force for your tax year. The slab calculation above is the *default*; the export regime may lower your effective rate substantially. Rules change yearly — confirm the current year's treatment.

### Filer Benefits Summary

| Benefit | Filer | Non-Filer |
|---------|-------|-----------|
| Bank withdrawal withholding | Lower | Higher, no refund |
| Tax refunds | Yes | No |
| Property/vehicle txn rates | Normal | Higher |
| Export relief claims | Clean | Difficult |
| Client/institution verification | Easy | Often blocked |

---

## Managing Irregular Income

The freelancer who treats a 600,000 PKR month like a 600,000 PKR month is one quiet month from disaster. Here are three systems that work.

### 1. The Buffer-Months Strategy

Build a "smoothing reserve" equal to **3–6 months of essential expenses** held separately from your spending money. When you earn above your average, the surplus goes into the buffer. When a month is lean, you draw from it instead of borrowing.

Example: Fatima's essential expenses are 120,000 PKR/month. She targets a 480,000 PKR (4-month) buffer. In her 616,000 PKR June, after living costs she parks 496,000 PKR into the buffer, refilling it. In her 42,000 PKR April, she tops up living costs from the buffer.

### 2. Pay Yourself a Monthly "Salary"

Open a separate account (or use SadaPay/NayaPay) and **transfer a fixed "salary" to yourself** every month — say 150,000 PKR — regardless of what you actually earned. Everything above that stays in the business buffer. This psychologically and practically decouples your lifestyle from your volatile revenue.

Steps:
1. Calculate your true monthly personal need (rent, food, bills, EMIs, family).
2. Set that as your fixed draw.
3. All freelance income lands in the business account; you sweep only your "salary" to personal.
4. Surplus builds tax money, buffer, and investments automatically.

### 3. Emergency Fund for Freelancers

Because your income can drop to zero overnight (client loss, platform ban, illness), freelancers need a **larger** emergency fund than salaried people: aim for **6 months** of expenses, not 3. That's 720,000 PKR if you spend 120,000/month. Keep it in a liquid, accessible place — a high-yield savings account or money market fund, *not* locked in long-term investments.

---

## Savings & Investment for Freelancers

Once income is smoothed, put surplus to work. Priorities in order:

1. **Emergency fund** (6 months) — first
2. **Tax reserve** — set aside ~15–25% of every dollar earned in a separate "tax bucket" so the annual bill doesn't shock you
3. **Short-term goals** — equipment, courses, travel (1–2 year horizon): savings account or low-risk fund
4. **Long-term investing:**
   - **Stocks/ETFs** via a CDC-linked brokerage (PSX) — invest in dividend-paying Pakistani stocks or mutual funds
   - **Mutual funds** (income/equity funds) through Al Meezan, UBL Funds, etc.
   - **USD-denominated assets** — keep a portion of earnings in USD (Wise/Payoneer/RDA) as a hedge against rupee depreciation
   - **Pension/Voluntary PPF** contributions for long-term compounding and possible deductions
   - **Gold** (physical or digital) as an inflation hedge, in moderation

**Illustration:** If you net 2,000 USD/month (560,000 PKR) and live on 200,000 PKR:
- 84,000 PKR to tax reserve (15%)
- 120,000 PKR to buffer/investments
- 56,000 PKR extra to long-term investing
Over a year that's ~672,000 PKR invested — compounding at 10% grows to ~7.5M PKR in 10 years.

---

## Equipment & Software Tax Deductions

As a business, your **legitimate business expenses reduce taxable income**. Keep receipts and claim:

| Expense | Deductible? | Notes |
|---------|-------------|-------|
| Laptop, monitor, peripherals | Yes | Capital asset; depreciate or claim under business expense rules |
| Internet bill | Yes | Portion used for work |
| Software subscriptions (Adobe, GitHub, ChatGPT, Figma) | Yes | Direct business use |
| Co-working space / office rent | Yes | With agreement |
| Electricity (home office portion) | Partial | Reasonable allocation |
| Courses, certifications | Yes | Skill upgrading for business |
| Mobile phone used for work | Yes (portion) | Business use % |
| Travel for client meetings | Yes | With proof |

**Example:** Bilal (2,000,000 PKR revenue) spends 250,000 PKR on laptop, software, internet, and courses. His taxable income becomes **1,750,000 PKR**, saving him roughly 130,000 → 107,500 = ~22,500 PKR in tax versus ignoring deductions. Document everything.

---

## Common Mistakes That Cost Freelancers Money

1. **Not filing at all** — You lose filer benefits, can't get refunds, and face higher withholding plus penalties. Filing is cheap; not filing is expensive.
2. **Mixing personal and business money** — Without separation you can't prove expenses, can't claim deductions, and invite FBR questions. Use separate accounts.
3. **Forex loss from instant conversion** — Converting every payment immediately at a bad bank rate quietly costs 1–3%. Use Wise/Payoneer strategically and consider holding USD.
4. **Forgetting the tax reserve** — A surprise 130,000 PKR bill with no savings means borrowing at 30%+ interest.
5. **Ignoring the export-of-services regime** — Paying full slab rates when you qualify for IT export relief leaves money on the table.
6. **No emergency fund** — One dry month pushes you into credit-card or loan debt.
7. **Relying on a single client/platform** — Concentration risk; diversify clients and withdrawal routes.
8. **Not registering with PSEB** — Misses credibility, potential incentives, and cleaner export documentation.
9. **Spending USD like PKR** — Treating a strong month as permanent lifestyle inflation is the classic freelancer trap.
10. **Poor records** — No invoices/statements means you can't defend your return or claim refunds.

---

## Actionable 30-Day Starter Plan

- **Day 1–3:** Open Payoneer; open a local bank USD account; set up SadaPay/NayaPay.
- **Day 4–7:** Get your NTN from FBR; register on IRIS.
- **Day 8–10:** Open a separate "business" account; define your monthly personal "salary."
- **Day 11–14:** Start a simple spreadsheet: every USD in, PKR conversion, expense, client.
- **Day 15–20:** Build a 1-month buffer; set aside 15% of all earnings to a tax bucket.
- **Day 21–25:** Research PSEB registration and the current IT export tax regime.
- **Day 26–30:** Automate: sweep "salary" to personal, everything else to buffer/tax/invest.

---

## FAQ

### Do I have to pay tax if I earn in dollars and the money comes from abroad?
Yes. Pakistani tax residents are taxed on **worldwide income**, including foreign-source freelance earnings. However, if the income qualifies as export of services, special IT-export regimes may reduce or relieve the rate. You still must file and report it.

### Is freelancing income "salary" or "business" for tax purposes?
Almost always **income from business/profession**, not salary, because you're not an employee of the client. You file accordingly and can claim business expenses (laptop, software, internet) as deductions.

### What's the easiest way to receive dollars in Pakistan?
For most, **Payoneer** is the easiest — it gives you US/EU/UK receiving details and withdraws to your local bank in PKR within 1–3 days. **Wise** offers better conversion rates when its Pakistan corridor is active.

### Can I keep my earnings in USD instead of converting to PKR?
Yes, through a **USD foreign currency account** at a scheduled bank, or by holding balances in Payoneer/Wise/RDA. Holding USD hedges against rupee depreciation, but you can't spend it directly domestically without converting.

### How much should I set aside for taxes?
A common rule is **15–25% of gross earnings**, held in a separate tax bucket. Your actual liability depends on net taxable income after deductions and any export relief. When in doubt, set aside the higher end.

### What records do I need to keep?
Contracts or platform statements, invoices, Payoneer/Wise/bank statements, conversion records, and receipts for business expenses (laptop, software, internet, courses). Keep them for at least 6 years.

### Is being a "filer" worth it for a small freelancer?
Absolutely. Filer status gives lower withholding, refund eligibility, easier client verification, and cleaner access to export-tax relief. The cost of filing (often free or a few thousand PKR via a tax consultant) is far below the benefits.

### Can SadaPay or NayaPay receive my client's international payment directly?
Generally **no** — they are domestic fintech wallets, not international receiving accounts. Use them as the local spending/organization layer after pulling money from Payoneer, Wise, or your bank.

---

## Resources & Links

- **FBR Official Portal:** https://www.fbr.gov.pk
- **IRIS Filing:** https://iris.fbr.gov.pk
- **State Bank of Pakistan:** https://www.sbp.org.pk
- **PSEB (Pakistan Software Export Board):** https://www.pseb.org.pk
- **Roshan Digital Account:** https://www.roshandigital.gov.pk
- **Payoneer:** https://www.payoneer.com
- **Wise:** https://www.wise.com

---

## Disclaimer

This guide is for **educational and informational purposes only** and does not constitute professional tax, legal, or financial advice. Tax laws, FBR rules, SBP regulations, and platform policies change frequently; figures reflect the framework as understood for Tax Year 2026 (July 2025 – June 2026) and may be outdated. Specific treatments — especially the export-of-services IT regime, RDA eligibility, and Wise/Payoneer corridor availability — must be verified with current official sources. Always consult a qualified chartered accountant or tax consultant for your individual situation. The author and AI Finance Tracker accept no liability for any decisions, tax liabilities, or losses arising from this content.

*Last updated: August 19, 2025 | Next review: June 2026 (post Finance Act 2026)*
`

const post: GuidePost = {
  slug: 'freelancer-finance-guide-pakistan',
  title: 'Complete Freelancer Finance Guide Pakistan: Tax, Banking, Savings',
  description: 'The complete 2025–2026 money playbook for Pakistani freelancers — banking and USD withdrawal routes, income tax, filer benefits, irregular-income systems, savings, and deductions.',
  category: 'Freelancing',
  readTime: '14 min read',
  date: 'August 19, 2025',
  icon: Laptop,
  color: 'from-[#F59E0B] to-[#D97706]',
  content,
  toc: [],
  faq: [
    {
      question: 'Do I have to pay tax if I earn in dollars and the money comes from abroad?',
      answer: 'Yes. Pakistani tax residents are taxed on worldwide income, including foreign-source freelance earnings. If the income qualifies as export of services, special IT-export regimes may reduce or relieve the rate, but you must still file and report it.'
    },
    {
      question: 'Is freelancing income treated as salary or business for tax purposes?',
      answer: 'Almost always income from business/profession, not salary, because you are not an employee of the client. You file as a business/individual and can claim business expenses such as laptop, software, and internet as deductions.'
    },
    {
      question: 'What is the easiest way to receive dollars in Pakistan?',
      answer: 'For most freelancers, Payoneer is the easiest — it provides US/EU/UK receiving details and withdraws to your local bank in PKR within 1–3 days. Wise offers better conversion rates when its Pakistan corridor is active.'
    },
    {
      question: 'Can I keep my earnings in USD instead of converting to PKR?',
      answer: 'Yes, through a USD foreign currency account at a scheduled bank or by holding balances in Payoneer, Wise, or an RDA. Holding USD hedges against rupee depreciation, but you cannot spend it directly domestically without converting.'
    },
    {
      question: 'How much should I set aside for taxes?',
      answer: 'A common rule is 15–25% of gross earnings held in a separate tax bucket. Your actual liability depends on net taxable income after deductions and any export relief; when uncertain, set aside the higher end.'
    },
    {
      question: 'What records do I need to keep for freelance income?',
      answer: 'Contracts or platform statements, invoices, Payoneer/Wise/bank statements, conversion records, and receipts for business expenses such as laptop, software, internet, and courses. Keep them for at least 6 years.'
    },
    {
      question: 'Is being a filer worth it for a small freelancer?',
      answer: 'Yes. Filer status gives lower withholding, refund eligibility, easier client verification, and cleaner access to export-tax relief. The filing cost is far below the financial benefits of filer status.'
    },
    {
      question: 'Can SadaPay or NayaPay receive my client international payment directly?',
      answer: 'Generally no — they are domestic fintech wallets, not international receiving accounts. Use them as the local spending and expense-tracking layer after pulling money from Payoneer, Wise, or your bank.'
    }
  ],
  lastUpdated: '2025-08-19'
}

export default post
