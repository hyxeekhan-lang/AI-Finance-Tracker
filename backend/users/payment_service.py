"""
Service layer for the provider-agnostic subscription system.

Responsibilities:
- Resolve plan amounts from backend config (never trust the client amount).
- Create orders through whichever provider is configured.
- Activate / check / renew / deactivate subscriptions.
- Idempotently process provider webhooks (a replayed event never fires twice).

Nothing here imports a specific gateway — everything goes through the provider
abstraction (users.payment_providers).
"""
import uuid
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from .payment_models import Payment, Subscription, WebhookEvent
from .payment_providers import (
    get_provider,
    InvalidPlan,
    PaymentUnavailable,
    UnsupportedMethod,
)

# Backend-controlled price list — the single source of truth.
# The client only ever sends a plan_id; amounts are resolved here and never from
# the request body. (Pricing is a business decision; keep in sync with the
# Pricing page. See final report note re: page-vs-charge discrepancy.)
PLANS = {
    'pro': {'name': 'Pro', 'amount': Decimal('499.00'), 'currency': 'PKR'},
    'team': {'name': 'Team', 'amount': Decimal('999.00'), 'currency': 'PKR'},
}

PLAN_PERIOD_DAYS = 30
TRIAL_DAYS = 14


def _now():
    return timezone.now()


class SubscriptionService:
    """Premium access is decided here, server-side — never by the frontend."""

    @staticmethod
    def is_subscription_active(user) -> bool:
        """Check if user has an active subscription (including trial)."""
        try:
            sub = user.subscription
        except Subscription.DoesNotExist:
            # Fall back to the legacy flag so existing Pro users aren't locked out.
            return bool(getattr(user, 'is_pro', False))
        return sub.is_active

    @staticmethod
    def is_trial_active(user) -> bool:
        """Check if user is currently on a trial."""
        try:
            sub = user.subscription
            return sub.status == 'trialing' and sub.is_active
        except Subscription.DoesNotExist:
            return False

    @staticmethod
    def start_trial(user, plan='pro'):
        """Start a 14-day trial for a new user."""
        with transaction.atomic():
            sub, created = Subscription.objects.get_or_create(
                user=user,
                defaults={
                    'plan': plan,
                    'status': 'trialing',
                    'trial_ends_at': _now() + timedelta(days=TRIAL_DAYS),
                },
            )
            if not created:
                if sub.status != 'trialing':
                    # User already had a subscription, don't start a new trial
                    return sub
                # Already trialing, just return existing
                return sub

            user.is_pro = True
            if not user.pro_since:
                user.pro_since = _now()
            user.save(update_fields=['is_pro', 'pro_since'])
            return sub

    @staticmethod
    def activate(user, plan, provider='', provider_subscription_id=''):
        """Activate a paid subscription (ends any trial)."""
        with transaction.atomic():
            sub, created = Subscription.objects.get_or_create(
                user=user,
                defaults={
                    'plan': plan,
                    'status': 'active',
                    'provider': provider,
                    'provider_subscription_id': provider_subscription_id,
                    'expires_at': _now() + timedelta(days=PLAN_PERIOD_DAYS),
                },
            )
            if not created:
                # Renewal/upgrade: extend from current expiry
                base = sub.expires_at if (sub.expires_at and sub.expires_at > _now()) else _now()
                sub.plan = plan
                sub.status = 'active'
                if provider:
                    sub.provider = provider
                if provider_subscription_id:
                    sub.provider_subscription_id = provider_subscription_id
                sub.expires_at = base + timedelta(days=PLAN_PERIOD_DAYS)
                sub.trial_ends_at = None
                sub.save()

            user.is_pro = True
            if not user.pro_since:
                user.pro_since = _now()
            user.save(update_fields=['is_pro', 'pro_since'])
            return sub

    @staticmethod
    def deactivate(user, reason=''):
        try:
            sub = user.subscription
        except Subscription.DoesNotExist:
            sub = None
        if sub:
            sub.status = 'cancelled'
            if reason:
                sub.cancel_reason = reason
            sub.save(update_fields=['status', 'cancel_reason', 'updated_at'])
        user.is_pro = False
        user.save(update_fields=['is_pro'])

    @staticmethod
    def get_subscription_status(user) -> dict:
        """Get detailed subscription status for API responses."""
        try:
            sub = user.subscription
        except Subscription.DoesNotExist:
            return {
                'plan': 'free',
                'status': 'inactive',
                'is_active': False,
                'is_trial': False,
                'days_remaining': 0,
                'expires_at': None,
                'trial_ends_at': None,
            }

        is_active = sub.is_active
        is_trial = sub.status == 'trialing'

        from django.utils import timezone
        days_remaining = 0
        if is_active:
            if is_trial and sub.trial_ends_at:
                days_remaining = max(0, (sub.trial_ends_at - timezone.now()).days)
            elif sub.expires_at:
                days_remaining = max(0, (sub.expires_at - timezone.now()).days)

        return {
            'plan': sub.plan,
            'status': sub.status,
            'is_active': is_active,
            'is_trial': is_trial,
            'days_remaining': days_remaining,
            'expires_at': sub.expires_at,
            'trial_ends_at': sub.trial_ends_at,
            'provider': sub.provider,
        }


class PaymentService:
    @staticmethod
    def create_order(user, plan_id, method, provider_override=None):
        """Create a pending order for the user and hand it to the provider.

        Raises PaymentUnavailable when no gateway is configured (the checkout
        reports it cleanly and NO Payment row / fake transaction is created).

        :param provider_override: Force a specific provider (e.g. 'safepay')
                                  instead of the globally-configured one.
        """
        plan = PLANS.get(plan_id)
        if not plan:
            raise InvalidPlan('Invalid plan')

        if provider_override:
            from .payment_providers.registry import PROVIDERS
            provider_cls = PROVIDERS.get(provider_override)
            if provider_cls:
                provider = provider_cls()
                if not provider.is_configured():
                    raise PaymentUnavailable(f'{provider_override} is not configured.')
            else:
                raise PaymentUnavailable(f'Unknown provider: {provider_override}')
        else:
            provider = get_provider()
            if not provider.is_configured():
                raise PaymentUnavailable('Online payment is currently unavailable.')

        if method not in provider.get_available_methods():
            raise UnsupportedMethod('Payment method not available: %s' % method)

        order_id = 'ord_%s' % uuid.uuid4().hex[:16]
        payment = Payment.objects.create(
            user=user,
            amount=plan['amount'],
            currency=plan['currency'],
            payment_method=method,
            status='pending',
            order_id=order_id,
            provider=provider.name,
            transaction_id='%s_%s' % (provider.name, uuid.uuid4().hex[:12]),
            plan=plan_id,
        )
        checkout = provider.create_order(payment, plan, method)
        payment.provider_transaction_id = checkout.provider_transaction_id or ''
        payment.redirect_url = checkout.redirect_url or ''
        payment.save(update_fields=['provider_transaction_id', 'redirect_url'])
        return payment, checkout

    @staticmethod
    def status_for(user, order_id):
        """Return a safe status object for a given order (auth-scoped to user)."""
        payment = Payment.objects.filter(user=user, order_id=order_id).first()
        if not payment:
            return None
        return {
            'order_id': payment.order_id,
            'status': payment.status,
            'amount': str(payment.amount),
            'currency': payment.currency,
            'plan': payment.plan,
            'provider': payment.provider,
            'created_at': payment.created_at,
            'completed_at': payment.completed_at,
        }

    @staticmethod
    def refund(payment, amount=None):
        provider = get_provider()
        if not provider.is_configured():
            raise PaymentUnavailable('No refund-capable provider configured.')
        provider.refund_payment(payment, amount)
        payment.status = 'refunded'
        payment.refunded_at = _now()
        payment.save(update_fields=['status', 'refunded_at'])
        SubscriptionService.deactivate(payment.user, 'Refunded')


class VerificationService:
    """Idempotent, server-side webhook/IPN processing."""

    @staticmethod
    def process_webhook(payload):
        provider = get_provider()
        event_id = payload.event_id or payload.order_id or 'unknown'
        with transaction.atomic():
            event, created = WebhookEvent.objects.get_or_create(
                provider=payload.provider,
                event_id=event_id,
                defaults={
                    'event_type': (payload.raw or {}).get('event_type', ''),
                    'payload': payload.raw,
                    'processed': False,
                },
            )
            # A webhook we have already recorded (replayed by the gateway) is
            # ignored safely — the unique constraint makes this race-safe too.
            if not created or event.processed:
                return {'duplicate': True, 'event_id': event_id}

            payment = Payment.objects.filter(order_id=payload.order_id).first()
            if not payment:
                event.processed = True
                event.save()
                return {'ignored': True, 'reason': 'order_not_found', 'event_id': event_id}

            # Validate amount + currency from the provider, never the client.
            if payload.amount:
                if Decimal(payload.amount) != payment.amount:
                    return {'invalid': True, 'reason': 'amount_mismatch', 'event_id': event_id}
                if payload.currency and payload.currency.upper() != payment.currency.upper():
                    return {'invalid': True, 'reason': 'currency_mismatch', 'event_id': event_id}

            result = VerificationService._fulfil(payment, payload, provider)
            if result.get('fulfilled'):
                event.processed = True
                event.processed_at = _now()
                event.save()
            return {'event_id': event_id, **result}

    @staticmethod
    def _fulfil(payment, payload, provider):
        if payload.status == 'paid':
            # Independently confirm with the gateway where supported rather than
            # trusting the webhook body alone.
            if provider.verify_payment(payment):
                payment.status = 'completed'
                payment.completed_at = _now()
                payment.webhook_verified = True
                payment.save(update_fields=['status', 'completed_at', 'webhook_verified'])
                SubscriptionService.activate(
                    payment.user, payment.plan, payload.provider, payload.provider_transaction_id)

                # Generate invoice for successful Pro/Team payment
                try:
                    VerificationService._generate_invoice(payment)
                except Exception:
                    pass  # Don't fail the webhook if invoice generation fails

                return {'fulfilled': True, 'outcome': 'activated'}
            return {'fulfilled': False, 'outcome': 'verification_failed'}

        if payload.status == 'failed':
            payment.mark_failed()
            return {'fulfilled': True, 'outcome': 'failed'}
        if payload.status in ('cancelled', 'expired'):
            payment.status = payload.status
            payment.save(update_fields=['status'])
            return {'fulfilled': True, 'outcome': payload.status}
        if payload.status == 'refunded':
            payment.status = 'refunded'
            payment.refunded_at = _now()
            payment.save(update_fields=['status', 'refunded_at'])
            SubscriptionService.deactivate(payment.user, 'Refunded')
            return {'fulfilled': True, 'outcome': 'refunded'}

        return {'fulfilled': False, 'outcome': 'unhandled_status'}

    @staticmethod
    def _generate_invoice(payment):
        """Generate an invoice for a completed payment."""
        from .payment_models import Invoice
        import uuid
        from django.utils import timezone

        # Only generate invoices for Pro/Team plans
        if payment.plan not in ('pro', 'team'):
            return

        # Check if invoice already exists (idempotency)
        if hasattr(payment, 'invoice'):
            return

        invoice_number = f"INV-{payment.user.id.hex[:8].upper()}-{payment.created_at.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

        Invoice.objects.create(
            user=payment.user,
            payment=payment,
            invoice_number=invoice_number,
            # pdf_url can be populated later if PDF generation is added
        )
