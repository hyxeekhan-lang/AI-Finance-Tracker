from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
import uuid

# Subscription lives in payment_models.py (kept separate from the base User
# model). Import it here so tier helper properties can reference
# Subscription.DoesNotExist without a per-call lazy import.
from .payment_models import Subscription  # noqa: E402,F401


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_verified', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    avatar = models.TextField(null=True, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    telegram_chat_id = models.BigIntegerField(null=True, blank=True, help_text='Telegram chat ID for notifications')
    whatsapp_phone = models.CharField(max_length=20, blank=True, help_text='WhatsApp phone number for notifications (E.164)')
    currency = models.CharField(max_length=10, default='PKR')
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    is_pro = models.BooleanField(default=False)
    pro_since = models.DateTimeField(null=True, blank=True)
    # Unique referral code (uppercase, curated alphabet). Generated lazily by
    # ReferralService.get_or_create_code; null until first requested.
    referral_code = models.CharField(max_length=16, unique=True, null=True, blank=True)
    email_verification_token = models.UUIDField(default=uuid.uuid4)
    password_reset_token = models.CharField(max_length=10, null=True, blank=True)
    password_reset_created_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['first_name', 'last_name']

    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.email})"

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}"

    # ──────────────────────────────────────────────────────────────────────────
    # Pro / Subscription tier helpers
    # ──────────────────────────────────────────────────────────────────────────
    @property
    def is_pro_active(self) -> bool:
        """
        Returns True if the user has an active Pro/Team subscription OR is on a
        currently-active trial. Uses the Subscription model (primary) with a
        fallback to the legacy is_pro flag for users who have no Subscription row.
        """
        from django.utils import timezone
        try:
            sub = self.subscription
        except Subscription.DoesNotExist:
            return bool(getattr(self, 'is_pro', False))
        # Check active status manually since Subscription.is_active no longer auto-expires
        now = timezone.now()
        if sub.status == 'active':
            if sub.expires_at and sub.expires_at < now:
                return False
            return sub.plan in ('pro', 'team')
        if sub.status == 'trialing':
            if sub.trial_ends_at and sub.trial_ends_at < now:
                return False
            return sub.plan in ('pro', 'team')
        return False

    @property
    def is_trial_eligible(self) -> bool:
        """Returns True if user is eligible for 14-day Pro trial (never had Pro before)."""
        from django.utils import timezone
        # Trial if never was Pro and account created within last 14 days
        if self.is_pro_active:
            return False
        if hasattr(self, 'pro_since') and self.pro_since:
            return False  # Was Pro before
        return (timezone.now() - self.created_at).days <= 14

    @property
    def subscription_plan(self) -> str:
        """Returns current plan name: 'free', 'pro', 'team'."""
        from django.utils import timezone
        try:
            sub = self.subscription
            if sub.status == 'active' and sub.expires_at and sub.expires_at >= timezone.now():
                return sub.plan
        except (Subscription.DoesNotExist, Exception):
            pass
        return 'free'

    def get_usage_limits(self) -> dict:
        """Returns usage limits based on current tier."""
        if self.is_pro_active:
            return {
                'transactions_monthly': None,  # unlimited
                'budgets': None,  # unlimited
                'savings_goals': None,  # unlimited
                'ai_features': True,
                'export': True,
                'reports': True,
                'receipt_scans_monthly': None,
            }
        return {
            'transactions_monthly': 50,
            'budgets': 3,
            'savings_goals': 1,
            'ai_features': False,
            'export': False,
            'reports': False,
            'receipt_scans_monthly': 0,
        }

    def check_limit(self, feature: str, current_count: int = 0) -> tuple[bool, str]:
        """
        Check if user can perform an action based on their tier.
        Returns (allowed: bool, message: str)
        """
        limits = self.get_usage_limits()
        limit = limits.get(feature)
        if limit is None:
            return True, ''
        if current_count >= limit:
            return False, f'Free plan limit reached: {limit} {feature.replace("_", " ")} per month. Upgrade to Pro for unlimited access.'
        return True, ''


# Re-export gamification models so Django's app registry discovers them.
# They live in gamification_models.py (matching the payment_models /
# referral_models split in this app).
from .gamification_models import Streak, Badge  # noqa: E402,F401


class Notification(models.Model):
    TYPES = [
        ('budget_exceeded', 'Budget Exceeded'),
        ('goal_reached', 'Goal Reached'),
        ('report_ready', 'Report Ready'),
        ('overspending', 'Overspending Alert'),
        ('info', 'Info'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, choices=TYPES, default='info')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.title}"


class WalletConnectConfig(models.Model):
    """Singleton config for Wallet Connect feature flag"""
    enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'wallet_connect_config'
        verbose_name = 'Wallet Connect Config'
        verbose_name_plural = 'Wallet Connect Config'

    def __str__(self):
        return f"Wallet Connect: {'Enabled' if self.enabled else 'Disabled'}"

    @classmethod
    def get_config(cls):
        """Get or create the singleton config"""
        config, _ = cls.objects.get_or_create(pk=1, defaults={'enabled': True})
        return config


class WalletConnectLog(models.Model):
    """Activity log for wallet connect actions"""
    METHOD_CHOICES = [
        ('sms', 'SMS'),
        ('whatsapp', 'WhatsApp'),
        ('statement', 'Statement'),
    ]
    ACTION_CHOICES = [
        ('connect', 'Connected'),
        ('transaction_added', 'Transaction Added'),
        ('transaction_failed', 'Transaction Failed'),
        ('disabled', 'Disabled'),
        ('enabled', 'Enabled'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='wallet_connect_logs')
    user_email = models.EmailField()
    method = models.CharField(max_length=20, choices=METHOD_CHOICES, blank=True)
    action = models.CharField(max_length=30, choices=ACTION_CHOICES)
    amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    details = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'wallet_connect_logs'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['-created_at']),
        ]

    def __str__(self):
        return f"{self.user_email} - {self.get_action_display()} - {self.created_at}"
