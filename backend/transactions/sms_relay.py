"""
SMS Relay Webhook — receives forwarded bank SMS via relay services
(e.g., relaysms.cloud, TextNow, or any generic SMS forwarding service).

Unlike the Twilio-specific sms_gateway.py, this handler is provider-agnostic:
it accepts any JSON/form-POST payload and uses env-var field mapping so it
works with relaysms.cloud or any similar service WITHOUT code changes.

Flow:
  1. User's phone forwards bank SMS to relay number (configured in relay app)
  2. Relay service POSTs the SMS to /api/transactions/sms-relay/
  3. We authenticate the request (API key or shared secret)
  4. Parse the SMS body with the existing Pakistani bank parser
  5. Create Income / Expense record
  6. Log everything in SmsRelayLog (audit + idempotency)
  7. Return 200 OK (relay services expect a fast 200)

Environment variables (all optional — sensible defaults):
  SMS_RELAY_API_KEY        — shared secret for authenticating webhooks
  SMS_RELAY_FIELD_SENDER   — JSON key for sender phone (default: "sender")
  SMS_RELAY_FIELD_BODY     — JSON key for SMS body   (default: "body")
  SMS_RELAY_FIELD_MSG_ID   — JSON key for message ID  (default: "message_id")
  SMS_RELAY_FIELD_TIMESTAMP— JSON key for timestamp   (default: "timestamp")
  SMS_RELAY_FIELD_RECIPIENT— JSON key for recipient    (default: "recipient")

Payload formats accepted:
  Content-Type: application/json
    { "sender": "+923001234567", "body": "HBL: PKR 2,500 debited ...", "message_id": "abc123" }

  Content-Type: application/x-www-form-urlencoded (Twilio-style)
    sender=+923001234567&body=HBL%3A+PKR+2%2C500+debited+...

If the relay provider uses a non-standard field mapping, set the
SMS_RELAY_FIELD_* env vars to match their payload keys.
"""
import os
import hashlib
import hmac
import logging
from datetime import datetime
from decimal import Decimal, InvalidOperation
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django.utils import timezone
from django.contrib.auth import get_user_model

from whatsapp.parser import (
    parse_whatsapp_message,
    extract_amount,
    detect_transaction_type,
    detect_bank,
)
from transactions.models import (
    Income, Expense, EXPENSE_CATEGORIES, INCOME_SOURCES, SmsRelayLog,
)
from transactions.utils import auto_categorize, extract_merchant

logger = logging.getLogger(__name__)
User = get_user_model()


# ─── Configuration ────────────────────────────────────────────────────────────

def _env(key: str, default: str = '') -> str:
    return os.getenv(key, default).strip()


# Field mapping — which JSON/form key holds what
FIELD_SENDER    = _env('SMS_RELAY_FIELD_SENDER', 'sender')
FIELD_BODY      = _env('SMS_RELAY_FIELD_BODY', 'body')
FIELD_MSG_ID    = _env('SMS_RELAY_FIELD_MSG_ID', 'message_id')
FIELD_TIMESTAMP = _env('SMS_RELAY_FIELD_TIMESTAMP', 'timestamp')
FIELD_RECIPIENT = _env('SMS_RELAY_FIELD_RECIPIENT', 'recipient')


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _normalize_phone(phone: str) -> str:
    """Normalize Pakistani phone numbers to 03XXXXXXXXX format."""
    cleaned = phone.replace(' ', '').replace('-', '').replace('(', '').replace(')', '')
    if cleaned.startswith('+92'):
        cleaned = '0' + cleaned[3:]
    elif cleaned.startswith('92'):
        cleaned = '0' + cleaned[2:]
    return cleaned


def _find_user_by_phone(phone_number: str):
    """Match an incoming SMS sender to a registered user by phone number."""
    if not phone_number:
        return None

    normalized = _normalize_phone(phone_number)
    if len(normalized) < 10:
        return None

    users = User.objects.filter(phone__isnull=False).exclude(phone='')
    for user in users:
        user_phone = _normalize_phone(user.phone or '')
        if user_phone == normalized:
            return user
    return None


def _authenticate(request) -> bool:
    """
    Verify the webhook request is authentic.

    Checks (in order):
      1. X-Relay-Key header matches SMS_RELAY_API_KEY
      2. Authorization: Bearer <key> matches SMS_RELAY_API_KEY
      3. If no API key is configured, allow all (dev mode)
    """
    api_key = _env('SMS_RELAY_API_KEY')
    if not api_key:
        # No key configured — dev mode, allow everything
        return True

    # Check header: X-Relay-Key
    header_key = request.META.get('HTTP_X_RELAY_KEY', '')
    if header_key and hmac.compare_digest(header_key, api_key):
        return True

    # Check Authorization: Bearer <key>
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    if auth_header.startswith('Bearer '):
        token = auth_header[7:]
        if hmac.compare_digest(token, api_key):
            return True

    # Check query param ?key=...
    query_key = request.GET.get('key', '')
    if query_key and hmac.compare_digest(query_key, api_key):
        return True

    return False


def _extract_fields(request):
    """
    Extract sender, body, message_id, timestamp from the request.
    Supports both JSON and form-encoded payloads.
    """
    data = {}

    # Try JSON first (Content-Type: application/json)
    content_type = request.META.get('CONTENT_TYPE', '') or request.content_type or ''
    if 'json' in content_type:
        try:
            import json
            data = json.loads(request.body) if request.body else {}
        except (ValueError, AttributeError):
            data = {}
    else:
        # Form-encoded (application/x-www-form-urlencoded or multipart)
        if request.POST:
            data = request.POST.dict()
        elif request.body:
            try:
                import json
                data = json.loads(request.body)
            except (ValueError, AttributeError):
                # Try form decoding
                from urllib.parse import parse_qs
                raw = request.body.decode('utf-8', errors='replace')
                data = {k: v[0] if isinstance(v, list) and v else '' for k, v in parse_qs(raw).items()}

    sender = (data.get(FIELD_SENDER) or data.get('From') or data.get('from') or '').strip()
    body = (data.get(FIELD_BODY) or data.get('Body') or data.get('body') or data.get('text') or '').strip()
    msg_id = (data.get(FIELD_MSG_ID) or data.get('message_id') or data.get('id') or '').strip()
    recipient = (data.get(FIELD_RECIPIENT) or data.get('To') or data.get('to') or '').strip()
    timestamp_str = (data.get(FIELD_TIMESTAMP) or data.get('timestamp') or data.get('date') or '').strip()

    # Parse timestamp
    sms_timestamp = None
    if timestamp_str:
        for fmt in ('%Y-%m-%dT%H:%M:%S', '%Y-%m-%d %H:%M:%S', '%Y-%m-%dT%H:%M:%SZ',
                     '%Y-%m-%dT%H:%M:%S.%f', '%Y-%m-%dT%H:%M:%S.%fZ', '%s'):
            try:
                if fmt == '%s':
                    sms_timestamp = datetime.fromtimestamp(int(timestamp_str), tz=timezone.utc)
                else:
                    sms_timestamp = datetime.strptime(timestamp_str, fmt).replace(tzinfo=timezone.utc)
                break
            except (ValueError, OverflowError, OSError):
                continue

    # Generate a fallback message ID from content hash (for idempotency)
    if not msg_id and body and sender:
        msg_id = hashlib.sha256(f"{sender}:{body}".encode()).hexdigest()[:32]

    return {
        'sender': sender,
        'body': body,
        'message_id': msg_id,
        'recipient': recipient,
        'sms_timestamp': sms_timestamp,
    }


def _build_confirmation(parsed: dict) -> str:
    """Build a short confirmation note (for logging, not SMS — relay may not support replies)."""
    txn_type = parsed.get('type', 'expense')
    amount = parsed.get('amount', 0)
    bank = parsed.get('bank', '')
    emoji = '💰' if txn_type == 'income' else '💸'
    label = 'Income' if txn_type == 'income' else 'Expense'
    msg = f"{emoji} {label} of ₨{amount:,.0f} tracked"
    if bank:
        msg += f" ({bank})"
    return msg


# ─── Main Webhook View ────────────────────────────────────────────────────────

@csrf_exempt
@require_POST
def sms_relay_webhook(request):
    """
    Generic SMS Relay webhook endpoint.

    Accepts POST with JSON or form-encoded body containing at minimum:
      - sender: phone number that sent the bank SMS
      - body:   the SMS text content

    Returns:
      200 OK on success (relay services need a fast 200)
      401 if authentication fails
      400 if required fields missing
      500 on internal error
    """
    # ── 1. Authenticate ────────────────────────────────────────────────────
    if not _authenticate(request):
        logger.warning("SMS Relay: unauthorized request from %s", request.META.get('REMOTE_ADDR'))
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    # ── 2. Extract fields ──────────────────────────────────────────────────
    fields = _extract_fields(request)
    sender = fields['sender']
    body = fields['body']
    msg_id = fields['message_id']
    recipient = fields['recipient']
    sms_timestamp = fields['sms_timestamp']

    if not body:
        return JsonResponse({'error': 'Missing SMS body'}, status=400)

    logger.info("SMS Relay: received from %s (msg_id=%s): %s", sender, msg_id, body[:120])

    # ── 3. Idempotency check ──────────────────────────────────────────────
    if msg_id:
        existing = SmsRelayLog.objects.filter(relay_message_id=msg_id).first()
        if existing:
            logger.info("SMS Relay: duplicate msg_id=%s — skipping", msg_id)
            return JsonResponse({
                'status': 'duplicate',
                'log_id': str(existing.id),
                'transaction_created': existing.transaction_created,
            })

    # ── 4. Find user by sender phone ──────────────────────────────────────
    user = _find_user_by_phone(sender)
    if not user:
        # Log the unparseable SMS for review
        log = SmsRelayLog.objects.create(
            sender=sender,
            recipient=recipient,
            original_sms=body,
            sms_timestamp=sms_timestamp,
            relay_message_id=msg_id,
            parsing_status='error',
            error_message=f'No user found for sender phone: {sender}',
        )
        logger.warning("SMS Relay: no user for sender %s", sender)
        return JsonResponse({
            'status': 'no_user',
            'message': f'No account linked to sender {sender}',
            'log_id': str(log.id),
        })

    # ── 5. Parse the SMS ──────────────────────────────────────────────────
    parsed = parse_whatsapp_message(body)

    # Fallback: if parser didn't recognise a transaction, try loose parse
    if not parsed.get('is_transaction') or not parsed.get('amount'):
        amount = extract_amount(body)
        if not amount:
            # Can't parse — save for review, do NOT create a transaction
            log = SmsRelayLog.objects.create(
                user=user,
                sender=sender,
                recipient=recipient,
                original_sms=body,
                sms_timestamp=sms_timestamp,
                relay_message_id=msg_id,
                parsing_status='unparseable',
                error_message='Could not detect a transaction amount',
            )
            logger.info("SMS Relay: unparseable SMS from %s — saved for review", sender)
            return JsonResponse({
                'status': 'unparseable',
                'message': 'Could not detect a transaction amount — saved for review',
                'log_id': str(log.id),
            })

        txn_type = detect_transaction_type(body)
        parsed = {
            'is_transaction': True,
            'type': txn_type,
            'amount': float(amount),
            'date': timezone.now().date().isoformat(),
            'description': body[:200],
            'category': 'other',
            'sender': '',
            'currency': 'PKR',
            'bank': detect_bank(body),
            'balance': None,
            'account_last4': '',
        }

    # ── 6. Create transaction ─────────────────────────────────────────────
    txn_type = parsed.get('type', 'expense')
    amount = Decimal(str(parsed.get('amount', 0)))
    category = parsed.get('category', 'other')
    sender_name = parsed.get('sender', '')
    description = parsed.get('description', body[:200])
    bank = parsed.get('bank', '')

    # Parse date
    txn_date_str = parsed.get('date', timezone.now().strftime('%Y-%m-%d'))
    try:
        txn_date = datetime.strptime(txn_date_str, '%Y-%m-%d').date()
    except (ValueError, TypeError):
        txn_date = timezone.now().date()

    # Build rich description
    full_description = description
    if sender_name and sender_name not in ('WhatsApp', 'Unknown'):
        full_description = f"{description} — {sender_name}"

    # Validate category
    valid_expense_cats = [c[0] for c in EXPENSE_CATEGORIES]
    valid_income_cats = [s[0] for s in INCOME_SOURCES]

    created = None
    txn_model = ''

    if txn_type == 'income':
        income_source_map = {
            'salary': 'salary', 'freelance': 'freelance', 'business': 'business',
            'investment': 'investment', 'gift': 'gift',
        }
        source = income_source_map.get(category, 'other')
        if source not in valid_income_cats:
            source = 'other'

        created = Income.objects.create(
            user=user,
            amount=amount,
            source=source,
            description=full_description or 'Bank SMS',
            date=txn_date,
            transaction_source='sms',
        )
        txn_model = 'income'
        label = 'Income'

    elif txn_type == 'expense':
        if category not in valid_expense_cats:
            auto_cat = auto_categorize(full_description)
            category = auto_cat if auto_cat in valid_expense_cats else 'other'

        created = Expense.objects.create(
            user=user,
            amount=amount,
            category=category,
            description=full_description or 'Bank SMS',
            date=txn_date,
            transaction_source='sms',
        )
        txn_model = 'expense'
        label = 'Expense'
        category = category.replace('_', ' ').title()

    # ── 7. Log everything ─────────────────────────────────────────────────
    if created:
        log = SmsRelayLog.objects.create(
            user=user,
            relay_message_id=msg_id,
            sender=sender,
            recipient=recipient,
            original_sms=body,
            sms_timestamp=sms_timestamp,
            parsing_status='parsed',
            parsed_type=txn_type,
            parsed_amount=amount,
            parsed_bank=bank,
            parsed_category=category if txn_type == 'expense' else source,
            transaction_created=True,
            transaction_id=created.id,
            transaction_model=txn_model,
            processed_at=timezone.now(),
        )
        confirmation = _build_confirmation(parsed)
        logger.info("SMS Relay: %s — user=%s ₨%s (log=%s)", confirmation, user.email, amount, log.id)

        return JsonResponse({
            'status': 'ok',
            'message': confirmation,
            'transaction': {
                'id': str(created.id),
                'type': txn_type,
                'amount': float(amount),
                'date': txn_date.isoformat(),
                'bank': bank,
            },
            'log_id': str(log.id),
        })
    else:
        # Shouldn't happen, but handle gracefully
        log = SmsRelayLog.objects.create(
            user=user,
            relay_message_id=msg_id,
            sender=sender,
            recipient=recipient,
            original_sms=body,
            sms_timestamp=sms_timestamp,
            parsing_status='error',
            error_message='Transaction object was not created (unknown type)',
            processed_at=timezone.now(),
        )
        return JsonResponse({
            'status': 'error',
            'message': 'Could not create transaction',
            'log_id': str(log.id),
        }, status=500)
