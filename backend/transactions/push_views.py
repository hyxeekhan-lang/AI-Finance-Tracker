"""
Push Notification Views

Endpoints:
  1. POST /api/transactions/push/subscribe/ — save push subscription
  2. POST /api/transactions/push/unsubscribe/ — remove push subscription
  3. GET  /api/transactions/push/status/ — check if user has subscriptions
  4. POST /api/transactions/push/test/ — send test notification
  5. GET  /api/transactions/push/vapid-key/ — get VAPID public key
"""
import json
import logging
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_GET
from django.conf import settings

logger = logging.getLogger(__name__)


def _get_user_from_jwt(request):
    """Extract user from JWT Bearer token in Authorization header.
    Returns user object or None if not authenticated.
    """
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    if not auth_header.startswith('Bearer '):
        return None

    token = auth_header.split(' ', 1)[1].strip()
    if not token:
        return None

    try:
        from rest_framework_simplejwt.tokens import AccessToken
        access_token = AccessToken(token)
        user_id = access_token.get('user_id')
        if not user_id:
            return None
        from django.contrib.auth import get_user_model
        User = get_user_model()
        return User.objects.get(id=user_id)
    except Exception:
        return None


@csrf_exempt
@require_GET
def push_vapid_key(request):
    """Return the VAPID public key for the frontend to use."""
    public_key = getattr(settings, 'VAPID_PUBLIC_KEY', '') or ''
    if not public_key:
        return JsonResponse({'error': 'VAPID key not configured'}, status=500)
    return JsonResponse({'public_key': public_key})


@csrf_exempt
@require_POST
def push_subscribe(request):
    """
    Save a push subscription for the current user.
    Body: { "endpoint": "...", "p256dh": "...", "auth": "...", "user_agent": "..." }
    """
    user = _get_user_from_jwt(request)
    if not user:
        return JsonResponse({'error': 'Login required'}, status=401)

    try:
        data = json.loads(request.body) if request.body else {}
    except (json.JSONDecodeError, ValueError):
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    endpoint = data.get('endpoint', '').strip()
    p256dh = data.get('p256dh', '').strip()
    auth = data.get('auth', '').strip()

    if not all([endpoint, p256dh, auth]):
        return JsonResponse({'error': 'Missing subscription fields (endpoint, p256dh, auth)'}, status=400)

    # Import here to avoid circular imports
    from transactions.push_models import PushSubscription

    # Check if this endpoint already exists
    existing = PushSubscription.objects.filter(endpoint=endpoint).first()
    if existing:
        # Update existing
        existing.user = user
        existing.p256dh = p256dh
        existing.auth = auth
        existing.user_agent = data.get('user_agent', '')
        existing.is_active = True
        existing.save(update_fields=['user', 'p256dh', 'auth', 'user_agent', 'is_active', 'updated_at'])
        return JsonResponse({'status': 'subscribed', 'message': 'Push notifications enabled!'})

    # Create new subscription
    PushSubscription.objects.create(
        user=user,
        endpoint=endpoint,
        p256dh=p256dh,
        auth=auth,
        user_agent=data.get('user_agent', ''),
    )

    logger.info('Push subscription created for user %s', user.email)
    return JsonResponse({'status': 'subscribed', 'message': 'Push notifications enabled!'})


@csrf_exempt
@require_POST
def push_unsubscribe(request):
    """
    Remove a push subscription.
    Body: { "endpoint": "..." }
    """
    user = _get_user_from_jwt(request)
    if not user:
        return JsonResponse({'error': 'Login required'}, status=401)

    try:
        data = json.loads(request.body) if request.body else {}
    except (json.JSONDecodeError, ValueError):
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    endpoint = data.get('endpoint', '').strip()

    from transactions.push_models import PushSubscription

    if endpoint:
        # Remove specific subscription
        deleted, _ = PushSubscription.objects.filter(
            user=user, endpoint=endpoint
        ).delete()
    else:
        # Remove all subscriptions for this user
        deleted, _ = PushSubscription.objects.filter(user=user).delete()

    return JsonResponse({
        'status': 'unsubscribed',
        'message': 'Push notifications disabled',
        'removed': deleted,
    })


@csrf_exempt
@require_GET
def push_status(request):
    """Check if the current user has push subscriptions."""
    user = _get_user_from_jwt(request)
    if not user:
        return JsonResponse({'error': 'Login required'}, status=401)

    from transactions.push_models import PushSubscription

    count = PushSubscription.objects.filter(user=user, is_active=True).count()
    vapid_configured = bool(getattr(settings, 'VAPID_PRIVATE_KEY', ''))

    return JsonResponse({
        'subscribed': count > 0,
        'active_subscriptions': count,
        'vapid_configured': vapid_configured,
    })


@csrf_exempt
@require_POST
def push_test(request):
    """Send a test push notification."""
    user = _get_user_from_jwt(request)
    if not user:
        return JsonResponse({'error': 'Login required'}, status=401)

    from transactions.push_models import PushSubscription

    subscriptions = PushSubscription.objects.filter(user=user, is_active=True)
    if not subscriptions.exists():
        return JsonResponse({'error': 'No push subscriptions found. Enable notifications first.'}, status=400)

    from transactions.push_notify import send_push_notification

    sent = 0
    for sub in subscriptions:
        success = send_push_notification(
            subscription_info={
                'endpoint': sub.endpoint,
                'p256dh': sub.p256dh,
                'auth': sub.auth,
            },
            title='🧪 Test Notification',
            body='If you see this, push notifications are working!',
            url='/dashboard',
        )
        if success:
            sent += 1

    if sent > 0:
        return JsonResponse({'status': 'sent', 'message': f'Test notification sent to {sent} device(s)!'})
    else:
        return JsonResponse({'error': 'Failed to send — check VAPID key configuration'}, status=500)
