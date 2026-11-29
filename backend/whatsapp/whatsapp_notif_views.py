"""
WhatsApp Notification Views

Endpoints for connecting/disconnecting WhatsApp notifications:
  1. POST /api/whatsapp/notif/connect/ — save phone number, send verification
  2. GET  /api/whatsapp/notif/status/  — check connection status
  3. POST /api/whatsapp/notif/disconnect/ — remove WhatsApp notification
  4. POST /api/whatsapp/notif/test/ — send test notification
"""
import json
import logging
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_GET

from whatsapp.whatsapp_notify import (
    send_whatsapp_message,
    send_welcome_message,
    send_test_message,
)

logger = logging.getLogger(__name__)


def _normalize_phone(phone: str) -> str:
    """Normalize phone number to E.164 format."""
    phone = phone.strip().replace(' ', '').replace('-', '').replace('(', '').replace(')', '')
    if not phone.startswith('+'):
        # Default to Pakistan +92 if starts with 0
        if phone.startswith('0'):
            phone = '+92' + phone[1:]
        else:
            phone = '+' + phone
    return phone


@csrf_exempt
@require_POST
def whatsapp_notif_connect(request):
    """
    Connect WhatsApp notifications for the current user.
    Body: { "phone": "+923001234567" }

    Sends a welcome message to verify the connection works.
    """
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    try:
        data = json.loads(request.body) if request.body else {}
    except (json.JSONDecodeError, ValueError):
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    phone = data.get('phone', '').strip()
    if not phone or len(phone) < 10:
        return JsonResponse({'error': 'Valid phone number is required (e.g., +923001234567)'}, status=400)

    phone = _normalize_phone(phone)

    # Try sending a welcome message to verify it works
    success = send_welcome_message(phone, request.user.first_name)
    if not success:
        return JsonResponse({
            'error': (
                'Could not send WhatsApp message. Make sure:\n'
                '1. Your WhatsApp number is correct\n'
                '2. WHATSAPP_ACCESS_TOKEN is set on the server\n'
                '3. WHATSAPP_PHONE_NUMBER_ID is set on the server\n'
                '4. You have an active WhatsApp Business API connection'
            )
        }, status=400)

    # Save phone number to user
    request.user.whatsapp_phone = phone
    request.user.save(update_fields=['whatsapp_phone'])

    logger.info('WhatsApp notifications: user %s connected with phone=%s', request.user.email, phone)
    return JsonResponse({
        'status': 'connected',
        'phone': phone,
        'message': 'WhatsApp notifications enabled!',
    })


@csrf_exempt
@require_GET
def whatsapp_notif_status(request):
    """Check if the current user has WhatsApp notifications connected."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    phone = getattr(request.user, 'whatsapp_phone', '') or ''
    access_token = getattr(request.user, '__class__', None)  # dummy — check settings instead
    from django.conf import settings
    api_configured = bool(getattr(settings, 'WHATSAPP_ACCESS_TOKEN', ''))

    return JsonResponse({
        'connected': bool(phone),
        'phone': phone if phone else None,
        'api_configured': api_configured,
    })


@csrf_exempt
@require_POST
def whatsapp_notif_disconnect(request):
    """Disconnect WhatsApp notifications for the current user."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    phone = getattr(request.user, 'whatsapp_phone', '') or ''
    if phone:
        # Send goodbye message
        send_whatsapp_message(phone, "❌ *Notifications disabled*\n\nTo re-enable, go to Wallet Connect in the app.")
        request.user.whatsapp_phone = ''
        request.user.save(update_fields=['whatsapp_phone'])

    return JsonResponse({'status': 'disconnected'})


@csrf_exempt
@require_POST
def whatsapp_notif_test(request):
    """Send a test notification to verify WhatsApp is working."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    phone = getattr(request.user, 'whatsapp_phone', '') or ''
    if not phone:
        return JsonResponse({'error': 'WhatsApp not connected'}, status=400)

    success = send_test_message(phone)

    if success:
        return JsonResponse({'status': 'sent', 'message': 'Test notification sent!'})
    else:
        return JsonResponse({'error': 'Failed to send — check WhatsApp API configuration'}, status=500)
