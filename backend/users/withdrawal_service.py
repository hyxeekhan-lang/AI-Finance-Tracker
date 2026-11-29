"""Wallet balance + withdrawal business logic.

All balance calculations are server-side. The frontend never modifies balances.
"""
from decimal import Decimal
from django.db.models import Sum
from django.db import transaction
from django.utils import timezone

from .referral_models import RewardLedger
from .withdrawal_models import WithdrawalRequest


def get_user_balance(user):
    """Calculate user's available balance from reward ledger minus pending/approved withdrawals."""
    earned = RewardLedger.objects.filter(user=user).aggregate(
        total=Sum('amount')
    )['total'] or Decimal('0.00')

    withdrawn = WithdrawalRequest.objects.filter(
        user=user,
        status__in=['pending', 'approved', 'paid'],
    ).aggregate(
        total=Sum('amount')
    )['total'] or Decimal('0.00')

    return {
        'total_earned': str(earned),
        'total_withdrawn': str(withdrawn),
        'available_balance': str(earned - withdrawn),
        'currency': 'PKR',
    }


def get_user_withdrawals(user, limit=20):
    """Return recent withdrawal requests for the user."""
    qs = WithdrawalRequest.objects.filter(user=user).order_by('-created_at')[:limit]
    return [
        {
            'id': str(w.id),
            'amount': str(w.amount),
            'method': w.method,
            'method_display': w.get_method_display(),
            'account_number': w.account_number,
            'account_name': w.account_name,
            'status': w.status,
            'status_display': w.get_status_display(),
            'admin_note': w.admin_note if w.status == 'rejected' else '',
            'created_at': w.created_at.isoformat(),
            'processed_at': w.processed_at.isoformat() if w.processed_at else None,
        }
        for w in qs
    ]


def create_withdrawal(user, amount, method, account_number, account_name=''):
    """Create a withdrawal request after validating balance and limits."""
    from decimal import Decimal as D

    amount = D(str(amount))

    # Validate amount range
    if amount < D('100'):
        return None, 'Minimum withdrawal is ₨100'
    if amount > D('50000'):
        return None, 'Maximum withdrawal is ₨50,000'

    # Validate method
    if method not in ('jazzcash', 'easypaisa'):
        return None, 'Invalid method. Choose JazzCash or EasyPaisa.'

    # Validate account number format (Pakistani mobile format)
    clean_num = account_number.replace('-', '').replace(' ', '')
    if not clean_num.startswith('03') or len(clean_num) != 11 or not clean_num.isdigit():
        return None, 'Invalid account number. Use 03XXXXXXXXX format.'

    # Check available balance
    balance = get_user_balance(user)
    available = D(balance['available_balance'])
    if amount > available:
        return None, f'Insufficient balance. Available: ₨{available}'

    # Check for pending withdrawal (only 1 pending at a time)
    pending = WithdrawalRequest.objects.filter(user=user, status='pending').exists()
    if pending:
        return None, 'You already have a pending withdrawal. Wait for it to be processed.'

    # Create withdrawal
    withdrawal = WithdrawalRequest.objects.create(
        user=user,
        amount=amount,
        method=method,
        account_number=clean_num,
        account_name=account_name,
        status='pending',
    )

    return {
        'id': str(withdrawal.id),
        'amount': str(withdrawal.amount),
        'method': withdrawal.method,
        'method_display': withdrawal.get_method_display(),
        'account_number': withdrawal.account_number,
        'status': withdrawal.status,
        'created_at': withdrawal.created_at.isoformat(),
    }, None
