"""
Safepay adapter — card payments via Safepay gateway (sandbox/test mode).

Safepay is a Pakistani payment gateway that supports card payments.
This adapter implements the flow documented in the official Safepay Python SDK:

1. Create a payment tracker via POST /order/v1/init
2. Build a hosted checkout URL with the tracker token (beacon)
3. Handle webhooks for payment/subscription status

Sandbox environment: https://sandbox.api.getsafepay.com
Production: https://api.getsafepay.com

Amounts are in the currency's minor unit (PKR -> paisa, amount * 100).
"""
import hashlib
import hmac
import json
import logging
import os
import uuid
from decimal import Decimal

import requests

from .base import (
    PaymentProvider,
    ProviderNotConfigured,
    CheckoutData,
    WebhookPayload,
)

logger = logging.getLogger('payments.safepay')


class SafepayProvider(PaymentProvider):
    name = 'safepay'

    def __init__(self):
        self.api_key = os.getenv('SAFEPAY_API_KEY', '').strip()
        self.webhook_secret = os.getenv('SAFEPAY_WEBHOOK_SECRET', '').strip()
        self.environment = os.getenv('SAFEPAY_ENVIRONMENT', 'sandbox').strip()
        # API base URLs — match the official Safepay Python SDK constants
        if self.environment == 'production':
            self.api_host = 'https://api.getsafepay.com'
            self.checkout_base = 'https://getsafepay.com/checkout/pay'
        else:
            self.api_host = 'https://sandbox.api.getsafepay.com'
            self.checkout_base = 'https://sandbox.api.getsafepay.com/checkout/pay'
        self.frontend_url = os.getenv(
            'FRONTEND_URL', 'https://aifinancepk.site'
        ).rstrip('/')

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def get_available_methods(self):
        if self.is_configured():
            return ['card']
        return []

    # ── Express Checkout flow (matches official Safepay Python SDK) ─────

    def create_order(self, payment, plan_config, method):
        """Create a Safepay payment tracker and return the hosted checkout URL.

        Flow (from the official safepay-python SDK):
        1. POST /order/v1/init  →  returns a tracker token
        2. Build checkout URL:  {checkout_base}?beacon={token}&...
        """
        if not self.is_configured():
            raise ProviderNotConfigured(self.name)
        if method != 'card':
            raise ProviderNotConfigured(f'safepay: unsupported method {method}')

        try:
            amount_minor = int(Decimal(plan_config['amount']) * 100)

            # Step 1: Create payment tracker via /order/v1/init
            # Matches the SDK: Payments.create_payment() → POST /order/v1/init
            init_url = f'{self.api_host}/order/v1/init'
            payload = {
                'amount': amount_minor,
                'client': self.api_key,
                'currency': plan_config['currency'],
                'environment': self.environment,
            }
            logger.info('Safepay creating payment: amount=%s %s',
                        amount_minor, plan_config['currency'])

            resp = requests.post(init_url, json=payload, timeout=30,
                                 headers={'Content-Type': 'application/json',
                                          'Accept': 'text/plain'})
            resp.raise_for_status()
            data = resp.json()

            # Extract tracker token — SDK returns data['data']['token']
            tracker_token = (data.get('data', {}).get('token')
                             or data.get('token', ''))
            if not tracker_token:
                logger.error('Safepay no token in response: %s', data)
                raise ProviderNotConfigured(
                    'safepay: no tracker token returned')

            logger.info('Safepay tracker created: %s',
                        tracker_token[:16] if tracker_token else 'none')

            # Step 2: Build checkout URL
            # Matches the SDK: Checkout.create_checkout()
            order_id = payment.order_id
            checkout_url = (
                f'{self.checkout_base}'
                f'?beacon={tracker_token}'
                f'&cancel_url={self.frontend_url}/pricing?payment=cancelled'
                f'&env={self.environment}'
                f'&order_id={order_id}'
                f'&redirect_url={self.frontend_url}/pricing?payment=success'
                f'&source=custom'
                f'&webhooks=true'
            )

            return CheckoutData(
                redirect_url=checkout_url,
                provider_transaction_id=tracker_token,
                method='card',
                extra={
                    'tracker_token': tracker_token,
                    'order_id': order_id,
                },
            )
        except requests.RequestException as e:
            logger.error('Safepay API error during checkout: %s', e)
            raise ProviderNotConfigured(f'safepay: {e}')

    def verify_payment(self, payment) -> bool:
        """Query Safepay to verify payment status."""
        if not self.is_configured():
            return False
        tracker = payment.provider_transaction_id
        if not tracker:
            return False
        try:
            url = f'{self.api_host}/reporter/api/v1/payments/{tracker}'
            headers = {'Authorization': f'Bearer {self.api_key}'}
            resp = requests.get(url, headers=headers, timeout=30)
            resp.raise_for_status()
            data = resp.json()
            state = data.get('state', '')
            return state == 'TRACKER_ENDED'
        except requests.RequestException:
            return False

    def parse_webhook(self, request) -> WebhookPayload:
        """Authenticate and normalise an incoming Safepay webhook.

        Safepay sends webhooks with an HMAC-SHA512 signature in the
        x-sfpy-signature header. The signature is computed over the JSON
        body using the webhook shared secret.

        This matches the official SDK: Verify.webhook() →
            hmac.new(webhookSecret, json.dumps(body['data']), sha512)
        """
        if not self.webhook_secret:
            raise ProviderNotConfigured('safepay webhook secret missing')

        signature = request.headers.get('x-sfpy-signature', '')
        if not signature:
            raise ProviderNotConfigured('safepay: missing x-sfpy-signature header')

        # Parse the request body
        try:
            raw_body = request.body
            if isinstance(raw_body, bytes):
                raw_body = raw_body.decode('utf-8')
            payload_data = json.loads(raw_body)
        except (json.JSONDecodeError, TypeError):
            raise ProviderNotConfigured('safepay: invalid JSON payload')

        # Verify HMAC-SHA512 — matches the official SDK exactly:
        #   secret = config['webhookSecret']
        #   payload = json.dumps(body['data'], separators=(',', ':'))
        #   computed = hmac.new(secret, payload, sha512).hexdigest()
        body_data = payload_data.get('data', {})
        signing_payload = json.dumps(body_data, separators=(',', ':'))
        computed = hmac.new(
            self.webhook_secret.encode('utf-8'),
            signing_payload.encode('utf-8'),
            hashlib.sha512,
        ).hexdigest()

        if not hmac.compare_digest(computed, signature):
            raise ProviderNotConfigured('safepay: invalid webhook signature')

        # Extract fields from the webhook payload
        event_type = payload_data.get('type', '')
        event_token = payload_data.get('token', '')

        # order_id lives in data.metadata if we put it there during create_order
        order_id = ''
        metadata = body_data.get('metadata', {})
        if isinstance(metadata, dict):
            order_id = metadata.get('order_id', '')

        # Map Safepay event types to our internal status
        status = 'pending'
        if event_type in ('payment.succeeded', 'subscription.payment.succeeded'):
            status = 'paid'
        elif event_type in ('payment.failed', 'subscription.payment.failed'):
            status = 'failed'
        elif event_type in ('subscription.canceled', 'subscription.ended'):
            status = 'cancelled'
        elif event_type in ('subscription.paused',):
            status = 'cancelled'

        # Amount from Safepay is in paisa (minor unit)
        amount = ''
        raw_amount = body_data.get('amount', 0)
        if raw_amount:
            amount = str(Decimal(str(raw_amount)) / 100)

        return WebhookPayload(
            provider=self.name,
            event_id=event_token,
            order_id=order_id,
            provider_transaction_id=body_data.get('id', ''),
            amount=amount,
            currency=(body_data.get('currency', '') or 'PKR').upper(),
            status=status,
            raw=payload_data,
        )
