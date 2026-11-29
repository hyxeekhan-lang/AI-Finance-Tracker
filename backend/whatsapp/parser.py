"""
Natural language parser for WhatsApp/Bank SMS transaction messages.
Handles English, Roman Urdu, and Pakistani bank SMS formats (HBL, Meezan, UBL,
Allied, Faysal, Alfalah, JazzCash, EasyPaisa, SadaPay, NayaPay, etc.).
Extracts amounts in PKR, transaction type, categories, descriptions, dates,
and account balance.
"""
import re
from datetime import datetime, date, timedelta
from decimal import Decimal, InvalidOperation
from typing import Dict, Any, Optional


# ─── Pakistani Bank SMS Detection ──────────────────────────────────────────────

BANK_KEYWORDS = {
    'HBL':           [r'\bhbl\b', r'habib\s*bank'],
    'Meezan Bank':   [r'\bmeezan\b'],
    'UBL':           [r'\bubl\b', r'united\s*bank'],
    'Allied Bank':   [r'\babl\b', r'allied\s*bank'],
    'Faysal Bank':   [r'\bfbl\b', r'faysal\s*bank'],
    'Bank Alfalah':  [r'\bbafl\b', r'alfalah'],
    'MCB':           [r'\bmcb\b'],
    'NBP':           [r'\bnbp\b', r'national\s*bank'],
    'Standard Chartered': [r'\bscb\b', r'standard\s*chartered'],
    'JS Bank':       [r'\bjs\s*bank\b', r'\bjsbank\b'],
    'Soneri Bank':   [r'\bsoneri\b'],
    'Silk Bank':     [r'\bsilk\s*bank\b'],
    'JazzCash':      [r'\bjazzcash\b', r'jazz\s*cash'],
    'EasyPaisa':     [r'\beasypaisa\b', r'easy\s*paisa'],
    'SadaPay':       [r'\bsadapay\b', r'sada\s*pay'],
    'NayaPay':       [r'\bnayapay\b', r'naya\s*pay'],
}


def detect_bank(text: str) -> str:
    """Detect which bank/payment service sent the SMS."""
    text_low = text.lower()
    for bank_name, patterns in BANK_KEYWORDS.items():
        for pat in patterns:
            if re.search(pat, text_low):
                return bank_name
    # Check for generic bank indicators
    if re.search(r'\b(?:bank|account|a/c|debit|credit|balance)\b', text_low):
        return 'Bank'
    return ''


def extract_balance(text: str) -> Optional[Decimal]:
    """
    Extract account balance from bank SMS.
    Matches: 'Balance: Rs.45,000' / 'Bal: PKR 12,500' / 'Available Balance Rs 8,500'
    """
    text_low = text.lower()
    balance_patterns = [
        r'(?:available\s+)?balance[:\s]*(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
        r'(?:remaining|avail(?:able)?)[:\s]*(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
        r'(?:bal)[:\s]*(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
        r'(?:closing|current)\s+balance[:\s]*(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
    ]
    for pattern in balance_patterns:
        match = re.search(pattern, text_low)
        if match:
            try:
                balance = Decimal(match.group(1).replace(',', ''))
                if balance >= 0:
                    return balance
            except (InvalidOperation, ValueError):
                continue
    return None


def extract_account_last4(text: str) -> str:
    """Extract last 4 digits of account number from SMS."""
    patterns = [
        r'(?:a/c|account|acct)[*\s]*(\d{4})',
        r'(?:ending|last)\s*(\d{4})',
        r'\*{2,}(\d{4})',
    ]
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(1)
    return ''


class ParsedTransaction:
    """Container for parsed transaction data."""

    def __init__(self):
        self.type: str = 'unknown'
        self.amount: Optional[Decimal] = None
        self.date: Optional[date] = None
        self.time: Optional[str] = None
        self.description: str = ''
        self.category: str = 'other'
        self.sender: str = ''
        self.currency: str = 'PKR'
        self.is_pkr: bool = True
        self.recurring: bool = False
        self.note: str = ''

    def to_dict(self) -> Dict[str, Any]:
        return {
            'type': self.type,
            'amount': float(self.amount) if self.amount else 0,
            'date': self.date.isoformat() if self.date else date.today().isoformat(),
            'time': self.time or '',
            'description': self.description,
            'category': self.category,
            'sender': self.sender,
            'currency': self.currency,
            'is_pkr': self.is_pkr,
            'recurring': self.recurring,
            'note': self.note,
        }

    def is_valid(self) -> bool:
        return self.amount is not None and self.amount > 0


# --- Income / Expense detection ---

INCOME_KEYWORDS = [
    # English
    'received', 'credited', 'credit', 'income', 'deposit', 'added',
    'salary', 'wage', 'freelance', 'invoice', 'payment', 'refund',
    'bonus', 'investment return', 'dividend', 'rent received',
    # Roman Urdu / Hinglish
    'milef', 'millif', 'receivable', 'jama hua', 'jama', 'deposit hua',
    'paisa', 'paisa mila', 'rupee', 'rupay', 'rupiah',
]

EXPENSE_KEYWORDS = [
    # English
    'sent', 'paid', 'payment', 'debit', 'withdrawn', 'transfer',
    'expense', 'bill', 'purchase', 'bought', 'bought', 'cost',
    'fee', 'charge', 'subscription', 'order', 'spent',
    # Roman Urdu / Hinglish
    'bheja', 'bejha', 'bejha', 'jama hua', 'nikla', 'nikli',
    'kharcha', 'kharch', 'kharacha', 'kharcha hua',
    'bills', 'utilities', 'rent',
]

# UPI-style transaction indicators
UPI_PATTERNS = [
    r'(?:upi|google pay|gpay|paytm|easypaisa|jazzcash|bank transfer|net banking)',
]


def detect_transaction_type(text: str) -> str:
    """Detect if message describes income or expense."""
    text_low = text.lower().strip()

    # Count income vs expense keyword matches
    income_matches = sum(1 for kw in INCOME_KEYWORDS if kw in text_low)
    expense_matches = sum(1 for kw in EXPENSE_KEYWORDS if kw in text_low)

    # Direct type indicators
    if re.search(r'\b(received|credited|deposit|income|salary|wage|freelance|refund|bonus)\b', text_low):
        return 'income'
    if re.search(r'\b(sent|paid|debit|withdrawn|transfer|expense|bill|purchase|bought|spent|cost|fee)\b', text_low):
        return 'expense'

    # Keyword frequency fallback
    if income_matches > expense_matches:
        return 'income'
    if expense_matches > income_matches:
        return 'expense'

    # Default to expense (safe default for financial tracking)
    return 'expense'


# --- Amount extraction ---

def extract_amount(text: str) -> Optional[Decimal]:
    """
    Extract PKR amount from text.
    Matches formats like: PKR 1,500 | Rs. 500 | ₨100 | 1,500 rupees | 500 rs
    Also handles bank SMS: 'PKR 2,500.00' / 'Rs.1,850.00' / 'debited by PKR 1,500'
    """
    text_low = text.lower()

    # Pattern 1: Currency prefix (PKR 1,500 / Rs 1,500 / Rs. 1,500 / Rupees 500)
    prefix_patterns = [
        r'pkr\.?\s*([0-9,]+\.?\d*)',
        r'rs\.?\s*([0-9,]+\.?\d*)',
        r'rupees?\s*([0-9,]+\.?\d*)',
        r'₨\.?\s*([0-9,]+\.?\d*)',
        r'rupay\s*([0-9,]+\.?\d*)',
    ]

    for pattern in prefix_patterns:
        match = re.search(pattern, text_low)
        if match:
            try:
                amount = Decimal(match.group(1).replace(',', ''))
                if amount > 0:
                    return amount
            except (InvalidOperation, ValueError):
                continue

    # Pattern 2: Currency suffix (1,500 PKR / 500 Rs / 1,500 rupees)
    suffix_patterns = [
        r'([0-9,]+\.?\d*)\s*pkr',
        r'([0-9,]+\.?\d*)\s*rs\.?',
        r'([0-9,]+\.?\d*)\s*rupees?',
        r'([0-9,]+\.?\d*)\s*rupay',
    ]

    for pattern in suffix_patterns:
        match = re.search(pattern, text_low)
        if match:
            try:
                amount = Decimal(match.group(1).replace(',', ''))
                if amount > 0:
                    return amount
            except (InvalidOperation, ValueError):
                continue

    # Pattern 3: Bank SMS formats — "debited by PKR X" / "credited with Rs.X"
    bank_amount_patterns = [
        r'(?:debited|credited|spent|transferred|paid|received)\s+(?:by|with|for|amount)?\s*(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
        r'(?:amount|sum)\s*(?:of\s+)?(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
        r'(?:transaction|txn)\s+(?:of\s+)?(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)',
    ]
    for pattern in bank_amount_patterns:
        match = re.search(pattern, text_low)
        if match:
            try:
                amount = Decimal(match.group(1).replace(',', ''))
                if amount > 0:
                    return amount
            except (InvalidOperation, ValueError):
                continue

    # Pattern 4: Standalone number with thousand separators (1,500 / 1500)
    # Only if context suggests PKR (check for currency mention in message)
    standalone_pattern = r'([0-9]{1,3}(?:,[0-9]{3})+)(?!\.\d)'
    match = re.search(standalone_pattern, text)
    if match and any(c in text_low for c in ['pkr', 'rs', 'rupee', 'rupay', 'bank', 'account', 'debit', 'credit']):
        try:
            amount = Decimal(match.group(1).replace(',', ''))
            if amount > 0:
                return amount
        except (InvalidOperation, ValueError):
            pass

    # Pattern 5: Simple amount (1500) if explicitly PKR mentioned
    if any(c in text_low for c in ['pkr', 'rs ', 'rs.', 'rupee', 'rupay']):
        match = re.search(r'\b([0-9]+)\b', text_low)
        if match:
            try:
                amount = Decimal(match.group(1))
                if amount > 0:
                    return amount
            except (InvalidOperation, ValueError):
                pass

    return None


def extract_amounts(text: str) -> list:
    """
    Extract all amounts from text, returning list sorted by relevance.
    First element is the most likely transaction amount.

    Bank SMS often contain both the transaction amount AND the account balance.
    Balance amounts are excluded so the transaction amount comes first.
    """
    amounts = []
    balance_amounts = set()
    text_low = text.lower()

    # First pass: identify amounts near balance keywords (to exclude them)
    balance_pattern = r'(?:balance|bal|remaining|available|closing|current)[:\s]*(?:pkr|rs\.?|₨)?\s*([0-9,]+\.?\d*)'
    for match in re.finditer(balance_pattern, text_low):
        try:
            bal = Decimal(match.group(1).replace(',', ''))
            if bal >= 0:
                balance_amounts.add(bal)
        except (InvalidOperation, ValueError):
            continue

    # Also mark amounts with balance suffix patterns
    bal_suffix = r'([0-9,]+\.?\d*)\s*(?:balance|bal|remaining|available)'
    for match in re.finditer(bal_suffix, text_low):
        try:
            bal = Decimal(match.group(1).replace(',', ''))
            if bal >= 0:
                balance_amounts.add(bal)
        except (InvalidOperation, ValueError):
            continue

    # Second pass: collect all amounts with their position
    amount_entries = []  # (position, amount)

    # Prefix patterns: PKR 1,500 / Rs. 500
    amount_pattern = r'(?:pkr|rs\.?|rupees?|₨|rupay)\s*([0-9,]+\.?\d*)'
    for match in re.finditer(amount_pattern, text_low):
        try:
            amount = Decimal(match.group(1).replace(',', ''))
            if amount > 0:
                amount_entries.append((match.start(), amount))
        except (InvalidOperation, ValueError):
            continue

    # Suffix patterns: 1,500 PKR / 500 Rs
    suffix_pattern = r'([0-9,]+\.?\d*)\s*(?:pkr|rs\.?|rupees?|₨|rupay)'
    for match in re.finditer(suffix_pattern, text_low):
        try:
            amount = Decimal(match.group(1).replace(',', ''))
            if amount > 0 and amount not in [a for _, a in amount_entries]:
                amount_entries.append((match.start(), amount))
        except (InvalidOperation, ValueError):
            continue

    # Sort by position (earlier in text = more likely the transaction amount)
    amount_entries.sort(key=lambda x: x[0])

    # Prefer amounts near transaction keywords (debited, credited, sent, paid)
    txn_keywords = ['debited', 'credited', 'spent', 'transferred', 'paid', 'received',
                    'sent', 'payment', 'purchase', 'withdrawn']
    txn_amounts = []
    non_txn_amounts = []

    for pos, amount in amount_entries:
        # Check if this amount is near a transaction keyword
        context_before = text_low[max(0, pos - 30):pos]
        context_after = text_low[pos:pos + 30]
        context = context_before + context_after
        if any(kw in context for kw in txn_keywords):
            txn_amounts.append(amount)
        else:
            non_txn_amounts.append(amount)

    # Filter out balance amounts from both lists
    txn_amounts = [a for a in txn_amounts if a not in balance_amounts]
    non_txn_amounts = [a for a in non_txn_amounts if a not in balance_amounts]

    # Result: transaction-keyword amounts first, then others
    result = txn_amounts + non_txn_amounts

    # If nothing found after filtering, fall back to all amounts (excluding balance)
    if not result:
        result = [a for _, a in amount_entries if a not in balance_amounts]

    # Last resort: if still nothing, include balance amounts too
    if not result:
        result = [a for _, a in amount_entries]

    return result


# --- Date extraction ---

def extract_date(text: str) -> Optional[date]:
    """
    Extract date from text in various formats:
    - YYYY-MM-DD
    - DD/MM/YYYY, DD-MM-YYYY
    - DD MMM YYYY (18 Aug 2026)
    - Today, Tomorrow, Yesterday (in English or Roman Urdu)
    """
    text_low = text.lower()

    # ISO date: 2026-08-18
    match = re.search(r'\b(\d{4})-(\d{2})-(\d{2})\b', text)
    if match:
        try:
            return date(int(match.group(1)), int(match.group(2)), int(match.group(3)))
        except ValueError:
            pass

    # DD/MM/YYYY or DD-MM-YYYY
    match = re.search(r'\b(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})\b', text)
    if match:
        try:
            day, month, year = int(match.group(1)), int(match.group(2)), int(match.group(3))
            return date(year, month, day)
        except ValueError:
            pass

    # DD MMM YYYY (e.g., "18 Aug 2026", "18 August 2026")
    month_map = {
        'jan': 1, 'january': 1, 'feb': 2, 'february': 2, 'mar': 3, 'march': 3,
        'apr': 4, 'april': 4, 'may': 5, 'jun': 6, 'june': 6,
        'jul': 7, 'july': 7, 'aug': 8, 'august': 8, 'sep': 9, 'september': 9,
        'oct': 10, 'october': 10, 'nov': 11, 'november': 11, 'dec': 12, 'december': 12,
        # Roman Urdu / Urdu month names (approximate)
        'jam': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
        'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12,
    }

    match = re.search(r'\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})\b', text_low)
    if match:
        try:
            month = month_map.get(match.group(2), 0)
            if month:
                return date(int(match.group(3)), month, int(match.group(1)))
        except ValueError:
            pass

    # Relative dates
    today = date.today()
    if any(kw in text_low for kw in ['today', 'aaj', 'aj']):
        return today
    if any(kw in text_low for kw in ['yesterday', 'kal', 'kalo']):
        return today - timedelta(days=1)
    if any(kw in text_low for kw in ['tomorrow', 'kal', 'kal ko']):
        return today + timedelta(days=1)

    # No date found — return None to indicate "use today"
    return None


# --- Category / Sender / Description extraction ---

def extract_category(text: str, txn_type: str) -> str:
    """
    Determine transaction category.
    For income: maps to source (salary, freelance, etc.)
    For expense: maps to expense category (food, transport, etc.)
    """
    text_low = text.lower()

    if txn_type == 'income':
        if any(kw in text_low for kw in ['salary', 'salary', 'payroll', 'wage', 'monthly']):
            return 'salary'
        if any(kw in text_low for kw in ['freelance', 'upwork', 'fiverr', 'gig']):
            return 'freelance'
        if any(kw in text_low for kw in ['business', 'revenue', 'sale', 'shop']):
            return 'business'
        if any(kw in text_low for kw in ['investment', 'dividend', 'interest', 'return']):
            return 'investment'
        if any(kw in text_low for kw in ['gift', 'present', 'given by']):
            return 'gift'
        return 'other'

    # Expense categories
    if any(kw in text_low for kw in ['food', 'restaurant', 'cafe', 'coffee', 'lunch', 'dinner', 'snack', 'biryani', 'khana']):
        return 'food'
    if any(kw in text_low for kw in ['transport', 'uber', 'lyft', 'taxi', 'bus', 'train', 'fuel', 'petrol', 'diesel', 'car', 'bike', 'rent']):
        return 'transport'
    if any(kw in text_low for kw in ['bill', 'electricity', 'water bill', 'gas bill', 'internet', 'phone bill', 'utility', 'bills']):
        return 'bills'
    if any(kw in text_low for kw in ['shopping', 'amazon', 'flipkart', 'purchase', 'bought', 'mall', 'store', 'online shopping']):
        return 'shopping'
    if any(kw in text_low for kw in ['health', 'medicine', 'pharmacy', 'doctor', 'hospital', 'clinic', 'medical']):
        return 'health'
    if any(kw in text_low for kw in ['education', 'school', 'college', 'university', 'course', 'book', 'tuition']):
        return 'education'
    if any(kw in text_low for kw in ['entertainment', 'netflix', 'spotify', 'movie', 'game', 'concert', 'subscription']):
        return 'entertainment'

    return 'other'


def extract_sender(text: str) -> str:
    """Extract sender/recipient name from message."""
    # Patterns: "from <name>", "to <name>", "paid to <name>"
    patterns = [
        r'from\s+([A-Za-z\s]{2,30})',
        r'to\s+([A-Za-z\s]{2,30})',
        r'paid to\s+([A-Za-z\s]{2,30})',
        r'sent to\s+([A-Za-z\s]{2,30})',
        r'received from\s+([A-Za-z\s]{2,30})',
        r'credited by\s+([A-Za-z\s]{2,30})',
    ]

    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match and len(match.group(1).strip()) > 1:
            return match.group(1).strip()

    # Check for phone number / UPI ID
    upi_pattern = r'([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+)'
    match = re.search(upi_pattern, text)
    if match:
        return match.group(1)

    # Check for name in parentheses
    paren_match = re.search(r'\(([^)]+)\)', text)
    if paren_match and len(paren_match.group(1)) > 1:
        return paren_match.group(1).strip()

    return 'WhatsApp'


def extract_time(text: str) -> Optional[str]:
    """Extract time from text (HH:MM format)."""
    # 24-hour: 14:30, 14:30:00
    match = re.search(r'\b(\d{1,2}:\d{2}(?::\d{2})?)\b', text)
    if match:
        return match.group(1)

    # 12-hour with AM/PM: 2:30 PM, 2:30PM
    match = re.search(r'\b(\d{1,2}:\d{2})\s*(?:AM|PM)\b', text, re.IGNORECASE)
    if match:
        return match.group(1)

    return None


def extract_description(text: str) -> str:
    """Extract a clean description from the message text."""
    # Remove currency markers, common transaction prefixes
    desc = re.sub(r'(?:pkr|rs\.?|rupees?|₨|rupay)\s*\d[,\d.]*', '', text, flags=re.IGNORECASE)
    desc = re.sub(r'\d{1,2}[:\/]\d{1,2}(?:\s*(?:am|pm))?', '', desc, flags=re.IGNORECASE)
    desc = re.sub(r'\b\d{4}[-\/]\d{2}[-\/]\d{2}\b', '', desc)
    desc = re.sub(r'\s+', ' ', desc).strip()

    # Truncate if too long
    if len(desc) > 200:
        desc = desc[:200] + '...'

    return desc if desc else 'WhatsApp transaction'


def is_recurring(text: str) -> bool:
    """Detect if message indicates a recurring transaction."""
    text_low = text.lower()
    return any(kw in text_low for kw in [
        'recurring', 'monthly', 'subscription', 'auto', 'automatic',
        'every month', 'monthly basis', 'recurring payment',
    ])


# --- Main parser ---

def parse_whatsapp_message(text: str) -> Dict[str, Any]:
    """
    Parse a natural language WhatsApp transaction message.
    Supports English and Roman Urdu.

    Returns a dict with:
      - type: 'income' | 'expense'
      - amount: float
      - date: ISO date string
      - description: str
      - category: str
      - sender: str
      - currency: str
      - recurring: bool
      - is_transaction: bool
    """
    if not text or not isinstance(text, str):
        return _empty_result()

    parsed = ParsedTransaction()

    # Detect type
    parsed.type = detect_transaction_type(text)

    # Extract amount (use the first / largest amount found)
    amounts = extract_amounts(text)
    if amounts:
        parsed.amount = amounts[0]
    else:
        # Fall back to single amount extraction
        parsed.amount = extract_amount(text)

    if not parsed.amount:
        return _empty_result()

    # Extract date
    parsed.date = extract_date(text)

    # Extract time (for reference)
    parsed.time = extract_time(text)

    # Extract category / sender
    parsed.category = extract_category(text, parsed.type)
    parsed.sender = extract_sender(text)

    # Build description
    parsed.description = extract_description(text)

    # Check for recurring
    parsed.recurring = is_recurring(text)

    return {
        'is_transaction': True,
        'type': parsed.type,
        'amount': float(parsed.amount),
        'date': parsed.date.isoformat() if parsed.date else date.today().isoformat(),
        'time': parsed.time or '',
        'description': parsed.description,
        'category': parsed.category,
        'sender': parsed.sender,
        'currency': 'PKR',
        'recurring': parsed.recurring,
        'transaction_source': 'sms',
        'bank': detect_bank(text),
        'balance': float(extract_balance(text)) if extract_balance(text) else None,
        'account_last4': extract_account_last4(text),
    }


def _empty_result() -> Dict[str, Any]:
    """Return an empty parsing result (not a recognisable transaction)."""
    return {
        'is_transaction': False,
        'type': 'unknown',
        'amount': 0,
        'date': '',
        'description': '',
        'category': 'other',
        'sender': '',
        'currency': '',
        'recurring': False,
        'transaction_source': '',
    }


# --- Example messages for reference/testing ---

EXAMPLE_MESSAGES = [
    # English
    "PKR 500 received from Ali for dinner",
    "Sent Rs. 1,500 to Ahmed for rent",
    "Received ₨ 2,000 as freelance payment from Upwork client",
    "Paid Rs 350 for groceries today",
    "Received 10,000 PKR salary from company",
    # Roman Urdu
    "Aaj 500 Rupay milay hain from neighbour",
    "Mere bap ne 1000 Rs bheje hain",
    "Kal raat ko 300 Rs kharch hue shopping mein",
    "5000 PKR milay hain freelance ka baqaya",
    "Gadi ke paise Rs 2,000 diye",
    # With dates
    "18 Aug 2026 ko 450 Rs bheje",
    "Kal tak 1,000 Rs mila",
    "Yesterday I received PKR 750 from Zara",
    # Recurring
    "Monthly subscription Rs 500 paid to Netflix",
    "Netflix monthly subscription charged PKR 800",
    # No currency — should still try to parse
    "Received 1500 from friend Ali",
    "Sent 750 to mom for groceries",
]
