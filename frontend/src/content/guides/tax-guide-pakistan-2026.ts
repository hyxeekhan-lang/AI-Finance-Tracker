import { FileText } from 'lucide-react'
import type { GuidePost } from './types'

const content = `
## Overview: What This Guide Covers

This is the most comprehensive, up-to-date guide to income tax for salaried employees in Pakistan for Tax Year 2026 (July 2025 – June 2026). Every number, slab, and rule comes directly from the **Income Tax Ordinance 2001**, the **Finance Act 2025**, and FBR circulars issued through June 2025.

You will learn:
- Exact tax slabs and rates for 2026
- Which allowances are taxable vs exempt
- How to calculate your tax step by step
- Deductions and credits that lower your bill
- Filing process, deadlines, and penalties
- Common mistakes that trigger notices

---

## Tax Year 2026 at a Glance

| Item | Detail |
|------|--------|
| **Tax Year** | July 1, 2025 – June 30, 2026 |
| **Filing Deadline** | September 30, 2026 (salaried) |
| **Withholding** | Monthly by employer (Section 149) |
| **Return Form** | IRIS – Salaried Individuals (IT-1) |
| **Advance Tax** | Not required for pure salary income |

---

## 2026 Income Tax Slabs (Salaried Individuals)

The Finance Act 2025 **did not change** the slabs from Tax Year 2025. These remain in effect:

| Annual Taxable Income (PKR) | Tax Rate | Fixed Amount + Rate on Excess |
|------------------------------|----------|--------------------------------|
| Up to 600,000 | 0% | 0 |
| 600,001 – 1,200,000 | 5% | 0 + 5% of amount exceeding 600,000 |
| 1,200,001 – 1,600,000 | 10% | 30,000 + 10% of amount exceeding 1,200,000 |
| 1,600,001 – 3,200,000 | 15% | 70,000 + 15% of amount exceeding 1,600,000 |
| 3,200,001 – 5,600,000 | 20% | 310,000 + 20% of amount exceeding 3,200,000 |
| 5,600,001 – 10,000,000 | 25% | 790,000 + 25% of amount exceeding 5,600,000 |
| Above 10,000,000 | 35% | 1,890,000 + 35% of amount exceeding 10,000,000 |

> **Note:** These slabs apply to **taxable income after deductions**, not gross salary.

---

## Step-by-Step Tax Calculation

### Step 1: Determine Gross Salary
Add all components:
- Basic salary
- House rent allowance (HRA)
- Medical allowance
- Conveyance/transport allowance
- Utilities allowance
- Bonus, commission, overtime
- Any other cash benefit

**Example:** Ali earns:
- Basic: 80,000/month
- HRA: 32,000/month
- Medical: 8,000/month
- Transport: 5,000/month
- Annual bonus: 150,000

**Annual Gross = (80,000 + 32,000 + 8,000 + 5,000) × 12 + 150,000 = 1,650,000**

---

### Step 2: Apply Exempt Allowances (Section 13)

These are **fully or partially exempt** from tax:

| Allowance | Exemption Limit | Condition |
|-----------|-----------------|-----------|
| **Medical** | 10% of basic salary or actual, whichever is less | Must be reimbursed against bills |
| **Conveyance/Transport** | Up to 5,000/month (60,000/year) | If no office transport provided |
| **House Rent Allowance (HRA)** | Least of:<br>• Actual HRA received<br>• 50% of basic salary (40% for non-metro)<br>• Rent paid minus 10% of basic | Rent receipts + lease agreement required |
| **Utilities** | Actual bills up to 4% of basic salary | Electricity, gas, water bills |
| **Special Allowance** | Fully taxable | No exemption |

**Ali's exemptions:**
- Medical: 10% of 960,000 = 96,000 (but he only got 96,000) → **96,000 exempt**
- Transport: 5,000 × 12 = 60,000 → **60,000 exempt**
- HRA: Least of (384,000, 480,000, actual rent - 96,000). Rent = 20,000/month = 240,000/year. 240,000 - 96,000 = 144,000 → **144,000 exempt**
- Utilities: 4% of 960,000 = 38,400. Actual = 0 → **0 exempt**

**Total Exempt = 96,000 + 60,000 + 144,000 + 0 = 300,000**

---

### Step 3: Compute Taxable Salary

**Taxable Salary = Gross Salary – Exempt Allowances**
= 1,650,000 – 300,000 = **1,350,000**

---

### Step 4: Apply Deductions (Section 15)

| Deduction | Limit | Notes |
|-----------|-------|-------|
| **Zakat** | Actual paid | With proof (Zakat deduction certificate) |
| **Donations** | Up to 30% of taxable income | Approved institutions only (Section 61) |
| **Profit on Debt (Home Loan)** | Up to 1,000,000 | For first residential property |
| **Education Expenses** | Up to 200,000 | Children's tuition fees (Section 60C) |
| **Medical Insurance** | Up to 150,000 | Self, spouse, children, parents (Section 60D) |
| **Pension Contribution** | Up to 20% of salary | Approved funds only |

**Ali's deductions:**
- Home loan interest: 400,000
- Medical insurance: 50,000
- Education fees: 80,000

**Total Deductions = 530,000**

---

### Step 5: Final Taxable Income

**Taxable Income = Taxable Salary – Deductions**
= 1,350,000 – 530,000 = **820,000**

---

### Step 6: Calculate Tax Liability

Using the slabs:
- First 600,000: 0
- Next 220,000 (820,000 – 600,000) @ 5% = **11,000**

**Gross Tax = 11,000**

---

### Step 7: Apply Tax Credits (Section 147 / 148)

| Credit | Rate | Limit |
|--------|------|-------|
| **Tax Credit for Charitable Donations** | Average rate | Up to 30% of taxable income |
| **Tax Credit for Investment in Shares/Sukuk** | 15% | Up to 1,000,000 investment |
| **Tax Credit for Pension Fund** | 20% | Up to 2,000,000 contribution |
| **Tax Credit for Education** | Actual tax paid | Foreign education (Section 60C) |

Ali has no credits → **Net Tax = 11,000**

---

### Step 8: Verify Withholding

Employer deducts monthly under Section 149. For Ali:
- Monthly taxable ≈ 820,000 / 12 = 68,333
- Monthly tax ≈ 11,000 / 12 = 917
- Annual withholding should ≈ 11,000

If employer deducted more → **refund**. If less → **pay balance with return**.

---

## Taxable vs Exempt Components — Quick Reference

### Fully Taxable
- Basic salary
- Bonus, commission, overtime
- Dearness allowance
- Entertainment allowance
- Any allowance not specifically exempted

### Partially Exempt (with conditions)
| Component | Exemption |
|-----------|-----------|
| HRA | Least of 3 formulas (see above) |
| Medical | 10% of basic or actual bills |
| Conveyance | 5,000/month if no office transport |
| Utilities | 4% of basic or actual bills |
| Special duty allowance | Varies by notification |

### Fully Exempt
- Gratuity (up to limits, Section 12)
- Pension (government, approved funds)
- Leave encashment (up to limits)
- Commutation of pension
- Provident fund withdrawals (after 5 years)
- Benevolent fund payments

---

## Deductions Deep Dive

### 1. Home Loan Interest (Section 15A)
- **Limit:** 1,000,000 per year
- **Conditions:** First residential property, self-occupied, loan from scheduled bank/HFC
- **Proof:** Bank interest certificate + property documents

### 2. Medical Insurance (Section 60D)
- **Limit:** 150,000 per year
- **Covers:** Self, spouse, children, dependent parents
- **Proof:** Premium receipts from SECP-registered insurer

### 3. Education Expenses (Section 60C)
- **Limit:** 200,000 per year
- **Covers:** Tuition fees for children (not donations/building funds)
- **Proof:** Fee vouchers from recognized institution

### 4. Zakat Paid (Section 15)
- **Limit:** Actual amount
- **Proof:** Zakat deduction certificate from bank/employer

### 5. Donations (Section 61)
- **Limit:** 30% of taxable income
- **Approved:** Government, approved NPOs, educational/hospital institutions
- **Proof:** Receipt with NTN of donee + approval number

---

## Filing Your Return (IRIS)

### Prerequisites
1. **NTN** (National Tax Number) — get from FBR portal if new
2. **IRIS login** — iris.fbr.gov.pk
3. **Documents ready:**
   - Salary certificate (Form 16 equivalent)
   - Bank statements
   - Investment proofs
   - Rent agreement + receipts (for HRA)
   - Medical bills
   - Home loan interest certificate
   - Insurance premium receipts
   - Education fee vouchers
   - Zakat certificate
   - Donation receipts

### Step-by-Step Filing
1. Log into IRIS → "File Return" → "Salaried Individual (IT-1)"
2. Select Tax Year 2026
3. **Income tab:** Enter gross salary, exempt allowances (system auto-calculates)
4. **Deductions tab:** Enter each deduction with amounts
5. **Tax Credits tab:** Enter eligible credits
6. **Wealth Statement** (if assets > 1M or income > 4M): Declare assets/liabilities
7. **Verify & Submit** — system shows tax payable/refund
8. **Pay any balance** via PSID (Payment Slip ID) at bank/online
9. **Download acknowledgment** — save PDF

---

## Deadlines & Penalties (Tax Year 2026)

| Action | Deadline | Penalty for Late Filing |
|--------|----------|-------------------------|
| **Return filing (salaried)** | September 30, 2026 | 0.1% of tax payable per day, min 1,000, max 50,000 |
| **Return filing (business)** | November 30, 2026 | Same |
| **Wealth Statement** | Same as return | 5,000 flat |
| **Advance tax (if applicable)** | Quarterly | 12% per annum on shortfall |

> **Pro tip:** File by August 31 to avoid last-minute IRIS crashes.

---

## Common Mistakes That Trigger Notices

1. **Claiming HRA without rent proof** — FBR cross-checks with landlord's NTN
2. **Inflated medical claims** — Only 10% of basic, must have bills
3. **Forgetting bonus in gross salary** — Employer reports it; you must too
4. **Claiming deductions without receipts** — Keep 6 years of records
5. **Not filing Wealth Statement when required** — Auto-notice
6. **Mismatch between employer's 149 statement and your return** — Reconcile before filing
7. **Claiming full transport allowance when office bus exists** — Only exempt if no transport provided

---

## Tax Planning Tips for 2026

### Maximize Exempt Allowances
- Negotiate salary structure: higher HRA, medical, conveyance within limits
- Submit rent agreement + receipts monthly to HR
- Keep medical bills organized (digital photos work)

### Optimize Deductions
- **Home loan:** If buying, time possession to maximize interest deduction
- **Insurance:** Buy family floater policy before June 30
- **Education:** Pay fees before year-end for deduction
- **Pension:** Voluntary contributions to approved fund

### Timing Strategies
- **Bonus:** If employer allows, defer to next tax year if current year pushes you to higher slab
- **Investments:** Make Section 62/64 investments before June 30
- **Zakat:** Ensure bank deducts before Ramzan (usually May)

---

## FAQ

### What if I have multiple employers in one year?
Add all salary income. Each employer deducts under Section 149. You file one consolidated return.

### Is arrears salary taxed differently?
Yes — **relief under Section 12(2)**. Arrears are taxed at the average rate of the year they relate to, not the year received. File Form 12(2) with return.

### What about perquisites (company car, accommodation)?
- **Car:** Taxable value = 5% of car cost (if >1000cc) or 3% (if ≤1000cc) per month
- **Accommodation:** 45% of basic salary (metro) or 35% (non-metro) minus rent recovered
- **Free utilities:** Actual bill amount

### Can I revise my return?
Yes — within **5 years** from end of tax year (Section 114(6)). Use "Revised Return" in IRIS.

### What if I don't file?
- Cannot get tax refund
- Cannot get tax clearance certificate
- Higher withholding rates (Section 231A/231B/236)
- Penalties + potential prosecution

---

## 2026 Quick Calculator

Use this mental shortcut:
| Monthly Gross | Approx. Annual Tax (after standard deductions) |
|---------------|-------------------------------------------------|
| 50,000 | 0 |
| 75,000 | ~3,000 |
| 100,000 | ~15,000 |
| 150,000 | ~65,000 |
| 200,000 | ~145,000 |
| 300,000 | ~350,000 |
| 500,000 | ~950,000 |

*Assumes standard HRA/medical/conveyance structure. Actual varies.*

---

## Resources & Links

- **FBR Official Portal:** https://www.fbr.gov.pk
- **IRIS Filing:** https://iris.fbr.gov.pk
- **Tax Calculator (FBR):** https://www.fbr.gov.pk/tax-calculator
- **Income Tax Ordinance 2001:** https://www.fbr.gov.pk/acts-rules
- **Finance Act 2025:** Gazette of Pakistan, June 2025
- **Approved Donations List:** https://www.fbr.gov.pk/approved-donations

---

## Disclaimer

This guide is for **educational purposes only** and does not constitute professional tax advice. Tax laws change; numbers reflect Tax Year 2026 as of August 2025. Always consult a qualified tax advisor or chartered accountant for your specific situation. The author and AI Finance Tracker are not liable for any decisions made based on this content.

*Last updated: August 19, 2025 | Next review: June 2026 (Finance Act 2026)*
`

const post: GuidePost = {
  slug: 'tax-guide-pakistan-2026',
  title: 'Complete Income Tax Guide for Salaried Employees in Pakistan 2026',
  description: 'Everything you need to know about Pakistan income tax slabs, exemptions, deductions, and filing for Tax Year 2026 — with worked examples and official references.',
  category: 'Taxation',
  readTime: '18 min read',
  date: 'August 19, 2025',
  icon: FileText,
  color: 'from-[#22C55E] to-[#34D399]',
  content,
  toc: [],
  faq: [
    {
      question: 'What is the tax-free threshold for salaried individuals in Pakistan for 2026?',
      answer: '600,000 PKR annual taxable income. No tax on income up to this amount.'
    },
    {
      question: 'Is House Rent Allowance (HRA) fully taxable?',
      answer: 'No. HRA is exempt up to the least of: (1) actual HRA received, (2) 50% of basic salary (40% for non-metro), or (3) rent paid minus 10% of basic salary. Rent receipts and lease agreement are mandatory proof.'
    },
    {
      question: 'Can I claim home loan interest as a deduction?',
      answer: 'Yes, up to 1,000,000 PKR per year under Section 15A for your first self-occupied residential property, with a loan from a scheduled bank or housing finance company.'
    },
    {
      question: 'What is the deadline for filing salary tax return for Tax Year 2026?',
      answer: 'September 30, 2026. File by August 31 to avoid IRIS portal congestion.'
    },
    {
      question: 'Do I need to file a Wealth Statement?',
      answer: 'Yes, if your total assets exceed 1,000,000 PKR or your total income exceeds 4,000,000 PKR. It is filed along with your income tax return in IRIS.'
    },
    {
      question: 'Are medical bills fully tax-exempt?',
      answer: 'No. Only 10% of basic salary or actual medical bills (whichever is less) is exempt. Bills must be in your name and from registered medical practitioners/hospitals.'
    },
    {
      question: 'What happens if my employer deducted more tax than my actual liability?',
      answer: 'You will get a refund when you file your return. The excess appears as "Tax Refundable" in IRIS and is credited to your bank account after verification.'
    },
    {
      question: 'Can I file a revised return if I made a mistake?',
      answer: 'Yes, within 5 years from the end of the tax year under Section 114(6). Use the "Revised Return" option in IRIS.'
    }
  ],
  lastUpdated: '2025-08-19'
}

export default post