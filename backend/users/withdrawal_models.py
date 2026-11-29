"""Wallet balance + withdrawal request models.

The user's *available balance* is derived server-side from:
  + Sum(RewardLedger.amount where reason='referral_completed')
  - Sum(Withdrawal.amount where status IN ('pending','approved'))

We never store a denormalized balance — it's always computed to prevent
tampering.  The frontend reads a snapshot; it cannot modify balances.
"""
import uuid
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


class WithdrawalRequest(models.Model):
    """A user's request to withdraw earned referral rewards."""

    METHOD_CHOICES = [
        ('jazzcash', 'JazzCash'),
        ('easypaisa', 'EasyPaisa'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('paid', 'Paid'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='withdrawals')
    amount = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(100), MaxValueValidator(50000)],
    )
    method = models.CharField(max_length=20, choices=METHOD_CHOICES)
    account_number = models.CharField(
        max_length=15,
        help_text='JazzCash or EasyPaisa account number (03XXXXXXXXX)',
    )
    account_name = models.CharField(max_length=100, blank=True, help_text='Account holder name')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    admin_note = models.TextField(blank=True, help_text='Admin notes (internal)')
    processed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'withdrawal_requests'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.user.email} — ₨{self.amount} ({self.method}) [{self.status}]"
