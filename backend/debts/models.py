from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from decimal import Decimal
import uuid


class Debt(models.Model):
    """Track money lent to or borrowed from others"""
    DIRECTION_CHOICES = [
        ('lent', 'I Lent'),
        ('borrowed', 'I Borrowed'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('partial', 'Partially Paid'),
        ('settled', 'Settled'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='debts')
    person_name = models.CharField(max_length=150, help_text='Person name')
    person_phone = models.CharField(max_length=20, blank=True, help_text='Optional phone for WhatsApp reminder')
    direction = models.CharField(max_length=10, choices=DIRECTION_CHOICES)
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    reason = models.CharField(max_length=255, blank=True, help_text='Why was this money lent/borrowed?')
    date_given = models.DateField()
    due_date = models.DateField(null=True, blank=True, help_text='When should it be returned?')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'debts'
        ordering = ['-date_given', '-created_at']

    def __str__(self):
        direction_label = 'Lent' if self.direction == 'lent' else 'Borrowed'
        return f"{self.user.email} - {direction_label} ₨{self.amount} to/from {self.person_name}"

    @property
    def remaining(self):
        return self.amount - self.amount_paid

    @property
    def progress_percent(self):
        if self.amount == 0:
            return 0
        return round(float(self.amount_paid / self.amount) * 100, 1)


class DebtPayment(models.Model):
    """Partial payments against a debt"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    debt = models.ForeignKey(Debt, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    date = models.DateField()
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'debt_payments'
        ordering = ['-date']

    def __str__(self):
        return f"Payment ₨{self.amount} for {self.debt.person_name}"
