"""
Tests for the PRO subscription system.

Covers:
- SubscriptionService: trial start, activate, deactivate, status
- User model tier helpers: is_pro_active, is_trial_eligible, get_usage_limits, check_limit
- 14-day trial auto-start on registration (RegisterView)
- HTTP 402 Payment Required gating on AI views (ProRequiredMixin)
- Admin trial management endpoints
- Invoice generation on successful Pro/Team payment (VerificationService webhook path)
- Webhook idempotency (replayed events never fire twice)
"""
import uuid
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from rest_framework.test import APIRequestFactory, force_authenticate
from rest_framework import status

from django.contrib.auth import get_user_model
from .payment_models import Subscription, Payment, Invoice, WebhookEvent
from .payment_service import (
    SubscriptionService, PaymentService, VerificationService, PLANS, TRIAL_DAYS, PLAN_PERIOD_DAYS
)
from .payment_providers import get_provider

User = get_user_model()


def _make_user(email='free@example.com', **kwargs):
    return User.objects.create_user(
        email=email,
        password='testpass123',
        first_name='Free',
        last_name='User',
        **kwargs,
    )


class SubscriptionServiceTests(TestCase):
    """Core subscription lifecycle: trial → activate → deactivate."""

    def test_start_trial_creates_trialing_subscription(self):
        user = _make_user()
        sub = SubscriptionService.start_trial(user, 'pro')

        sub.refresh_from_db()
        self.assertEqual(sub.status, 'trialing')
        self.assertEqual(sub.plan, 'pro')
        self.assertEqual(sub.trial_ends_at.date(), (timezone.now() + timedelta(days=TRIAL_DAYS)).date())
        # Trial sets is_pro on the user
        user.refresh_from_db()
        self.assertTrue(user.is_pro)
        self.assertIsNotNone(user.pro_since)

    def test_start_trial_is_idempotent_for_existing_trial(self):
        """Starting a trial when already trialing returns the same subscription."""
        user = _make_user()
        sub1 = SubscriptionService.start_trial(user, 'pro')
        sub2 = SubscriptionService.start_trial(user, 'pro')
        self.assertEqual(sub1.id, sub2.id)
        self.assertEqual(Subscription.objects.count(), 1)

    def test_start_trial_skipped_when_already_active(self):
        """If the user already has a paid plan, a new trial is NOT started."""
        user = _make_user()
        SubscriptionService.activate(user, 'pro', provider='manual', provider_subscription_id='sub-1')
        sub = SubscriptionService.start_trial(user, 'pro')
        self.assertEqual(sub.status, 'active')
        self.assertEqual(Subscription.objects.count(), 1)

    def test_activate_sets_active_and_expiry(self):
        user = _make_user()
        sub = SubscriptionService.activate(user, 'pro', provider='stripe', provider_subscription_id='sub-x')

        sub.refresh_from_db()
        self.assertEqual(sub.status, 'active')
        self.assertEqual(sub.provider, 'stripe')
        self.assertEqual(sub.plan, 'pro')
        self.assertEqual(sub.expires_at.date(), (timezone.now() + timedelta(days=PLAN_PERIOD_DAYS)).date())
        self.assertIsNone(sub.trial_ends_at)

    def test_activate_extends_from_existing_expiry_on_renewal(self):
        user = _make_user()
        sub = SubscriptionService.activate(user, 'pro')
        # Simulate a future expiry
        future = timezone.now() + timedelta(days=10)
        sub.expires_at = future
        sub.save(update_fields=['expires_at'])

        SubscriptionService.activate(user, 'pro')  # renewal
        sub.refresh_from_db()
        # Renewal extends from the (still-future) expiry, not from now.
        expected = future + timedelta(days=PLAN_PERIOD_DAYS)
        self.assertAlmostEqual(
            sub.expires_at.timestamp(), expected.timestamp(), delta=5
        )

    def test_deactivate_cancels_subscription_and_user(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        SubscriptionService.deactivate(user, 'User requested')
        sub = Subscription.objects.get(user=user)
        self.assertEqual(sub.status, 'cancelled')
        self.assertEqual(sub.cancel_reason, 'User requested')
        user.refresh_from_db()
        self.assertFalse(user.is_pro)

    def test_is_trial_active_true_during_trial(self):
        user = _make_user()
        SubscriptionService.start_trial(user, 'pro')
        self.assertTrue(SubscriptionService.is_trial_active(user))

    def test_is_trial_active_false_after_activation(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        self.assertFalse(SubscriptionService.is_trial_active(user))

    def test_get_subscription_status_free_user(self):
        user = _make_user()
        status_obj = SubscriptionService.get_subscription_status(user)
        self.assertEqual(status_obj['plan'], 'free')
        self.assertEqual(status_obj['status'], 'inactive')
        self.assertFalse(status_obj['is_active'])
        self.assertFalse(status_obj['is_trial'])

    def test_get_subscription_status_trial(self):
        user = _make_user()
        SubscriptionService.start_trial(user, 'pro')
        status_obj = SubscriptionService.get_subscription_status(user)
        self.assertTrue(status_obj['is_active'])
        self.assertTrue(status_obj['is_trial'])
        self.assertEqual(status_obj['plan'], 'pro')
        self.assertGreaterEqual(status_obj['days_remaining'], 0)


class UserTierHelperTests(TestCase):
    """User model properties that drive frontend gating and usage limits."""

    def test_free_user_has_limits(self):
        user = _make_user()
        limits = user.get_usage_limits()
        self.assertEqual(limits['transactions_monthly'], 50)
        self.assertEqual(limits['budgets'], 3)
        self.assertEqual(limits['savings_goals'], 1)
        self.assertFalse(limits['ai_features'])
        self.assertFalse(limits['export'])
        self.assertFalse(limits['reports'])

    def test_pro_user_unlimited(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        limits = user.get_usage_limits()
        self.assertIsNone(limits['transactions_monthly'])
        self.assertIsNone(limits['budgets'])
        self.assertIsNone(limits['savings_goals'])
        self.assertTrue(limits['ai_features'])
        self.assertTrue(limits['export'])
        self.assertTrue(limits['reports'])

    def test_is_pro_active_true_for_active_sub(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        self.assertTrue(user.is_pro_active)

    def test_is_pro_active_false_for_free(self):
        user = _make_user()
        self.assertFalse(user.is_pro_active)

    def test_is_pro_active_false_for_expired(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        sub = Subscription.objects.get(user=user)
        sub.expires_at = timezone.now() - timedelta(days=1)
        sub.save(update_fields=['expires_at'])
        # Refresh user to clear cached subscription relation
        user.refresh_from_db()
        # Access property fresh (it marks expired and returns False)
        self.assertFalse(user.is_pro_active)

    def test_is_trial_eligible_true_for_new_account(self):
        user = _make_user()
        self.assertTrue(user.is_trial_eligible)

    def test_is_trial_eligible_false_if_already_pro(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        self.assertFalse(user.is_trial_eligible)

    def test_is_trial_eligible_false_if_old_account(self):
        user = _make_user()
        user.created_at = timezone.now() - timedelta(days=30)
        user.save(update_fields=['created_at'])
        self.assertFalse(user.is_trial_eligible)

    def test_check_limit_allows_within_limit(self):
        user = _make_user()
        allowed, msg = user.check_limit('budgets', 2)
        self.assertTrue(allowed)
        self.assertEqual(msg, '')

    def test_check_limit_blocks_at_limit(self):
        user = _make_user()
        allowed, msg = user.check_limit('budgets', 3)
        self.assertFalse(allowed)
        self.assertIn('Free plan limit reached', msg)

    def test_check_limit_unlimited_for_pro(self):
        user = _make_user()
        SubscriptionService.activate(user, 'pro')
        allowed, msg = user.check_limit('transactions_monthly', 99999)
        self.assertTrue(allowed)


class TrialAutoStartOnRegistrationTests(TestCase):
    """The 14-day Pro trial must auto-start for eligible new users at registration."""

    def setUp(self):
        self.factory = APIRequestFactory()

    def test_registration_starts_trial_for_new_user(self):
        from users.views import RegisterView
        # Turnstile is skipped when no secret is configured (dev). Patch the
        # module-level _send_verification_otp to avoid external email side effects.
        with patch('users.views._send_verification_otp', return_value=None):
            request = self.factory.post('/api/auth/register/', data={
                'email': 'newbie@example.com',
                'password': 'testpass123',
                'password2': 'testpass123',
                'first_name': 'New',
                'last_name': 'Bie',
            }, format='json')
            view = RegisterView.as_view()
            response = view(request)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email='newbie@example.com')
        # Trial started
        sub = Subscription.objects.get(user=user)
        self.assertEqual(sub.status, 'trialing')
        self.assertTrue(user.is_pro_active)

    def test_registration_without_turnstile_blocked_when_secret_set(self):
        """When TURNSTILE_SECRET_KEY is set but no token is provided, registration fails CLOSED."""
        from users.views import RegisterView
        request = self.factory.post('/api/auth/register/', data={
            'email': 'blocked@example.com',
            'password': 'testpass123',
            'first_name': 'Block',
            'last_name': 'Ed',
        }, format='json')
        with patch.object(RegisterView, '_verify_turnstile', return_value=False):
            view = RegisterView.as_view()
            response = view(request)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email='blocked@example.com').exists())


class AIView402GatingTests(TestCase):
    """Free (non-Pro) users hitting AI endpoints get HTTP 402 with upgrade info."""

    def setUp(self):
        self.factory = APIRequestFactory()
        self.free_user = _make_user()
        self.pro_user = _make_user(email='pro@example.com')
        SubscriptionService.activate(self.pro_user, 'pro')

    def _hit_view(self, view_cls, user):
        from ai_module import views as _ai_views
        # Most AI views gate in get(); a few gate in post(). POST-only views
        # return 405 on GET, so we POST there — the 402 gate still runs first.
        post_only = view_cls in (
            _ai_views.FinancialInsightsView,
            _ai_views.ChatView,
            _ai_views.ScanReceiptView,
        )
        request = self.factory.post('/api/ai/test/') if post_only else self.factory.get('/api/ai/test/')
        force_authenticate(request, user=user)
        view = view_cls.as_view()
        return view(request)

    def test_spending_analysis_returns_402_for_free(self):
        from ai_module.views import SpendingAnalysisView
        # Patch the heavy analyzer import so the 402 path is exercised without ML libs.
        with patch('ai_module.views._make_analyzer', side_effect=ImportError('no ml')):
            resp = self._hit_view(SpendingAnalysisView, self.free_user)
        self.assertEqual(resp.status_code, status.HTTP_402_PAYMENT_REQUIRED)
        self.assertEqual(resp.data['code'], 'PRO_REQUIRED')
        self.assertEqual(resp.data['upgrade_url'], '/pricing')
        self.assertEqual(resp.data['current_plan'], 'free')
        self.assertFalse(resp.data['is_trial'])

    def test_spending_analysis_allows_pro(self):
        from ai_module.views import SpendingAnalysisView
        # Pro user passes the gate; the analyzer may still fail later, but the 402 is not returned.
        with patch('ai_module.views._make_analyzer', side_effect=ImportError('no ml')):
            resp = self._hit_view(SpendingAnalysisView, self.pro_user)
        self.assertNotEqual(resp.status_code, status.HTTP_402_PAYMENT_REQUIRED)

    def test_trial_user_not_blocked_by_402(self):
        """A user on an active trial has is_pro_active=True, so AI is allowed."""
        from ai_module.views import RecommendationsView
        trial_user = _make_user(email='trial@example.com')
        SubscriptionService.start_trial(trial_user, 'pro')
        with patch('ai_module.views._make_analyzer', side_effect=ImportError('no ml')):
            resp = self._hit_view(RecommendationsView, trial_user)
        self.assertNotEqual(resp.status_code, status.HTTP_402_PAYMENT_REQUIRED)

    def test_all_ai_views_gate_free_users(self):
        """Every AI view subclassing ProRequiredMixin returns 402 for a Free user."""
        from ai_module import views as ai_views
        view_classes = [
            'SpendingAnalysisView', 'OverspendingDetectionView', 'RecommendationsView',
            'PredictionView', 'FullInsightsView', 'SmartForecastView',
            'FinancialInsightsView', 'ChatView', 'ScanReceiptView',
            'FinancialHealthView', 'MoneyLeakView', 'MonthlyReviewView',
            'AISettingsView',
        ]
        with patch('ai_module.views._make_analyzer', side_effect=ImportError('no ml')):
            for name in view_classes:
                view_cls = getattr(ai_views, name)
                resp = self._hit_view(view_cls, self.free_user)
                self.assertEqual(
                    resp.status_code, status.HTTP_402_PAYMENT_REQUIRED,
                    f'{name} should return 402 for a Free user',
                )


class AdminTrialManagementTests(TestCase):
    """Admin endpoints to start / extend / end a user's trial."""

    def setUp(self):
        self.factory = APIRequestFactory()
        self.admin = User.objects.create_superuser(
            email='admin@example.com', password='adminpass123',
            first_name='Admin', last_name='Boss',
        )
        self.target = _make_user(email='target@example.com')

    def _admin_post(self, path, view_cls, user_id, data=None):
        request = self.factory.post(path, data=data or {}, format='json')
        force_authenticate(request, user=self.admin)
        return view_cls.as_view()(request, user_id=user_id)

    def test_admin_start_trial(self):
        from users.views import AdminTrialStartView
        resp = self._admin_post(
            f'/api/admin/users/{self.target.id}/trial/start/',
            AdminTrialStartView, self.target.id, {'plan': 'pro'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        sub = Subscription.objects.get(user=self.target)
        self.assertEqual(sub.status, 'trialing')

    def test_admin_extend_trial(self):
        from users.views import AdminTrialStartView, AdminTrialExtendView
        self._admin_post(
            f'/api/admin/users/{self.target.id}/trial/start/',
            AdminTrialStartView, self.target.id, {'plan': 'pro'})
        sub = Subscription.objects.get(user=self.target)
        original = sub.trial_ends_at
        resp = self._admin_post(
            f'/api/admin/users/{self.target.id}/trial/extend/',
            AdminTrialExtendView, self.target.id, {'days': 7})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        sub.refresh_from_db()
        self.assertAlmostEqual(
            sub.trial_ends_at.timestamp(),
            (original + timedelta(days=7)).timestamp(), delta=5)

    def test_admin_end_trial(self):
        from users.views import AdminTrialStartView, AdminTrialEndView
        self._admin_post(
            f'/api/admin/users/{self.target.id}/trial/start/',
            AdminTrialStartView, self.target.id, {'plan': 'pro'})
        # ensure user flagged pro during trial
        self.target.refresh_from_db()
        self.assertTrue(self.target.is_pro)
        resp = self._admin_post(
            f'/api/admin/users/{self.target.id}/trial/end/',
            AdminTrialEndView, self.target.id)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        sub = Subscription.objects.get(user=self.target)
        self.assertEqual(sub.status, 'cancelled')
        self.target.refresh_from_db()
        self.assertFalse(self.target.is_pro)

    def test_admin_toggle_pro(self):
        from users.views import AdminToggleProView
        resp = self._admin_post(
            f'/api/admin/users/{self.target.id}/toggle-pro/',
            AdminToggleProView, self.target.id)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.target.refresh_from_db()
        self.assertTrue(self.target.is_pro)
        # toggle back
        resp = self._admin_post(
            f'/api/admin/users/{self.target.id}/toggle-pro/',
            AdminToggleProView, self.target.id)
        self.target.refresh_from_db()
        self.assertFalse(self.target.is_pro)

    def test_admin_endpoints_require_staff(self):
        from users.views import AdminTrialStartView
        non_admin = _make_user(email='nonadmin@example.com')
        request = self.factory.post(f'/api/admin/users/{self.target.id}/trial/start/', {'plan': 'pro'}, format='json')
        force_authenticate(request, user=non_admin)
        resp = AdminTrialStartView.as_view()(request, user_id=self.target.id)
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)


class InvoiceGenerationTests(TestCase):
    """A successful Pro/Team payment generates an invoice; Free never does."""

    def setUp(self):
        self.user = _make_user()

    def _build_paid_payment(self, plan='pro'):
        payment = Payment.objects.create(
            user=self.user,
            amount=PLANS[plan]['amount'],
            currency=PLANS[plan]['currency'],
            payment_method='card',
            status='pending',
            order_id='ord_test_%s' % uuid.uuid4().hex[:12],
            provider='manual',
            transaction_id='manual_%s' % uuid.uuid4().hex[:12],
            plan=plan,
        )
        return payment

    def test_invoice_created_on_paid_webhook(self):
        payment = self._build_paid_payment('pro')
        # Simulate the provider verification + fulfilment path with a mocked provider.
        fake_provider = get_provider()
        with patch.object(fake_provider, 'verify_payment', return_value=True):
            payload = _FakeWebhookPayload(
                provider='manual', order_id=payment.order_id, status='paid',
                amount=str(payment.amount), currency=payment.currency,
                provider_transaction_id='ptxn_1',
            )
            result = VerificationService.process_webhook(payload)
        self.assertTrue(result.get('fulfilled'))
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'completed')
        # Invoice generated
        invoice = Invoice.objects.get(payment=payment)
        self.assertTrue(invoice.invoice_number.startswith('INV-'))
        # Subscription activated
        sub = Subscription.objects.get(user=self.user)
        self.assertEqual(sub.status, 'active')

    def test_invoice_not_created_for_unknown_plan(self):
        payment = self._build_paid_payment('pro')
        payment.plan = 'free'
        payment.save(update_fields=['plan'])
        fake_provider = get_provider()
        with patch.object(fake_provider, 'verify_payment', return_value=True):
            payload = _FakeWebhookPayload(
                provider='manual', order_id=payment.order_id, status='paid',
                amount=str(payment.amount), currency=payment.currency,
                provider_transaction_id='ptxn_2',
            )
            VerificationService.process_webhook(payload)
        self.assertEqual(Invoice.objects.filter(payment=payment).count(), 0)

    def test_invoice_idempotent(self):
        """Processing the same paid webhook twice only creates one invoice."""
        payment = self._build_paid_payment('pro')
        fake_provider = get_provider()
        payload_kwargs = dict(
            provider='manual', order_id=payment.order_id, status='paid',
            amount=str(payment.amount), currency=payment.currency,
            provider_transaction_id='ptxn_3',
        )
        with patch.object(fake_provider, 'verify_payment', return_value=True):
            VerificationService.process_webhook(_FakeWebhookPayload(**payload_kwargs))
            # Replay the exact same event
            VerificationService.process_webhook(_FakeWebhookPayload(**payload_kwargs))
        self.assertEqual(Invoice.objects.filter(payment=payment).count(), 1)


class WebhookIdempotencyTests(TestCase):
    """Replayed provider events are recorded once and fulfilled once."""

    def setUp(self):
        self.user = _make_user()

    def _paid_payment(self):
        return Payment.objects.create(
            user=self.user,
            amount=PLANS['pro']['amount'],
            currency='PKR',
            payment_method='card',
            status='pending',
            order_id='ord_idem_%s' % uuid.uuid4().hex[:12],
            provider='manual',
            transaction_id='manual_%s' % uuid.uuid4().hex[:12],
            plan='pro',
        )

    def test_duplicate_event_returns_duplicate_flag(self):
        payment = self._paid_payment()
        fake_provider = get_provider()
        kwargs = dict(
            provider='manual', order_id=payment.order_id, status='paid',
            amount=str(payment.amount), currency='PKR', provider_transaction_id='x',
        )
        with patch.object(fake_provider, 'verify_payment', return_value=True):
            first = VerificationService.process_webhook(_FakeWebhookPayload(**kwargs))
            second = VerificationService.process_webhook(_FakeWebhookPayload(**kwargs))
        self.assertTrue(first.get('fulfilled'))
        self.assertTrue(second.get('duplicate'))
        # Only one WebhookEvent row
        self.assertEqual(WebhookEvent.objects.filter(provider='manual', event_id=payment.order_id).count(), 1)

    def test_amount_mismatch_rejected(self):
        payment = self._paid_payment()
        fake_provider = get_provider()
        kwargs = dict(
            provider='manual', order_id=payment.order_id, status='paid',
            amount='999.00', currency='PKR', provider_transaction_id='x',
        )
        with patch.object(fake_provider, 'verify_payment', return_value=True):
            result = VerificationService.process_webhook(_FakeWebhookPayload(**kwargs))
        self.assertTrue(result.get('invalid'))
        self.assertEqual(result.get('reason'), 'amount_mismatch')
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'pending')

    def test_unknown_order_ignored(self):
        fake_provider = get_provider()
        kwargs = dict(
            provider='manual', order_id='ord_does_not_exist', status='paid',
            amount='499.00', currency='PKR', provider_transaction_id='x',
        )
        with patch.object(fake_provider, 'verify_payment', return_value=True):
            result = VerificationService.process_webhook(_FakeWebhookPayload(**kwargs))
        self.assertTrue(result.get('ignored'))
        self.assertEqual(result.get('reason'), 'order_not_found')


class _FakeWebhookPayload:
    """Minimal stand-in for a provider webhook payload object.

    Mirrors the attribute access used by VerificationService.process_webhook:
    .provider, .event_id, .order_id, .status, .amount, .currency,
    .provider_transaction_id, .raw
    """

    def __init__(self, provider, order_id, status, amount=None, currency=None,
                 provider_transaction_id='', event_id=None, raw=None):
        self.provider = provider
        self.order_id = order_id
        self.event_id = event_id or order_id
        self.status = status
        self.amount = amount
        self.currency = currency
        self.provider_transaction_id = provider_transaction_id
        self.raw = raw or {
            'event_type': 'payment.%s' % status,
            'provider': provider,
            'order_id': order_id,
            'status': status,
        }
