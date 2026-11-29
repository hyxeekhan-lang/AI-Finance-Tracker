"""
Tests for the WhatsApp integration module.
Covers the natural-language parser, message service (idempotency + transaction creation),
provider abstraction, webhook verification, and API endpoints.
"""
import json
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase, TransactionTestCase
from django.urls import reverse
from django.contrib.auth import get_user_model
from rest_framework.test import APIRequestFactory, force_authenticate
from rest_framework import status

from whatsapp.parser import parse_whatsapp_message, extract_amount, detect_transaction_type
from whatsapp.models import WhatsAppConnection, WhatsAppMessage, WhatsAppTransaction
from whatsapp.providers import registry
from whatsapp.services import message_service, connection_service

from transactions.models import Income, Expense


User = get_user_model()


# ─── Parser Tests ─────────────────────────────────────────────────────────────

class ParseWhatsAppMessageTests(TestCase):
    """Test the natural-language parser for English and Roman Urdu messages."""

    def test_english_income_received(self):
        result = parse_whatsapp_message("PKR 500 received from Ali for dinner")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['type'], 'income')
        self.assertEqual(result['amount'], 500.0)
        self.assertEqual(result['currency'], 'PKR')

    def test_english_expense_sent(self):
        result = parse_whatsapp_message("Sent Rs. 1,500 to Ahmed for rent")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['type'], 'expense')
        self.assertEqual(result['amount'], 1500.0)

    def test_roman_urdu_income(self):
        result = parse_whatsapp_message("Aaj 500 Rupay milay hain from neighbour")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['type'], 'income')
        self.assertEqual(result['amount'], 500.0)

    def test_roman_urdu_expense(self):
        result = parse_whatsapp_message("Mere bap ne 1000 Rs bheje hain")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['type'], 'expense')
        self.assertEqual(result['amount'], 1000.0)

    def test_amount_with_comma_separator(self):
        result = parse_whatsapp_message("Received Rs 1,500 from client")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['amount'], 1500.0)

    def test_amount_rupee_symbol(self):
        result = parse_whatsapp_message("Received ₨ 2,000 as freelance payment")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['amount'], 2000.0)
        self.assertEqual(result['type'], 'income')

    def test_salary_category(self):
        result = parse_whatsapp_message("Received 10,000 PKR salary from company")
        self.assertEqual(result['category'], 'salary')

    def test_freelance_category(self):
        result = parse_whatsapp_message("Received Rs 5,000 freelance payment from Upwork")
        self.assertEqual(result['category'], 'freelance')

    def test_food_expense_category(self):
        result = parse_whatsapp_message("Paid Rs 350 for dinner today")
        self.assertEqual(result['category'], 'food')

    def test_transport_category(self):
        result = parse_whatsapp_message("Sent 500 Rs to Uber for ride")
        self.assertEqual(result['category'], 'transport')

    def test_bills_category(self):
        result = parse_whatsapp_message("Paid Rs 2,500 electricity bill")
        self.assertEqual(result['category'], 'bills')

    def test_yesterday_date(self):
        result = parse_whatsapp_message("Yesterday I received PKR 750 from Zara")
        self.assertTrue(result['is_transaction'])
        # Yesterday
        expected = (date.today() - timedelta(days=1)).isoformat()
        self.assertEqual(result['date'], expected)

    def test_today_date(self):
        result = parse_whatsapp_message("Aaj 300 Rs milay hain neighbour se")
        self.assertTrue(result['is_transaction'])
        self.assertEqual(result['date'], date.today().isoformat())

    def test_no_currency_no_transaction(self):
        # Plain numbers without currency context should not produce a transaction
        result = parse_whatsapp_message("Hello, how are you?")
        self.assertFalse(result['is_transaction'])

    def test_empty_text(self):
        result = parse_whatsapp_message("")
        self.assertFalse(result['is_transaction'])

    def test_none_text(self):
        result = parse_whatsapp_message(None)
        self.assertFalse(result['is_transaction'])

    def test_recurring_detection(self):
        result = parse_whatsapp_message("Netflix monthly subscription charged PKR 800")
        self.assertTrue(result['recurring'])

    def test_sender_extraction_from(self):
        result = parse_whatsapp_message("PKR 500 received from Ali")
        self.assertEqual(result['sender'], 'Ali')

    def test_sender_extraction_to(self):
        result = parse_whatsapp_message("Sent Rs. 1,500 to Ahmed")
        self.assertEqual(result['sender'], 'Ahmed')

    def test_description_not_empty(self):
        result = parse_whatsapp_message("PKR 500 received from Ali for dinner")
        self.assertIn('dinner', result['description'])


# ─── Helper extraction function tests ───────────────────────────────────────

class ExtractAmountTests(TestCase):
    """Direct tests for the extract_amount helper."""

    def test_pkr_prefix(self):
        self.assertEqual(extract_amount("PKR 1500"), Decimal('1500'))

    def test_rs_dot_prefix(self):
        self.assertEqual(extract_amount("Rs. 500"), Decimal('500'))

    def test_rupee_word(self):
        self.assertEqual(extract_amount("500 rupees"), Decimal('500'))

    def test_rupay_word(self):
        self.assertEqual(extract_amount("Rupay 750"), Decimal('750'))

    def test_currency_symbol(self):
        self.assertEqual(extract_amount("₨100"), Decimal('100'))

    def test_no_amount(self):
        self.assertIsNone(extract_amount("No amount here"))

    def test_comma_thousands(self):
        self.assertEqual(extract_amount("PKR 1,234,567"), Decimal('1234567'))


class DetectTransactionTypeTests(TestCase):
    """Tests for the transaction type detection."""

    def test_income_keywords(self):
        self.assertEqual(detect_transaction_type("received my salary"), 'income')
        self.assertEqual(detect_transaction_type("credited to account"), 'income')
        self.assertEqual(detect_transaction_type("payment received"), 'income')

    def test_expense_keywords(self):
        self.assertEqual(detect_transaction_type("paid for groceries"), 'expense')
        self.assertEqual(detect_transaction_type("sent to friend"), 'expense')
        self.assertEqual(detect_transaction_type("bought new phone"), 'expense')


# ─── Provider Tests ───────────────────────────────────────────────────────────

class ProviderRegistryTests(TestCase):
    """Test the provider registry and Meta provider."""

    def test_meta_provider_registered(self):
        provider = registry.get('meta')
        self.assertIsNotNone(provider)
        self.assertEqual(provider.name, 'meta')
        self.assertEqual(provider.label, 'Meta WhatsApp Business')

    def test_unknown_provider_returns_none(self):
        self.assertIsNone(registry.get('nonexistent'))

    def test_all_returns_list(self):
        providers = registry.all()
        self.assertIsInstance(providers, list)
        self.assertTrue(len(providers) >= 1)

    def test_choices(self):
        choices = registry.choices()
        self.assertTrue(any(c[0] == 'meta' for c in choices))


# ─── Message Service Tests ────────────────────────────────────────────────────

class WhatsAppMessageServiceTests(TestCase):
    """Test the WhatsAppMessageService including idempotency and transaction creation."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='test@example.com',
            password='testpass123',
            first_name='Test',
            last_name='User',
        )
        self.connection = WhatsAppConnection.objects.create(
            user=self.user,
            provider='meta',
            phone_number_id='123456789',
            phone_number='+923001234567',
            business_account_id='987654321',
            webhook_token='test-webhook-token',
        )

    def _make_message_data(self, body="PKR 500 received from Ali", msg_id="msg-001"):
        return {
            'provider_message_id': msg_id,
            'from_number': '+923009999999',
            'to_number': '+923001234567',
            'body': body,
        }

    def test_process_income_message_creates_income(self):
        msg_data = self._make_message_data("PKR 500 received from Ali for dinner")
        result = message_service.process_webhook_message(self.connection, msg_data)
        self.assertTrue(result['success'])
        self.assertTrue(result['transaction_created'])
        self.assertEqual(result['transaction']['type'], 'income')

        # Verify Income record was created
        income = Income.objects.get(user=self.user)
        self.assertEqual(income.amount, Decimal('500'))
        self.assertEqual(income.transaction_source, 'whatsapp')

        # Verify WhatsAppTransaction link
        self.assertEqual(WhatsAppTransaction.objects.count(), 1)

    def test_process_expense_message_creates_expense(self):
        msg_data = self._make_message_data("Sent Rs. 1,500 to Ahmed for rent", msg_id="msg-002")
        result = message_service.process_webhook_message(self.connection, msg_data)
        self.assertTrue(result['success'])
        self.assertTrue(result['transaction_created'])
        self.assertEqual(result['transaction']['type'], 'expense')

        expense = Expense.objects.get(user=self.user)
        self.assertEqual(expense.amount, Decimal('1500'))
        self.assertEqual(expense.transaction_source, 'whatsapp')

    def test_idempotency_duplicate_message_skipped(self):
        msg_data = self._make_message_data("PKR 500 received from Ali", msg_id="msg-dup")

        # Process same message twice
        result1 = message_service.process_webhook_message(self.connection, msg_data)
        result2 = message_service.process_webhook_message(self.connection, msg_data)

        self.assertTrue(result1['success'])
        self.assertTrue(result2['success'])
        self.assertEqual(result2['message'], 'Message already processed (duplicate suppressed)')

        # Only one Income should exist
        self.assertEqual(Income.objects.count(), 1)
        self.assertEqual(WhatsAppMessage.objects.count(), 1)

    def test_non_transaction_message_marked_processed(self):
        msg_data = self._make_message_data("Hello there, how are you?", msg_id="msg-info")
        result = message_service.process_webhook_message(self.connection, msg_data)
        self.assertTrue(result['success'])
        self.assertFalse(result['transaction_created'])

    def test_missing_fields_returns_failure(self):
        result = message_service.process_webhook_message(self.connection, {})
        self.assertFalse(result['success'])
        self.assertIn('missing required fields', result['message'])

    def test_create_transaction_invalidates_date(self):
        msg_data = self._make_message_data("PKR 500 received", msg_id="msg-date")
        result = message_service.process_webhook_message(self.connection, msg_data)
        self.assertTrue(result['success'])

    def test_roman_urdu_parsing(self):
        msg_data = self._make_message_data("Aaj 300 Rupay milay hain neighbour se", msg_id="msg-urdu")
        result = message_service.process_webhook_message(self.connection, msg_data)
        self.assertTrue(result['success'])
        self.assertTrue(result['transaction_created'])
        self.assertEqual(result['transaction']['type'], 'income')

        income = Income.objects.get(user=self.user)
        self.assertEqual(income.amount, Decimal('300'))


# ─── Connection Service Tests ───────────────────────────────────────────────────

class WhatsAppConnectionServiceTests(TestCase):
    """Test the WhatsAppConnectionService."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='test@example.com',
            password='testpass123',
            first_name='Test',
            last_name='User',
        )

    def test_create_connection_generates_webhook_token(self):
        conn = connection_service.create_connection(
            user=self.user,
            provider='meta',
            phone_number_id='123456789',
            phone_number='+923001234567',
            business_account_id='987654321',
        )
        self.assertTrue(conn.webhook_token)
        self.assertGreater(len(conn.webhook_token), 10)
        self.assertEqual(conn.user, self.user)
        self.assertEqual(conn.provider, 'meta')

    def test_create_connection_unknown_provider(self):
        with self.assertRaises(ValueError):
            connection_service.create_connection(
                user=self.user,
                provider='unknown_provider',
                phone_number_id='123',
                phone_number='+923001234567',
                business_account_id='456',
            )

    def test_generate_webhook_token_uniqueness(self):
        tokens = [connection_service.generate_webhook_token() for _ in range(100)]
        self.assertEqual(len(set(tokens)), 100)

    def test_get_webhook_url(self):
        conn = WhatsAppConnection.objects.create(
            user=self.user,
            provider='meta',
            phone_number_id='123456789',
            phone_number='+923001234567',
            business_account_id='987654321',
            webhook_token='tok',
        )
        url = connection_service.get_webhook_url(conn)
        self.assertIn(str(conn.id), url)


# ─── Webhook View Tests ───────────────────────────────────────────────────────

class WhatsAppWebhookViewTests(TestCase):
    """Test the public webhook endpoint."""

    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = User.objects.create_user(
            email='test@example.com',
            password='testpass123',
            first_name='Test',
            last_name='User',
        )
        self.connection = WhatsAppConnection.objects.create(
            user=self.user,
            provider='meta',
            phone_number_id='123456789',
            phone_number='+923001234567',
            business_account_id='987654321',
            webhook_token='verify-token-abc',
        )

    def test_webhook_verification_get(self):
        """Test Meta's webhook verification challenge."""
        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': self.connection.id})
        request = self.factory.get(
            url,
            {'hub.mode': 'subscribe', 'hub.challenge': 'challenge123', 'hub.verify_token': 'verify-token-abc'},
        )
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id=self.connection.id)
        self.assertEqual(response.status_code, 200)

    def test_webhook_verification_no_connection(self):
        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': '00000000-0000-0000-0000-000000000000'})
        request = self.factory.get(url)
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id='00000000-0000-0000-0000-000000000000')
        self.assertEqual(response.status_code, 404)

    def test_webhook_post_message(self):
        """Test processing an inbound message via POST."""
        meta_payload = {
            'entry': [{
                'changes': [{
                    'value': {
                        'metadata': {'phone_number_id': '123456789'},
                        'messages': [{
                            'from': 'whatsapp:+923009999999',
                            'id': 'wamid.test123',
                            'text': {'body': 'PKR 500 received from Ali for dinner'},
                        }],
                    },
                }],
            }],
        }
        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': self.connection.id})
        request = self.factory.post(
            url,
            data=json.dumps(meta_payload),
            content_type='application/json',
        )
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id=self.connection.id)

        self.assertEqual(response.status_code, 200)

    def test_webhook_post_no_messages(self):
        """Test POST with no messages (e.g. status update) returns 200."""
        meta_payload = {
            'entry': [{
                'changes': [{
                    'value': {
                        'metadata': {'phone_number_id': '123456789'},
                        'statuses': [],
                    },
                }],
            }],
        }
        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': self.connection.id})
        request = self.factory.post(
            url,
            data=json.dumps(meta_payload),
            content_type='application/json',
        )
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id=self.connection.id)

        self.assertEqual(response.status_code, 200)

    def test_webhook_signature_validation_passes(self):
        """Test that valid X-Hub-Signature-256 header passes validation."""
        import hmac
        import hashlib
        app_secret = 'test-app-secret-123'
        self.connection.app_secret = app_secret
        self.connection.save()

        meta_payload = {
            'entry': [{
                'changes': [{
                    'value': {
                        'metadata': {'phone_number_id': '123456789'},
                        'messages': [{
                            'from': 'whatsapp:+923009999999',
                            'id': 'wamid.test123',
                            'text': {'body': 'PKR 500 received from Ali'},
                        }],
                    },
                }],
            }],
        }
        body_bytes = json.dumps(meta_payload).encode('utf-8')
        signature = 'sha256=' + hmac.new(
            app_secret.encode('utf-8'),
            body_bytes,
            hashlib.sha256
        ).hexdigest()

        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': self.connection.id})
        request = self.factory.post(
            url,
            data=body_bytes,
            content_type='application/json',
            HTTP_X_HUB_SIGNATURE_256=signature,
        )
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id=self.connection.id)

        self.assertEqual(response.status_code, 200)

    def test_webhook_signature_validation_fails(self):
        """Test that invalid X-Hub-Signature-256 header returns 403."""
        self.connection.app_secret = 'correct-secret'
        self.connection.save()

        meta_payload = {
            'entry': [{
                'changes': [{
                    'value': {
                        'metadata': {'phone_number_id': '123456789'},
                        'messages': [{
                            'from': 'whatsapp:+923009999999',
                            'id': 'wamid.test123',
                            'text': {'body': 'PKR 500 received from Ali'},
                        }],
                    },
                }],
            }],
        }
        # Wrong signature
        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': self.connection.id})
        request = self.factory.post(
            url,
            data=json.dumps(meta_payload),
            content_type='application/json',
            HTTP_X_HUB_SIGNATURE_256='sha256=invalidsignature',
        )
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id=self.connection.id)

        self.assertEqual(response.status_code, 403)

    def test_webhook_signature_not_required_when_no_app_secret(self):
        """Test that webhook works without signature when app_secret not set."""
        self.connection.app_secret = ''
        self.connection.save()

        meta_payload = {
            'entry': [{
                'changes': [{
                    'value': {
                        'metadata': {'phone_number_id': '123456789'},
                        'messages': [{
                            'from': 'whatsapp:+923009999999',
                            'id': 'wamid.test123',
                            'text': {'body': 'PKR 500 received from Ali'},
                        }],
                    },
                }],
            }],
        }
        url = reverse('whatsapp:connection-webhook', kwargs={'connection_id': self.connection.id})
        request = self.factory.post(
            url,
            data=json.dumps(meta_payload),
            content_type='application/json',
        )
        from whatsapp.views import WhatsAppWebhookView
        view = WhatsAppWebhookView.as_view()
        response = view(request, connection_id=self.connection.id)

        self.assertEqual(response.status_code, 200)


# ─── Authenticated API Endpoint Tests ─────────────────────────────────────────

class WhatsAppAPIViewTests(TestCase):
    """Test authenticated WhatsApp API endpoints."""

    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = User.objects.create_user(
            email='test@example.com',
            password='testpass123',
            first_name='Test',
            last_name='User',
        )

    def test_provider_list(self):
        from whatsapp.views import WhatsAppProviderListView
        request = self.factory.get('/api/whatsapp/providers/')
        force_authenticate(request, user=self.user)
        response = WhatsAppProviderListView.as_view()(request)
        self.assertEqual(response.status_code, 200)
        self.assertIn('providers', response.data)

    def test_connection_list_empty(self):
        from whatsapp.views import WhatsAppConnectionListCreateView
        request = self.factory.get('/api/whatsapp/connections/')
        force_authenticate(request, user=self.user)
        response = WhatsAppConnectionListCreateView.as_view()(request)
        self.assertEqual(response.status_code, 200)

    def test_connection_create(self):
        from whatsapp.views import WhatsAppConnectView
        request = self.factory.post('/api/whatsapp/connect/', data={
            'phone_number': '923001234567',
            'phone_number_id': '123456789',
            'business_account_id': '987654321',
            'provider': 'meta',
        }, format='json')
        force_authenticate(request, user=self.user)
        response = WhatsAppConnectView.as_view()(request)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('webhook_url', response.data)
        self.assertIn('verify_token', response.data)
        self.assertTrue(response.data['verify_token'])

    def test_connection_create_normalizes_phone(self):
        from whatsapp.views import WhatsAppConnectView
        request = self.factory.post('/api/whatsapp/connect/', data={
            'phone_number': '923001234567',
            'phone_number_id': '123456789',
            'business_account_id': '987654321',
            'provider': 'meta',
        }, format='json')
        force_authenticate(request, user=self.user)
        response = WhatsAppConnectView.as_view()(request)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['connection']['phone_number'], '+923001234567')

    def test_connection_create_invalid_provider(self):
        from whatsapp.views import WhatsAppConnectView
        request = self.factory.post('/api/whatsapp/connect/', data={
            'phone_number': '+923001234567',
            'phone_number_id': '123',
            'business_account_id': '456',
            'provider': 'invalid',
        }, format='json')
        force_authenticate(request, user=self.user)
        response = WhatsAppConnectView.as_view()(request)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_connection_requires_auth(self):
        from whatsapp.views import WhatsAppProviderListView
        request = self.factory.get('/api/whatsapp/providers/')
        # No authentication
        response = WhatsAppProviderListView.as_view()(request)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_message_list_requires_auth(self):
        from whatsapp.views import WhatsAppMessageListView
        request = self.factory.get('/api/whatsapp/messages/')
        response = WhatsAppMessageListView.as_view()(request)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_connection_deactivate_old_on_connect(self):
        """Connecting a new Meta connection should deactivate an existing active one."""
        # Create an initial connection
        WhatsAppConnection.objects.create(
            user=self.user,
            provider='meta',
            phone_number_id='old-id',
            phone_number='+923001111111',
            business_account_id='old-biz',
            webhook_token='token1',
        )

        from whatsapp.views import WhatsAppConnectView
        request = self.factory.post('/api/whatsapp/connect/', data={
            'phone_number': '+923002222222',
            'phone_number_id': 'new-id',
            'business_account_id': 'new-biz',
            'provider': 'meta',
        }, format='json')
        force_authenticate(request, user=self.user)
        response = WhatsAppConnectView.as_view()(request)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # Old connection should be inactive
        old_conn = WhatsAppConnection.objects.get(phone_number_id='old-id')
        self.assertFalse(old_conn.is_active)

        # New connection should be active
        new_conn = WhatsAppConnection.objects.get(phone_number_id='new-id')
        self.assertTrue(new_conn.is_active)


# ─── Model Tests ──────────────────────────────────────────────────────────────

class WhatsAppModelTests(TestCase):
    """Test the WhatsApp model uniqueness constraints."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='test@example.com',
            password='testpass123',
            first_name='Test',
            last_name='User',
        )
        self.connection = WhatsAppConnection.objects.create(
            user=self.user,
            provider='meta',
            phone_number_id='123456789',
            phone_number='+923001234567',
            business_account_id='987654321',
            webhook_token='token',
        )

    def test_unique_message_id_per_connection(self):
        """Duplicate provider_message_id on same connection should raise IntegrityError."""
        from django.db import IntegrityError
        WhatsAppMessage.objects.create(
            connection=self.connection,
            user=self.user,
            provider_message_id='msg-123',
            from_number='+923009999999',
            to_number='+923001234567',
            body='Test message',
        )
        with self.assertRaises(IntegrityError):
            WhatsAppMessage.objects.create(
                connection=self.connection,
                user=self.user,
                provider_message_id='msg-123',
                from_number='+923009999999',
                to_number='+923001234567',
                body='Duplicate message',
            )

    def test_same_message_id_different_connections_allowed(self):
        """Same provider_message_id on different connections should be allowed."""
        user2 = User.objects.create_user(
            email='user2@example.com',
            password='testpass123',
            first_name='User',
            last_name='Two',
        )
        conn2 = WhatsAppConnection.objects.create(
            user=user2,
            provider='meta',
            phone_number_id='999',
            phone_number='+923007777777',
            business_account_id='888',
            webhook_token='token2',
        )

        WhatsAppMessage.objects.create(
            connection=self.connection,
            user=self.user,
            provider_message_id='msg-shared',
            from_number='+',
            to_number='+',
            body='msg1',
        )
        WhatsAppMessage.objects.create(
            connection=conn2,
            user=user2,
            provider_message_id='msg-shared',
            from_number='+',
            to_number='+',
            body='msg2',
        )
        self.assertEqual(WhatsAppMessage.objects.count(), 2)
