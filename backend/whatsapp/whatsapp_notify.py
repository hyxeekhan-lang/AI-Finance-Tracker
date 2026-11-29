"""
WhatsApp Notification Service

Sends transaction notifications via WhatsApp Cloud API (Meta Business Platform).
FREE for first 1,000 conversations/month.

Requires env vars:
  WHATSAPP_ACCESS_TOKEN — Meta Business API access token
  WHATSAPP_PHONE_NUMBER_ID — Business phone number ID (from Meta dashboard)

User must have whatsapp_phone set (their personal WhatsApp number).
"""
import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

WHATSAPP_API_VERSION = 'v18.0'
WHATSAPP_API_BASE = f'https://graph.facebook.com/{WHATSAPP_API_VERSION}'


def _get_access_token():
    """Get WhatsApp access token from settings."""
    return getattr(settings, 'WHATSAPP_ACCESS_TOKEN', '') or ''


def _get_phone_number_id():
    """Get WhatsApp business phone number ID from settings."""
    return getattr(settings, 'WHATSAPP_PHONE_NUMBER_ID', '') or ''


def send_whatsapp_message(phone_number: str, text: str) -> bool:
    """
    Send a WhatsApp text message to a phone number.

    Args:
        phone_number: Recipient's phone number in E.164 format (e.g., +923001234567)
        text: Message text (max 4096 chars)

    Returns:
        True if sent successfully, False otherwise
    """
    access_token = _get_access_token()
    phone_number_id = _get_phone_number_id()

    if not access_token:
        logger.warning('WhatsApp notify: WHATSAPP_ACCESS_TOKEN not configured')
        return False
    if not phone_number_id:
        logger.warning('WhatsApp notify: WHATSAPP_PHONE_NUMBER_ID not configured')
        return False
    if not phone_number:
        logger.warning('WhatsApp notify: no phone number provided')
        return False

    # Normalize phone number — remove spaces, dashes, ensure + prefix
    phone = phone_number.replace(' ', '').replace('-', '').replace('(', '').replace(')', '')
    if not phone.startswith('+'):
        phone = '+' + phone

    url = f'{WHATSAPP_API_BASE}/{phone_number_id}/messages'
    headers = {
        'Authorization': f'Bearer {access_token}',
        'Content-Type': 'application/json',
    }
    payload = {
        'messaging_product': 'whatsapp',
        'to': phone,
        'type': 'text',
        'text': {'body': text[:4096]},
    }

    try:
        resp = requests.post(url, json=payload, headers=headers, timeout=15)
        if resp.status_code in (200, 201):
            logger.info('WhatsApp message sent to %s', phone)
            return True
        else:
            logger.warning('WhatsApp send failed (%s): %s', resp.status_code, resp.text[:300])
            return False
    except Exception as e:
        logger.error('WhatsApp send error: %s', e)
        return False


def send_transaction_notification(user, txn_type: str, amount, category: str, description: str = '') -> bool:
    """
    Send a formatted transaction notification to user's WhatsApp.

    Args:
        user: Django User instance (must have whatsapp_phone set)
        txn_type: 'income' or 'expense'
        amount: Decimal amount
        category: Transaction category
        description: Optional description

    Returns:
        True if sent successfully
    """
    phone = getattr(user, 'whatsapp_phone', '') or ''
    if not phone:
        return False  # User hasn't connected WhatsApp yet

    type_label = 'Income' if txn_type == 'income' else 'Expense'
    emoji = '💰' if txn_type == 'income' else '💸'
    cat_label = category.replace('_', ' ').title() if category else 'General'

    text = (
        f"{emoji} *{type_label} Recorded*\n"
        f"\n"
        f"Amount: *₨{amount:,.0f}*\n"
        f"Category: {cat_label}\n"
    )
    if description:
        text += f"Note: {description}\n"
    text += (
        f"\n"
        f"View dashboard: aifinancepk.site/dashboard\n"
        f"— AI Finance Tracker"
    )

    return send_whatsapp_message(phone, text)


def send_welcome_message(phone: str, first_name: str = '') -> bool:
    """Send a welcome message when user connects WhatsApp notifications."""
    name = first_name or 'there'
    text = (
        f"👋 Hi {name}!\n"
        f"\n"
        f"WhatsApp notifications are now *connected*!\n"
        f"\n"
        f"You'll receive instant alerts whenever:\n"
        f"• Income is recorded\n"
        f"• Expense is tracked\n"
        f"• Budget limits are reached\n"
        f"\n"
        f"To disconnect, go to Wallet Connect in the app."
    )
    return send_whatsapp_message(phone, text)


def send_test_message(phone: str) -> bool:
    """Send a test notification to verify WhatsApp is working."""
    text = (
        f"🧪 *Test Notification*\n"
        f"\n"
        f"If you see this, WhatsApp notifications are working!\n"
        f"\n"
        f"💸 Expense of ₨1,500 (Food) — this is a test\n"
        f"🔗 aifinancepk.site/dashboard"
    )
    return send_whatsapp_message(phone, text)
