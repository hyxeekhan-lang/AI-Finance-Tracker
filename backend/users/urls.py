from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenBlacklistView
from . import views
from .payment_views import PaymentViewSet, payment_webhook, safepay_webhook
from .gamification_views import StreakView, WeeklySummaryView, BadgesView
from .withdrawal_views import ReferralStatsView, WalletBalanceView, WithdrawalListView, WithdrawalCreateView, AdminWithdrawalListView, AdminWithdrawalActionView

router = DefaultRouter()
router.register(r'payments', PaymentViewSet, basename='payment')

urlpatterns = [
    path('', include(router.urls)),
    # Provider webhook/IPN receiver — must be reachable without auth, and it is
    # deliberately outside the DRF router so it bypasses auth/permission checks.
    path('payments/webhook/', payment_webhook, name='payment_webhook'),
    # Safepay-specific webhook — no auth, HMAC-verified by the provider adapter.
    path('payments/safepay/webhook/', safepay_webhook, name='safepay_webhook'),
    path('register/', views.RegisterView.as_view(), name='register'),
    path('login/', views.CustomTokenObtainPairView.as_view(), name='login'),
    path('logout/', TokenBlacklistView.as_view(), name='logout'),
    path('token/refresh/', views.ActiveUserTokenRefreshView.as_view(), name='token_refresh'),
    path('verify-email/', views.VerifyEmailView.as_view(), name='verify_email'),
    path('resend-verification/', views.ResendVerificationView.as_view(), name='resend_verification'),
    path('profile/', views.ProfileView.as_view(), name='profile'),
    path('change-password/', views.ChangePasswordView.as_view(), name='change_password'),
    path('forgot-password/', views.ForgotPasswordView.as_view(), name='forgot_password'),
    path('verify-otp/', views.VerifyOTPView.as_view(), name='verify_otp'),
    path('reset-password/', views.ResetPasswordView.as_view(), name='reset_password'),
    path('notifications/', views.NotificationListView.as_view(), name='notifications'),
    path('notifications/mark-read/', views.MarkNotificationReadView.as_view(), name='mark_all_read'),
    path('notifications/<uuid:pk>/mark-read/', views.MarkNotificationReadView.as_view(), name='mark_read'),
    path('dashboard/stats/', views.DashboardStatsView.as_view(), name='dashboard_stats'),
    path('streak/', StreakView.as_view(), name='streak'),
    path('weekly-summary/', WeeklySummaryView.as_view(), name='weekly_summary'),
    path('badges/', BadgesView.as_view(), name='badges'),
    path('reset-data/', views.ResetUserDataView.as_view(), name='reset_data'),
    # Referral + Withdrawal endpoints
    path('referral/stats/', ReferralStatsView.as_view(), name='referral_stats'),
    path('wallet/balance/', WalletBalanceView.as_view(), name='wallet_balance'),
    path('withdrawals/', WithdrawalListView.as_view(), name='withdrawal_list'),
    path('withdrawals/create/', WithdrawalCreateView.as_view(), name='withdrawal_create'),

    path('google/', views.GoogleAuthView.as_view(), name='google_auth'),

    # Admin endpoints (staff only)
    path('admin/users/', views.AdminUserListView.as_view(), name='admin_users'),
    path('admin/users/<uuid:user_id>/toggle-active/', views.AdminToggleUserActiveView.as_view(), name='admin_toggle_active'),
    path('admin/users/<uuid:user_id>/verify/', views.AdminVerifyUserView.as_view(), name='admin_verify_user'),
    path('admin/users/<uuid:user_id>/toggle-pro/', views.AdminToggleProView.as_view(), name='admin_toggle_pro'),
    # Trial management
    path('admin/users/<uuid:user_id>/trial/start/', views.AdminTrialStartView.as_view(), name='admin_trial_start'),
    path('admin/users/<uuid:user_id>/trial/extend/', views.AdminTrialExtendView.as_view(), name='admin_trial_extend'),
    path('admin/users/<uuid:user_id>/trial/end/', views.AdminTrialEndView.as_view(), name='admin_trial_end'),
    path('admin/stats/', views.AdminStatsView.as_view(), name='admin_stats'),
    # Wallet Connect admin endpoints
    path('admin/wallet-connect/', views.AdminWalletConnectConfigView.as_view(), name='admin_wallet_connect_config'),
    path('admin/wallet-connect/toggle/', views.AdminWalletConnectToggleView.as_view(), name='admin_wallet_connect_toggle'),
    path('admin/wallet-connect/logs/', views.AdminWalletConnectLogsView.as_view(), name='admin_wallet_connect_logs'),
    # Admin withdrawal management
    path('admin/withdrawals/', AdminWithdrawalListView.as_view(), name='admin_withdrawals'),
    path('admin/withdrawals/<uuid:withdrawal_id>/action/', AdminWithdrawalActionView.as_view(), name='admin_withdrawal_action'),
]
