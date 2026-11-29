/**
 * Pakistani Easypaisa / JazzCash SMS Transaction Parser
 * Handles real-world SMS notification formats from major Pakistani mobile wallets
 */

export interface ParsedSmsTransaction {
  amount: number
  date: string
  type: 'income' | 'expense'
  sender: string
  category: string
  description?: string
  provider: 'Easypaisa' | 'JazzCash' | 'Unknown'
}

// Normalize SMS: collapse whitespace, normalize punctuation, handle line breaks
function normalizeSms(text: string): string {
  return text
    .replace(/\r\n/g, ' ')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[।॥]/g, ' ')
    .trim()
}

// Any currency prefix: Rs, Rs., R.s, PKR, ₨, Rupees, Rupay
// Captures the numeric group after the prefix: "Rs. 1,500" -> "1,500"
const CURRENCY_PREFIX = /(?:rs\.?|r\.?\s*s\.?|pkr|₨|rupees?|rupay)\s*([\d,]+(?:\.\d{1,2})?)/i

/**
 * Extract a single PKR amount while ignoring "balance" figures.
 * Real Easypaisa/JazzCash SMS often look like:
 *   "Rs. 1,500 has been credited to your account. Balance: Rs 12,000"
 * We must NOT return the 12,000 balance.
 */
function extractAmountSafe(lower: string): number | null {
  // Collect every currency-prefixed amount, tag whether it sits next to a balance word.
  const matches: Array<{ amount: number; isBalance: boolean }> = []
  const re = new RegExp(CURRENCY_PREFIX.source, 'gi')
  let m: RegExpExecArray | null
  while ((m = re.exec(lower)) !== null) {
    const amount = parseFloat(m[1].replace(/,/g, ''))
    if (isNaN(amount) || amount <= 0) continue
    const start = m.index
    const before = lower.slice(Math.max(0, start - 18), start)
    const after = lower.slice(start + m[0].length, start + m[0].length + 18)
    const isBalance = /balance|avail|remaing|remaining|current bal|total bal/.test(before + after)
    matches.push({ amount, isBalance })
  }
  if (matches.length === 0) return null
  // Prefer the first non-balance amount; fall back to the largest overall.
  const txn = matches.find((x) => !x.isBalance)
  if (txn) return txn.amount
  return Math.max(...matches.map((x) => x.amount))
}

// Extract amount associated with received/sent keywords, avoiding balance amounts
// Requires currency indicator (Rs, Rs., PKR) to avoid matching years/dates as amounts
function extractTransactionAmount(normalized: string, type: 'received' | 'sent'): number | null {
  const lower = normalized.toLowerCase()

  // Patterns that explicitly associate amount with received/sent - MUST have currency indicator
  const actionPatterns = [
    // "received Rs 1,500" / "sent Rs 500" / "received PKR 1,500"
    new RegExp(`${type}\\s*(?:rs\\.?\\s*|pkr\\s*)([\\d,]+(?:\\.\\d{1,2})?)`, 'i'),
    // "rs 1,500 received" / "rs 500 sent" / "pkr 1,500 received"
    new RegExp(`(?:rs\\.?\\s*|pkr\\s*)([\\d,]+(?:\\.\\d{1,2})?)\\s*${type}`, 'i'),
    // "amount Paid: Rs 500" / "amount Received: Rs 1,500"
    new RegExp(`amount\\s*(?:paid|received)\\s*:?\\s*(?:rs\\.?\\s*|pkr\\s*)?([\\d,]+(?:\\.\\d{1,2})?)`, 'i'),
    // "Payment of Rs.350" / "Bill Payment of Rs 350"
    new RegExp(`(?:payment|paid|transfer|sent|withdraw(?:al)?|debit(?:ed)?)\\s*(?:of\\s*)?(?:rs\\.?\\s*|pkr\\s*)?([\\d,]+(?:\\.\\d{1,2})?)`, 'i'),
    // "credited Rs 1,500" / "debited Rs 500"
    new RegExp(`(?:credit(?:ed)?|debit(?:ed)?)\\s*(?:with\\s*)?(?:rs\\.?\\s*|pkr\\s*)?([\\d,]+(?:\\.\\d{1,2})?)`, 'i'),
  ]

  for (const pattern of actionPatterns) {
    const match = normalized.match(pattern)
    if (match && match[1]) {
      const amount = parseFloat(match[1].replace(/,/g, ''))
      if (!isNaN(amount) && amount > 0) {
        return amount
      }
    }
  }

  // Fallback: any currency amount that isn't a balance figure.
  return extractAmountSafe(lower)
}

// Extract date in various formats
function extractDate(normalized: string): string | null {
  // YYYY-MM-DD
  const isoMatch = normalized.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if (isoMatch) return isoMatch[1]

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = normalized.match(/\b(\d{2})[-\/](\d{2})[-\/](\d{4})\b/)
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`

  // DD MMM YYYY (e.g., 18 Aug 2026)
  const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  const monthMatch = normalized.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})\b/i)
  if (monthMatch) {
    const monthIdx = monthNames.indexOf(monthMatch[2].toLowerCase())
    if (monthIdx >= 0) {
      return `${monthMatch[3]}-${String(monthIdx + 1).padStart(2, '0')}-${String(monthMatch[1]).padStart(2, '0')}`
    }
  }

  // Fallback to today
  return new Date().toISOString().slice(0, 10)
}

// Determine provider from SMS
function detectProvider(normalized: string): 'Easypaisa' | 'JazzCash' | 'Unknown' {
  const lower = normalized.toLowerCase()
  // Allow spaced variants ("jazz cash") and partial matches.
  if (lower.includes('easypaisa') || lower.includes('easy paisa') || lower.includes('telenor')) return 'Easypaisa'
  if (lower.includes('jazzcash') || lower.includes('jazz cash') || lower.includes('mobilink')) return 'JazzCash'
  // Heuristic fallback: many Pakistani wallet SMS mention these account keywords.
  if (lower.includes('mobile account') || lower.includes('mobile wallet') || lower.includes('account is') ||
      lower.includes('transaction') || lower.includes('txn') || lower.includes('transfer')) return 'Unknown'
  return 'Unknown'
}

// Determine transaction type (income/expense)
function detectType(normalized: string): 'income' | 'expense' {
  const lower = normalized.toLowerCase()
  if (/received|credited|received from|credit|inward|collection|deposit|cash in/.test(lower)) return 'income'
  if (/sent|paid|debit|withdrawn|transfer to|payment|withdraw|cash out|bill|fee|charge/.test(lower)) return 'expense'
  return 'expense' // default
}

// Extract sender/reference info
function extractSender(normalized: string, provider: 'Easypaisa' | 'JazzCash' | 'Unknown'): string {
  const lower = normalized.toLowerCase()

  // Common patterns for sender info
  const senderPatterns = [
    /from\s+([a-z0-9\s@.+-]+?)(?:\s+(?:on|at|balance|fee|rs|pkr|ref|txn|transaction|$))/i,
    /to\s+([a-z0-9\s@.+-]+?)(?:\s+(?:on|at|balance|fee|rs|pkr|ref|txn|transaction|$))/i,
    /ref[:\s#]*([a-z0-9]+)/i,
    /txn[:\s#]*([a-z0-9]+)/i,
  ]

  for (const pattern of senderPatterns) {
    const match = normalized.match(pattern)
    if (match && match[1] && match[1].length > 2) {
      return match[1].trim()
    }
  }

  return provider
}

// Determine category from amount/sender hints
function determineCategory(amount: number, sender: string, type: 'income' | 'expense'): string {
  const lower = sender.toLowerCase()

  if (type === 'income') {
    if (/salary|payroll|wage/.test(lower)) return 'income'
    if (/freelance|upwork|fiverr/.test(lower)) return 'income'
    return 'income'
  }

  // Expense categorization by amount ranges (existing logic preserved)
  if (amount > 5000) return 'shopping'
  if (amount > 1000) return 'bills'
  if (amount > 500) return 'food'
  return 'other'
}

/**
 * Extract amount from bank SMS formats that may lack explicit currency prefix.
 * Handles patterns like:
 *   "debited by 2,500" / "credited 1,500" / "transferred Rs.1850"
 *   "Your A/C debited PKR 2500" / "sent 500 to Ali"
 */
function extractBankAmount(normalized: string): number | null {
  const lower = normalized.toLowerCase()

  // Bank SMS action patterns (with or without currency prefix)
  const bankPatterns = [
    // "debited by Rs 2,500" / "debited PKR 2500" / "debited by 2500"
    /(?:debited|credited|spent|transferred|paid|received|withdrawn)\s+(?:by|with|for|amount)?\s*(?:rs\.?|pkr|₨|rupees?|rupay)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    // "Rs 2,500 debited" / "2500 debited"
    /(?:rs\.?|pkr|₨|rupees?|rupay)?\s*([\d,]+(?:\.\d{1,2})?)\s+(?:debited|credited|spent|transferred|paid|received|withdrawn)/i,
    // "payment of Rs 500" / "transfer of 1500"
    /(?:payment|transfer|withdrawal|deposit|txn)\s+(?:of\s+)?(?:rs\.?|pkr|₨|rupees?|rupay)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    // "amount: Rs 2500" / "amount Rs 1,500"
    /(?:amount|sum)\s*:?\s*(?:rs\.?|pkr|₨|rupees?|rupay)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]

  for (const pattern of bankPatterns) {
    const match = normalized.match(pattern)
    if (match && match[1]) {
      const amount = parseFloat(match[1].replace(/,/g, ''))
      if (!isNaN(amount) && amount > 0) {
        // Verify it's not a balance amount
        const idx = match.index!
        const before = lower.slice(Math.max(0, idx - 20), idx)
        const after = lower.slice(idx + match[0].length, idx + match[0].length + 20)
        const context = before + after
        if (!/balance|avail|remaining|current|closing/.test(context)) {
          return amount
        }
      }
    }
  }

  return null
}

/**
 * Parse Easypaisa/JazzCash SMS and extract transaction details
 * Returns null if parsing fails or required fields missing
 */
export function parseSms(smsText: string): ParsedSmsTransaction | null {
  if (!smsText || typeof smsText !== 'string') return null

  const normalized = normalizeSms(smsText)
  const lower = normalized.toLowerCase()

  // Identify provider (falls back to 'Unknown' if keyword missing — still parseable)
  const provider = detectProvider(normalized)

  // Determine type
  const type = detectType(normalized)

  // Extract amount: try currency-prefixed patterns first, then bank patterns
  let amount = extractTransactionAmount(normalized, type === 'income' ? 'received' : 'sent')
  if (amount === null || amount <= 0) {
    // Fallback: try bank SMS patterns without currency prefix
    amount = extractBankAmount(normalized)
  }
  if (amount === null || amount <= 0) return null

  // Extract date
  const date = extractDate(normalized) || new Date().toISOString().slice(0, 10)

  // Extract sender/reference
  const sender = extractSender(normalized, provider)

  // Determine category
  const category = determineCategory(amount, sender, type)

  // Build description from original SMS (truncated)
  const description = smsText.length > 200 ? smsText.slice(0, 200) + '...' : smsText

  return {
    amount,
    date,
    type,
    sender,
    category,
    description,
    provider,
  }
}