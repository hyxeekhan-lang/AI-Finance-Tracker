from django.db import models
from django.conf import settings
import uuid


class WhatsAppConnection(models.Model):
    """
    Tracks a user's WhatsApp Business Account connection to AI Finance.
    One user can have one active WhatsApp business connection at a time.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='whatsapp_connections',
    )
    # WhatsApp Business Account credentials
    phone_number_id = models.CharField(max_length=100, help_text="WhatsApp Business phone number ID")
    phone_number = models.CharField(max_length=20, help_text="The business phone number in E.164 format")
    business_account_id = models.CharField(max_length=100, help_text="WhatsApp Business Account ID")
    # Provider that this connection uses (e.g. 'meta', 'twilio')
    provider = models.CharField(max_length=20, default='meta', help_text="Provider backend: 'meta', 'twilio', etc.")
    is_active = models.BooleanField(default=True)
    # Webhook / verification state
    webhook_token = models.CharField(max_length=100, help_text="Random token used for webhook verification")
    # Meta App Secret — used to validate X-Hub-Signature-256 header
    app_secret = models.CharField(max_length=200, blank=True, help_text="Meta App Secret (from Meta Business Manager > Settings > Basic)")
    # Last webhook received timestamp (for health checks)
    last_webhook_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'whatsapp_connections'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} — {self.phone_number} ({self.get_provider_display()})"

    def get_provider_display(self):
        from whatsapp.providers import registry
        return registry.get_provider_label(self.provider)


class WhatsAppMessage(models.Model):
    """
    Stores inbound WhatsApp messages for idempotency and audit purposes.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    connection = models.ForeignKey(
        WhatsAppConnection,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='whatsapp_messages',
    )
    # The message ID from Meta / provider — used for idempotency
    provider_message_id = models.CharField(max_length=100, help_text="Original message ID from provider")
    from_number = models.CharField(max_length=20, help_text="Sender's WhatsApp number (E.164)")
    to_number = models.CharField(max_length=20, help_text="Recipient's WhatsApp number (E.164)")
    body = models.TextField(help_text="Full message text as received")
    # Parsed transaction (if the message was recognised as a transaction)
    transaction_type = models.CharField(
        max_length=10,
        choices=[('income', 'Income'), ('expense', 'Expense'), ('unknown', 'Unknown')],
        default='unknown',
    )
    parsed_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    parsed_category = models.CharField(max_length=50, blank=True)
    parsed_description = models.TextField(blank=True)
    parsed_date = models.DateField(null=True, blank=True)
    # Whether a transaction was actually created from this message
    transaction_created = models.BooleanField(default=False)
    transaction_created_at = models.DateTimeField(null=True, blank=True)
    # Idempotency — if we already processed this message
    processed = models.BooleanField(default=False)
    # Error info if processing failed
    error_message = models.TextField(blank=True)
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'whatsapp_messages'
        ordering = ['-received_at']
        # Ensure idempotency — a provider message ID is unique per connection
        constraints = [
            models.UniqueConstraint(
                fields=['connection', 'provider_message_id'],
                name='unique_whatsapp_message_per_connection',
            ),
        ]
        indexes = [
            models.Index(fields=['connection', '-received_at']),
            models.Index(fields=['from_number', '-received_at']),
        ]

    def __str__(self):
        return f"{self.from_number} → {self.to_number}: {self.body[:50]}..."


class WhatsAppTransaction(models.Model):
    """
    Records transactions that were created from WhatsApp messages.
    Links the Income/Expense record to its originating WhatsApp message
    for traceability.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    message = models.ForeignKey(
        WhatsAppMessage,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='transactions',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='whatsapp_transactions',
    )
    # The source model — either Income or Expense
    transaction_type = models.CharField(max_length=10, choices=[('income', 'Income'), ('expense', 'Expense')])
    transaction_id = models.UUIDField(help_text="ID of the Income or Expense record created")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.TextField(blank=True)
    category_or_source = models.CharField(max_length=50, help_text="Category (for expense) or source (for income)")
    date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'whatsapp_transactions'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['transaction_type', 'transaction_id']),
        ]

    def __str__(self):
        return f"{self.get_transaction_type_display()}: ₨{self.amount} — via WhatsApp"
