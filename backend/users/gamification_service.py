"""Gamification logic: streak updates, badge evaluation, and weekly summary.

All functions are user-scoped — every query filters by the authenticated user.
No cross-user data is ever read.
"""
import json
from datetime import date, timedelta

from django.db.models import Sum
from django.utils import timezone

from .gamification_models import Streak, Badge


# ── Badge registry ──────────────────────────────────────────────────────────
# Each badge: key, title, emoji, tier, and a `check` predicate that receives the
# GamificationContext for a user and returns True when earned. Keeping the
# metadata here (not in the DB) means new badges deploy without a data migration.
BADGE_REGISTRY = {
    'first_entry':      {'title': 'First Step',            'emoji': '🌱', 'tier': 'bronze', 'desc': 'Log your first transaction'},
    'streak_3':         {'title': 'On a Roll',             'emoji': '🔥', 'tier': 'bronze', 'desc': '3-day streak'},
    'streak_7':         {'title': 'Week Warrior',          'emoji': '⚡', 'tier': 'silver', 'desc': '7-day streak'},
    'streak_30':        {'title': 'Unstoppable',           'emoji': '🏆', 'tier': 'gold',   'desc': '30-day streak'},
    'entries_10':       {'title': 'Getting Organized',     'emoji': '📒', 'tier': 'bronze', 'desc': '10 transactions'},
    'entries_50':       {'title': 'Record Keeper',         'emoji': '🗂️', 'tier': 'silver', 'desc': '50 transactions'},
    'entries_200':      {'title': 'Finance Master',        'emoji': '🎖️', 'tier': 'gold',   'desc': '200 transactions'},
    'budget_creator':   {'title': 'Planner',               'emoji': '🎯', 'tier': 'bronze', 'desc': 'Set your first budget'},
    'savings_creator':  {'title': 'Goal Setter',           'emoji': '🏁', 'tier': 'bronze', 'desc': 'Create a savings goal'},
    'saver':            {'title': 'Little Saver',          'emoji': '🐖', 'tier': 'bronze', 'desc': 'Save ₨10,000 total'},
    'big_saver':        {'title': 'Big Saver',             'emoji': '💎', 'tier': 'silver', 'desc': 'Save ₨100,000 total'},
}


# ── Helpers ─────────────────────────────────────────────────────────────────
def _monday_of(day: date) -> date:
    """Monday of the ISO week containing `day`."""
    return day - timedelta(days=day.weekday())


def _parse_week_days(raw: str) -> list:
    try:
        return json.loads(raw or '[]')
    except (json.JSONDecodeError, TypeError):
        return []


def _iso_days_set(week_active_days: str, today: date) -> set:
    """Return the active ISO days for the CURRENT week, auto-resetting if the
    stored data belongs to a previous week."""
    days = _parse_week_days(week_active_days)
    iso_days = {d for d in days if isinstance(d, str)}
    # Drop any days not in the current Monday–Sunday window.
    week_start = _monday_of(today)
    valid = {d for d in iso_days if week_start <= date.fromisoformat(d) <= week_start + timedelta(days=6)}
    return valid


# ── Streak engine ───────────────────────────────────────────────────────────
def _update_streak(streak: Streak, today: date) -> dict:
    """Advance / reset the streak for `today`. Returns dict of changed fields."""
    changes = {}
    if streak.last_active_date == today:
        return changes  # already counted today

    if streak.last_active_date == today - timedelta(days=1):
        streak.current_streak += 1
    else:
        streak.current_streak = 1  # new streak (or broken → restart at 1)

    if streak.current_streak > streak.longest_streak:
        streak.longest_streak = streak.current_streak
        changes['longest_streak'] = streak.longest_streak

    streak.last_active_date = today
    changes['current_streak'] = streak.current_streak
    changes['last_active_date'] = streak.last_active_date

    # Weekly active-days set (for the "X / 7 days this week" badge UI).
    week_days = _iso_days_set(streak.week_active_days, today)
    week_days.add(today.isoformat())
    streak.week_active_days = json.dumps(sorted(week_days))
    return changes


def touch_streak(user) -> Streak:
    """Record activity for `user` for today and persist. Safe to call often;
    idempotent within a single calendar day."""
    today = timezone.localdate()
    streak, _ = Streak.objects.get_or_create(user=user)
    _update_streak(streak, today)
    streak.save(update_fields=['current_streak', 'longest_streak', 'last_active_date', 'week_active_days'])
    return streak


def get_streak(user) -> Streak:
    streak, _ = Streak.objects.get_or_create(user=user)
    # Auto-advance rollover: if today is a new week, the returned week_active_days
    # reflects only the current week. last_active_date is left as-is (history).
    return streak


def week_active_count(streak: Streak) -> int:
    today = timezone.localdate()
    return len(_iso_days_set(streak.week_active_days, today))


# ── Badge evaluation ─────────────────────────────────────────────────────────
def evaluate_badges(user) -> list:
    """Compute which badges the user qualifies for and persist any newly-earned
    ones. Returns the list of NEW badges earned on this call (may be empty)."""
    ctx = _build_context(user)
    earned_keys = set(Badge.objects.filter(user=user).values_list('badge_key', flat=True))
    new_badges = []
    for key, meta in BADGE_REGISTRY.items():
        if key in earned_keys:
            continue
        if _badge_check(key, ctx):
            badge = Badge.objects.create(
                user=user, badge_key=key, tier=meta['tier'],
            )
            new_badges.append(badge)
    return new_badges


def _build_context(user) -> dict:
    from transactions.models import Income, Expense
    from budgets.models import Budget
    from savings.models import SavingsGoal

    expense_count = Expense.objects.filter(user=user).count()
    income_count = Income.objects.filter(user=user).count()
    total_txns = expense_count + income_count
    total_saved = float(
        SavingsGoal.objects.filter(user=user).aggregate(
            t=Sum('current_amount'))['t'] or 0
    )
    budgets = Budget.objects.filter(user=user).count()
    goals = SavingsGoal.objects.filter(user=user).count()
    streak = get_streak(user)
    return {
        'total_txns': total_txns,
        'expense_count': expense_count,
        'income_count': income_count,
        'total_saved': total_saved,
        'budget_count': budgets,
        'goal_count': goals,
        'current_streak': streak.current_streak,
    }


def _badge_check(key: str, ctx: dict) -> bool:
    if key == 'first_entry' and ctx['total_txns'] >= 1:
        return True
    if key == 'entries_10' and ctx['total_txns'] >= 10:
        return True
    if key == 'entries_50' and ctx['total_txns'] >= 50:
        return True
    if key == 'entries_200' and ctx['total_txns'] >= 200:
        return True
    if key == 'streak_3' and ctx['current_streak'] >= 3:
        return True
    if key == 'streak_7' and ctx['current_streak'] >= 7:
        return True
    if key == 'streak_30' and ctx['current_streak'] >= 30:
        return True
    if key == 'budget_creator' and ctx['budget_count'] >= 1:
        return True
    if key == 'savings_creator' and ctx['goal_count'] >= 1:
        return True
    if key == 'saver' and ctx['total_saved'] >= 10000:
        return True
    if key == 'big_saver' and ctx['total_saved'] >= 100000:
        return True
    return False


# ── Weekly summary ────────────────────────────────────────────────────────────
def build_weekly_summary(user, now=None) -> dict:
    """Aggregate this-week vs last-week income/expense/client-side-friendly
    figures. Returns plain dicts (no sensitive data)."""
    from transactions.models import Income, Expense

    if now is None:
        now = timezone.localtime()

    today = now.date()
    start_this_week = _monday_of(today)
    start_last_week = start_this_week - timedelta(days=7)

    def _sum(qs, lo: date, hi: date):
        return float(qs.filter(date__gte=lo, date__lt=hi).aggregate(
            t=Sum('amount'))['t'] or 0)

    this_inc = _sum(Income.objects.filter(user=user), start_this_week, start_this_week + timedelta(days=7))
    this_exp = _sum(Expense.objects.filter(user=user), start_this_week, start_this_week + timedelta(days=7))
    last_inc = _sum(Income.objects.filter(user=user), start_last_week, start_this_week)
    last_exp = _sum(Expense.objects.filter(user=user), start_last_week, start_this_week)

    def _top_cat(lo, hi):
        rows = (Expense.objects.filter(user=user, date__gte=lo, date__lt=hi)
                .values('category')
                .annotate(total=Sum('amount'))
                .order_by('-total')[:1])
        return rows[0]['category'] if rows else None

    net = this_inc - this_exp
    prev_net = last_inc - last_exp
    change_pct = ((this_exp - last_exp) / last_exp * 100) if last_exp else (100.0 if this_exp else 0.0)

    return {
        'week_start': start_this_week.isoformat(),
        'week_end': (start_this_week + timedelta(days=6)).isoformat(),
        'this_week': {'income': round(this_inc, 2), 'expense': round(this_exp, 2), 'net': round(net, 2)},
        'last_week': {'income': round(last_inc, 2), 'expense': round(last_exp, 2), 'net': round(prev_net, 2)},
        'expense_change_pct': round(change_pct, 1),
        'top_category': _top_cat(start_this_week, start_this_week + timedelta(days=7)),
        'days_active': week_active_count(get_streak(user)),
    }
