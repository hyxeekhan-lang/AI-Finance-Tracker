from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.conf import settings
from datetime import date, timedelta
import uuid
import requests as http_requests

from .models import User, Notification
from .payment_service import SubscriptionService


from .serializers import (
    UserRegistrationSerializer, UserSerializer, UserUpdateSerializer,
    ChangePasswordSerializer, ForgotPasswordSerializer,
    ResetPasswordSerializer, NotificationSerializer, AdminUserSerializer
)


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['email'] = user.email
        token['full_name'] = user.full_name
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        if not self.user.is_verified:
            from django.utils import timezone as _tz
            from datetime import timedelta as _td
            from rest_framework import serializers as _ser
            # naya code bhej do (60s throttle) taake user seedha verify kar sake
            if not self.user.password_reset_created_at or \
               _tz.now() - self.user.password_reset_created_at > _td(seconds=60):
                _send_verification_otp(self.user)
            raise _ser.ValidationError({
                'code': 'EMAIL_NOT_VERIFIED',
                'detail': 'Pehle apni email verify karein - code bhej diya gaya hai.',
                'email': self.user.email,
            })
        data['user'] = UserSerializer(self.user).data
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class ActiveUserTokenRefreshView(TokenRefreshView):
    """Token refresh that also checks if user is still active"""
    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as e:
            raise InvalidToken(e.args[0])

        # Check if user is still active
        refresh_token = request.data.get('refresh', '')
        if refresh_token:
            try:
                from rest_framework_simplejwt.tokens import RefreshToken as RT
                token = RT(refresh_token)
                user_id = token.payload.get('user_id')
                if user_id:
                    user = User.objects.filter(id=user_id).first()
                    if user and not user.is_active:
                        return Response(
                            {'detail': 'User account has been deactivated'},
                            status=status.HTTP_401_UNAUTHORIZED
                        )
            except (TokenError, Exception):
                return Response(
                    {'detail': 'Token is invalid or expired'},
                    status=status.HTTP_401_UNAUTHORIZED
                )

        return Response(serializer.validated_data, status=status.HTTP_200_OK)



def _send_verification_otp(user):
    """6-digit verification code generate kar ke email bhejta hai (Resend)."""
    import random
    import requests as _rq
    from django.utils import timezone as _tz

    otp = str(random.randint(100000, 999999))
    user.password_reset_token = otp
    user.password_reset_created_at = _tz.now()
    user.save(update_fields=['password_reset_token', 'password_reset_created_at'])

    first = user.first_name or 'there'
    html_body = (
        '<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#0a120b;color:#f8fafc;border-radius:16px;">'
        '<h2 style="color:#4ADE80;margin-bottom:8px;">AI Finance Tracker</h2>'
        f'<p style="color:#94a3b8;">Hi {first},</p>'
        '<p style="color:#cbd5e1;">Apna account verify karne ke liye ye code enter karein:</p>'
        f'<div style="font-size:40px;font-weight:900;letter-spacing:12px;color:#fff;background:#14251a;padding:20px;border-radius:12px;text-align:center;margin:20px 0;">{otp}</div>'
        '<p style="color:#94a3b8;font-size:13px;">Ye code <strong style="color:#f8fafc;">15 minutes</strong> mein expire ho jayega.</p>'
        '<p style="color:#475569;font-size:12px;margin-top:24px;">Agar aapne account nahi banaya to is email ko ignore karein.</p>'
        '</div>'
    )
    headers = {'Authorization': f'Bearer {settings.RESEND_API_KEY}', 'Content-Type': 'application/json'}
    payload = {
        'from': 'AI Finance <no-reply@aifinancepk.site>',
        'to': [user.email],
        'subject': f'{otp} - Your Verification Code',
        'html': html_body,
    }
    try:
        resp = _rq.post('https://api.resend.com/emails', headers=headers, json=payload, timeout=10)
        if resp.status_code != 200:
            payload['from'] = 'AI Finance Tracker <onboarding@resend.dev>'
            _rq.post('https://api.resend.com/emails', headers=headers, json=payload, timeout=10)
    except Exception:
        pass


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]

    def _verify_turnstile(self, request):
        """Server-side Cloudflare Turnstile validation.

        The secret is read from TURNSTILE_SECRET_KEY (server env only — never
        exposed to the browser). If the secret is not configured (local dev
        without it), verification is skipped so registration still works. Any
        missing/invalid token, or any Cloudflare-side error, fails CLOSED.
        """
        import os
        import requests

        secret = os.getenv('TURNSTILE_SECRET_KEY', '')
        if not secret:
            return  # not configured — skip (e.g. local dev)
        token = (request.data.get('cf_turnstile_response') or '').strip()
        if not token:
            return False
        # Honour the original visitor IP for Cloudflare's risk scoring.
        ip = request.META.get('HTTP_X_FORWARDED_FOR', '').split(',')[0].strip() \
            or request.META.get('REMOTE_ADDR', '')
        try:
            resp = requests.post(
                'https://challenges.cloudflare.com/turnstile/v0/siteverify',
                data={'secret': secret, 'response': token, 'remoteip': ip},
                timeout=10,
            )
            return bool(resp.json().get('success'))
        except Exception:
            return False

    def create(self, request, *args, **kwargs):
        # Cloudflare Turnstile — block registration unless the challenge passed.
        turnstile_ok = self._verify_turnstile(request)
        if turnstile_ok is False:
            return Response(
                {'error': 'Please complete the security check (CAPTCHA) before registering.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Attribute a referral (if any) — server-side fraud checks only.
        # Self-referral, duplicates, and dangling codes are rejected silently
        # (the new account is still created; the referral is simply not counted).
        raw_code = (request.data.get('referral_code') or '').strip()
        if raw_code:
            try:
                from .referral_service import attribute_referral
                attribute_referral(user, raw_code)
            except Exception:
                pass  # never block registration over a referral hiccup

        # 6-digit verification code email pe bhejo - bina verify account use nahi hoga
        _send_verification_otp(user)

        # Privacy-safe analytics: record registration + notify owner (best-effort,
        # never affects the registration response).
        try:
            from analytics.views import record_event_and_notify
            record_event_and_notify(event_name='user_registered', page='/register', user=user)
        except Exception:
            pass

        # Auto-start 14-day Pro trial for eligible new users
        try:
            if user.is_trial_eligible:
                SubscriptionService.start_trial(user, 'pro')
        except Exception:
            pass  # never block registration over a trial hiccup

        return Response({
            'message': 'Account ban gaya! Apni email pe bheja gaya 6-digit code enter karein.',
            'requires_verification': True,
            'email': user.email,
        }, status=status.HTTP_201_CREATED)


class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        from django.utils import timezone as _tz
        from datetime import timedelta as _td

        email = (request.data.get('email') or '').strip().lower()
        otp = (request.data.get('otp') or '').strip()
        if not email or not otp:
            return Response({'error': 'Email aur code dono zaroori hain'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({'error': 'Invalid code'}, status=status.HTTP_400_BAD_REQUEST)

        if not user.is_verified:
            if str(user.password_reset_token) != otp:
                return Response({'error': 'Ghalat code - email dobara check karein'}, status=status.HTTP_400_BAD_REQUEST)
            if not user.password_reset_created_at or \
               _tz.now() - user.password_reset_created_at > _td(minutes=15):
                return Response({'error': 'Code expire ho gaya - naya code mangwayein'}, status=status.HTTP_400_BAD_REQUEST)
            user.is_verified = True
            user.password_reset_token = None
            user.save()

        # SIMPLE_JWT's UPDATE_LAST_LOGIN only fires for the token serializer;
        # verification signs the user straight in, so stamp it here too.
        from django.contrib.auth.models import update_last_login
        update_last_login(None, user)

        refresh = RefreshToken.for_user(user)
        return Response({
            'message': 'Email verified! Welcome',
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        })


class ResendVerificationView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        from django.utils import timezone as _tz
        from datetime import timedelta as _td

        email = (request.data.get('email') or '').strip().lower()
        try:
            user = User.objects.get(email=email)
            if user.is_verified:
                return Response({'message': 'Email already verified - login karein'})
            # 60s throttle - spam se bachao
            if user.password_reset_created_at and _tz.now() - user.password_reset_created_at < _td(seconds=60):
                return Response({'error': 'Thora intezar karein - naya code 1 minute baad mangwa sakte hain'},
                                status=status.HTTP_429_TOO_MANY_REQUESTS)
            _send_verification_otp(user)
        except User.DoesNotExist:
            pass
        return Response({'message': 'Agar account maujood hai to naya code bhej diya gaya hai'})


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if not request.user.check_password(serializer.validated_data['old_password']):
            return Response({'error': 'Old password is incorrect'}, status=status.HTTP_400_BAD_REQUEST)

        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        return Response({'message': 'Password changed successfully'})


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        import random, urllib.parse, requests as http_req
        from django.utils import timezone
        email = request.data.get('email', '').strip().lower()
        if not email:
            return Response({'error': 'Email is required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
            otp = str(random.randint(100000, 999999))
            user.password_reset_token = otp
            user.password_reset_created_at = timezone.now()
            user.save()
            reset_link = (
                f'https://aifinancepk.site/reset-password'
                f'?email={urllib.parse.quote(user.email)}&token={otp}'
            )
            first = user.first_name or 'there'
            html_body = (
                '<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#0f172a;color:#f8fafc;border-radius:16px;">'
                '<h2 style="color:#6366f1;margin-bottom:8px;">AI Finance Tracker</h2>'
                f'<p style="color:#94a3b8;">Hi {first},</p>'
                '<p style="color:#cbd5e1;">Your password reset code is:</p>'
                f'<div style="font-size:40px;font-weight:900;letter-spacing:12px;color:#fff;background:#1e293b;padding:20px;border-radius:12px;text-align:center;margin:20px 0;">{otp}</div>'
                '<p style="color:#94a3b8;font-size:13px;">This code expires in <strong style="color:#f8fafc;">15 minutes</strong>.</p>'
                f'<a href="{reset_link}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;margin:8px 0;">Reset Password</a>'
                '<p style="color:#475569;font-size:12px;margin-top:24px;">If you did not request this, ignore this email.</p>'
                '</div>'
            )
            _headers = {
                'Authorization': f'Bearer {settings.RESEND_API_KEY}',
                'Content-Type': 'application/json',
            }
            _payload = {
                'from': 'AI Finance <no-reply@aifinancepk.site>',
                'to': [user.email],
                'subject': 'Your Password Reset Code',
                'html': html_body,
            }
            _resp = http_req.post('https://api.resend.com/emails',
                                  headers=_headers, json=_payload, timeout=10)
            if _resp.status_code != 200:
                # domain not verified yet — sandbox sender (delivers to owner only)
                _payload['from'] = 'AI Finance Tracker <onboarding@resend.dev>'
                http_req.post('https://api.resend.com/emails',
                              headers=_headers, json=_payload, timeout=10)
        except User.DoesNotExist:
            pass
        return Response({'message': 'If this email exists, a 6-digit code has been sent.'})


class VerifyOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        from django.utils import timezone
        from datetime import timedelta
        email = request.data.get('email', '').strip().lower()
        otp   = request.data.get('otp', '').strip()
        if not email or not otp:
            return Response({'error': 'Email and OTP required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
            if str(user.password_reset_token) != otp:
                return Response({'error': 'Invalid code. Please check and try again.'}, status=status.HTTP_400_BAD_REQUEST)
            if not user.password_reset_created_at or \
               timezone.now() - user.password_reset_created_at > timedelta(minutes=15):
                return Response({'error': 'Code has expired. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
            return Response({'message': 'OTP verified', 'valid': True})
        except User.DoesNotExist:
            return Response({'error': 'Invalid code.'}, status=status.HTTP_400_BAD_REQUEST)


class ResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        from django.utils import timezone
        from datetime import timedelta
        email    = request.data.get('email', '').strip().lower()
        otp      = request.data.get('otp', '').strip()
        new_pass = request.data.get('new_password', '')
        if not email or not otp or not new_pass:
            return Response({'error': 'Email, OTP and new password required'}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_pass) < 8:
            return Response({'error': 'Password must be at least 8 characters'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
            if str(user.password_reset_token) != otp:
                return Response({'error': 'Invalid or expired code.'}, status=status.HTTP_400_BAD_REQUEST)
            if not user.password_reset_created_at or \
               timezone.now() - user.password_reset_created_at > timedelta(minutes=15):
                return Response({'error': 'Code expired. Request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(new_pass)
            user.password_reset_token = None
            user.password_reset_created_at = None
            user.save()
            return Response({'message': 'Password reset successfully!'})
        except User.DoesNotExist:
            return Response({'error': 'Invalid request.'}, status=status.HTTP_400_BAD_REQUEST)


class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)


class MarkNotificationReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk=None):
        if pk:
            Notification.objects.filter(id=pk, user=request.user).update(is_read=True)
        else:
            Notification.objects.filter(user=request.user).update(is_read=True)
        return Response({'message': 'Marked as read'})


class ResetUserDataView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.data.get('confirm') != 'RESET':
            return Response({'error': 'Confirmation required'}, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        from transactions.models import Income, Expense
        from budgets.models import Budget
        from savings.models import SavingsGoal

        expenses_count   = Expense.objects.filter(user=user).count()
        income_count     = Income.objects.filter(user=user).count()
        budgets_count    = Budget.objects.filter(user=user).count()
        goals_count      = SavingsGoal.objects.filter(user=user).count()
        notifs_count     = Notification.objects.filter(user=user).count()

        Expense.objects.filter(user=user).delete()
        Income.objects.filter(user=user).delete()
        Budget.objects.filter(user=user).delete()
        SavingsGoal.objects.filter(user=user).delete()
        Notification.objects.filter(user=user).delete()

        return Response({
            'message': 'All data reset successfully',
            'deleted': {
                'expenses':      expenses_count,
                'income':        income_count,
                'budgets':       budgets_count,
                'savings_goals': goals_count,
                'notifications': notifs_count,
            }
        })


class DashboardStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from transactions.models import Income, Expense
        from savings.models import SavingsGoal
        from django.db.models import Sum
        from django.utils import timezone

        user = request.user
        now = timezone.now()
        current_month = now.month
        current_year = now.year

        # Sum() DecimalField par Decimal lautata hai, aur neeche in values par
        # float ke saath hisaab hota hai. Python mein Decimal aur float ko mila
        # kar minus karne par TypeError aata hai — jis se yeh poora endpoint 500
        # de deta tha. Crash sirf un users ko aata tha jinke paas is mahine AUR
        # pichle mahine dono ka data ho, is liye naye accounts theek chalte the
        # aur purane account par dashboard khulta hi nahi tha.
        #
        # Is liye yahan hi ek dafa float mein convert kar lete hain, taake
        # neeche har hisaab ek hi type par ho.
        def _total(qs, field='amount'):
            return float(qs.aggregate(total=Sum(field))['total'] or 0)

        # Current month
        monthly_income = _total(Income.objects.filter(
            user=user, date__month=current_month, date__year=current_year
        ))

        monthly_expenses = _total(Expense.objects.filter(
            user=user, date__month=current_month, date__year=current_year
        ))

        # Previous month
        prev_month = current_month - 1 if current_month > 1 else 12
        prev_year = current_year if current_month > 1 else current_year - 1

        prev_income = _total(Income.objects.filter(
            user=user, date__month=prev_month, date__year=prev_year
        ))

        prev_expenses = _total(Expense.objects.filter(
            user=user, date__month=prev_month, date__year=prev_year
        ))

        total_savings = _total(SavingsGoal.objects.filter(user=user), 'current_amount')

        total_balance = monthly_income - monthly_expenses

        unread_notifications = Notification.objects.filter(
            user=user, is_read=False
        ).count()

        def pct_change(curr, prev):
            if prev == 0:
                return 0
            return round(((curr - prev) / prev) * 100, 1)

        return Response({
            'current_balance': float(total_balance),
            'monthly_income': float(monthly_income),
            'monthly_expenses': float(monthly_expenses),
            'total_savings': float(total_savings),
            'unread_notifications': unread_notifications,
            'income_change': pct_change(monthly_income, prev_income),
            'expense_change': pct_change(monthly_expenses, prev_expenses),
            'balance_change': pct_change(total_balance, prev_income - prev_expenses),
        })


# â”€â”€â”€ Admin Views â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class IsAdminUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_staff)


class AdminUserListView(generics.ListAPIView):
    """Admin: list all users with their stats"""
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        qs = User.objects.all().order_by('-created_at')
        search = self.request.query_params.get('search', '')
        if search:
            from django.db.models import Q
            qs = qs.filter(
                Q(email__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search)
            )
        status_filter = self.request.query_params.get('status', '')
        if status_filter == 'active':
            qs = qs.filter(is_active=True)
        elif status_filter == 'inactive':
            qs = qs.filter(is_active=False)
        elif status_filter == 'pro':
            qs = qs.filter(is_pro=True)
        elif status_filter == 'unverified':
            qs = qs.filter(is_verified=False)
        return qs


class AdminToggleUserActiveView(APIView):
    """Admin: activate or deactivate a user"""
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        try:
            target_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        if target_user.id == request.user.id:
            return Response({'error': 'You cannot deactivate your own account'}, status=status.HTTP_400_BAD_REQUEST)

        target_user.is_active = not target_user.is_active
        target_user.save()

        action = 'activated' if target_user.is_active else 'deactivated'
        return Response({
            'message': f'User {action} successfully',
            'is_active': target_user.is_active,
            'user': AdminUserSerializer(target_user).data,
        })


class AdminVerifyUserView(APIView):
    """Admin: manually verify a user's email"""
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        try:
            target_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        target_user.is_verified = True
        target_user.save()
        return Response({
            'message': 'User verified successfully',
            'is_verified': True,
            'user': AdminUserSerializer(target_user).data,
        })


class AdminToggleProView(APIView):
    """Admin: toggle Pro status for a user"""
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        try:
            target_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        from django.utils import timezone
        target_user.is_pro = not target_user.is_pro
        target_user.pro_since = timezone.now() if target_user.is_pro else None
        target_user.save()
        return Response({
            'message': f'User {"upgraded to Pro" if target_user.is_pro else "downgraded to Free"}',
            'is_pro': target_user.is_pro,
            'user': AdminUserSerializer(target_user).data,
        })


class AdminTrialStartView(APIView):
    """Admin: start a trial for a user"""
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        try:
            target_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        plan = request.data.get('plan', 'pro')
        from .payment_service import SubscriptionService
        sub = SubscriptionService.start_trial(target_user, plan)
        return Response({
            'message': f'Trial started for {target_user.email}',
            'trial_ends_at': sub.trial_ends_at,
            'user': AdminUserSerializer(target_user).data,
        })


class AdminTrialExtendView(APIView):
    """Admin: extend a user's trial by N days"""
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        try:
            target_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            sub = target_user.subscription
        except Exception:
            return Response({'error': 'User has no subscription'}, status=status.HTTP_400_BAD_REQUEST)

        days = int(request.data.get('days', 14))
        from django.utils import timezone
        from datetime import timedelta
        base = sub.trial_ends_at if sub.trial_ends_at and sub.trial_ends_at > timezone.now() else timezone.now()
        sub.trial_ends_at = base + timedelta(days=days)
        sub.save(update_fields=['trial_ends_at', 'updated_at'])
        return Response({
            'message': f'Trial extended by {days} days',
            'trial_ends_at': sub.trial_ends_at,
            'user': AdminUserSerializer(target_user).data,
        })


class AdminTrialEndView(APIView):
    """Admin: end a user's trial immediately"""
    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        try:
            target_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            sub = target_user.subscription
        except Exception:
            return Response({'error': 'User has no subscription'}, status=status.HTTP_400_BAD_REQUEST)

        from django.utils import timezone
        sub.status = 'cancelled'
        sub.trial_ends_at = timezone.now()
        sub.save(update_fields=['status', 'trial_ends_at', 'updated_at'])
        target_user.is_pro = False
        target_user.save(update_fields=['is_pro'])
        return Response({
            'message': f'Trial ended for {target_user.email}',
            'user': AdminUserSerializer(target_user).data,
        })


class AdminStatsView(APIView):
    """Admin: platform-wide statistics"""
    permission_classes = [IsAdminUser]

    def get(self, request):
        from transactions.models import Income, Expense
        from django.db.models import Sum, Count
        from django.utils import timezone
        from datetime import timedelta

        now = timezone.now()

        total_users = User.objects.count()
        active_users = User.objects.filter(is_active=True).count()
        verified_users = User.objects.filter(is_verified=True).count()
        pro_users = User.objects.filter(is_pro=True).count()
        new_users_this_month = User.objects.filter(
            created_at__month=now.month, created_at__year=now.year
        ).count()

        # Sign-in activity. last_login is stamped on every token issue
        # (SIMPLE_JWT UPDATE_LAST_LOGIN, plus the explicit calls in the Google
        # and email-verification paths), so these are real "who showed up" counts.
        active_today = User.objects.filter(last_login__gte=now - timedelta(days=1)).count()
        active_this_week = User.objects.filter(last_login__gte=now - timedelta(days=7)).count()

        total_income = Income.objects.aggregate(t=Sum('amount'))['t'] or 0
        total_expenses = Expense.objects.aggregate(t=Sum('amount'))['t'] or 0

        # Users registered per month (last 6 months)
        from django.db.models.functions import TruncMonth
        monthly_registrations = (
            User.objects
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(count=Count('id'))
            .order_by('month')
        )
        monthly_data = [
            {
                'month': item['month'].strftime('%b %Y'),
                'users': item['count'],
            }
            for item in monthly_registrations
        ]

        return Response({
            'total_users': total_users,
            'active_users': active_users,
            'inactive_users': total_users - active_users,
            'verified_users': verified_users,
            'pro_users': pro_users,
            'active_today': active_today,
            'active_this_week': active_this_week,
            'new_users_this_month': new_users_this_month,
            'total_income': float(total_income),
            'total_expenses': float(total_expenses),
            'monthly_registrations': monthly_data,
        })


# ──────────────── Wallet Connect Admin Views ────────────────

class AdminWalletConnectConfigView(APIView):
    """Admin: get wallet connect configuration"""
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import WalletConnectConfig
        config = WalletConnectConfig.get_config()
        return Response({
            'enabled': config.enabled,
            'updated_at': config.updated_at,
        })


class AdminWalletConnectToggleView(APIView):
    """Admin: enable/disable wallet connect feature"""
    permission_classes = [IsAdminUser]

    def post(self, request):
        from .models import WalletConnectConfig
        enabled = request.data.get('enabled')
        if enabled is None:
            return Response({'error': 'enabled field is required'}, status=status.HTTP_400_BAD_REQUEST)

        config = WalletConnectConfig.get_config()
        config.enabled = bool(enabled)
        config.save()

        # Log the action
        from .models import WalletConnectLog
        WalletConnectLog.objects.create(
            user=request.user,
            user_email=request.user.email,
            method='',
            action='enabled' if config.enabled else 'disabled',
            details=f'Wallet Connect feature {"enabled" if config.enabled else "disabled"} by admin',
        )

        return Response({
            'message': f'Wallet Connect {"enabled" if config.enabled else "disabled"}',
            'enabled': config.enabled,
        })


class AdminWalletConnectLogsView(APIView):
    """Admin: list wallet connect activity logs"""
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import WalletConnectLog
        from django.core.paginator import Paginator

        page = int(request.query_params.get('page', 1))
        page_size = int(request.query_params.get('page_size', 20))

        logs_qs = WalletConnectLog.objects.select_related('user').all()

        paginator = Paginator(logs_qs, page_size)
        page_obj = paginator.get_page(page)

        results = []
        for log in page_obj:
            results.append({
                'id': str(log.id),
                'created_at': log.created_at.isoformat(),
                'user_email': log.user_email,
                'user_id': str(log.user.id) if log.user else None,
                'method': log.method,
                'action': log.action,
                'amount': float(log.amount) if log.amount else None,
                'details': log.details,
            })

        return Response({
            'count': paginator.count,
            'total_pages': paginator.num_pages,
            'current_page': page_obj.number,
            'page_size': page_size,
            'results': results,
        })


class GoogleAuthView(APIView):
    """Sign in / sign up with Google via Firebase ID token"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        id_token    = request.data.get('id_token', '').strip()
        display_name = request.data.get('display_name', '')
        photo_url   = request.data.get('photo_url', '')

        if not id_token:
            return Response({'error': 'id_token is required'}, status=status.HTTP_400_BAD_REQUEST)

        firebase_api_key = getattr(settings, 'FIREBASE_API_KEY', '')
        if not firebase_api_key:
            return Response({'error': 'Firebase not configured on server'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Verify token with Firebase Identity Toolkit (no firebase-admin needed).
        # NOTE: accounts:lookup validates token freshness/existence but does NOT
        # cryptographically verify the JWT signature. For full signature verification
        # install firebase-admin and use auth.verify_id_token(id_token) instead.
        # Cold start pe pehli outbound request timeout ho sakti hai — crash (500) ke
        # bajaye khud retry karo, aur aakhri fail pe 503 do taake client retry kar sake.
        resp = None
        for attempt in range(3):
            try:
                resp = http_requests.post(
                    f'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={firebase_api_key}',
                    json={'idToken': id_token},
                    timeout=15,
                )
                break
            except http_requests.RequestException:
                if attempt == 2:
                    return Response(
                        {'error': 'Could not reach Google to verify sign-in. Please try again.'},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )

        if resp.status_code != 200:
            return Response({'error': 'Invalid Google token'}, status=status.HTTP_401_UNAUTHORIZED)

        data = resp.json()
        if not data.get('users'):
            return Response({'error': 'User not found in Firebase'}, status=status.HTTP_401_UNAUTHORIZED)

        firebase_user = data['users'][0]
        email = firebase_user.get('email', '')
        if not email:
            return Response({'error': 'Email not provided by Google'}, status=status.HTTP_400_BAD_REQUEST)

        # Parse name from displayName or photo URL
        name_parts = (display_name or firebase_user.get('displayName', '')).split(' ', 1)
        first_name = name_parts[0] if name_parts else ''
        last_name  = name_parts[1] if len(name_parts) > 1 else ''

        # Get or create Django user
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                'first_name':  first_name,
                'last_name':   last_name,
                'is_verified': True,
                'is_active':   True,
            }
        )

        # Update name/photo if returning user and fields are empty
        if not created:
            updated = False
            if not user.first_name and first_name:
                user.first_name = first_name
                updated = True
            if not user.last_name and last_name:
                user.last_name = last_name
                updated = True
            if updated:
                user.save()

        # Attribute a referral if this is a new Google sign-up with a referral code
        if created:
            raw_code = (request.data.get('referral_code') or '').strip()
            if raw_code:
                try:
                    from .referral_service import attribute_referral
                    attribute_referral(user, raw_code)
                except Exception:
                    pass  # never block Google sign-in over a referral hiccup

        # SIMPLE_JWT's UPDATE_LAST_LOGIN does not reach this path — Google sign-in
        # mints tokens directly instead of going through the token serializer.
        from django.contrib.auth.models import update_last_login
        update_last_login(None, user)

        # Generate Django JWT tokens
        refresh = RefreshToken.for_user(user)
        refresh['email']     = user.email
        refresh['full_name'] = user.full_name

        return Response({
            'user': UserSerializer(user).data,
            'tokens': {
                'access':  str(refresh.access_token),
                'refresh': str(refresh),
            },
            'created': created,
        }, status=status.HTTP_200_OK)






