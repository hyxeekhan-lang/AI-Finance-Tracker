from rest_framework import serializers
from .models import AISettings


class AISettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = AISettings
        fields = [
            'id',
            'overspending_threshold',
            'spending_alert_threshold',
            'ai_sensitivity',
            'focus_categories',
            'savings_goal',
            'budget_target',
            'enable_predictions',
            'prediction_months_ahead',
            'enable_overspending_alerts',
            'enable_goal_alerts',
            'enable_budget_alerts',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
