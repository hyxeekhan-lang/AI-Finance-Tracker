from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from decimal import Decimal
import uuid


EXPENSE_CATEGORIES = [
    ('food', 'Food & Dining'),
    ('transport', 'Transport'),
    ('shopping', 'Shopping'),
    ('bills', 'Bills & Utilities'),
    ('health', 'Health & Medical'),
    ('education', 'Education'),
    ('entertainment', 'Entertainment'),
    ('other', 'Other'),
]

INCOME_SOURCES = [
    ('salary', 'Salary'),
    ('freelance', 'Freelance'),
    ('business', 'Business'),
    ('investment', 'Investment'),
    ('gift', 'Gift'),
    ('other', 'Other'),
]

# Where the transaction originated from (for import/creation tracking)
TRANSACTION_SOURCES = [
    ('manual', 'Manual Entry'),
    ('whatsapp', 'WhatsApp'),
    ('sms', 'SMS'),
    ('statement', 'Statement Import'),
    ('webhook', 'Webhook'),
]


class Income(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='incomes')
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    source = models.CharField(max_length=50, choices=INCOME_SOURCES)
    description = models.TextField(blank=True)
    date = models.DateField()
    transaction_source = models.CharField(max_length=20, choices=TRANSACTION_SOURCES, default='manual')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'income'
        ordering = ['-date', '-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.source} - {self.amount}"


class Expense(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='expenses')
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    category = models.CharField(max_length=50, choices=EXPENSE_CATEGORIES)
    description = models.TextField(blank=True)
    date = models.DateField()
    receipt = models.ImageField(upload_to='receipts/', null=True, blank=True)
    transaction_source = models.CharField(max_length=20, choices=TRANSACTION_SOURCES, default='manual')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'expenses'
        ordering = ['-date', '-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.category} - {self.amount}"


class SmsRelayLog(models.Model):
    """
    Stores every inbound SMS received via SMS Relay (relaysms.cloud or similar)
    for idempotency, audit, and unparsed-SMS review.

    One row per incoming webhook. If the SMS is parsed into a transaction,
    transaction_created=True and the Income/Expense record is linked via
    transaction_id.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='sms_relay_logs',
    )
    # Relay metadata
    relay_message_id = models.CharField(
        max_length=200, blank=True,
        help_text="Message ID from the relay provider (for idempotency)",
    )
    sender = models.CharField(max_length=30, blank=True, help_text="Original sender number")
    recipient = models.CharField(max_length=30, blank=True, help_text="Our relay number")
    original_sms = models.TextField(help_text="Full original SMS text")
    sms_timestamp = models.DateTimeField(null=True, blank=True, help_text="Timestamp from relay provider")
    # Parsing result
    parsing_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('parsed', 'Parsed'),
            ('unparseable', 'Unparseable'),
            ('duplicate', 'Duplicate'),
            ('error', 'Error'),
        ],
        default='pending',
    )
    parsed_type = models.CharField(max_length=10, blank=True, help_text="income / expense")
    parsed_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    parsed_bank = models.CharField(max_length=50, blank=True)
    parsed_category = models.CharField(max_length=50, blank=True)
    # Transaction link
    transaction_created = models.BooleanField(default=False)
    transaction_id = models.UUIDField(null=True, blank=True, help_text="Income or Expense ID")
    transaction_model = models.CharField(max_length=10, blank=True, help_text="income / expense")
    # Error / review
    error_message = models.TextField(blank=True)
    # Timestamps
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'sms_relay_logs'
        ordering = ['-received_at']
        indexes = [
            models.Index(fields=['user', '-received_at']),
            models.Index(fields=['relay_message_id']),
            models.Index(fields=['sender', '-received_at']),
            models.Index(fields=['parsing_status']),
        ]

    def __str__(self):
        status = self.parsing_status
        amt = f"₨{self.parsed_amount}" if self.parsed_amount else "—"
        return f"[{status}] {self.sender}: {amt} ({self.original_sms[:40]})"


# Re-export push subscription model so Django discovers it
from transactions.push_models import PushSubscription  # noqa: E402,F401
