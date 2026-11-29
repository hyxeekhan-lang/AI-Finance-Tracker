"""
Stripe adapter — debit/credit card payments.

Stripe is a real, well-documented gateway, so this adapter implements the full
create / verify / webhook / refund flow. It is only "configured" (and therefore
only offered) when `STRIPE_SECRET_KEY` is present. Amounts are handled in the
currency's minor unit (PKR -> paisa, `amount * 100`).

Note for the AI Finance PK context: Stripe does not currently onboard
Pakistan-registered merchants directly for card acceptance, and it does not
cover Raast P2M / JazzCash / EasyPaisa. It is included as one concrete card
adapter; the Raast/wallet coverage belongs to a local aggregator adapter (see
the architecture notes in payment_service.py).
"""
import os
import stripe

from decimal import Decimal

from .base import (
    PaymentProvider,
    ProviderNotConfigured,
    CheckoutData,
    WebhookPayload,
)


class StripeProvider(PaymentProvider):
    name = 'stripe'

    def __init__(self):
        self.secret_key = os.getenv('STRIPE_SECRET_KEY', '').strip()
        self.webhook_secret = os.getenv('STRIPE_WEBHOOK_SECRET', '').strip()
        self.frontend_url = os.getenv('FRONTEND_URL', 'https://aifinancepk.site').rstrip('/')
        if self.secret_key:
            stripe.api_key = self.secret_key

    def is_configured(self) -> bool:
        # A real key is required. Test keys are acceptable for sandbox.
        return bool(self.secret_key)

    def get_available_methods(self):
        return ['card']

    def create_order(self, payment, plan_config, method):
        if not self.is_configured():
            raise ProviderNotConfigured(self.name)
        if method != 'card':
            from .base import UnsupportedMethod
            raise UnsupportedMethod(method)

        amount_minor = int((Decimal(plan_config['amount']) * 100).to_integral_value())
        product_name = 'AI Finance Tracker {name}'.format(name=plan_config['name'])

        try:
            session = stripe.checkout.Session.create(
                payment_method_types=['card'],
                mode='subscription',
                line_items=[{
                    'price_data': {
                        'currency': plan_config['currency'].lower(),
                        'product_data': {'name': product_name},
                        'unit_amount': amount_minor,
                        'recurring': {'interval': 'month'},
                    },
                    'quantity': 1,
                }],
                customer_email=payment.user.email,
                metadata={
                    'order_id': payment.order_id,
                    'user_id': str(payment.user_id),
                    'plan': payment.plan,
                },
                success_url=f"{self.frontend_url}/pricing?payment=success&order_id={payment.order_id}",
                cancel_url=f"{self.frontend_url}/pricing?payment=cancelled&order_id={payment.order_id}",
            )
        except stripe.error.StripeError as e:
            raise ProviderNotConfigured('stripe: %s' % (e,))

        return CheckoutData(
            redirect_url=session.url or '',
            provider_transaction_id=session.id,
            method='card',
            extra={'session_id': session.id},
        )

    def verify_payment(self, payment) -> bool:
        """Re-query Stripe for the checkout session rather than trusting the webhook."""
        if not self.is_configured():
            return False
        try:
            session = stripe.checkout.Session.retrieve(payment.provider_transaction_id)
        except stripe.error.StripeError:
            return False
        return bool(session and getattr(session, 'payment_status', '') == 'paid')

    def parse_webhook(self, request) -> WebhookPayload:
        if not self.webhook_secret:
            raise ProviderNotConfigured('stripe webhook secret missing')
        payload = request.body
        sig_header = request.headers.get('Stripe-Signature', '')
        try:
            event = stripe.Webhook.construct_event(payload, sig_header, self.webhook_secret)
        except (ValueError, stripe.error.SignatureVerificationError):
            raise ProviderNotConfigured('stripe: invalid signature')

        event_type = event.get('type', '')
        data = event.get('data', {})
        obj = data.get('object', {})
        meta = obj.get('metadata', {}) or {}
        order_id = meta.get('order_id', '')
        amount_major = Decimal(str(obj.get('amount_total', 0))) / 100 if obj.get('amount_total') else ''
        status = 'pending'
        if event_type == 'checkout.session.completed':
            status = 'paid'
        elif event_type == 'checkout.session.async_payment_failed':
            status = 'failed'
        elif event_type == 'charge.refunded':
            status = 'refunded'

        return WebhookPayload(
            provider=self.name,
            event_id=event.get('id', ''),
            order_id=order_id,
            provider_transaction_id=obj.get('id', ''),
            amount=str(amount_major) if amount_major != '' else '',
            currency=(obj.get('currency', '') or 'PKR').upper(),
            status=status,
            raw={'event_type': event_type, 'object': obj},
        )

    def refund_payment(self, payment, amount=None):
        if not self.is_configured():
            raise ProviderNotConfigured(self.name)
        stripe.Refund.create(payment_intent=payment.provider_transaction_id)
