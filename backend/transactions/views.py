import functools
import operator
import os
from rest_framework import generics, permissions, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import ParseError, PermissionDenied
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Sum, Count, Q
from django.utils import timezone
from decimal import Decimal
import datetime

from .models import Income, Expense, EXPENSE_CATEGORIES, INCOME_SOURCES
from .serializers import IncomeSerializer, ExpenseSerializer
from .utils import auto_categorize, extract_merchant
from users.models import Notification


def _validated_month_year(query_params):
    """Returns (month_int, year_int) or raises ParseError."""
    month = query_params.get('month')
    year = query_params.get('year')
    try:
        m = int(month) if month else None
        y = int(year) if year else None
        if m is not None and not (1 <= m <= 12):
            raise ValueError
    except (ValueError, TypeError):
        raise ParseError('month must be an integer between 1 and 12, year must be a valid integer')
    return m, y


class IncomeListCreateView(generics.ListCreateAPIView):
    serializer_class = IncomeSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['source', 'date']
    search_fields = ['description', 'source']
    ordering_fields = ['amount', 'date', 'created_at']

    def get_queryset(self):
        qs = Income.objects.filter(user=self.request.user)
        month, year = _validated_month_year(self.request.query_params)
        if month:
            qs = qs.filter(date__month=month)
        if year:
            qs = qs.filter(date__year=year)
        return qs

    def perform_create(self, serializer):
        # Check usage limits for Free tier
        user = self.request.user
        allowed, message = user.check_limit('transactions_monthly',
            Income.objects.filter(user=user, date__month=timezone.now().date().month, date__year=timezone.now().date().year).count())
        if not allowed:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied({
                'error': message,
                'upgrade_url': f"{os.getenv('FRONTEND_URL', 'https://aifinancepk.site')}/pricing",
                'current_plan': user.subscription_plan,
            })

        serializer.save()
        instance = serializer.instance

        # Send notification (email + in-app + SMS if configured)
        try:
            from transactions.notifications import send_transaction_notification
            send_transaction_notification(
                user=self.request.user,
                txn_type='income',
                amount=instance.amount,
                category=instance.source,
                description=instance.description,
            )
        except Exception:
            pass

        # Record daily activity for the streak (idempotent per calendar day).
        try:
            from users.gamification_service import touch_streak
            touch_streak(self.request.user)
        except Exception:
            pass


class IncomeDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = IncomeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Income.objects.filter(user=self.request.user)


class ExpenseListCreateView(generics.ListCreateAPIView):
    serializer_class = ExpenseSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category', 'date']
    search_fields = ['description', 'category']
    ordering_fields = ['amount', 'date', 'created_at']

    def perform_create(self, serializer):
        # Check usage limits for Free tier
        user = self.request.user
        allowed, message = user.check_limit('transactions_monthly',
            Expense.objects.filter(user=user, date__month=timezone.now().date().month, date__year=timezone.now().date().year).count())
        if not allowed:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied({
                'error': message,
                'upgrade_url': f"{os.getenv('FRONTEND_URL', 'https://aifinancepk.site')}/pricing",
                'current_plan': user.subscription_plan,
            })

        # Auto-categorize the expense description if no category is provided
        description = serializer.validated_data.get('description', '') or ''
        instance = serializer.save()

        # If category was not explicitly set, try auto-categorization
        if not instance.category or instance.category == 'other':
            auto_cat = auto_categorize(description)
            if auto_cat != 'other':
                instance.category = auto_cat
                instance.save(update_fields=['category'])

        # Send notification (email + in-app + SMS if configured)
        try:
            from transactions.notifications import send_transaction_notification
            send_transaction_notification(
                user=self.request.user,
                txn_type='expense',
                amount=instance.amount,
                category=instance.category,
                description=instance.description,
            )
        except Exception:
            pass

        # Record daily activity for the streak (idempotent per calendar day).
        try:
            from users.gamification_service import touch_streak
            touch_streak(self.request.user)
        except Exception:
            pass
        # Check budget alerts (threshold crossed or exceeded) — fires in-app + email
        try:
            from budgets.alerts import check_budget_alerts
            check_budget_alerts(self.request.user, category=instance.category)
        except Exception:
            pass

    def get_queryset(self):
        qs = Expense.objects.filter(user=self.request.user)
        month, year = _validated_month_year(self.request.query_params)
        category = self.request.query_params.get('category')
        if month:
            qs = qs.filter(date__month=month)
        if year:
            qs = qs.filter(date__year=year)
        if category:
            qs = qs.filter(category=category)
        return qs


class ExpenseDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ExpenseSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Expense.objects.filter(user=self.request.user)


class MonthlyChartDataView(APIView):
    """Returns 6-month income vs expense trend data (2 DB queries instead of 12)"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        today = timezone.now().date()

        # Build the 6 calendar month/year pairs
        month_year_pairs = []
        for i in range(5, -1, -1):
            m = today.month - i
            y = today.year + (m - 1) // 12
            m = ((m - 1) % 12) + 1
            month_year_pairs.append((y, m))

        filter_q = functools.reduce(operator.or_, [
            Q(date__year=y, date__month=m) for y, m in month_year_pairs
        ])

        income_map = {
            (r['date__year'], r['date__month']): float(r['total'])
            for r in Income.objects.filter(user=user).filter(filter_q)
                .order_by()
                .values('date__year', 'date__month')
                .annotate(total=Sum('amount'))
        }
        expense_map = {
            (r['date__year'], r['date__month']): float(r['total'])
            for r in Expense.objects.filter(user=user).filter(filter_q)
                .order_by()
                .values('date__year', 'date__month')
                .annotate(total=Sum('amount'))
        }

        months_data = []
        for y, m in month_year_pairs:
            d = today.replace(year=y, month=m, day=1)
            inc = income_map.get((y, m), 0.0)
            exp = expense_map.get((y, m), 0.0)
            months_data.append({
                'month': d.strftime('%b %Y'),
                'income': inc,
                'expenses': exp,
                'savings': inc - exp,
            })

        return Response(months_data)


class CategorySpendingView(APIView):
    """Returns current month spending by category for pie chart"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        now = timezone.now()
        month = request.query_params.get('month', now.month)
        year = request.query_params.get('year', now.year)

        data = Expense.objects.filter(
            user=user, date__month=month, date__year=year
        ).values('category').annotate(
            total=Sum('amount'), count=Count('id')
        ).order_by('-total')

        return Response([{
            'category': item['category'],
            'total': float(item['total']),
            'count': item['count'],
        } for item in data])


# ──────────────────────────────────────────────────────────────────────────
# Auto Finance Tracking — Analyze & Duplicate Detection
# ──────────────────────────────────────────────────────────────────────────

class AnalyzeTransactionView(APIView):
    """
    Parse natural-language transaction text and return a structured preview.

    POST /api/transactions/analyze/
    Body: { "text": "Your account has been debited by PKR 2,500 at Careem" }

    Response:
    {
      "success": true,
      "transaction": {
        "type": "expense",
        "amount": 2500.00,
        "currency": "PKR",
        "merchant": "Careem",
        "category": "transport",
        "date": "2026-09-04",
        "description": "Careem transaction"
      }
    }
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        text = (request.data.get('text') or '').strip()
        if not text:
            return Response(
                {'success': False, 'error': 'Transaction text is required.'},
                status=400,
            )

        # Use the existing WhatsApp parser — it already handles PKR, Rs, ₨,
        # Roman Urdu, bank SMS formats, etc.
        from whatsapp.parser import parse_whatsapp_message
        parsed = parse_whatsapp_message(text)

        if not parsed.get('is_transaction') or not parsed.get('amount'):
            # Try a looser parse — just look for any number + currency
            from whatsapp.parser import extract_amount, detect_transaction_type
            amount = extract_amount(text)
            if not amount:
                return Response({
                    'success': False,
                    'error': 'Unable to detect a valid amount. Try something like "PKR 2,500 spent at Careem".',
                }, status=422)
            txn_type = detect_transaction_type(text)
            parsed = {
                'is_transaction': True,
                'type': txn_type,
                'amount': float(amount),
                'date': timezone.now().date().isoformat(),
                'description': text[:200],
                'category': 'other',
                'sender': '',
                'currency': 'PKR',
            }

        # Map parsed data to a clean transaction preview
        txn_type = parsed.get('type', 'expense')
        amount = float(parsed.get('amount', 0))
        category = parsed.get('category', 'other')
        sender = parsed.get('sender', '')
        description = parsed.get('description', text[:200])
        txn_date = parsed.get('date', timezone.now().date().isoformat())

        # Validate category against allowed values
        valid_expense_cats = [c[0] for c in EXPENSE_CATEGORIES]
        valid_income_cats = [s[0] for s in INCOME_SOURCES]

        if txn_type == 'income':
            if category not in valid_income_cats:
                category = 'other'
            # Try auto-categorize income based on description keywords
            desc_lower = description.lower()
            if any(kw in desc_lower for kw in ['salary', 'payroll', 'monthly']):
                category = 'salary'
            elif any(kw in desc_lower for kw in ['freelance', 'upwork', 'fiverr']):
                category = 'freelance'
            elif any(kw in desc_lower for kw in ['business', 'revenue', 'sale']):
                category = 'business'
            elif any(kw in desc_lower for kw in ['investment', 'dividend', 'return']):
                category = 'investment'
            elif any(kw in desc_lower for kw in ['gift', 'present']):
                category = 'gift'
        else:
            if category not in valid_expense_cats:
                # Use the existing auto_categorize from transactions utils
                auto_cat = auto_categorize(description)
                if auto_cat in valid_expense_cats:
                    category = auto_cat
                else:
                    category = 'other'
            # Enrich category from merchant if still 'other'
            if category == 'other' and sender:
                auto_cat = auto_categorize(sender)
                if auto_cat != 'other':
                    category = auto_cat

        # Extract merchant — prefer sender, fallback to description extraction
        merchant = sender if sender and sender not in ('WhatsApp', 'Unknown') else ''
        if not merchant:
            merchant = extract_merchant(description)

        # Build clean description
        if not description or description == 'WhatsApp transaction':
            description = f"{merchant} transaction" if merchant else text[:200]

        return Response({
            'success': True,
            'transaction': {
                'type': txn_type,
                'amount': round(amount, 2),
                'currency': 'PKR',
                'merchant': merchant,
                'category': category,
                'date': txn_date,
                'description': description,
                'bank': parsed.get('bank', ''),
                'balance': parsed.get('balance'),
                'account_last4': parsed.get('account_last4', ''),
            },
        })


class AnalyzeBatchView(APIView):
    """
    Parse multiple SMS messages at once and return all parsed transactions.

    POST /api/transactions/analyze-batch/
    Body: { "messages": ["SMS 1 text", "SMS 2 text", ...] }

    Returns array of parsed transactions (one per SMS).
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        messages = request.data.get('messages', [])
        if not messages or not isinstance(messages, list):
            return Response(
                {'success': False, 'error': 'Provide a "messages" array with SMS texts.'},
                status=400,
            )

        if len(messages) > 50:
            return Response(
                {'success': False, 'error': 'Maximum 50 messages per batch.'},
                status=400,
            )

        results = []
        for idx, text in enumerate(messages):
            text = (text or '').strip()
            if not text:
                continue

            try:
                from whatsapp.parser import parse_whatsapp_message
                parsed = parse_whatsapp_message(text)

                if not parsed.get('is_transaction') or not parsed.get('amount'):
                    from whatsapp.parser import extract_amount, detect_transaction_type
                    amount = extract_amount(text)
                    if not amount:
                        results.append({
                            'index': idx,
                            'success': False,
                            'error': 'Could not detect amount',
                            'original_text': text[:200],
                        })
                        continue
                    txn_type = detect_transaction_type(text)
                    parsed = {
                        'is_transaction': True,
                        'type': txn_type,
                        'amount': float(amount),
                        'date': timezone.now().date().isoformat(),
                        'description': text[:200],
                        'category': 'other',
                        'sender': '',
                        'currency': 'PKR',
                        'bank': '',
                        'balance': None,
                        'account_last4': '',
                    }

                txn_type = parsed.get('type', 'expense')
                amount = float(parsed.get('amount', 0))
                category = parsed.get('category', 'other')
                sender = parsed.get('sender', '')
                description = parsed.get('description', text[:200])
                txn_date = parsed.get('date', timezone.now().date().isoformat())

                # Validate category
                valid_expense_cats = [c[0] for c in EXPENSE_CATEGORIES]
                valid_income_cats = [s[0] for s in INCOME_SOURCES]

                if txn_type == 'income':
                    if category not in valid_income_cats:
                        category = 'other'
                else:
                    if category not in valid_expense_cats:
                        auto_cat = auto_categorize(description)
                        category = auto_cat if auto_cat in valid_expense_cats else 'other'
                    if category == 'other' and sender:
                        auto_cat = auto_categorize(sender)
                        if auto_cat != 'other':
                            category = auto_cat

                merchant = sender if sender and sender not in ('WhatsApp', 'Unknown') else ''
                if not merchant:
                    merchant = extract_merchant(description)

                if not description or description == 'WhatsApp transaction':
                    description = f"{merchant} transaction" if merchant else text[:200]

                results.append({
                    'index': idx,
                    'success': True,
                    'transaction': {
                        'type': txn_type,
                        'amount': round(amount, 2),
                        'currency': 'PKR',
                        'merchant': merchant,
                        'category': category,
                        'date': txn_date,
                        'description': description,
                        'bank': parsed.get('bank', ''),
                        'balance': parsed.get('balance'),
                        'account_last4': parsed.get('account_last4', ''),
                        'original_text': text[:200],
                    },
                })
            except Exception:
                results.append({
                    'index': idx,
                    'success': False,
                    'error': 'Parse error',
                    'original_text': text[:200],
                })

        parsed_count = sum(1 for r in results if r.get('success'))
        return Response({
            'success': True,
            'total': len(messages),
            'parsed': parsed_count,
            'failed': len(messages) - parsed_count,
            'results': results,
        })


class TransactionDuplicateCheckView(APIView):
    """
    Check if a transaction is likely a duplicate before saving.

    POST /api/transactions/check-duplicate/
    Body: {
        "type": "expense",
        "amount": 2500.00,
        "date": "2026-09-04",
        "category": "transport",
        "description": "Careem trip"
    }

    Returns whether a similar transaction already exists.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        txn_type = request.data.get('type', 'expense')
        amount = request.data.get('amount')
        txn_date = request.data.get('date')
        description = request.data.get('description', '')

        if not amount:
            return Response({'error': 'Amount is required'}, status=400)

        try:
            amount_decimal = Decimal(str(amount))
        except Exception:
            return Response({'error': 'Invalid amount'}, status=400)

        # Look for matching transactions within ±5% of amount, same day, same type
        tolerance_low = amount_decimal * Decimal('0.95')
        tolerance_high = amount_decimal * Decimal('1.05')

        Model = Income if txn_type == 'income' else Expense
        qs = Model.objects.filter(
            user=request.user,
            amount__gte=tolerance_low,
            amount__lte=tolerance_high,
        )

        if txn_date:
            qs = qs.filter(date=txn_date)

        # Also check description similarity (simple substring match)
        if description and len(description) > 5:
            # Normalize for comparison
            desc_clean = description.lower().strip()[:80]
            qs = qs.filter(
                Q(description__icontains=desc_clean[:20]) |
                Q(description__icontains=desc_clean[-20:]) if len(desc_clean) > 20
                else Q(description__icontains=desc_clean)
            )

        duplicates = []
        for txn in qs[:5]:
            duplicates.append({
                'id': str(txn.id),
                'amount': float(txn.amount),
                'date': txn.date.isoformat(),
                'description': txn.description[:100],
                'category': getattr(txn, 'category', getattr(txn, 'source', '')),
                'type': txn_type,
            })

        return Response({
            'is_duplicate': len(duplicates) > 0,
            'duplicates': duplicates,
            'message': (
                f'Found {len(duplicates)} similar transaction(s) on the same day with comparable amount.'
                if duplicates else
                'No similar transactions found.'
            ),
        })


# ──────────────────────────────────────────────────────────────────────────
# SMS Gateway — receives forwarded bank SMS via Twilio webhook
# ──────────────────────────────────────────────────────────────────────────

from transactions.sms_gateway import sms_webhook as _sms_webhook
sms_webhook_view = _sms_webhook

from transactions.sms_relay import sms_relay_webhook as _sms_relay_webhook
sms_relay_webhook_view = _sms_relay_webhook
