"""Referral business logic.

All reward math lives here. The frontend only ever reads derived totals; it can
never create a RewardLedger entry or change a Referral's reward.

Reward rule (backend-configured, single source of truth):
  - When a referred user completes a *paid* subscription (Payment.status ==
    'completed'), the referrer earns REWARD_PER_COMPLETED_REFERRAL PKR.
  - Pending referrals (registered but not yet paid) earn nothing until the
    payment webhook/verify confirms completion.
"""
from decimal import Decimal
from django.db import transaction
from django.utils import timezone

from .referral_models import Referral, RewardLedger
from .payment_models import Payment

# ── Reward config (do NOT trust the client for any of this) ────────────────────
REWARD_PER_COMPLETED_REFERRAL = Decimal('50.00')  # PKR credited to the referrer
REWARD_CURRENCY = 'PKR'


def get_or_create_code(user):
    """Return the referrer code for a user, creating one if absent.

    Stored on the User as `referral_code` — added via migration. We fall back to
    a model field; if the field is missing we generate+persist it on the user.
    """
    code = getattr(user, 'referral_code', None)
    if not code:
        # avoid collisions with existing codes
        existing = set(
            Referral.objects.values_list('code', flat=True)
        )
        while True:
            from .referral_models import make_referral_code
            candidate = make_referral_code()
            if candidate not in existing:
                break
        if hasattr(user, 'referral_code'):
            user.referral_code = candidate
            user.save(update_fields=['referral_code'])
        code = candidate
    return code


def attribute_referral(referee, raw_code):
    """Called at registration. Links referee to a referrer if the code is valid.

    Hard fraud guards — returns False (no referral created) when:
      - code is empty/None
      - code matches the referee's own code (self-referral)
      - referee already has a referrer (first valid attribution wins)
      - the referrer user does not exist
    """
    if not raw_code:
        return False
    code = (raw_code or '').strip().upper()
    if not code:
        return False

    referrer_code = (getattr(referee, 'referral_code', None) or '').upper()
    if code == referrer_code:
        # self-referral — explicitly forbidden
        return False

    from .models import User
    try:
        referrer = User.objects.get(referral_code__iexact=code)
    except User.DoesNotExist:
        return False

    if referrer.id == referee.id:
        return False

    # idempotent: never attribute the same referee twice
    if Referral.objects.filter(referee=referee).exists():
        return False

    # prevent the referrer from also being referred by the referee (circular)
    if Referral.objects.filter(referrer=referee, referee=referrer).exists():
        return False

    Referral.objects.create(
        referrer=referrer,
        referee=referee,
        code=code,
        status='pending',
    )
    return True


def credit_referrer_for_payment(payment):
    """Grant the referrer reward when a referred user completes a payment.

    Idempotent: a referral is only ever rewarded once (status flips pending ->
    rewarded, and we guard on status). Called from the payment-completion path
    (webhook verify / admin approve / Stripe verify), never from the browser.
    """
    referee = payment.user
    try:
        referral = Referral.objects.select_related('referrer').get(referee=referee)
    except Referral.DoesNotExist:
        return None

    if referral.status == 'rewarded':
        return None  # already credited — replay protection

    if payment.status != 'completed':
        return None

    with transaction.atomic():
        referral.status = 'rewarded'
        referral.reward_amount = REWARD_PER_COMPLETED_REFERRAL
        referral.reward_currency = REWARD_CURRENCY
        referral.rewarded_at = timezone.now()
        referral.save()

        RewardLedger.objects.create(
            user=referral.referrer,
            referral=referral,
            amount=REWARD_PER_COMPLETED_REFERRAL,
            currency=REWARD_CURRENCY,
            reason='referral_completed',
        )
    return referral


def stats_for(user):
    """Derived referral + reward stats. Server-side totals only."""
    referrals = Referral.objects.filter(referrer=user)
    total = referrals.count()
    successful = referrals.filter(status='rewarded').count()
    pending = referrals.filter(status='pending').count()

    earned = RewardLedger.objects.filter(user=user).aggregate(
        total=models_sum('amount')
    )['total'] or Decimal('0.00')

    return {
        'code': get_or_create_code(user),
        'referral_link': '',  # filled in by the view with FRONTEND_URL
        'total_referrals': total,
        'successful_referrals': successful,
        'pending_referrals': pending,
        'total_earned': str(earned),          # frontend expects total_earned
        'earned_rewards': str(earned),        # keep for backward compat
        'earned_rewards_currency': REWARD_CURRENCY,
        'pending_rewards': str(REWARD_PER_COMPLETED_REFERRAL * pending),
        'reward_per_referral': str(REWARD_PER_COMPLETED_REFERRAL),
        'reward_currency': REWARD_CURRENCY,
    }


def history_for(user):
    """Recent referral rows for the referrer (date/status/reward)."""
    rows = Referral.objects.filter(referrer=user).select_related('referee')[:50]
    return [
        {
            'id': str(r.id),
            'referee_email': r.referee.email,
            'status': r.status,
            'reward_amount': str(r.reward_amount),  # frontend expects reward_amount
            'reward_currency': r.reward_currency,
            'created_at': r.created_at,
            'rewarded_at': r.rewarded_at,
        }
        for r in rows
    ]


def models_sum(field):
    """Small helper so we don't import Sum at module top in a confusing spot."""
    from django.db.models import Sum
    return Sum(field)
