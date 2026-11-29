"""
SMS Gateway — receives forwarded bank SMS via Twilio/webhook, parses them,
and sends confirmation back.

This allows users to forward bank SMS to a virtual number and have them
auto-tracked.

Flow:
1. User forwards bank SMS to Twilio number
2. Twilio sends webhook to /api/transactions/sms-webhook/
3. We parse the SMS, create the transaction
4. Send confirmation SMS back via Twilio

Setup (100% free with Twilio trial):
1. Sign up at https://www.twilio.com (free $15 credits)
2. Buy a Pakistani number or use any available number
3. Set Twilio webhook URL to: https://aifinancepk.site/api/transactions/sms-webhook/
4. Set environment variables: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
"""
import os
import logging
from decimal import Decimal
from datetime import datetime
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django.utils import timezone
from django.contrib.auth import get_user_model

from whatsapp.parser import parse_whatsapp_message
from transactions.models import Income, Expense, EXPENSE_CATEGORIES
from transactions.utils import auto_categorize, extract_merchant

logger = logging.getLogger(__name__)
User = get_user_model()


def _send_sms_via_twilio(to_number: str, body: str):
    """Send SMS via Twilio API."""
    account_sid = os.getenv('TWILIO_ACCOUNT_SID', '')
    auth_token = os.getenv('TWILIO_AUTH_TOKEN', '')
    from_number = os.getenv('TWILIO_PHONE_NUMBER', '')

    if not all([account_sid, auth_token, from_number]):
        logger.warning("Twilio not configured — cannot send SMS reply")
        return False

    try:
        from twilio.rest import Client
        client = Client(account_sid, auth_token)
        message = client.messages.create(
            body=body,
            from_=from_number,
            to=to_number,
        )
        logger.info("SMS sent to %s: %s", to_number, message.sid)
        return True
    except ImportError:
        logger.error("twilio package not installed")
        return False
    except Exception as e:
        logger.error("Twilio SMS error: %s", e)
        return False


def _find_user_by_phone(phone_number: str):
    """Find a user by their phone number."""
    # Normalize: remove spaces, dashes, + prefix
    cleaned = phone_number.replace(' ', '').replace('-', '').replace('+', '')
    if cleaned.startswith('92'):
        cleaned = '0' + cleaned[2:]  # 92300... → 0300...

    # Check users with matching phone numbers
    users = User.objects.filter(phone__isnull=False).exclude(phone='')
    for user in users:
        user_phone = (user.phone or '').replace(' ', '').replace('-', '').replace('+', '')
        if user_phone.startswith('92'):
            user_phone = '0' + user_phone[2:]
        if user_phone == cleaned:
            return user
    return None


@csrf_exempt
@require_POST
def sms_webhook(request):
    """
    Twilio webhook endpoint for incoming SMS.

    Twilio sends POST with form data:
    - From: sender phone number
    - To: our Twilio number
    - Body: SMS text content

    We parse it, create a transaction, and reply with confirmation.
    """
    from_number = request.POST.get('From', '')
    to_number = request.POST.get('To', '')
    body = request.POST.get('Body', '').strip()

    if not body or not from_number:
        return HttpResponse('<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
                           content_type='text/xml', status=200)

    logger.info("SMS received from %s: %s", from_number, body[:100])

    # Find the user by phone number
    user = _find_user_by_phone(from_number)
    if not user:
        logger.warning("No user found for phone %s", from_number)
        twiml = '<?xml version="1.0" encoding="UTF-8"?><Response><Message>AI Finance: No account found for this number. Please register at aifinancepk.site</Message></Response>'
        return HttpResponse(twiml, content_type='text/xml', status=200)

    # Parse the bank SMS
    parsed = parse_whatsapp_message(body)

    if not parsed.get('is_transaction') or not parsed.get('amount'):
        # Try loose parse
        from whatsapp.parser import extract_amount, detect_transaction_type
        amount = extract_amount(body)
        if not amount:
            twiml = '<?xml version="1.0" encoding="UTF-8"?><Response><Message>AI Finance: Could not detect a transaction amount from this message. Try forwarding your bank SMS.</Message></Response>'
            return HttpResponse(twiml, content_type='text/xml', status=200)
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
        }

    # Create the transaction
    txn_type = parsed.get('type', 'expense')
    amount = Decimal(str(parsed.get('amount', 0)))
    category = parsed.get('category', 'other')
    description = parsed.get('description', body[:200])
    sender = parsed.get('sender', '')
    txn_date_str = parsed.get('date', timezone.now().strftime('%Y-%m-%d'))

    try:
        txn_date = datetime.strptime(txn_date_str, '%Y-%m-%d').date()
    except (ValueError, TypeError):
        txn_date = timezone.now().date()

    full_description = description
    if sender and sender not in ('WhatsApp', 'Unknown'):
        full_description = f"{description} — {sender}"

    # Validate category
    valid_categories = [c[0] for c in EXPENSE_CATEGORIES]
    if txn_type == 'expense' and category not in valid_categories:
        auto_cat = auto_categorize(full_description)
        category = auto_cat if auto_cat in valid_categories else 'other'

    created = None
    if txn_type == 'income':
        income_source_map = {
            'salary': 'salary', 'freelance': 'freelance', 'business': 'business',
            'investment': 'investment', 'gift': 'gift',
        }
        source = income_source_map.get(category, 'other')
        created = Income.objects.create(
            user=user, amount=amount, source=source,
            description=full_description or 'Bank SMS',
            date=txn_date, transaction_source='sms',
        )
        label = 'Income'
    elif txn_type == 'expense':
        merchant = parsed.get('merchant', '') or extract_merchant(full_description)
        created = Expense.objects.create(
            user=user, amount=amount, category=category,
            description=full_description or 'Bank SMS',
            date=txn_date, transaction_source='sms',
        )
        label = 'Expense'
        category = category.replace('_', ' ').title()

    if created:
        # Build confirmation SMS
        emoji = '💰' if txn_type == 'income' else '💸'
        balance = parsed.get('balance')
        bank = parsed.get('bank', '')

        confirmation = f"{emoji} AI Finance: {label} of ₨{amount:,.0f} tracked!"
        if bank:
            confirmation += f" ({bank})"
        if balance is not None:
            confirmation += f" Balance: ₨{balance:,.0f}"
        confirmation += f" Date: {txn_date.strftime('%d %b')}"

        # Send confirmation SMS back
        _send_sms_via_twilio(from_number, confirmation)

        # Return TwiML (Twilio XML) empty response — we already sent the reply
        twiml = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>'
        logger.info("SMS transaction created for user %s: %s ₨%s", user.email, txn_type, amount)
    else:
        twiml = '<?xml version="1.0" encoding="UTF-8"?><Response><Message>AI Finance: Could not process this transaction. Please try again.</Message></Response>'

    return HttpResponse(twiml, content_type='text/xml', status=200)
