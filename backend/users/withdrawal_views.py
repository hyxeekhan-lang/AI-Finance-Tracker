"""Withdrawal + Referral stats API views."""
from rest_framework import status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone

from .referral_service import get_or_create_code, stats_for, history_for
from .withdrawal_service import get_user_balance, get_user_withdrawals, create_withdrawal
from .withdrawal_models import WithdrawalRequest


class ReferralStatsView(APIView):
    """GET /api/auth/referral/stats/ — user's referral code, stats, and history."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        stats = stats_for(user)
        history = history_for(user)

        # Build full referral link
        frontend_url = 'https://aifinancepk.site'
        stats['referral_link'] = f"{frontend_url}/?ref={stats['code']}"

        return Response({
            'stats': stats,
            'history': history,
        })


class WalletBalanceView(APIView):
    """GET /api/auth/wallet/balance/ — user's earning balance."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        balance = get_user_balance(request.user)
        return Response(balance)


class WithdrawalListView(APIView):
    """GET /api/auth/withdrawals/ — user's withdrawal history."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        withdrawals = get_user_withdrawals(request.user)
        return Response(withdrawals)


class WithdrawalCreateView(APIView):
    """POST /api/auth/withdrawals/ — create a withdrawal request."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        amount = request.data.get('amount')
        method = request.data.get('method', '').lower()
        account_number = request.data.get('account_number', '')
        account_name = request.data.get('account_name', '')

        if not amount:
            return Response(
                {'error': 'Amount is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        withdrawal, error = create_withdrawal(
            user, amount, method, account_number, account_name
        )

        if error:
            return Response(
                {'error': error},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(withdrawal, status=status.HTTP_201_CREATED)


# ── Admin Withdrawal Management ──────────────────────────────────────────────

class IsAdminUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_staff)


class AdminWithdrawalListView(APIView):
    """GET /api/auth/admin/withdrawals/ — list all withdrawal requests for admin."""
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def get(self, request):
        status_filter = request.query_params.get('status', '')
        qs = WithdrawalRequest.objects.select_related('user').order_by('-created_at')

        if status_filter:
            qs = qs.filter(status=status_filter)

        withdrawals = []
        for w in qs[:100]:
            withdrawals.append({
                'id': str(w.id),
                'user_email': w.user.email,
                'user_name': w.user.get_full_name() if hasattr(w.user, 'get_full_name') else w.user.email,
                'amount': str(w.amount),
                'method': w.method,
                'method_display': w.get_method_display(),
                'account_number': w.account_number,
                'account_name': w.account_name,
                'status': w.status,
                'status_display': w.get_status_display(),
                'admin_note': w.admin_note,
                'created_at': w.created_at.isoformat(),
                'processed_at': w.processed_at.isoformat() if w.processed_at else None,
            })

        return Response({
            'withdrawals': withdrawals,
            'count': len(withdrawals),
        })


class AdminWithdrawalActionView(APIView):
    """POST /api/auth/admin/withdrawals/{id}/approve/ — approve or pay a withdrawal."""
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request, withdrawal_id):
        action = request.data.get('action', '')  # 'approve', 'pay', 'reject'
        admin_note = request.data.get('admin_note', '')

        try:
            withdrawal = WithdrawalRequest.objects.get(id=withdrawal_id)
        except WithdrawalRequest.DoesNotExist:
            return Response({'error': 'Withdrawal not found'}, status=status.HTTP_404_NOT_FOUND)

        if action == 'approve':
            if withdrawal.status != 'pending':
                return Response({'error': 'Only pending withdrawals can be approved'}, status=status.HTTP_400_BAD_REQUEST)
            withdrawal.status = 'approved'
            withdrawal.admin_note = admin_note
            withdrawal.processed_at = timezone.now()
            withdrawal.save()
            return Response({'success': True, 'message': f'Withdrawal approved. Send ₨{withdrawal.amount} to {withdrawal.account_number} ({withdrawal.method_display})'})

        elif action == 'pay':
            if withdrawal.status not in ('pending', 'approved'):
                return Response({'error': 'Only pending/approved withdrawals can be marked as paid'}, status=status.HTTP_400_BAD_REQUEST)
            withdrawal.status = 'paid'
            withdrawal.admin_note = admin_note or 'Payment sent manually'
            withdrawal.processed_at = timezone.now()
            withdrawal.save()
            return Response({'success': True, 'message': f'Withdrawal marked as paid — ₨{withdrawal.amount} sent to {withdrawal.account_number}'})

        elif action == 'reject':
            if withdrawal.status == 'paid':
                return Response({'error': 'Paid withdrawals cannot be rejected'}, status=status.HTTP_400_BAD_REQUEST)
            withdrawal.status = 'rejected'
            withdrawal.admin_note = admin_note or 'Rejected by admin'
            withdrawal.processed_at = timezone.now()
            withdrawal.save()
            return Response({'success': True, 'message': 'Withdrawal rejected'})

        return Response({'error': 'Invalid action. Use: approve, pay, reject'}, status=status.HTTP_400_BAD_REQUEST)
