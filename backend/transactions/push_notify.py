"""
Browser Push Notification Service

Sends web push notifications using the Push API.
100% free — no third-party service needed.

Requires:
  VAPID_PRIVATE_KEY — base64url-encoded VAPID private key
  VAPID_CLAIMS_EMAIL — contact email for VAPID (e.g., mailto:admin@aifinancepk.site)

Generate VAPID keys:
  python -c "from py_vapid import Vapid; v = Vapid(); v.generate_keys(); print(v.private_key.decode()); print(v.public_key.decode())"
"""
import json
import logging
import base64
from django.conf import settings

logger = logging.getLogger(__name__)


def _get_vapid_private_key():
    """Get VAPID private key from settings."""
    key = getattr(settings, 'VAPID_PRIVATE_KEY', '') or ''
    return key


def _get_vapid_claims():
    """Get VAPID claims (email contact)."""
    email = getattr(settings, 'VAPID_CLAIMS_EMAIL', '') or 'mailto:admin@aifinancepk.site'
    return {'sub': email}


def send_push_notification(subscription_info: dict, title: str, body: str, url: str = '/dashboard', icon: str = '/pwa-192x192.png') -> bool:
    """
    Send a push notification to a browser subscription.

    Args:
        subscription_info: dict with 'endpoint', 'p256dh', 'auth' keys
        title: Notification title
        body: Notification body text
        url: URL to open when notification is clicked
        icon: Notification icon URL

    Returns:
        True if sent successfully
    """
    try:
        from pywebpush import webpush, WebPushException
    except ImportError:
        logger.warning('pywebpush not installed — pip install pywebpush')
        return False

    private_key = _get_vapid_private_key()
    if not private_key:
        logger.warning('VAPID_PRIVATE_KEY not configured')
        return False

    # Decode the private key if it's base64url-encoded
    try:
        # Try to decode from base64url
        padding = 4 - len(private_key) % 4
        if padding != 4:
            private_key += '=' * padding
        key_bytes = base64.urlsafe_b64decode(private_key)
        # If it's 32 bytes, it's a raw key — wrap it
        if len(key_bytes) == 32:
            # pywebpush expects PEM or base64url-encoded key
            pass  # Use as-is, pywebpush handles raw keys
    except Exception:
        pass  # Use the key as-is

    payload = json.dumps({
        'title': title,
        'body': body,
        'icon': icon,
        'badge': '/pwa-192x192.png',
        'url': url,
        'data': {'url': url},
    })

    subscription = {
        'endpoint': subscription_info.get('endpoint', ''),
        'keys': {
            'p256dh': subscription_info.get('p256dh', ''),
            'auth': subscription_info.get('auth', ''),
        },
    }

    try:
        webpush(
            subscription_info=subscription,
            data=payload,
            vapid_private_key=private_key,
            vapid_claims=_get_vapid_claims(),
            timeout=10,
        )
        logger.info('Push notification sent to %s', subscription_info.get('endpoint', '')[:50])
        return True
    except WebPushException as e:
        logger.warning('Push notification failed: %s', e)
        # If subscription is expired or invalid, the caller should remove it
        return False
    except Exception as e:
        logger.error('Push notification error: %s', e)
        return False


def send_transaction_push_notification(user, txn_type: str, amount, category: str, description: str = '') -> int:
    """
    Send push notification to all of user's active subscriptions.
    Returns the number of successful sends.
    """
    from transactions.push_models import PushSubscription

    subscriptions = PushSubscription.objects.filter(user=user, is_active=True)
    if not subscriptions.exists():
        return 0

    type_label = 'Income' if txn_type == 'income' else 'Expense'
    emoji = '💰' if txn_type == 'income' else '💸'
    cat_label = category.replace('_', ' ').title() if category else 'General'

    title = f'{emoji} {type_label} Recorded'
    body = f'₨{amount:,.0f} — {cat_label}'
    if description:
        body += f'\n{description[:80]}'

    sent = 0
    expired_ids = []

    for sub in subscriptions:
        success = send_push_notification(
            subscription_info={
                'endpoint': sub.endpoint,
                'p256dh': sub.p256dh,
                'auth': sub.auth,
            },
            title=title,
            body=body,
            url='/dashboard',
        )
        if success:
            sent += 1
        else:
            # Mark as inactive — subscription may be expired
            expired_ids.append(sub.id)

    # Clean up expired subscriptions
    if expired_ids:
        PushSubscription.objects.filter(id__in=expired_ids).update(is_active=False)

    return sent
