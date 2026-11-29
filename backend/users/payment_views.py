import os
import stripe
from decimal import Decimal
from rest_framework import serializers, viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from datetime import timedelta
import uuid

from .payment_models import Payment, Subscription, Invoice, WebhookEvent
from .models import User
from .payment_service import PaymentService, VerificationService, SubscriptionService, PLANS
from .payment_providers import (
    get_online_available_methods,
    InvalidPlan,
    PaymentUnavailable,
    UnsupportedMethod,
)
from django.views.decorators.csrf import csrf_exempt
from django.http import JsonResponse

# Configure Stripe
stripe.api_key = os.getenv('STRIPE_SECRET_KEY', '')


class SubscriptionSerializer(serializers.ModelSerializer):
    is_active = serializers.BooleanField(read_only=True)

    class Meta:
        model = Subscription
        fields = ['id', 'plan', 'status', 'started_at', 'expires_at', 'is_active']


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ['id', 'amount', 'currency', 'payment_method', 'status', 'plan', 'created_at', 'completed_at']
        read_only_fields = ['id', 'created_at', 'completed_at', 'status']


class UpgradeRequestSerializer(serializers.Serializer):
    plan = serializers.ChoiceField(choices=['pro', 'team'])
    payment_method = serializers.ChoiceField(choices=['card', 'jazzcash', 'easypaise', 'bank_transfer'])


class CreateCheckoutSerializer(serializers.Serializer):
    plan = serializers.ChoiceField(choices=['pro', 'team'])
    
    def validate(self, data):
        plan = data['plan']
        if plan not in ['pro', 'team']:
            raise serializers.ValidationError("Invalid plan")
        return data


class PaymentViewSet(viewsets.ViewSet):
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=['post'])
    def create_checkout(self, request):
        """Create Stripe checkout session for Pro/Team plan"""
        serializer = CreateCheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        plan = serializer.validated_data['plan']
        
        # Price in PKR cents
        prices = {
            'pro': 49900,   # ₨499
            'team': 99900,  # ₨999
        }
        
        plan_names = {
            'pro': 'AI Finance Tracker Pro - ₨499/month',
            'team': 'AI Finance Tracker Team - ₨999/month',
        }
        
        try:
            # Create Stripe session
            session = stripe.checkout.Session.create(
                payment_method_types=['card'],
                line_items=[{
                    'price_data': {
                        'currency': 'pkr',
                        'product_data': {
                            'name': plan_names[plan],
                            'description': f"Upgrade to {plan.upper()} plan",
                        },
                        'unit_amount': prices[plan],
                    },
                    'quantity': 1,
                }],
                mode='subscription',
                success_url=f"{os.getenv('FRONTEND_URL', 'https://aifinancepk.site')}/dashboard?payment=success&session_id={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{os.getenv('FRONTEND_URL', 'https://aifinancepk.site')}/pricing?payment=cancelled",
                customer_email=request.user.email,
                metadata={
                    'user_id': str(request.user.id),
                    'plan': plan,
                }
            )
            
            return Response({
                'session_id': session.id,
                'url': session.url,
            }, status=status.HTTP_200_OK)
        except stripe.error.StripeError as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def verify_payment(self, request):
        """Verify payment after successful Stripe checkout"""
        session_id = request.data.get('session_id')
        
        if not session_id:
            return Response(
                {'error': 'session_id required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            session = stripe.checkout.Session.retrieve(session_id)
            
            if session.payment_status != 'paid':
                return Response(
                    {'error': 'Payment not completed'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            plan = session.metadata.get('plan')
            
            # Create or update subscription
            subscription, created = Subscription.objects.get_or_create(
                user=request.user,
                defaults={
                    'plan': plan,
                    'status': 'active',
                    'expires_at': timezone.now() + timedelta(days=30),
                }
            )
            
            if not created:
                subscription.plan = plan
                subscription.status = 'active'
                subscription.expires_at = timezone.now() + timedelta(days=30)
                subscription.save()
            
            # Create payment record
            Payment.objects.create(
                user=request.user,
                subscription=subscription,
                amount=Decimal(session.amount_total) / 100,  # Convert cents to rupees
                currency='PKR',
                payment_method='card',
                status='completed',
                stripe_payment_id=session.id,
                transaction_id=f"stripe_{session.id}",
                plan=plan,
                completed_at=timezone.now(),
            )
            
            # Update user Pro status
            request.user.is_pro = True
            request.user.pro_since = timezone.now()
            request.user.save()

            # Referrer reward (server-side, idempotent) — handled via mark_completed
            # so the webhook/admin paths reuse the same logic.
            try:
                from .referral_service import credit_referrer_for_payment
                credit_referrer_for_payment(Payment.objects.filter(user=request.user, stripe_payment_id=session.id).first())
            except Exception:
                pass

            return Response({
                'success': True,
                'plan': plan,
                'expires_at': subscription.expires_at,
            }, status=status.HTTP_200_OK)
            
        except stripe.error.StripeError as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def initiate_jazzcash(self, request):
        """Initiate JazzCash payment for Pakistani users"""
        plan = request.data.get('plan')
        if plan not in ['pro', 'team']:
            return Response({'error': 'Invalid plan'}, status=status.HTTP_400_BAD_REQUEST)
        
        prices = {'pro': 499, 'team': 999}
        
        # Create payment record (pending)
        transaction_id = f"jz_{uuid.uuid4()}"
        
        payment = Payment.objects.create(
            user=request.user,
            amount=prices[plan],
            currency='PKR',
            payment_method='jazzcash',
            status='pending',
            transaction_id=transaction_id,
            plan=plan,
        )
        
        # Create subscription (pending)
        subscription, _ = Subscription.objects.get_or_create(
            user=request.user,
            defaults={'plan': plan, 'status': 'pending'}
        )
        payment.subscription = subscription
        payment.save()
        
        jazzcash_number = os.getenv('JAZZCASH_MERCHANT_ACCOUNT', 'Not configured')

        return Response({
            'transaction_id': transaction_id,
            'amount': prices[plan],
            'currency': 'PKR',
            'merchant_account': jazzcash_number,
            'instruction': 'Send ₨{} to JazzCash merchant account {}. Use transaction ID {} as reference.'.format(
                prices[plan], jazzcash_number, transaction_id
            )
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def initiate_easypaise(self, request):
        """Initiate EasyPaisa payment for Pakistani users"""
        plan = request.data.get('plan')
        if plan not in ['pro', 'team']:
            return Response({'error': 'Invalid plan'}, status=status.HTTP_400_BAD_REQUEST)
        
        prices = {'pro': 499, 'team': 999}
        transaction_id = f"ep_{uuid.uuid4()}"
        
        payment = Payment.objects.create(
            user=request.user,
            amount=prices[plan],
            currency='PKR',
            payment_method='easypaise',
            status='pending',
            transaction_id=transaction_id,
            plan=plan,
        )
        
        subscription, _ = Subscription.objects.get_or_create(
            user=request.user,
            defaults={'plan': plan, 'status': 'pending'}
        )
        payment.subscription = subscription
        payment.save()
        
        easypaisa_number = os.getenv('EASYPAISA_MERCHANT_ACCOUNT', 'Not configured')

        return Response({
            'transaction_id': transaction_id,
            'amount': prices[plan],
            'currency': 'PKR',
            'merchant_account': easypaisa_number,
            'instruction': 'Send ₨{} via EasyPaisa merchant account {}. Use reference: {}'.format(
                prices[plan], easypaisa_number, transaction_id
            )
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def initiate_bank_transfer(self, request):
        """Initiate bank transfer payment for Pakistani users"""
        plan = request.data.get('plan')
        if plan not in ['pro', 'team']:
            return Response({'error': 'Invalid plan'}, status=status.HTTP_400_BAD_REQUEST)

        prices = {'pro': 499, 'team': 999}
        transaction_id = f"bank_{uuid.uuid4()}"

        payment = Payment.objects.create(
            user=request.user,
            amount=prices[plan],
            currency='PKR',
            payment_method='bank_transfer',
            status='pending',
            transaction_id=transaction_id,
            plan=plan,
        )

        subscription, _ = Subscription.objects.get_or_create(
            user=request.user,
            defaults={'plan': plan, 'status': 'pending'}
        )
        payment.subscription = subscription
        payment.save()

        return Response({
            'transaction_id': transaction_id,
            'amount': prices[plan],
            'currency': 'PKR',
            'bank_name': os.getenv('BANK_NAME', 'Your Bank'),
            'account_title': os.getenv('BANK_ACCOUNT_TITLE', 'AI Finance Tracker'),
            'account_number': os.getenv('BANK_ACCOUNT_NUMBER', '0000000000000'),
            'iban': os.getenv('BANK_IBAN', 'N/A'),
            'instruction': (
                'Deposit ₨{amount} to {bank_name} account {account_number} in the name of '
                '{account_title}. Use reference: {reference}'
            ).format(
                amount=prices[plan],
                bank_name=os.getenv('BANK_NAME', 'Your Bank'),
                account_number=os.getenv('BANK_ACCOUNT_NUMBER', '0000000000000'),
                account_title=os.getenv('BANK_ACCOUNT_TITLE', 'AI Finance Tracker'),
                reference=transaction_id,
            ),
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def submit_proof(self, request):
        """User submits payment proof (wallet TID / bank reference) after sending money.
        Proof is stored on the payment; an admin verifies and approves it."""
        transaction_id = (request.data.get('transaction_id') or '').strip()
        proof_tid = (request.data.get('proof_tid') or '').strip()
        sender_number = (request.data.get('sender_number') or '').strip()

        if not transaction_id or not proof_tid:
            return Response({'error': 'transaction_id and proof_tid are required'},
                            status=status.HTTP_400_BAD_REQUEST)
        if len(proof_tid) < 4:
            return Response({'error': 'Enter the complete transaction ID (TID) from your payment app.'},
                            status=status.HTTP_400_BAD_REQUEST)

        try:
            payment = Payment.objects.get(user=request.user, transaction_id=transaction_id, status='pending')
        except Payment.DoesNotExist:
            return Response({'error': 'Pending payment not found. Start the upgrade again.'},
                            status=status.HTTP_404_NOT_FOUND)

        # proof stored on the external-reference field (no schema change needed)
        payment.stripe_payment_id = f"proof:{proof_tid}|from:{sender_number}"[:255]
        payment.save()

        return Response({
            'success': True,
            'message': 'Payment proof received. Your plan will be activated after verification (usually within a few hours).',
        }, status=status.HTTP_200_OK)

    # ── Admin verification (staff only) ──────────────────────────────────────
    @action(detail=False, methods=['get'], url_path='admin_pending')
    def admin_pending(self, request):
        """List pending manual payments for admin review"""
        if not request.user.is_staff:
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        out = []
        qs = Payment.objects.filter(status='pending').select_related('user').order_by('-created_at')[:100]
        for pmt in qs:
            proof = pmt.stripe_payment_id or ''
            proof_tid, sender = '', ''
            if proof.startswith('proof:'):
                body = proof[len('proof:'):]
                proof_tid, _, sender = body.partition('|from:')
            out.append({
                'id': str(pmt.id),
                'user_email': pmt.user.email,
                'user_name': pmt.user.get_full_name() if hasattr(pmt.user, 'get_full_name') else pmt.user.email,
                'amount': float(pmt.amount),
                'plan': pmt.plan,
                'payment_method': pmt.payment_method,
                'reference': pmt.transaction_id,
                'proof_tid': proof_tid,
                'sender_number': sender,
                'has_proof': bool(proof_tid),
                'created_at': pmt.created_at,
            })
        return Response({'pending': out, 'count': len(out)})

    @action(detail=False, methods=['post'], url_path='admin_approve')
    def admin_approve(self, request):
        """Approve a pending payment → activates the subscription + Pro status"""
        if not request.user.is_staff:
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        payment_id = request.data.get('payment_id')
        try:
            payment = Payment.objects.get(id=payment_id, status='pending')
        except (Payment.DoesNotExist, Exception):
            return Response({'error': 'Pending payment not found'}, status=status.HTTP_404_NOT_FOUND)

        if payment.subscription is None:
            subscription, _ = Subscription.objects.get_or_create(
                user=payment.user, defaults={'plan': payment.plan, 'status': 'pending'})
            payment.subscription = subscription
            payment.save()
        payment.subscription.plan = payment.plan
        payment.mark_completed()

        return Response({'success': True, 'message': f'{payment.user.email} upgraded to {payment.plan}.'})

    @action(detail=False, methods=['post'], url_path='admin_reject')
    def admin_reject(self, request):
        """Reject a pending payment"""
        if not request.user.is_staff:
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        payment_id = request.data.get('payment_id')
        try:
            payment = Payment.objects.get(id=payment_id, status='pending')
        except (Payment.DoesNotExist, Exception):
            return Response({'error': 'Pending payment not found'}, status=status.HTTP_404_NOT_FOUND)
        payment.mark_failed()
        return Response({'success': True, 'message': 'Payment rejected.'})

    @action(detail=False, methods=['get'])
    def subscription_status(self, request):
        """Get detailed subscription status for frontend (includes trial info, upgrade URL, etc.)"""
        from .payment_service import SubscriptionService

        status_data = SubscriptionService.get_subscription_status(request.user)

        # Add upgrade URL for frontend redirects
        status_data['upgrade_url'] = f"{os.getenv('FRONTEND_URL', 'https://aifinancepk.site')}/pricing"

        return Response(status_data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'])
    def payment_history(self, request):
        """Get payment history"""
        payments = Payment.objects.filter(user=request.user).order_by('-created_at')[:10]
        serializer = PaymentSerializer(payments, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'])
    def cancel_subscription(self, request):
        """Cancel Pro subscription"""
        try:
            subscription = request.user.subscription
            subscription.status = 'cancelled'
            subscription.cancel_reason = request.data.get('reason', 'User cancelled')
            subscription.save()
            
            request.user.is_pro = False
            request.user.save()
            
            return Response({'success': True}, status=status.HTTP_200_OK)
        except Subscription.DoesNotExist:
            return Response({'error': 'No subscription found'}, status=status.HTTP_404_NOT_FOUND)


    # ── Provider-agnostic online checkout ─────────────────────────────────
    @action(detail=False, methods=['get'])
    def methods(self, request):
        """Methods the currently-configured provider can actually take.

        Returns [] when no gateway is configured so the checkout can hide
        unavailable methods and show the "unavailable" notice instead.
        """
        return Response({
            'online_available': bool(get_online_available_methods()),
            'methods': get_online_available_methods(),
            'plans': {k: {'amount': str(v['amount']), 'currency': v['currency']} for k, v in PLANS.items()},
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def create_order(self, request):
        """Create an order through the configured provider.

        Body: {plan: 'pro'|'team', method: 'card'|'raast'|...}
        Only the plan_id and method are taken from the client — the amount comes
        from backend config. Returns 503 when no provider is configured.
        """
        plan = request.data.get('plan')
        method = request.data.get('method', '')
        try:
            payment, checkout = PaymentService.create_order(request.user, plan, method)
        except InvalidPlan:
            return Response({'error': 'Invalid plan.'}, status=status.HTTP_400_BAD_REQUEST)
        except UnsupportedMethod:
            return Response({'error': 'Payment method not available for this plan.'}, status=status.HTTP_400_BAD_REQUEST)
        except PaymentUnavailable as e:
            return Response({'error': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({
            'order_id': payment.order_id,
            'amount': str(payment.amount),
            'currency': payment.currency,
            'plan': payment.plan,
            'provider': payment.provider,
            'redirect_url': checkout.redirect_url,
            'extra': checkout.extra,
        }, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def payment_status(self, request):
        """Auth-scoped status lookup for an order id."""
        order_id = request.query_params.get('order_id', '')
        data = PaymentService.status_for(request.user, order_id)
        if not data:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def refund(self, request):
        """Admin-only refund for a completed order."""
        if not request.user.is_staff:
            return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
        order_id = request.data.get('order_id', '')
        payment = Payment.objects.filter(order_id=order_id).first()
        if not payment or payment.status != 'completed':
            return Response({'error': 'Completed payment not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            PaymentService.refund(payment)
        except PaymentUnavailable as e:
            return Response({'error': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({'success': True, 'message': 'Payment refunded.'}, status=status.HTTP_200_OK)

    # ── Safepay-specific checkout ──────────────────────────────────────────
    @action(detail=False, methods=['post'], url_path='safepay/create-checkout')
    def safepay_create_checkout(self, request):
        """Create a Safepay checkout session for the authenticated user.

        Accepts: {plan: 'pro'|'team'}
        Returns: {checkout_url, order_id, tracker_token}
        """
        plan = request.data.get('plan', 'pro')
        if plan not in PLANS:
            return Response({'error': 'Invalid plan.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            payment, checkout = PaymentService.create_order(
                request.user, plan, 'card',
                provider_override='safepay',
            )
        except InvalidPlan:
            return Response({'error': 'Invalid plan.'}, status=status.HTTP_400_BAD_REQUEST)
        except PaymentUnavailable as e:
            return Response({'error': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            import logging
            logging.getLogger('payments').error('Safepay checkout error: %s', e)
            return Response({'error': 'Could not create checkout session.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response({
            'checkout_url': checkout.redirect_url,
            'order_id': payment.order_id,
            'tracker_token': checkout.provider_transaction_id,
        }, status=status.HTTP_201_CREATED)


@csrf_exempt
def safepay_webhook(request):
    """Safepay webhook receiver (no auth — authenticated by HMAC signature).

    Safepay requires a 200 response within 10 seconds. We verify the HMAC-SHA512
    signature, store the event idempotently, then process business logic.
    """
    import logging
    log = logging.getLogger('payments.safepay')

    if request.method != 'POST':
        return JsonResponse({'status': 'rejected', 'reason': 'method not allowed'}, status=405)

    try:
        from .payment_providers.safepay_provider import SafepayProvider
        provider = SafepayProvider()
        if not provider.is_configured():
            return JsonResponse({'status': 'ignored', 'reason': 'safepay not configured'}, status=200)

        payload = provider.parse_webhook(request)
    except Exception as exc:
        log.warning('Safepay webhook auth failed: %s', exc)
        return JsonResponse({'status': 'rejected'}, status=400)

    result = VerificationService.process_webhook(payload)
    log.info('Safepay webhook processed: %s', result)
    return JsonResponse({'status': 'ok', 'result': result}, status=200)


@csrf_exempt
def payment_webhook(request):
    """Provider webhook/IPN receiver (no auth — authenticated by provider).

    The active provider's parse_webhook validates the signature, then the
    verification service processes it idempotently. Premium is only ever
    activated after a verified, paid webhook — never from a browser query param.
    """
    from .payment_providers import get_provider
    provider = get_provider()
    if not provider.is_configured():
        return JsonResponse({'status': 'ignored', 'reason': 'no provider configured'}, status=200)
    try:
        payload = provider.parse_webhook(request)
    except Exception as exc:
        # Log provider auth failures server-side; never echo secrets back.
        import logging
        logging.getLogger('payments').warning('webhook auth failed: %s', exc)
        return JsonResponse({'status': 'rejected'}, status=400)

    result = VerificationService.process_webhook(payload)
    return JsonResponse({'status': 'ok', 'result': result}, status=200)


class InvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Invoice
        fields = ['id', 'invoice_number', 'pdf_url', 'created_at']
