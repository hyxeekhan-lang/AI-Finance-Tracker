# Generated migration for AISettings model
from django.db import migrations, models
import django.db.models.deletion
import uuid
from django.conf import settings


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='AISettings',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('overspending_threshold', models.IntegerField(default=20, help_text='% increase to trigger overspending alert')),
                ('spending_alert_threshold', models.IntegerField(default=50, help_text='% of income to trigger spending alert')),
                ('ai_sensitivity', models.CharField(choices=[('low', 'Low - Only major anomalies'), ('medium', 'Medium - Normal alerts'), ('high', 'High - All variations detected')], default='medium', max_length=10)),
                ('focus_categories', models.CharField(default='food,transport,shopping,bills', help_text='Comma-separated categories to focus on', max_length=500)),
                ('savings_goal', models.IntegerField(default=20, help_text='Target savings % of income')),
                ('budget_target', models.IntegerField(default=0, help_text='Monthly budget target (0 = disabled)')),
                ('enable_predictions', models.BooleanField(default=True)),
                ('prediction_months_ahead', models.IntegerField(choices=[(1, '1 Month'), (3, '3 Months'), (6, '6 Months')], default=1)),
                ('enable_overspending_alerts', models.BooleanField(default=True)),
                ('enable_goal_alerts', models.BooleanField(default=True)),
                ('enable_budget_alerts', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('user', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='ai_settings', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'AI Settings',
                'verbose_name_plural': 'AI Settings',
                'db_table': 'ai_settings',
            },
        ),
    ]
