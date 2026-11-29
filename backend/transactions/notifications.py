"""
Transaction notification service.
Sends in-app + email + push + WhatsApp + Telegram + SMS notification when a transaction is created.
"""
import logging
import threading
import requests
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)


def _get_user_phone(user):
    """Return the user's phone number (with +92 prefix) or None."""
    phone = getattr(user, 'phone', '') or ''
    phone = phone.strip()
    if not phone or len(phone) < 10:
        return None
    # Normalize: ensure +92 prefix
    if phone.startswith('0'):
        phone = '+92' + phone[1:]
    elif not phone.startswith('+'):
        phone = '+' + phone
    return phone


def send_transaction_notification(user, txn_type, amount, category, description=''):
    """
    Send notification when a transaction is created.
    Runs in a background thread to avoid blocking the API response.

    txn_type: 'income' or 'expense'
    amount: Decimal
    category: str
    description: str
    """
    thread = threading.Thread(
        target=_send_notification_async,
        args=(user, txn_type, amount, category, description),
        daemon=True,
    )
    thread.start()


def _send_notification_async(user, txn_type, amount, category, description):
    """Background task: create in-app notification + send email + push + WhatsApp + Telegram + SMS."""
    try:
        # 1. In-app notification
        _create_in_app_notification(user, txn_type, amount, category, description)
    except Exception as e:
        logger.warning('Failed to create in-app notification: %s', e)

    try:
        # 2. Email notification
        _send_email_notification(user, txn_type, amount, category, description)
    except Exception as e:
        logger.warning('Failed to send email notification: %s', e)

    try:
        # 3. Browser push notification (100% free, instant)
        _send_push_notification(user, txn_type, amount, category, description)
    except Exception as e:
        logger.warning('Failed to send push notification: %s', e)

    try:
        # 4. WhatsApp notification (free, instant — Meta Cloud API)
        _send_whatsapp_notification(user, txn_type, amount, category, description)
    except Exception as e:
        logger.warning('Failed to send WhatsApp notification: %s', e)

    try:
        # 5. Telegram notification (free, instant — if configured)
        _send_telegram_notification(user, txn_type, amount, category, description)
    except Exception as e:
        logger.warning('Failed to send Telegram notification: %s', e)

    try:
        # 6. SMS notification (if configured)
        _send_sms_notification(user, txn_type, amount, category)
    except Exception as e:
        logger.warning('Failed to send SMS notification: %s', e)


def _create_in_app_notification(user, txn_type, amount, category, description):
    """Create an in-app notification record."""
    from users.models import Notification

    type_label = 'Income' if txn_type == 'income' else 'Expense'
    emoji = '💰' if txn_type == 'income' else '💸'
    cat_label = category.replace('_', ' ').title() if category else 'General'

    title = f'{emoji} {type_label} Recorded'
    message = f'₨{amount:,.0f} {type_label.lower()} ({cat_label}) added to your tracker.'

    Notification.objects.create(
        user=user,
        title=title,
        message=message,
        notification_type='info',
    )


def _send_email_notification(user, txn_type, amount, category, description):
    """Send email notification using Django's email backend."""
    from django.core.mail import send_mail

    type_label = 'Income' if txn_type == 'income' else 'Expense'
    emoji = '💰' if txn_type == 'income' else '💸'
    cat_label = category.replace('_', ' ').title() if category else 'General'

    subject = f'{emoji} {type_label} of ₨{amount:,.0f} Recorded — AI Finance Tracker'
    message = (
        f'Hi {user.first_name},\n\n'
        f'A new {type_label.lower()} has been recorded in your AI Finance Tracker:\n\n'
        f'  Amount: ₨{amount:,.0f}\n'
        f'  Category: {cat_label}\n'
        f'  Type: {type_label}\n'
        f'  Date: {timezone.now().strftime("%d %b %Y %I:%M %p")}\n'
    )
    if description:
        message += f'  Description: {description}\n'
    message += (
        f'\nView your dashboard: https://aifinancepk.site/dashboard\n\n'
        f'— AI Finance Tracker'
    )

    send_mail(
        subject=subject,
        message=message,
        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@aifinancepk.site'),
        recipient_list=[user.email],
        fail_silently=True,
    )


def _send_telegram_notification(user, txn_type, amount, category, description=''):
    """Send transaction notification via Telegram bot (free, instant)."""
    chat_id = getattr(user, 'telegram_chat_id', None)
    if not chat_id:
        return  # User hasn't connected Telegram yet

    from transactions.telegram_notify import send_transaction_notification
    send_transaction_notification(user, txn_type, amount, category, description)


def _send_push_notification(user, txn_type, amount, category, description=''):
    """Send browser push notification (100% free, instant)."""
    from transactions.push_models import PushSubscription

    has_subs = PushSubscription.objects.filter(user=user, is_active=True).exists()
    if not has_subs:
        return  # User hasn't enabled push notifications

    from transactions.push_notify import send_transaction_push_notification
    send_transaction_push_notification(user, txn_type, amount, category, description)


def _send_whatsapp_notification(user, txn_type, amount, category, description=''):
    """Send transaction notification via WhatsApp (free, instant — Meta Cloud API)."""
    phone = getattr(user, 'whatsapp_phone', '') or ''
    if not phone:
        return  # User hasn't connected WhatsApp notifications yet

    from whatsapp.whatsapp_notify import send_transaction_notification
    send_transaction_notification(user, txn_type, amount, category, description)


def _send_sms_notification(user, txn_type, amount, category):
    """
    Send SMS notification if SMS provider is configured.
    Configure via env vars:
      SMS_API_URL — endpoint URL (e.g., https://api.twilio.com/...)
      SMS_API_KEY — API key / auth token
      SMS_SENDER  — sender number / ID
    """
    api_url = getattr(settings, 'SMS_API_URL', '') or ''
    api_key = getattr(settings, 'SMS_API_KEY', '') or ''
    sender = getattr(settings, 'SMS_SENDER', '') or ''

    if not api_url or not api_key:
        # SMS provider not configured — skip silently
        return

    phone = _get_user_phone(user)
    if not phone:
        return

    type_label = 'Income' if txn_type == 'income' else 'Expense'
    cat_label = category.replace('_', ' ').title() if category else ''
    msg = f'AI Finance: {type_label} of ₨{amount:,.0f} recorded'
    if cat_label and cat_label != 'Other':
        msg += f' ({cat_label})'
    msg += f'. Check: aifinancepk.site/dashboard'

    try:
        resp = requests.post(api_url, json={
            'to': phone,
            'from': sender,
            'message': msg,
        }, headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        }, timeout=10)
        if resp.status_code < 300:
            logger.info('SMS sent to %s', phone)
        else:
            logger.warning('SMS failed (%s): %s', resp.status_code, resp.text[:200])
    except Exception as e:
        logger.error('SMS send error: %s', e)
