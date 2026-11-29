"""
Privacy-safe visitor, page-view and event tracking models.

Design notes (this is analytics, so privacy is the default, not an afterthought):

* Raw IP addresses are NEVER stored. Only a salted one-way hash (per-visitor) is
  kept, and it is not returned by any API.
* Visitor identity is an anonymous ``visitor_id`` generated client-side and
  stored in the browser. It is random and carries no personal meaning.
* A visitor is linked to a User only when that user sends a valid JWT with the
  tracking request, so authenticated behavior can be analysed without ever
  storing credentials or sensitive financial data.
* ``event_data`` is a free-form JSON dict reserved for lightweight, non-sensitive
  metadata. Callers are responsible for never placing passwords, tokens or
  payment credentials in it (the ingest endpoint also strips big payloads).
"""

import hashlib

from django.conf import settings
from django.db import models
from django.utils import timezone


def hash_ip(ip: str) -> str:
    """Salted SHA-256 of the client IP, truncated. Never reversible in practice."""
    if not ip:
        return ''
    return hashlib.sha256((settings.SECRET_KEY + ip).encode()).hexdigest()[:24]


class Visitor(models.Model):
    visitor_id = models.CharField(max_length=64, unique=True, db_index=True,
                                  verbose_name='Anonymous visitor id')
    ip_hash = models.CharField(max_length=64, blank=True, default='',
                               verbose_name='Hashed IP (never raw)')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='analytics_visitors',
        verbose_name='Linked account (when signed in)',
    )

    device_type = models.CharField(max_length=32, blank=True, default='')
    browser = models.CharField(max_length=64, blank=True, default='')
    operating_system = models.CharField(max_length=64, blank=True, default='')

    # Approximate location — only populated when a reliable geolocation source is
    # wired in; left blank on the default deploy because no IP→geo service is
    # configured. Never fabricated.
    country = models.CharField(max_length=64, blank=True, default='')
    region = models.CharField(max_length=64, blank=True, default='')
    city = models.CharField(max_length=64, blank=True, default='')

    first_page = models.CharField(max_length=255, blank=True, default='')
    last_page = models.CharField(max_length=512, blank=True, default='')

    first_seen = models.DateTimeField(auto_now_add=True)
    last_seen = models.DateTimeField(auto_now=True)
    page_views = models.PositiveIntegerField(default=0)
    is_returning = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'Visitors'
        ordering = ['-last_seen']

    def __str__(self):
        return self.visitor_id


class PageView(models.Model):
    visitor = models.ForeignKey(
        Visitor, null=True, blank=True,
        on_delete=models.CASCADE, related_name='view_records')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='analytics_page_views')
    path = models.CharField(max_length=255, db_index=True)
    referrer = models.CharField(max_length=512, blank=True, default='')
    device_type = models.CharField(max_length=32, blank=True, default='')
    country = models.CharField(max_length=64, blank=True, default='')
    timestamp = models.DateTimeField(db_index=True, default=timezone.now)

    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['timestamp']),
            models.Index(fields=['path', 'timestamp']),
        ]

    def __str__(self):
        return f'{self.timestamp:%Y-%m-%d %H:%M} {self.path}'


class AnalyticsEvent(models.Model):
    visitor = models.ForeignKey(
        Visitor, null=True, blank=True,
        on_delete=models.CASCADE, related_name='events')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='analytics_events')
    event_name = models.CharField(max_length=64, db_index=True)
    page = models.CharField(max_length=255, blank=True, default='')
    event_data = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(db_index=True, default=timezone.now)

    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['timestamp']),
            models.Index(fields=['event_name', 'timestamp']),
        ]

    def __str__(self):
        return f'{self.timestamp:%Y-%m-%d %H:%M} {self.event_name}'