from django.db import models
from django.conf import settings
import uuid


class ZakatCalculation(models.Model):
    """Store user's zakat calculation history"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='zakat_calculations')

    # Input values
    cash = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    bank_balance = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    gold_value = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    silver_value = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    investments = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    business_assets = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    liabilities = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    silver_rate = models.DecimalField(max_digits=10, decimal_places=2, default=3200)  # PKR per gram

    # Calculated values
    total_assets = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    net_wealth = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    nisab_threshold = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    is_eligible = models.BooleanField(default=False)
    zakat_due = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'zakat_calculations'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} - Zakat: {self.zakat_due} ({self.created_at.date()})"


class CurrencyPreference(models.Model):
    """Store user's preferred base/target currencies for converter"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='currency_preference')

    base_currency = models.CharField(max_length=3, default='USD')
    target_currency = models.CharField(max_length=3, default='PKR')
    favorite_currencies = models.JSONField(default=list)  # e.g., ['USD', 'EUR', 'SAR', 'AED', 'GBP']

    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'currency_preferences'

    def __str__(self):
        return f"{self.user.email} - {self.base_currency}/{self.target_currency}"


class ToolUsage(models.Model):
    """Track tool usage for analytics (anonymous, no PII)"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='tool_usages')
    tool_name = models.CharField(max_length=50)  # 'zakat', 'currency', 'committee', 'loans', 'scan_receipt', 'wallet_connect'
    action = models.CharField(max_length=50)  # 'view', 'calculate', 'save', 'convert', 'scan'
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'tool_usages'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['tool_name', 'action']),
            models.Index(fields=['user', 'created_at']),
        ]

    def __str__(self):
        return f"{self.tool_name}.{self.action} - {self.created_at}"