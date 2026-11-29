from django.contrib import admin
from .models import AISettings


@admin.register(AISettings)
class AISettingsAdmin(admin.ModelAdmin):
    list_display = ('user', 'ai_sensitivity', 'savings_goal', 'enable_predictions', 'created_at')
    list_filter = ('ai_sensitivity', 'enable_predictions', 'enable_overspending_alerts', 'enable_goal_alerts')
    search_fields = ('user__email', 'user__first_name', 'user__last_name')
    readonly_fields = ('id', 'created_at', 'updated_at')
    
    fieldsets = (
        ('User', {
            'fields': ('id', 'user',)
        }),
        ('Analysis Settings', {
            'fields': ('ai_sensitivity', 'focus_categories')
        }),
        ('Thresholds', {
            'fields': ('overspending_threshold', 'spending_alert_threshold')
        }),
        ('Financial Goals', {
            'fields': ('savings_goal', 'budget_target')
        }),
        ('Predictions', {
            'fields': ('enable_predictions', 'prediction_months_ahead')
        }),
        ('Notifications', {
            'fields': ('enable_overspending_alerts', 'enable_goal_alerts', 'enable_budget_alerts')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        })
    )
