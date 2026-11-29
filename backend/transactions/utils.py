# Auto-Categorization Utilities
# Maps transaction description keywords to expense categories

CATEGORY_KEYWORDS = {
    'food': [
        'restaurant', 'hotel', 'cafe', 'coffee', 'bistro', 'dhabba',
        'food', 'meal', 'dining', 'bakery', 'pizza', 'burger', 'biryani',
        'desi', 'pakwan', 'taste', 'flavour', 'flavor', 'spice',
        'khana', 'nasha', 'chai', 'coffeeshop', 'quickbite',
        'grocery', 'supermarket', 'kirana', 'provision'
    ],
    'transport': [
        'fuel', 'petrol', 'diesel', 'transport', 'uber', 'careem',
        'bus', 'railway', 'metro', 'fare', 'oil',
        'carwash', 'service', 'parking', 'highway', 'gas',
        'motor', 'bike', 'scooty', 'vehicle'
    ],
    'shopping': [
        'market', 'mall', 'store', 'shop', 'online', 'amazon', 'daraz',
        'shopping', 'clothes', 'clothing', 'shoes', 'jewelery',
        'jewelry', 'accessories', 'brand', 'supermarket', 'grocery',
        'hypermarket', 'department', 'mart', 'onlineorder'
    ],
    'bills': [
        'electricity', 'gas', 'water', 'bill', 'utility', 'sui',
        'dish', 'internet', 'wifi', 'phone', 'mobile', 'recharge',
        'billpayment', 'due', 'installment', 'loan', 'emi',
        'bank', 'transfer', 'payment', 'checkout'
    ],
    'health': [
        'clinic', 'hospital', 'doctor', 'medicine', 'pharmacy',
        'dentist', 'treatment', 'checkup', 'diagnostic',
        'hospital', 'cure', 'therapy', 'supplement', 'vitamin',
        'dawa', 'ilaj', ' checkup', 'surgery'
    ],
    'entertainment': [
        'cinema', 'movie', 'theatre', 'concert', 'ticket', 'show',
        'netflix', 'spotify', 'game', 'gaming', 'playstation',
        'xbox', 'subscription', 'prime', 'hotstar', 'disney',
        'entertainment', 'amusement', 'fun', 'arcade'
    ],
}


def auto_categorize(description: str) -> str:
    """
    Automatically categorize a transaction description based on keyword matching.

    Args:
        description: The transaction description text

    Returns:
        Category code ('food', 'transport', 'shopping', 'bills', 'health', 'entertainment', 'other')
    """
    if not description:
        return 'other'

    desc = description.lower().strip()

    # Score each category based on keyword matches
    category_scores = {}

    for category, keywords in CATEGORY_KEYWORDS.items():
        score = sum(1 for keyword in keywords if keyword in desc)
        if score > 0:
            category_scores[category] = score

    # If no keywords match, return 'other'
    if not category_scores:
        return 'other'

    # Return the category with the highest score
    best_category = max(category_scores, key=category_scores.get)

    # If multiple categories have the same score, prefer more specific ones
    # Priority order: food > transport > shopping > bills > health > entertainment
    priority_order = ['food', 'transport', 'shopping', 'bills', 'health', 'entertainment']

    for cat in priority_order:
        if cat in category_scores:
            return cat

    return 'other'


def get_category_confidence(description: str) -> float:
    """
    Get confidence score (0.0 to 1.0) for the auto-categorization.

    Args:
        description: The transaction description text

    Returns:
        Confidence score as float
    """
    if not description:
        return 0.0

    desc = description.lower().strip()
    total_keywords = sum(len(keywords) for keywords in CATEGORY_KEYWORDS.values())
    matched_keywords = sum(
        1 for keywords in CATEGORY_KEYWORDS.values()
        for keyword in keywords if keyword in desc
    )

    if total_keywords == 0:
        return 0.0

    return round(matched_keywords / total_keywords, 2)


# Helper function to extract merchant name from description
def extract_merchant(description: str) -> str:
    """
    Try to extract a merchant/shop name from transaction description.

    Args:
        description: The transaction description text

    Returns:
        Merchant name string (or original description if can't extract)
    """
    if not description:
        return ''

    desc = description.strip()

    # Common patterns for merchant names
    # Remove common transaction noise words
    noise_words = {'the', 'a', 'an', 'at', 'on', 'for', 'of', 'and', 'or'}
    words = [w for w in desc.split() if w.lower() not in noise_words]

    # Take first few meaningful words (typically 2-4)
    merchant = ' '.join(words[:4])

    return merchant if merchant else desc