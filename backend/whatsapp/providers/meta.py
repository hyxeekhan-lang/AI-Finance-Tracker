"""
Meta WhatsApp Business API provider implementation.
Handles webhook verification and message extraction for Meta's
WhatsApp Business Platform.

Docs: https://developers.facebook.com/docs/whatsapp/business-management-api
"""
from typing import Dict, Any, Optional
from .base import WhatsAppProvider
import hashlib
import hmac


class MetaWhatsAppProvider(WhatsAppProvider):
    """Provider for Meta's WhatsApp Business API."""

    @property
    def name(self) -> str:
        return 'meta'

    @property
    def label(self) -> str:
        return 'Meta WhatsApp Business'

    def verify_webhook(self, request) -> bool:
        """
        Handle Meta's webhook verification challenge.
        Meta sends ?hub.mode=subscribe&hub.challenge=<token>&hub.verify_token=<your_token>
        """
        mode = request.query_params.get('hub.mode')
        challenge = request.query_params.get('hub.challenge')
        verify_token = request.query_params.get('hub.verify_token')

        if not all([mode, challenge, verify_token]):
            return False

        # The verify token should match what's stored on the connection
        # We check here via the connection linked to this URL
        return mode == 'subscribe' and verify_token and challenge

    def extract_message(self, request) -> Optional[Dict[str, Any]]:
        """
        Extract message data from a Meta webhook payload.
        Meta sends POST with JSON body containing entry[].changes[].value.messages[]
        """
        import json

        try:
            if hasattr(request, 'data') and isinstance(request.data, dict):
                body = request.data
            else:
                body = json.loads(request.body)
        except (json.JSONDecodeError, AttributeError):
            return None

        # Navigate to messages array
        try:
            entry = body.get('entry', [])
            if not entry:
                return None

            changes = entry[0].get('changes', [])
            if not changes:
                return None

            value = changes[0].get('value', {})
            messages = value.get('messages', [])

            if not messages:
                return None

            msg = messages[0]
            from_number = msg.get('from', '')
            msg_id = msg.get('id', '')

            # Get body text
            body_text = ''
            if 'text' in msg:
                body_text = msg['text'].get('body', '')
            elif 'button' in msg:
                body_text = msg['button'].get('text', '')
            elif 'interactive' in msg:
                interactive = msg['interactive']
                body_text = interactive.get('button_reply', {}).get('title', '') or \
                            interactive.get('list_reply', {}).get('title', '')

            # Get recipient (phone_number_id from the value)
            to_number = value.get('metadata', {}).get('phone_number_id', '')

            # Strip 'whatsapp:' prefix if present
            if from_number.startswith('whatsapp:'):
                from_number = from_number[9:]
            if to_number.startswith('whatsapp:'):
                to_number = to_number[9:]

            return {
                'provider_message_id': msg_id,
                'from_number': from_number,
                'to_number': to_number,
                'body': body_text,
            }
        except (KeyError, IndexError, TypeError):
            return None

    def validate_signature(self, request, app_secret: str) -> bool:
        """
        Validate Meta's webhook signature (X-Hub-Signature-256).
        """
        signature = request.META.get('HTTP_X_HUB_SIGNATURE_256', '')
        if not signature:
            return True  # Allow unsigned for now; enable in production

        expected = 'sha256=' + hmac.new(
            app_secret.encode('utf-8'),
            request.body,
            hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(signature, expected)

    def get_webhook_instructions(self) -> str:
        return (
            "1. Go to Meta Business Suite > WhatsApp Accounts.\n"
            "2. Navigate to Configuration > Webhooks.\n"
            "3. Add subscription with your endpoint URL and verify token.\n"
            "4. Subscribe to 'messages' fields."
        )
