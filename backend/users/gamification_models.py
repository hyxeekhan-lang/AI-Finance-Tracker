"""Gamification models: daily activity streaks and achievement badges.

Lives in its own module (like payment_models / referral_models) and is
re-exported from users/models.py so Django's app registry discovers it.
"""
from django.db import models


class Streak(models.Model):
    """Tracks a user's consecutive-day activity streak and current-week activity."""
    user = models.OneToOneField(
        'users.User', on_delete=models.CASCADE,
        related_name='streak', unique=True,
    )
    current_streak = models.PositiveIntegerField(default=0)
    longest_streak = models.PositiveIntegerField(default=0)
    last_active_date = models.DateField(null=True, blank=True)
    # JSON-encoded list of ISO date strings the user was active on during the
    # current Monday–Sunday week. Reset automatically when the week rolls over.
    week_active_days = models.TextField(default='[]')

    class Meta:
        db_table = 'streaks'

    def __str__(self):
        return f"{self.user.email} — streak {self.current_streak} (best {self.longest_streak})"


class Badge(models.Model):
    """Records a badge a user has earned. Badge metadata lives in the registry
    (gamification_service.BADGE_REGISTRY); this row only records the achievement."""
    TIERS = (
        ('bronze', 'Bronze'),
        ('silver', 'Silver'),
        ('gold', 'Gold'),
    )
    user = models.ForeignKey(
        'users.User', on_delete=models.CASCADE, related_name='badges'
    )
    badge_key = models.CharField(max_length=50)
    tier = models.CharField(max_length=10, choices=TIERS, default='bronze')
    earned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'badges'
        unique_together = ('user', 'badge_key')

    def __str__(self):
        return f"{self.user.email} — {self.badge_key}"
