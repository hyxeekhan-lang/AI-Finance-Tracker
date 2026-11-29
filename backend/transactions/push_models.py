"""
Push Subscription model for browser push notifications.
Stores Web Push subscriptions to send notifications via the Push API.
"""
from django.db import models
from django.conf import settings
import uuid


class PushSubscription(models.Model):
    """
    A browser push notification subscription for a user.
    Each browser/device gets its own subscription.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='push_subscriptions',
    )
    # Web Push subscription info
    endpoint = models.TextField(help_text="Push service endpoint URL")
    p256dh = models.TextField(help_text="Public key (p256dh)")
    auth = models.TextField(help_text="Auth secret")
    # Metadata
    user_agent = models.TextField(blank=True, help_text="Browser user agent")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'push_subscriptions'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
        ]

    def __str__(self):
        return f"Push sub for {self.user.email} — {self.endpoint[:50]}..."
