"""
Telegram Bot Webhook & Connection Views

Handles:
  1. Bot webhook — receives /start, /stop commands from users
  2. Connect endpoint — frontend saves bot token
  3. Status endpoint — check if Telegram is connected
  4. Disconnect endpoint — remove Telegram connection
"""
import json
import logging
import requests
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_GET
from django.contrib.auth import get_user_model
from django.conf import settings

from transactions.telegram_notify import (
    send_telegram_message,
    send_welcome_message,
    verify_bot_token,
)

logger = logging.getLogger(__name__)
User = get_user_model()

TELEGRAM_API = 'https://api.telegram.org'


@csrf_exempt
@require_POST
def telegram_webhook(request):
    """
    Telegram bot webhook — receives messages from Telegram users.
    When a user sends /start, we capture their chat_id and link it to their account.
    """
    try:
        data = json.loads(request.body) if request.body else {}
    except (json.JSONDecodeError, ValueError):
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    message = data.get('message', {})
    if not message:
        return JsonResponse({'ok': True})  # Ignore non-message updates

    chat = message.get('chat', {})
    chat_id = chat.get('id')
    text = message.get('text', '').strip()
    user_info = message.get('from', {})

    if not chat_id or not text:
        return JsonResponse({'ok': True})

    # Handle /start command
    if text.lower() == '/start':
        # Try to find user by Telegram username or link by email
        telegram_username = user_info.get('username', '')
        first_name = user_info.get('first_name', '')

        # Try to find user with this telegram_chat_id already set
        user = User.objects.filter(telegram_chat_id=chat_id).first()

        if not user and telegram_username:
            # Try finding by telegram username stored in phone field or other field
            # For now, we'll need the user to connect from the dashboard
            pass

        if user:
            # Link confirmed — send welcome
            send_welcome_message(chat_id, user.first_name)
            logger.info('Telegram: user %s connected (chat_id=%s)', user.email, chat_id)
        else:
            # Unknown user — tell them to connect from dashboard
            send_telegram_message(chat_id,
                f"👋 Hi {first_name}!\n\n"
                "To receive notifications, please connect your Telegram from the AI Finance Tracker dashboard:\n"
                "https://aifinancepk.site/dashboard/tools\n\n"
                "Click 'Connect Telegram' and enter this chat ID: <b>{}</b>".format(chat_id)
            )
        return JsonResponse({'ok': True})

    # Handle /stop command
    if text.lower() == '/stop':
        user = User.objects.filter(telegram_chat_id=chat_id).first()
        if user:
            user.telegram_chat_id = None
            user.save(update_fields=['telegram_chat_id'])
            send_telegram_message(chat_id, "✅ Notifications disabled. Send /start to re-enable.")
            logger.info('Telegram: user %s disconnected', user.email)
        return JsonResponse({'ok': True})

    return JsonResponse({'ok': True})


@csrf_exempt
@require_POST
def telegram_connect(request):
    """
    Frontend calls this to connect a user's Telegram.
    Body: { "chat_id": 123456789 }

    User must first:
    1. Open the bot in Telegram
    2. Send /start
    3. Copy the chat_id shown
    4. Paste it here
    """
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    try:
        data = json.loads(request.body) if request.body else {}
    except (json.JSONDecodeError, ValueError):
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    chat_id = data.get('chat_id')
    if not chat_id:
        return JsonResponse({'error': 'chat_id is required'}, status=400)

    try:
        chat_id = int(chat_id)
    except (ValueError, TypeError):
        return JsonResponse({'error': 'Invalid chat_id — must be a number'}, status=400)

    # Verify this chat_id exists by sending a test message
    bot_token = getattr(settings, 'TELEGRAM_BOT_TOKEN', '')
    if not bot_token:
        return JsonResponse({'error': 'Telegram bot not configured on server'}, status=500)

    # Try sending a test message
    success = send_telegram_message(chat_id, "✅ <b>Connected!</b>\n\nYou'll now receive transaction notifications from AI Finance Tracker.")
    if not success:
        return JsonResponse({
            'error': 'Could not send message to this chat_id. Make sure you:\n'
                     '1. Opened the bot in Telegram\n'
                     '2. Sent /start to the bot\n'
                     '3. Copied the correct chat_id'
        }, status=400)

    # Save chat_id to user
    request.user.telegram_chat_id = chat_id
    request.user.save(update_fields=['telegram_chat_id'])

    logger.info('Telegram: user %s connected with chat_id=%s', request.user.email, chat_id)
    return JsonResponse({
        'status': 'connected',
        'chat_id': chat_id,
        'message': 'Telegram notifications enabled!',
    })


@csrf_exempt
@require_GET
def telegram_status(request):
    """Check if the current user has Telegram connected."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    chat_id = getattr(request.user, 'telegram_chat_id', None)
    bot_token = getattr(settings, 'TELEGRAM_BOT_TOKEN', '')

    return JsonResponse({
        'connected': bool(chat_id),
        'chat_id': chat_id,
        'bot_configured': bool(bot_token),
    })


@csrf_exempt
@require_POST
def telegram_disconnect(request):
    """Disconnect Telegram notifications for the current user."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    chat_id = getattr(request.user, 'telegram_chat_id', None)
    if chat_id:
        # Send goodbye message
        send_telegram_message(chat_id, "❌ <b>Notifications disabled.</b>\n\nSend /start to the bot to re-enable.")
        request.user.telegram_chat_id = None
        request.user.save(update_fields=['telegram_chat_id'])

    return JsonResponse({'status': 'disconnected'})


@csrf_exempt
@require_POST
def telegram_test(request):
    """Send a test notification to verify Telegram is working."""
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Login required'}, status=401)

    chat_id = getattr(request.user, 'telegram_chat_id', None)
    if not chat_id:
        return JsonResponse({'error': 'Telegram not connected'}, status=400)

    success = send_telegram_message(chat_id,
        "🧪 <b>Test Notification</b>\n\n"
        "If you see this, Telegram notifications are working!\n\n"
        "💰 Expense of ₨1,500 (Food) — this is a test\n"
        f"🔗 <a href='https://aifinancepk.site/dashboard'>View Dashboard</a>"
    )

    if success:
        return JsonResponse({'status': 'sent', 'message': 'Test notification sent!'})
    else:
        return JsonResponse({'error': 'Failed to send — check bot token'}, status=500)
