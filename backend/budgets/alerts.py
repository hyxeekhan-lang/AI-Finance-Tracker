"""
Budget alert system — checks spending against thresholds and triggers
in-app notifications, browser push, and email alerts.
"""
import logging
from datetime import timedelta
from django.utils import timezone
from django.conf import settings

logger = logging.getLogger(__name__)


def check_budget_alerts(user, category=None):
    """
    Check all budgets for a user (or a specific category) and fire alerts
    where the spending has crossed the alert_threshold.

    Called after every expense creation/update.
    """
    from budgets.models import Budget
    from users.models import Notification

    now = timezone.now()
    budgets = Budget.objects.filter(
        user=user,
        month=now.month,
        year=now.year,
    )
    if category:
        budgets = budgets.filter(category=category)

    for budget in budgets:
        pct = budget.percentage_used
        if pct < budget.alert_threshold:
            continue  # haven't crossed threshold yet

        # Debounce: don't re-alert within 6 hours of last alert
        if budget.last_alert_sent_at:
            cooldown = timedelta(hours=6)
            if now - budget.last_alert_sent_at < cooldown:
                continue

        # ── 1. In-app notification (always) ──
        title = f'⚠️ {budget.category.title()} at {pct}%!'
        message = (
            f'You\'ve spent Rs.{budget.spent:,.0f} of your Rs.{float(budget.amount):,.0f} '
            f'{budget.category} budget this month ({pct}% used).'
        )
        if pct >= 100:
            title = f'🚨 {budget.category.title()} budget EXCEEDED!'
            message = (
                f'You\'ve spent Rs.{budget.spent:,.0f} — that\'s over your '
                f'Rs.{float(budget.amount):,.0f} {budget.category} budget!'
            )

        # Avoid duplicate in-app notifications same day
        already_notified = Notification.objects.filter(
            user=user,
            notification_type='budget_exceeded',
            title=title,
            created_at__date=now.date(),
        ).exists()

        if not already_notified:
            Notification.objects.create(
                user=user,
                notification_type='budget_exceeded',
                title=title,
                message=message,
            )

        # ── 2. Email alert ──
        if budget.email_alerts:
            _send_budget_email(user, budget, pct, now)

        # ── 3. Mark alert sent ──
        budget.last_alert_sent_at = now
        budget.save(update_fields=['last_alert_sent_at'])


def _send_budget_email(user, budget, pct, now):
    """Send budget alert email via Resend API."""
    import requests

    resend_key = getattr(settings, 'RESEND_API_KEY', '')
    if not resend_key:
        logger.debug('RESEND_API_KEY not set — skipping budget email')
        return

    subject = (
        f'🚨 Budget Alert: {budget.category.title()} '
        f'{"EXCEEDED" if pct >= 100 else f"at {pct}%"}'
    )

    html_body = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 500px; margin: 0 auto; padding: 32px;">
      <div style="background: linear-gradient(135deg, #0f172a, #1e293b); border-radius: 16px; padding: 32px; color: white;">
        <h1 style="font-size: 20px; margin: 0 0 8px;">{'🚨 Budget Exceeded!' if pct >= 100 else '⚠️ Budget Alert'}</h1>
        <p style="color: rgba(255,255,255,0.6); margin: 0 0 24px;">AI Finance Tracker</p>

        <div style="background: rgba(255,255,255,0.08); border-radius: 12px; padding: 20px; margin-bottom: 20px;">
          <p style="color: rgba(255,255,255,0.5); font-size: 13px; margin: 0 0 4px;">Category</p>
          <p style="font-size: 18px; font-weight: bold; margin: 0;">{budget.category.title()}</p>
        </div>

        <div style="display: flex; gap: 12px; margin-bottom: 20px;">
          <div style="flex: 1; background: rgba(255,255,255,0.08); border-radius: 12px; padding: 16px;">
            <p style="color: rgba(255,255,255,0.5); font-size: 11px; margin: 0 0 4px;">Spent</p>
            <p style="font-size: 20px; font-weight: bold; margin: 0; color: {'#EF4444' if pct >= 100 else '#F59E0B'};">Rs.{budget.spent:,.0f}</p>
          </div>
          <div style="flex: 1; background: rgba(255,255,255,0.08); border-radius: 12px; padding: 16px;">
            <p style="color: rgba(255,255,255,0.5); font-size: 11px; margin: 0 0 4px;">Budget</p>
            <p style="font-size: 20px; font-weight: bold; margin: 0;">Rs.{float(budget.amount):,.0f}</p>
          </div>
        </div>

        <div style="background: rgba(255,255,255,0.05); border-radius: 8px; height: 8px; margin-bottom: 16px;">
          <div style="background: {'#EF4444' if pct >= 100 else '#F59E0B'}; border-radius: 8px; height: 8px; width: {min(pct, 100)}%;"></div>
        </div>

        <p style="color: rgba(255,255,255,0.4); font-size: 12px; text-align: center; margin: 0;">
          {pct}% of your monthly budget used
        </p>

        <div style="text-align: center; margin-top: 24px;">
          <a href="https://aifinancepk.site/dashboard/budget"
             style="display: inline-block; background: linear-gradient(135deg, #6366F1, #8B5CF6); color: white; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 600; font-size: 14px;">
            View Budget →
          </a>
        </div>
      </div>

      <p style="color: rgba(255,255,255,0.25); font-size: 11px; text-align: center; margin-top: 16px;">
        AI Finance Tracker — Smart spending alerts
      </p>
    </div>
    """

    try:
        resp = requests.post(
            'https://api.resend.com/emails',
            headers={
                'Authorization': f'Bearer {resend_key}',
                'Content-Type': 'application/json',
            },
            json={
                'from': getattr(settings, 'DEFAULT_FROM_EMAIL', 'AI Finance <noreply@aifinancetracker.com>'),
                'to': [user.email],
                'subject': subject,
                'html': html_body,
            },
            timeout=10,
        )
        if resp.status_code not in (200, 201):
            logger.warning(f'Resend email failed ({resp.status_code}): {resp.text}')
    except Exception as e:
        logger.warning(f'Budget email send failed: {e}')
