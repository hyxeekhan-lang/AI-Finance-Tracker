from django.db import models
from django.utils import timezone
import uuid
from datetime import timedelta


class Subscription(models.Model):
    """Track user subscriptions"""
    PLANS = [
        ('free', 'Free'),
        ('pro', 'Pro - ₨499/month'),
        ('team', 'Team - ₨999/month'),
    ]

    STATUS = [
        ('active', 'Active'),
        ('cancelled', 'Cancelled'),
        ('expired', 'Expired'),
        ('pending', 'Pending'),
        ('trialing', 'Trialing'),  # 14-day free trial
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField('User', on_delete=models.CASCADE, related_name='subscription')
    plan = models.CharField(max_length=20, choices=PLANS, default='free')
    status = models.CharField(max_length=20, choices=STATUS, default='pending')
    provider = models.CharField(max_length=40, blank=True, default='')
    provider_subscription_id = models.CharField(max_length=255, blank=True, default='')
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    trial_ends_at = models.DateTimeField(null=True, blank=True)  # For 14-day trial
    cancel_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'subscriptions'

    def __str__(self):
        return f"{self.user.email} - {self.plan} ({self.status})"

    @property
    def is_active(self):
        """Check if subscription is currently active (including trial).

        Does NOT modify state - use expire_subscriptions management command
        or SubscriptionService to handle expiration transitions.
        """
        from django.utils import timezone
        if self.status == 'active':
            if self.expires_at and self.expires_at < timezone.now():
                return False
            return True
        if self.status == 'trialing':
            if self.trial_ends_at and self.trial_ends_at < timezone.now():
                return False
            return True
        return False

    @property
    def is_trial(self):
        return self.status == 'trialing'

    @property
    def days_until_trial_ends(self):
        if self.status == 'trialing' and self.trial_ends_at:
            from django.utils import timezone
            delta = self.trial_ends_at - timezone.now()
            return max(0, delta.days)
        return 0

    def start_trial(self, plan='pro', days=14):
        """Start a 14-day trial for the given plan."""
        from django.utils import timezone
        from datetime import timedelta
        self.plan = plan
        self.status = 'trialing'
        self.trial_ends_at = timezone.now() + timedelta(days=days)
        self.save(update_fields=['plan', 'status', 'trial_ends_at', 'updated_at'])

        # Update user pro_since for trial period
        self.user.is_pro = True
        if not self.user.pro_since:
            self.user.pro_since = timezone.now()
        self.user.save(update_fields=['is_pro', 'pro_since'])

    def renew(self, days=30):
        """Renew subscription for given days (default 30)."""
        from django.utils import timezone
        from datetime import timedelta
        base = self.expires_at if (self.expires_at and self.expires_at > timezone.now()) else timezone.now()
        self.expires_at = base + timedelta(days=days)
        self.status = 'active'
        self.trial_ends_at = None
        self.save(update_fields=['expires_at', 'status', 'trial_ends_at', 'updated_at'])

        self.user.is_pro = True
        if not self.user.pro_since:
            self.user.pro_since = timezone.now()
        self.user.save(update_fields=['is_pro', 'pro_since'])

    def activate(self, plan=None, provider='', provider_subscription_id='', days=30):
        """Activate subscription with given plan and provider."""
        from django.utils import timezone
        from datetime import timedelta
        if plan:
            self.plan = plan
        self.status = 'active'
        self.provider = provider
        self.provider_subscription_id = provider_subscription_id
        self.trial_ends_at = None
        base = self.expires_at if (self.expires_at and self.expires_at > timezone.now()) else timezone.now()
        self.expires_at = base + timedelta(days=days)
        self.save(update_fields=['plan', 'status', 'provider', 'provider_subscription_id', 'trial_ends_at', 'expires_at', 'updated_at'])

        self.user.is_pro = True
        if not self.user.pro_since:
            self.user.pro_since = timezone.now()
        self.user.save(update_fields=['is_pro', 'pro_since'])

    def cancel(self, reason=''):
        """Cancel subscription."""
        self.status = 'cancelled'
        self.cancel_reason = reason
        self.save(update_fields=['status', 'cancel_reason', 'updated_at'])

        self.user.is_pro = False
        self.user.save(update_fields=['is_pro'])


class Payment(models.Model):
    """Track all payments and transactions"""
    METHODS = [
        ('card', 'Debit/Credit Card (Stripe)'),
        ('jazzcash', 'JazzCash'),
        ('easypaise', 'EasyPaisa'),
        ('bank_transfer', 'Bank Transfer'),
        ('raast', 'Raast P2M'),
        ('wallet', 'Mobile Wallet'),
        ('online', 'Online'),
    ]

    STATUS = [
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
        ('cancelled', 'Cancelled'),
        ('expired', 'Expired'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='payments')
    subscription = models.ForeignKey(Subscription, on_delete=models.SET_NULL, null=True, blank=True)
    
    amount = models.DecimalField(max_digits=10, decimal_places=2)  # ₨ amount
    currency = models.CharField(max_length=3, default='PKR')
    payment_method = models.CharField(max_length=20, choices=METHODS)
    status = models.CharField(max_length=20, choices=STATUS, default='pending')
    
    # External payment references
    stripe_payment_id = models.CharField(max_length=255, null=True, blank=True)
    transaction_id = models.CharField(max_length=255, unique=True)  # Reference for JazzCash/EasyPaisa

    # Provider-agnostic payment fields
    order_id = models.CharField(max_length=64, null=True, blank=True, unique=True)
    provider = models.CharField(max_length=40, blank=True, default='')
    provider_transaction_id = models.CharField(max_length=255, blank=True, default='')
    redirect_url = models.URLField(max_length=500, null=True, blank=True)
    webhook_verified = models.BooleanField(default=False)

    plan = models.CharField(max_length=20, choices=Subscription.PLANS)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    refunded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'payments'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.amount} {self.currency} ({self.status})"

    def mark_completed(self):
        """Mark payment as completed and activate subscription"""
        self.status = 'completed'
        self.completed_at = timezone.now()
        self.save()

        if self.subscription:
            self.subscription.status = 'active'
            self.subscription.expires_at = timezone.now() + timedelta(days=30)
            self.subscription.save()

            # Update user Pro status
            self.user.is_pro = True
            self.user.pro_since = timezone.now()
            self.user.save()

        # Referrer reward — server-side only, idempotent. Never called from the
        # browser; rewards are derived from RewardLedger, not client input.
        try:
            from .referral_service import credit_referrer_for_payment
            credit_referrer_for_payment(self)
        except Exception:
            pass

    def mark_failed(self):
        """Mark payment as failed"""
        self.status = 'failed'
        self.save()
        if self.subscription:
            self.subscription.status = 'pending'
            self.subscription.save()


class Invoice(models.Model):
    """Store invoices for users"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='invoices')
    payment = models.OneToOneField(Payment, on_delete=models.CASCADE, related_name='invoice')
    
    invoice_number = models.CharField(max_length=50, unique=True)
    pdf_url = models.URLField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'invoices'
        ordering = ['-created_at']

    def __str__(self):
        return f"Invoice {self.invoice_number} - {self.user.email}"


class WebhookEvent(models.Model):
    """Idempotency record for incoming provider webhooks/IPNs.

    The unique (provider, event_id) constraint guarantees a provider replaying
    the same event is recorded once and processed once. The payload is kept so
    disputes can be audited without logging secrets.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=40)
    event_id = models.CharField(max_length=255)
    event_type = models.CharField(max_length=100, blank=True, default='')
    payload = models.JSONField(null=True, blank=True)
    processed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'webhook_events'
        constraints = [
            models.UniqueConstraint(
                fields=['provider', 'event_id'],
                name='uniq_webhook_provider_event',
            )
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.provider}:{self.event_id} processed={self.processed}"
