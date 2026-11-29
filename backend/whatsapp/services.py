"""
WhatsApp services: message processing, idempotency, and transaction creation.
"""
import logging
import requests
from datetime import datetime
from decimal import Decimal
from typing import Dict, Any, Optional
from django.utils import timezone

from whatsapp.models import (
    WhatsAppConnection,
    WhatsAppMessage,
    WhatsAppTransaction,
)
from whatsapp.parser import parse_whatsapp_message
from whatsapp.providers import registry

from transactions.models import Income, Expense, TRANSACTION_SOURCES

logger = logging.getLogger(__name__)


def _send_whatsapp_reply(connection, to_number: str, text: str):
    """
    Send a WhatsApp reply message via Meta Business API.
    FREE — Meta doesn't charge for messages within the 24h service window.
    """
    if not connection.phone_number_id or not to_number:
        logger.warning("Cannot send reply: missing phone_number_id or to_number")
        return False

    # Get access token from connection or environment
    import os
    access_token = os.getenv('WHATSAPP_ACCESS_TOKEN', '')
    if not access_token:
        # Try to get from connection metadata
        access_token = getattr(connection, 'access_token', '') or ''

    if not access_token:
        logger.warning("Cannot send reply: no WhatsApp access token configured")
        return False

    url = f"https://graph.facebook.com/v18.0/{connection.phone_number_id}/messages"
    headers = {
        'Authorization': f'Bearer {access_token}',
        'Content-Type': 'application/json',
    }
    payload = {
        'messaging_product': 'whatsapp',
        'to': to_number,
        'type': 'text',
        'text': {'body': text},
    }

    try:
        resp = requests.post(url, json=payload, headers=headers, timeout=10)
        if resp.status_code in (200, 201):
            logger.info("WhatsApp reply sent to %s", to_number)
            return True
        else:
            logger.warning("WhatsApp reply failed (%s): %s", resp.status_code, resp.text[:200])
            return False
    except Exception as e:
        logger.error("WhatsApp reply error: %s", e)
        return False


def _build_confirmation_message(parsed: Dict[str, Any]) -> str:
    """Build a friendly confirmation message after parsing a bank SMS."""
    txn_type = parsed.get('type', 'expense')
    amount = parsed.get('amount', 0)
    category = parsed.get('category', 'other')
    merchant = parsed.get('merchant', '')
    bank = parsed.get('bank', '')
    balance = parsed.get('balance')

    emoji = '💰' if txn_type == 'income' else '💸'
    label = 'Income' if txn_type == 'income' else 'Expense'
    cat_label = category.replace('_', ' ').title()

    lines = [f"{emoji} *{label} Tracked!*"]
    lines.append(f" Amount: *₨{amount:,.0f}*")

    if merchant:
        lines.append(f" Merchant: {merchant}")
    if cat_label and cat_label != 'Other':
        lines.append(f" Category: {cat_label}")
    if bank:
        lines.append(f" Bank: {bank}")
    if balance is not None:
        lines.append(f" Balance: ₨{balance:,.0f}")
    lines.append(f" Date: {timezone.now().strftime('%d %b %Y')}")
    lines.append("")
    lines.append("✅ Transaction saved to your AI Finance Tracker")

    return "\n".join(lines)


class WhatsAppMessageService:
    """
    Service layer for processing inbound WhatsApp messages.
    Handles idempotency, message parsing, and transaction creation.
    """

    def process_webhook_message(self, connection: WhatsAppConnection, message_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Process a message received via webhook.

        Args:
            connection: The WhatsAppConnection this message belongs to
            message_data: Dict with keys: provider_message_id, from_number,
                         to_number, body

        Returns:
            Dict with processing result: {success: bool, transaction: dict | None, message: str}
        """
        provider_message_id = message_data.get('provider_message_id', '')
        from_number = message_data.get('from_number', '')
        to_number = message_data.get('to_number', '')
        body = message_data.get('body', '')

        if not all([provider_message_id, body, from_number]):
            return {'success': False, 'message': 'Invalid message data: missing required fields'}

        # --- Idempotency: check if we already processed this message ---
        existing = WhatsAppMessage.objects.filter(
            connection=connection,
            provider_message_id=provider_message_id,
        ).first()

        if existing and existing.processed:
            logger.info(
                "Duplicate WhatsApp message %s — already processed",
                provider_message_id,
            )
            return {
                'success': True,
                'message': 'Message already processed (duplicate suppressed)',
                'message_id': str(existing.id),
                'transaction_created': existing.transaction_created,
            }

        # Create or retrieve the message record
        if existing:
            whatsapp_message = existing
        else:
            whatsapp_message = WhatsAppMessage.objects.create(
                connection=connection,
                user=connection.user,
                provider_message_id=provider_message_id,
                from_number=from_number,
                to_number=to_number,
                body=body,
            )

        # --- Parse the message ---
        parsed = parse_whatsapp_message(body)

        if not parsed.get('is_transaction'):
            # Not a transaction message — just mark as processed
            whatsapp_message.transaction_type = 'unknown'
            whatsapp_message.processed = True
            whatsapp_message.processed_at = timezone.now()
            whatsapp_message.save(update_fields=['transaction_type', 'processed', 'processed_at'])

            return {
                'success': True,
                'message': 'Message received but not recognised as a transaction',
                'message_id': str(whatsapp_message.id),
                'transaction_created': False,
                'parsed': parsed,
            }

        # Update message with parsed data
        whatsapp_message.transaction_type = parsed.get('type', 'unknown')
        whatsapp_message.parsed_amount = Decimal(str(parsed['amount']))
        whatsapp_message.parsed_category = parsed.get('category', 'other')
        whatsapp_message.parsed_description = parsed.get('description', '')
        if parsed.get('date'):
            try:
                whatsapp_message.parsed_date = datetime.strptime(parsed['date'], '%Y-%m-%d').date()
            except (ValueError, TypeError):
                whatsapp_message.parsed_date = timezone.now().date()
        whatsapp_message.processed = True
        whatsapp_message.processed_at = timezone.now()
        whatsapp_message.save(update_fields=[
            'transaction_type', 'parsed_amount', 'parsed_category',
            'parsed_description', 'parsed_date', 'processed', 'processed_at',
        ])

        # --- Create the actual Income or Expense record ---
        try:
            transaction = self._create_transaction(connection.user, whatsapp_message, parsed)
            if transaction:
                whatsapp_message.transaction_created = True
                whatsapp_message.transaction_created_at = timezone.now()
                whatsapp_message.save(update_fields=['transaction_created', 'transaction_created_at'])

                # Send confirmation reply to the user
                try:
                    reply_text = _build_confirmation_message(parsed)
                    _send_whatsapp_reply(connection, from_number, reply_text)
                except Exception as reply_err:
                    logger.warning("Failed to send WhatsApp confirmation: %s", reply_err)

                return {
                    'success': True,
                    'message': 'Transaction created from WhatsApp message',
                    'message_id': str(whatsapp_message.id),
                    'transaction_created': True,
                    'transaction': {
                        'id': str(transaction.id),
                        'type': transaction._meta.model_name,
                        'amount': float(transaction.amount),
                    },
                    'parsed': parsed,
                }
        except Exception as e:
            logger.error("Failed to create transaction from WhatsApp message: %s", e)
            whatsapp_message.error_message = str(e)
            whatsapp_message.save(update_fields=['error_message'])

            return {
                'success': False,
                'message': f'Failed to create transaction: {e}',
                'message_id': str(whatsapp_message.id),
                'transaction_created': False,
                'parsed': parsed,
            }

        return {
            'success': True,
            'message': 'Message parsed but no transaction created',
            'message_id': str(whatsapp_message.id),
            'transaction_created': False,
            'parsed': parsed,
        }

    def _create_transaction(self, user, whatsapp_message: WhatsAppMessage, parsed: Dict[str, Any]):
        """
        Create an Income or Expense record from parsed WhatsApp data.
        Returns the created model instance, or None.
        """
        txn_type = parsed.get('type')
        amount = Decimal(str(parsed['amount']))
        txn_date = parsed.get('date', timezone.now().strftime('%Y-%m-%d'))

        # Parse date
        try:
            txn_date_obj = datetime.strptime(txn_date, '%Y-%m-%d').date()
        except (ValueError, TypeError):
            txn_date_obj = timezone.now().date()

        description = parsed.get('description', '')
        category = parsed.get('category', 'other')

        # Build a rich description including sender
        sender = parsed.get('sender', '')
        full_description = description
        if sender and sender != 'WhatsApp':
            full_description = f"{description} — {sender}"

        # Create Income or Expense
        if txn_type == 'income':
            # Map category to Income's source choices
            income_source_map = {
                'salary': 'salary',
                'freelance': 'freelance',
                'business': 'business',
                'investment': 'investment',
                'gift': 'gift',
            }
            source_value = income_source_map.get(category, 'other')

            income = Income.objects.create(
                user=user,
                amount=amount,
                source=source_value,
                description=full_description or sender or 'WhatsApp transaction',
                date=txn_date_obj,
                transaction_source='whatsapp',
            )

            # Log the WhatsAppTransaction link
            WhatsAppTransaction.objects.create(
                message=whatsapp_message,
                user=user,
                transaction_type='income',
                transaction_id=income.id,
                amount=amount,
                description=full_description,
                category_or_source=source_value,
                date=txn_date_obj,
            )

            return income

        elif txn_type == 'expense':
            # Category is already an expense category
            valid_expense_categories = [c[0] for c in Income._meta.get_field('category').choices] if hasattr(Income, 'category') else []

            from transactions.models import EXPENSE_CATEGORIES
            valid_categories = [c[0] for c in EXPENSE_CATEGORIES]
            if category not in valid_categories:
                category = 'other'

            expense = Expense.objects.create(
                user=user,
                amount=amount,
                category=category,
                description=full_description or sender or 'WhatsApp transaction',
                date=txn_date_obj,
                transaction_source='whatsapp',
            )

            WhatsAppTransaction.objects.create(
                message=whatsapp_message,
                user=user,
                transaction_type='expense',
                transaction_id=expense.id,
                amount=amount,
                description=full_description,
                category_or_source=category,
                date=txn_date_obj,
            )

            return expense

        return None


class WhatsAppConnectionService:
    """
    Service layer for managing WhatsApp connections / provider interactions.
    """

    def verify_webhook(self, connection: WhatsAppConnection, request) -> bool:
        """
        Delegate webhook verification to the appropriate provider.
        """
        provider = registry.get(connection.provider)
        if not provider:
            logger.error("Unknown provider '%s' for connection %s", connection.provider, connection.id)
            return False

        return provider.verify_webhook(request)

    def extract_message(self, connection: WhatsAppConnection, request) -> Optional[Dict[str, Any]]:
        """
        Delegate message extraction to the appropriate provider.
        """
        provider = registry.get(connection.provider)
        if not provider:
            logger.error("Unknown provider '%s' for connection %s", connection.provider, connection.id)
            return None

        return provider.extract_message(request)

    def get_webhook_url(self, connection: WhatsAppConnection) -> str:
        """
        Generate the webhook URL for this connection.
        """
        # The webhook URL should point to the per-connection webhook endpoint
        # e.g., /api/whatsapp/webhook/<connection_id>/
        from django.urls import reverse
        return reverse('whatsapp:connection-webhook', kwargs={'connection_id': connection.id})

    def generate_webhook_token(self) -> str:
        """Generate a secure random token for webhook verification."""
        import secrets
        return secrets.token_urlsafe(32)

    def create_connection(self, user, provider: str = 'meta', **kwargs) -> WhatsAppConnection:
        """
        Create a new WhatsApp connection for a user.
        """
        provider_instance = registry.get(provider)
        if not provider_instance:
            raise ValueError(f"Unknown provider: {provider}")

        webhook_token = self.generate_webhook_token()

        connection = WhatsAppConnection.objects.create(
            user=user,
            provider=provider,
            webhook_token=webhook_token,
            app_secret=kwargs.pop('app_secret', ''),
            **kwargs,
        )

        return connection


# Singleton-like service instances
message_service = WhatsAppMessageService()
connection_service = WhatsAppConnectionService()
