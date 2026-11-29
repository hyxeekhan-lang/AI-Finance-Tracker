"""
Telegram Bot Notification Service
Sends transaction notifications via Telegram bot.
Completely free — no limits, no API costs.

Setup:
  1. Open Telegram, search @BotFather
  2. Send /newbot, give it a name (e.g., "AI Finance Tracker")
  3. Copy the bot token from BotFather
  4. Set env var: TELEGRAM_BOT_TOKEN=<your-token>
  5. User sends /start to the bot → we capture their chat_id
  6. Notifications are sent to that chat_id

Env vars:
  TELEGRAM_BOT_TOKEN — Bot token from BotFather
"""
import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

TELEGRAM_API = 'https://api.telegram.org'


def _get_bot_token():
    return getattr(settings, 'TELEGRAM_BOT_TOKEN', '') or ''


def send_telegram_message(chat_id: int, text: str, parse_mode: str = 'HTML') -> bool:
    """
    Send a message to a Telegram chat.
    Returns True on success, False on failure.
    """
    token = _get_bot_token()
    if not token:
        logger.debug('Telegram: no bot token configured')
        return False

    if not chat_id:
        return False

    url = f'{TELEGRAM_API}/bot{token}/sendMessage'
    try:
        resp = requests.post(url, json={
            'chat_id': chat_id,
            'text': text,
            'parse_mode': parse_mode,
            'disable_web_page_preview': True,
        }, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            if data.get('ok'):
                return True
            logger.warning('Telegram API error: %s', data.get('description', 'unknown'))
        else:
            logger.warning('Telegram send failed (%s): %s', resp.status_code, resp.text[:200])
    except Exception as e:
        logger.error('Telegram send error: %s', e)
    return False


def send_transaction_notification(user, txn_type: str, amount, category: str, description: str = ''):
    """
    Send a transaction notification via Telegram.
    Call this from the notification service.
    """
    chat_id = getattr(user, 'telegram_chat_id', None)
    if not chat_id:
        return False

    emoji = '💰' if txn_type == 'income' else '💸'
    type_label = 'Income' if txn_type == 'income' else 'Expense'
    cat_label = category.replace('_', ' ').title() if category else 'General'

    text = (
        f"{emoji} <b>{type_label} Recorded</b>\n\n"
        f"Amount: <b>₨{amount:,.0f}</b>\n"
        f"Category: {cat_label}\n"
        f"Type: {type_label}\n"
    )
    if description:
        text += f"Description: {description[:100]}\n"
    text += f"\n🔗 <a href='https://aifinancepk.site/dashboard'>View Dashboard</a>"

    return send_telegram_message(chat_id, text)


def send_welcome_message(chat_id: int, first_name: str = ''):
    """Send welcome message when user connects their Telegram."""
    name = first_name or 'there'
    text = (
        f"👋 Hi <b>{name}</b>!\n\n"
        f"Welcome to <b>AI Finance Tracker</b> Telegram Notifications.\n\n"
        f"You'll receive instant notifications here whenever:\n"
        f"• 💰 Income is recorded\n"
        f"• 💸 Expense is tracked\n"
        f"• 📊 Budget alerts trigger\n\n"
        f"Reply /stop to disable notifications."
    )
    return send_telegram_message(chat_id, text)


def verify_bot_token(token: str) -> dict:
    """
    Verify a bot token is valid by calling getMe.
    Returns: {"valid": True/False, "bot_name": "...", "bot_username": "..."}
    """
    url = f'{TELEGRAM_API}/bot{token}/getMe'
    try:
        resp = requests.get(url, timeout=10)
        data = resp.json()
        if data.get('ok'):
            bot = data['result']
            return {
                'valid': True,
                'bot_name': bot.get('first_name', ''),
                'bot_username': bot.get('username', ''),
            }
        return {'valid': False, 'error': data.get('description', 'Invalid token')}
    except Exception as e:
        return {'valid': False, 'error': str(e)}
