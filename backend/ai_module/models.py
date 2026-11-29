from django.db import models
from django.contrib.auth import get_user_model
import uuid

User = get_user_model()


class AISettings(models.Model):
    """User preferences for AI analysis and insights"""
    
    SENSITIVITY_CHOICES = [
        ('low', 'Low - Only major anomalies'),
        ('medium', 'Medium - Normal alerts'),
        ('high', 'High - All variations detected'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='ai_settings')
    
    # Spending thresholds
    overspending_threshold = models.IntegerField(default=20, help_text="% increase to trigger overspending alert")
    spending_alert_threshold = models.IntegerField(default=50, help_text="% of income to trigger spending alert")
    
    # Analysis parameters
    ai_sensitivity = models.CharField(max_length=10, choices=SENSITIVITY_CHOICES, default='medium')
    focus_categories = models.CharField(
        max_length=500, 
        default='food,transport,shopping,bills',
        help_text="Comma-separated categories to focus on"
    )
    
    # Financial goals
    savings_goal = models.IntegerField(default=20, help_text="Target savings % of income")
    budget_target = models.IntegerField(default=0, help_text="Monthly budget target (0 = disabled)")
    
    # Prediction settings
    enable_predictions = models.BooleanField(default=True)
    prediction_months_ahead = models.IntegerField(default=1, choices=[(1, '1 Month'), (3, '3 Months'), (6, '6 Months')])
    
    # Notification settings
    enable_overspending_alerts = models.BooleanField(default=True)
    enable_goal_alerts = models.BooleanField(default=True)
    enable_budget_alerts = models.BooleanField(default=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'ai_settings'
        verbose_name = 'AI Settings'
        verbose_name_plural = 'AI Settings'
    
    def __str__(self):
        return f"AI Settings for {self.user.email}"
