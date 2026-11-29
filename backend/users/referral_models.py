"""Referral + rewards models.

Rewards are calculated server-side only (ReferralService). The frontend can
never credit or modify a user's reward balance — it can only read it. This
keeps the referral economy tamper-proof: a referred user must actually complete
a revenue-generating action (a completed payment) before a reward is granted.

Fraud guards:
  - A user cannot refer themselves (referee == referrer is rejected at attribution).
  - The same referee is attributed to at most one referrer (first valid wins).
  - Duplicate/circular referral attempts are ignored, never rewarded twice.
  - Reward currency is always PKR and fixed by backend config.
"""
import uuid
import random
import string
from django.db import models
from django.utils import timezone


def make_referral_code():
    """Human-friendly, unambiguous code: 8 chars from a curated alphabet."""
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'  # no 0/O/1/I
    return ''.join(random.choices(alphabet, k=8))


class Referral(models.Model):
    """One attributed referral: referrer -> referee, with reward state."""

    STATUS = [
        ('pending', 'Pending'),        # referee registered, no completed payment yet
        ('rewarded', 'Rewarded'),      # referee paid -> referrer reward granted
        ('fraud', 'Flagged/Fraud'),    # self/dup/circular — never rewarded
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    referrer = models.ForeignKey('User', on_delete=models.CASCADE, related_name='referrals_made')
    referee = models.OneToOneField('User', on_delete=models.CASCADE, related_name='referred_by')
    code = models.CharField(max_length=16)  # the code the referee signed up with
    status = models.CharField(max_length=20, choices=STATUS, default='pending')
    reward_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    reward_currency = models.CharField(max_length=3, default='PKR')
    rewarded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'referrals'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['referrer', 'status']),
            models.Index(fields=['code']),
        ]

    def __str__(self):
        return f"{self.referrer.email} -> {self.referee.email} ({self.status})"


class RewardLedger(models.Model):
    """Append-only record of every reward credited to a referrer.

    The user's total earned rewards is the SUM of granted entries here. We never
    let the client set a balance; totals are derived server-side from this table.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='reward_ledger')
    referral = models.ForeignKey(Referral, on_delete=models.CASCADE, related_name='ledger_entries')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default='PKR')
    reason = models.CharField(max_length=60, default='referral_completed')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reward_ledger'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} +{self.amount} {self.currency} ({self.reason})"
