"""
WhatsApp webhook and connection management views.
"""
import logging
import json
from rest_framework import generics, permissions, status
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import NotFound, PermissionDenied
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.utils import timezone
from django.views.decorators.http import require_http_methods
from django.http import HttpResponse, JsonResponse

from whatsapp.models import WhatsAppConnection, WhatsAppMessage, WhatsAppTransaction
from whatsapp.serializers import (
    WhatsAppConnectionSerializer,
    WhatsAppConnectSerializer,
    WhatsAppMessageSerializer,
    WhatsAppTransactionSerializer,
)
from whatsapp.services import message_service, connection_service
from whatsapp.providers import registry
from whatsapp.parser import parse_whatsapp_message

from transactions.models import Income, Expense

logger = logging.getLogger(__name__)


# --- Public webhook endpoint (no auth — Meta calls this) ---

@method_decorator(csrf_exempt, name='dispatch')
class WhatsAppWebhookView(APIView):
    """
    Webhook endpoint for inbound WhatsApp messages.
    This URL must be reachable without authentication — Meta calls it directly.

    URL pattern: /api/whatsapp/webhook/<connection_id>/
    The connection_id in the URL routes to the correct business account.
    """
    authentication_classes = []
    permission_classes = []

    def get(self, request, connection_id):
        """
        Handle webhook verification challenge from Meta.
        Meta sends: GET ?hub.mode=subscribe&hub.challenge=<token>&hub.verify_token=<token>
        """
        connection = get_object_or_404(WhatsAppConnection, id=connection_id, is_active=True)

        provider = registry.get(connection.provider)
        if not provider:
            return HttpResponse("Unknown provider", status=400)

        if provider.verify_webhook(request):
            challenge = request.query_params.get('hub.challenge', '')
            return HttpResponse(challenge, status=200)

        return HttpResponse("Verification failed", status=403)

    def post(self, request, connection_id):
        """
        Handle inbound message webhook.
        """
        connection = get_object_or_404(WhatsAppConnection, id=connection_id, is_active=True)

        provider = registry.get(connection.provider)
        if not provider:
            return Response({"error": "Unknown provider"}, status=status.HTTP_400_BAD_REQUEST)

        # Validate webhook signature (X-Hub-Signature-256) if app_secret is configured
        if hasattr(provider, 'validate_signature') and connection.app_secret:
            if not provider.validate_signature(request, connection.app_secret):
                logger.warning("Invalid webhook signature for connection %s", connection_id)
                return Response({"error": "Invalid signature"}, status=status.HTTP_403_FORBIDDEN)

        message_data = provider.extract_message(request)
        if not message_data:
            # Could be a status update or other non-message event
            return Response({"status": "no message extracted"}, status=status.HTTP_200_OK)

        result = message_service.process_webhook_message(connection, message_data)

        if result.get('success'):
            return Response(result, status=status.HTTP_200_OK)
        else:
            return Response(result, status=status.HTTP_400_BAD_REQUEST)


# --- Connection management (authenticated) ---

class WhatsAppConnectionListCreateView(generics.ListCreateAPIView):
    """
    List a user's WhatsApp connections or create a new one.
    """
    serializer_class = WhatsAppConnectionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return WhatsAppConnection.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class WhatsAppConnectionDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update, or deactivate a WhatsApp connection.
    """
    serializer_class = WhatsAppConnectionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return WhatsAppConnection.objects.filter(user=self.request.user)


class WhatsAppConnectView(APIView):
    """
    Initial connection endpoint — accepts connection details from the
    frontend and creates a WhatsAppConnection with a generated webhook token.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = WhatsAppConnectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        validated = serializer.validated_data

        # Check if user already has an active connection with this provider
        existing = WhatsAppConnection.objects.filter(
            user=request.user,
            provider=validated['provider'],
            is_active=True,
        ).first()
        if existing:
            # Deactivate the old one
            existing.is_active = False
            existing.save(update_fields=['is_active'])

        connection = connection_service.create_connection(
            user=request.user,
            provider=validated['provider'],
            phone_number_id=validated['phone_number_id'],
            phone_number=validated['phone_number'],
            business_account_id=validated['business_account_id'],
            app_secret=validated.get('app_secret', ''),
        )

        # Generate the webhook URL for the user to configure in Meta dashboard
        webhook_url = request.build_absolute_uri(
            connection_service.get_webhook_url(connection)
        )

        return Response({
            'connection': WhatsAppConnectionSerializer(connection).data,
            'webhook_url': webhook_url,
            'verify_token': connection.webhook_token,
            'instructions': connection_service.get_provider_instructions(connection.provider) \
                if hasattr(connection_service, 'get_provider_instructions') else
                registry.get(connection.provider).get_webhook_instructions(),
        }, status=status.HTTP_201_CREATED)


# --- Message logs and transaction records (read-only for users) ---

class WhatsAppMessageListView(generics.ListAPIView):
    """List WhatsApp messages received by the user's connections."""
    serializer_class = WhatsAppMessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        connection_ids = WhatsAppConnection.objects.filter(user=self.request.user).values_list('id', flat=True)
        return WhatsAppMessage.objects.filter(connection_id__in=connection_ids).order_by('-received_at')


class WhatsAppMessageDetailView(generics.RetrieveAPIView):
    """Retrieve a specific WhatsApp message."""
    serializer_class = WhatsAppMessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        connection_ids = WhatsAppConnection.objects.filter(
            user=self.request.user
        ).values_list('id', flat=True)
        return WhatsAppMessage.objects.filter(connection_id__in=connection_ids)


class WhatsAppTransactionListView(generics.ListAPIView):
    """List transactions created from WhatsApp messages."""
    serializer_class = WhatsAppTransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return WhatsAppTransaction.objects.filter(user=self.request.user).order_by('-created_at')


# --- Provider info ---

class WhatsAppProviderListView(APIView):
    """
    List available WhatsApp providers.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        providers = registry.all()
        return Response({
            'providers': [
                {
                    'name': p.name,
                    'label': p.label,
                    'webhook_instructions': p.get_webhook_instructions(),
                }
                for p in providers
            ]
        })


# --- Admin: list all connections ---

class AdminWhatsAppConnectionListView(generics.ListAPIView):
    """Admin endpoint to view all WhatsApp connections."""
    serializer_class = WhatsAppConnectionSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        return WhatsAppConnection.objects.all().select_related('user')


# --- Quick Parse & Quick Add (no WhatsApp Business required) ---

class WhatsAppQuickParseView(APIView):
    """
    Parse a natural language message and return the parsed transaction.
    Does NOT create a transaction — just previews what would be created.

    POST /api/whatsapp/parse/
    Body: { "text": "PKR 500 biryani kharch kiya" }
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        text = request.data.get('text', '').strip()
        if not text:
            return Response(
                {'error': 'Text is required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        parsed = parse_whatsapp_message(text)

        return Response({
            'success': True,
            'input': text,
            'parsed': parsed,
        })


class WhatsAppQuickAddView(APIView):
    """
    Parse a natural language message AND create the transaction in one step.

    POST /api/whatsapp/quick-add/
    Body: { "text": "PKR 500 biryani kharch kiya" }
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        text = request.data.get('text', '').strip()
        if not text:
            return Response(
                {'error': 'Text is required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        parsed = parse_whatsapp_message(text)

        if not parsed.get('is_transaction'):
            return Response({
                'success': False,
                'message': 'Could not detect a transaction from this text. Try something like "PKR 500 lunch kharch kiya" or "Rs. 1000 milay from Ali".',
                'input': text,
                'parsed': parsed,
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create the transaction
        from decimal import Decimal
        from datetime import datetime

        txn_type = parsed.get('type')
        amount = Decimal(str(parsed['amount']))
        txn_date_str = parsed.get('date', timezone.now().strftime('%Y-%m-%d'))
        try:
            txn_date = datetime.strptime(txn_date_str, '%Y-%m-%d').date()
        except (ValueError, TypeError):
            txn_date = timezone.now().date()

        description = parsed.get('description', '')
        category = parsed.get('category', 'other')
        sender = parsed.get('sender', '')
        full_description = description
        if sender and sender != 'WhatsApp':
            full_description = f"{description} — {sender}"

        created = None
        if txn_type == 'income':
            income_source_map = {
                'salary': 'salary', 'freelance': 'freelance',
                'business': 'business', 'investment': 'investment', 'gift': 'gift',
            }
            source_value = income_source_map.get(category, 'other')
            created = Income.objects.create(
                user=request.user,
                amount=amount,
                source=source_value,
                description=full_description or 'Quick add via chat',
                date=txn_date,
                transaction_source='whatsapp',
            )
            txn_record_type = 'income'
            txn_category = source_value
        elif txn_type == 'expense':
            from transactions.models import EXPENSE_CATEGORIES
            valid_categories = [c[0] for c in EXPENSE_CATEGORIES]
            if category not in valid_categories:
                category = 'other'
            created = Expense.objects.create(
                user=request.user,
                amount=amount,
                category=category,
                description=full_description or 'Quick add via chat',
                date=txn_date,
                transaction_source='whatsapp',
            )
            txn_record_type = 'expense'
            txn_category = category
        else:
            return Response({
                'success': False,
                'message': 'Could not determine if this is income or expense.',
                'input': text,
                'parsed': parsed,
            }, status=status.HTTP_400_BAD_REQUEST)

        if created:
            # Check budget alerts for expense creation
            if txn_type == 'expense':
                try:
                    from budgets.alerts import check_budget_alerts
                    check_budget_alerts(request.user, category=category)
                except Exception:
                    pass
            return Response({
                'success': True,
                'message': f'{"Income" if txn_type == "income" else "Expense"} of ₨{amount} recorded!',
                'transaction': {
                    'id': str(created.id),
                    'type': txn_record_type,
                    'amount': float(created.amount),
                    'category': txn_category,
                    'description': full_description,
                    'date': txn_date.isoformat(),
                },
                'parsed': parsed,
            }, status=status.HTTP_201_CREATED)

        return Response({
            'success': False,
            'message': 'Failed to create transaction',
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
