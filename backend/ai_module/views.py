import logging
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status
from .analyzer import FinanceAnalyzer
from .models import AISettings
from .serializers import AISettingsSerializer

_ML_ERROR = {'error': 'AI analysis engine failed to initialize. Please try again later.'}
logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────────────────────────────────
# Pro tier enforcement for AI features
# ──────────────────────────────────────────────────────────────────────────

class ProRequiredMixin:
    """
    Mixin to enforce Pro subscription on AI views.
    Returns 402 Payment Required with upgrade info if user is not Pro.
    """

    def check_pro_access(self, request) -> tuple[bool, dict]:
        """
        Check if user has active Pro subscription.
        Returns (allowed: bool, response_data: dict)
        """
        user = request.user

        # Check subscription via user model property (uses Subscription model + fallback)
        if not user.is_pro_active:
            subscription_status = getattr(user, 'subscription', None)
            trial_ends = None
            plan = 'free'
            days_remaining = 0

            if hasattr(user, 'subscription') and subscription_status:
                try:
                    sub = user.subscription
                    if sub.status == 'trialing' and sub.trial_ends_at:
                        from django.utils import timezone
                        delta = sub.trial_ends_at - timezone.now()
                        days_remaining = max(0, delta.days)
                        trial_ends = sub.trial_ends_at
                    plan = sub.plan
                except Exception:
                    pass

            return False, {
                'error': 'Pro subscription required',
                'code': 'PRO_REQUIRED',
                'upgrade_url': '/pricing',
                'current_plan': plan,
                'is_trial': False,
                'days_remaining': days_remaining,
                'trial_ends_at': trial_ends,
            }
        return True, {}


def pro_required(view_func):
    """
    Decorator for function-based views to enforce Pro subscription.
    """
    def wrapper(request, *args, **kwargs):
        user = request.user
        if not user.is_pro_active:
            return Response({
                'error': 'Pro subscription required',
                'code': 'PRO_REQUIRED',
                'upgrade_url': '/pricing',
                'current_plan': getattr(user, 'subscription_plan', 'free'),
                'is_trial': False,
                'days_remaining': 0,
            }, status=status.HTTP_402_PAYMENT_REQUIRED)
        return view_func(request, *args, **kwargs)
    return wrapper


def _make_analyzer(user):
    """Returns FinanceAnalyzer instance for the given user."""
    return FinanceAnalyzer(user)


class SpendingAnalysisView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(analyzer.get_spending_analysis())


class OverspendingDetectionView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(analyzer.detect_overspending())


class RecommendationsView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({'recommendations': analyzer.generate_recommendations()})


class PredictionView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        expense_prediction = analyzer.predict_next_month_expenses()
        savings_prediction = analyzer.predict_savings()
        return Response({
            'expense_prediction': expense_prediction,
            'savings_prediction': savings_prediction,
        })


class FullInsightsView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            logger.exception('FullInsightsView error')
            return Response({'error': 'AI analysis failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            return Response({
                'spending_analysis': analyzer.get_spending_analysis(),
                'overspending': analyzer.detect_overspending(),
                'recommendations': analyzer.generate_recommendations(),
                'predictions': analyzer.predict_next_month_expenses(),
                'savings_predictions': analyzer.predict_savings(),
                'health_score': analyzer.get_financial_health_score(),
            })
        except Exception as e:
            logger.exception('FullInsightsView analysis error')
            return Response({'error': 'AI analysis failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


class SmartForecastView(APIView, ProRequiredMixin):
    """Deterministic 6-month forecast, category predictions, saving
    opportunities, goal accelerator and next actions — real user data only."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            logger.exception('SmartForecastView error')
            return Response({'error': 'AI forecast failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            return Response(analyzer.get_smart_forecast())
        except Exception as e:
            logger.exception('SmartForecastView analysis error')
            return Response({'error': 'AI forecast failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


class FinancialInsightsView(APIView, ProRequiredMixin):
    """Gemini-powered personalized insights grounded in the deterministic
    forecast. Never breaks the UI: falls back to deterministic content."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)
        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            logger.exception('FinancialInsightsView init error')
            return Response({'error': 'AI insights failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            insights = analyzer.get_gemini_financial_insights()
            if insights:
                return Response({'ai_available': True, 'insights': insights})

            # Deterministic fallback so the section always has content
            fc = analyzer.get_smart_forecast()
            if fc.get('data_state') == 'none':
                return Response({'ai_available': False, 'insights': None,
                                 'message': fc.get('message', 'Add transactions to unlock AI insights.')})
            return Response({
                'ai_available': False,
                'message': 'AI insights temporarily unavailable. Your financial forecast is still available.',
                'insights': {
                    'summary': fc['explanation']['summary'],
                    'keyInsights': [],
                    'savingOpportunities': [o['action'] for o in fc.get('saving_opportunities', [])[:3]],
                    'goalStrategies': [],
                    'nextActions': fc.get('next_actions', []),
                    'warnings': [],
                },
            })
        except Exception as e:
            logger.exception('FinancialInsightsView analysis error')
            return Response({'error': 'AI insights failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


class ChatView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        question = request.data.get('message', '').strip()
        if not question:
            return Response({'error': 'Message is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            logger.exception('ChatView init error')
            return Response({'error': 'AI chat failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            response = analyzer.chat_response(question)
            return Response({'response': response, 'question': question})
        except Exception as e:
            logger.exception('ChatView chat error')
            return Response({'error': 'AI chat failed', 'detail': str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


class ScanReceiptView(APIView, ProRequiredMixin):
    """Gemini Vision se receipt photo → structured expense data"""
    permission_classes = [permissions.IsAuthenticated]

    VALID_CATEGORIES = {'food', 'transport', 'shopping', 'bills', 'health', 'education', 'entertainment', 'other'}

    def post(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)
        import os as _os
        import json as _json
        import requests as _requests
        from datetime import date as _date

        api_key = _os.getenv('GEMINI_API_KEY', '')
        if not api_key:
            return Response({'error': 'AI scanning is not configured.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        image_b64 = (request.data.get('image') or '').strip()
        mime_type = (request.data.get('mime_type') or 'image/jpeg').strip()
        if not image_b64:
            return Response({'error': 'image (base64) is required'}, status=status.HTTP_400_BAD_REQUEST)
        if ',' in image_b64[:64]:  # strip data-url prefix
            image_b64 = image_b64.split(',', 1)[1]
        if len(image_b64) > 5_500_000:  # ~4MB image
            return Response({'error': 'Image too large — max 4MB. Try a smaller photo.'}, status=status.HTTP_400_BAD_REQUEST)
        if mime_type not in ('image/jpeg', 'image/png', 'image/webp'):
            mime_type = 'image/jpeg'

        prompt = (
            "You are a receipt scanner for a Pakistani expense tracker. Read this receipt/bill image and return STRICT JSON: "
            '{"amount": number (grand total in PKR, digits only), '
            '"category": one of ["food","transport","shopping","bills","health","education","entertainment","other"], '
            '"date": "YYYY-MM-DD" (receipt date; null if unreadable), '
            '"merchant": string (store/shop name; empty if unreadable), '
            '"description": short string like "Groceries at Imtiaz", '
            '"confidence": "high"|"medium"|"low", '
            '"is_receipt": boolean (false if image is not a receipt/bill)}. '
            "JSON only, no markdown."
        )
        import time as _time
        import re as _re
        model = _os.getenv('GEMINI_MODEL', 'gemini-3.1-flash-lite')
        base_cfg = {"temperature": 0.1, "maxOutputTokens": 512}
        json_cfg = {**base_cfg, "responseMimeType": "application/json"}
        # 429 quota exhausted → fall back to flash-lite (different quota bucket).
        # Only 2 attempts — keeps latency low while still handling quota exhaustion.
        attempts = [
            (model, json_cfg),
            ('gemini-3.5-flash-lite', json_cfg),
        ]
        last_err = ''
        saw_429 = False

        def _clean_json(text: str) -> str:
            """Extract the first JSON object from Gemini's response, handling
            markdown-wrapped output and trailing/truncated braces."""
            text = text.strip()
            # strip markdown fencing if present
            if text.startswith('```'):
                text = text.split('\n', 1)[-1]  # take first line off
                text = text.rsplit('```', 1)[0]
            # find first { and last }
            start = text.find('{')
            end = text.rfind('}')
            if start == -1 or end == -1 or end <= start:
                return ''
            candidate = text[start:end + 1]
            # fix common truncation: missing closing braces/brackets
            opens = candidate.count('{') - candidate.count('}')
            candidate += '}' * opens
            return candidate

        for att_model, cfg in attempts:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{att_model}:generateContent"
            print(f"[ScanReceipt] Calling model: {att_model}, url: {url}")
            try:
                resp = _requests.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json={"contents": [{"role": "user", "parts": [
                        {"inline_data": {"mime_type": mime_type, "data": image_b64}},
                        {"text": prompt},
                    ]}], "generationConfig": cfg},
                    timeout=12,
                )
                print(f"[ScanReceipt] Response status: {resp.status_code}")
                if resp.status_code == 429:
                    last_err = 'upstream 429'
                    saw_429 = True
                    _time.sleep(0.5)
                    continue
                if resp.status_code != 200:
                    last_err = f'upstream {resp.status_code}: {resp.text[:200]}'
                    print(f"[ScanReceipt] Error response: {resp.text[:500]}")
                    continue
                cands = resp.json().get('candidates', [])
                if not cands:
                    last_err = 'no candidates'
                    continue
                text = "".join(p.get('text', '') for p in cands[0].get('content', {}).get('parts', [])
                               if not p.get('thought')).strip()
                if not text:
                    last_err = 'empty response'
                    continue
                json_text = _clean_json(text)
                if not json_text:
                    last_err = f'no JSON in response: {text[:80]}'
                    continue
                data = _json.loads(json_text)
                if not data.get('is_receipt', True):
                    return Response({'error': 'Ye receipt/bill nahi lag rahi — saaf receipt ki photo lein.'},
                                    status=status.HTTP_422_UNPROCESSABLE_ENTITY)
                amount = float(data.get('amount') or 0)
                if amount <= 0:
                    return Response({'error': 'Receipt se amount nahi parh saka — dobara saaf photo try karein.'},
                                    status=status.HTTP_422_UNPROCESSABLE_ENTITY)
                category = str(data.get('category', 'other')).lower()
                if category not in self.VALID_CATEGORIES:
                    category = 'other'
                rdate = data.get('date') or _date.today().isoformat()
                try:
                    _date.fromisoformat(str(rdate))
                except Exception:
                    rdate = _date.today().isoformat()
                return Response({
                    'amount': round(amount, 2),
                    'category': category,
                    'date': str(rdate),
                    'merchant': str(data.get('merchant', ''))[:120],
                    'description': str(data.get('description', ''))[:200] or f"Receipt scan{' - ' + str(data.get('merchant',''))[:80] if data.get('merchant') else ''}",
                    'confidence': data.get('confidence', 'medium'),
                })
            except _json.JSONDecodeError as e:
                last_err = f'JSON parse: {str(e)[:60]}'
                continue
            except Exception as e:
                last_err = str(e)[:120]
                continue
        msg = ('AI scanner abhi busy hai (limit reached) — 1-2 minute baad dobara try karein.'
               if saw_429 else 'Scan fail ho gaya — dobara try karein ya manually add karein.')
        return Response({'error': msg, 'detail': last_err}, status=status.HTTP_502_BAD_GATEWAY)


class WeeklySummaryView(APIView):
    """Vercel cron: har user ko weekly financial summary email (Resend se)."""
    permission_classes = [permissions.AllowAny]

    def _authorized(self, request):
        import os as _os
        secret = _os.getenv('CRON_SECRET', '')
        if not secret:
            return False
        auth = request.headers.get('Authorization', '')
        return auth == f'Bearer {secret}' or request.query_params.get('key') == secret

    def get(self, request):
        return self.post(request)

    def post(self, request):
        import os as _os
        import requests as _requests
        from datetime import timedelta
        from django.utils import timezone
        from django.db.models import Sum
        from users.models import User
        from transactions.models import Income, Expense

        if not self._authorized(request):
            return Response({'error': 'forbidden'}, status=status.HTTP_403_FORBIDDEN)

        resend_key = _os.getenv('RESEND_API_KEY', '')
        if not resend_key:
            return Response({'error': 'RESEND_API_KEY missing'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        dry_run = request.query_params.get('dry_run') == '1'
        test_email = request.query_params.get('test_email', '').strip().lower()

        week_ago = timezone.now().date() - timedelta(days=7)
        users = User.objects.filter(is_active=True)
        if test_email:
            users = users.filter(email=test_email)

        sent, skipped, errors = 0, 0, []
        for user in users[:100]:
            exp_qs = Expense.objects.filter(user=user, date__gte=week_ago)
            inc_qs = Income.objects.filter(user=user, date__gte=week_ago)
            total_exp = float(exp_qs.aggregate(s=Sum('amount'))['s'] or 0)
            total_inc = float(inc_qs.aggregate(s=Sum('amount'))['s'] or 0)
            if total_exp == 0 and total_inc == 0 and not test_email:
                skipped += 1
                continue

            top_cats = list(exp_qs.values('category').annotate(s=Sum('amount')).order_by('-s')[:3])
            net = total_inc - total_exp
            first = user.first_name or 'there'

            cat_rows = "".join(
                f"<tr><td style='padding:6px 0;color:#94a3b8;text-transform:capitalize;'>{c['category']}</td>"
                f"<td style='padding:6px 0;text-align:right;color:#f8fafc;font-weight:700;'>₨{float(c['s']):,.0f}</td></tr>"
                for c in top_cats
            ) or "<tr><td style='color:#64748b;padding:6px 0;'>Is hafte koi expense record nahi hua</td></tr>"

            html = (
                "<div style='font-family:sans-serif;max-width:520px;margin:0 auto;padding:28px;background:#0b1220;color:#f8fafc;border-radius:16px;'>"
                "<div style='margin-bottom:18px;'>"
                "<span style='font-size:20px;font-weight:900;'>AI <span style='color:#4ADE80;'>Finance</span></span>"
                "<span style='color:#475569;font-size:12px;'> — Weekly Summary</span></div>"
                f"<p style='color:#94a3b8;margin:0 0 16px;'>Hi {first}, yeh raha aapke pichlay 7 din ka hisaab:</p>"
                "<table style='width:100%;border-collapse:collapse;margin-bottom:14px;'>"
                f"<tr><td style='padding:8px 0;color:#94a3b8;'>Income</td><td style='padding:8px 0;text-align:right;color:#4ADE80;font-weight:800;font-size:18px;'>₨{total_inc:,.0f}</td></tr>"
                f"<tr><td style='padding:8px 0;color:#94a3b8;'>Expenses</td><td style='padding:8px 0;text-align:right;color:#f87171;font-weight:800;font-size:18px;'>₨{total_exp:,.0f}</td></tr>"
                f"<tr><td style='padding:8px 0;color:#94a3b8;border-top:1px solid #1e293b;'>Net</td>"
                f"<td style='padding:8px 0;text-align:right;border-top:1px solid #1e293b;font-weight:900;font-size:20px;color:{'#4ADE80' if net >= 0 else '#f87171'};'>{'+' if net >= 0 else ''}₨{net:,.0f}</td></tr>"
                "</table>"
                "<p style='color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:1px;margin:0 0 6px;'>Top Categories</p>"
                f"<table style='width:100%;border-collapse:collapse;margin-bottom:18px;'>{cat_rows}</table>"
                "<a href='https://aifinancepk.site/dashboard' style='display:inline-block;background:linear-gradient(135deg,#5EE05E,#4ADE80);color:#000;padding:11px 22px;border-radius:10px;text-decoration:none;font-weight:700;'>Open Dashboard</a>"
                "<p style='color:#475569;font-size:11px;margin-top:20px;'>AI Finance Tracker · aifinancepk.site</p>"
                "</div>"
            )

            if dry_run:
                sent += 1
                continue
            try:
                r = _requests.post(
                    'https://api.resend.com/emails',
                    headers={'Authorization': f'Bearer {resend_key}', 'Content-Type': 'application/json'},
                    json={'from': 'AI Finance <no-reply@aifinancepk.site>',
                          'to': [user.email],
                          'subject': f"Aapki Weekly Summary — ₨{total_exp:,.0f} kharcha is hafte",
                          'html': html},
                    timeout=10,
                )
                if r.status_code == 200:
                    sent += 1
                else:
                    errors.append(f'{user.email}: {r.status_code}')
            except Exception as e:
                errors.append(f'{user.email}: {e}')

        return Response({'sent': sent, 'skipped': skipped, 'errors': errors[:10], 'dry_run': dry_run})


class FinancialHealthView(APIView, ProRequiredMixin):
    """Financial Health page: overall score, six cards, AI plan, trend."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(analyzer.get_financial_health_detail())


class MoneyLeakView(APIView, ProRequiredMixin):
    """Money Leak Detector. Optional ?range= and ?category= filters."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        rng = request.query_params.get('range', 'this_month')
        cat = request.query_params.get('category') or None
        return Response(analyzer.get_money_leak_detection(rng, cat))


class MonthlyReviewView(APIView, ProRequiredMixin):
    """Monthly AI Review: current vs previous month + AI summary + forecast."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(analyzer.get_monthly_review())


class GeminiAnalysisView(APIView, ProRequiredMixin):
    """Full Gemini AI-powered financial analysis. Gathers ALL user data,
    sends to Gemini for a comprehensive, personalized deep-dive."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        try:
            analyzer = _make_analyzer(request.user)
        except ImportError:
            return Response(_ML_ERROR, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            logger.exception('GeminiAnalysisView init error')
            return Response({'error': 'AI analysis failed', 'detail': str(e)},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)

        try:
            result = self._run_deep_analysis(analyzer, request.user)
            if result:
                return Response({'ai_available': True, 'analysis': result})

            # Fallback: deterministic summary
            fc = analyzer.get_smart_forecast()
            if fc.get('data_state') == 'none':
                return Response({'ai_available': False, 'analysis': None,
                                 'message': 'Add transactions to unlock AI analysis.'})
            return Response({
                'ai_available': False,
                'message': 'AI analysis temporarily unavailable. Showing your financial forecast instead.',
                'analysis': self._deterministic_fallback(analyzer, fc),
            })
        except Exception as e:
            logger.exception('GeminiAnalysisView analysis error')
            return Response({'error': 'AI analysis failed', 'detail': str(e)},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)

    def _run_deep_analysis(self, analyzer, user):
        """Send ALL financial context to Gemini for a comprehensive analysis."""
        import json as _json
        from django.conf import settings

        api_key = getattr(settings, 'GEMINI_API_KEY', '')
        if not api_key:
            return None

        # Build rich context from all analyzer methods
        context = self._build_comprehensive_context(analyzer, user)

        prompt = (
            "You are a senior personal finance advisor for a Pakistani user. "
            "Analyze the following COMPLETE financial profile and return a "
            "STRICT JSON response with these keys:\n\n"
            "1. \"overview\" (string): 2-3 sentence financial health summary — "
            "   overall picture of income vs expenses, savings rate, and trajectory.\n"
            "2. \"categoryAnalysis\" (array of objects): For each major spending category, "
            "   return {\"category\": str, \"amount\": num, \"percentage\": num, "
            "   \"assessment\": \"good\"|\"warning\"|\"critical\", \"advice\": str}.\n"
            "3. \"spendingPatterns\" (array of 3-5 strings): Notable patterns — "
            "   e.g. 'Food spending spikes on weekends', 'Transport costs increasing monthly'.\n"
            "4. \"savingsOpportunities\" (array of objects): {\"area\": str, \"potentialSaving\": str, "
            "   \"difficulty\": \"easy\"|\"medium\"|\"hard\", \"impact\": str}.\n"
            "5. \"riskAssessment\" (object): {\"level\": \"low\"|\"medium\"|\"high\", "
            "   \"reasons\": [str], \"mitigations\": [str]}.\n"
            "6. \"personalizedTips\" (array of 4-6 strings): Actionable, specific to THIS user's data. "
            "   Reference actual ₨ amounts and categories from their profile.\n"
            "7. \"actionPlan\" (array of objects): {\"priority\": \"high\"|\"medium\"|\"low\", "
            "   \"action\": str, \"deadline\": str, \"expectedImpact\": str}.\n"
            "8. \"monthComparison\" (object or null): {\"trend\": \"improving\"|\"stable\"|\"declining\", "
            "   \"details\": str} if enough data, else null.\n\n"
            "RULES:\n"
            "- Use ONLY the data provided — never invent numbers.\n"
            "- All amounts in Pakistani Rupees (₨).\n"
            "- Be specific: reference their actual categories, amounts, and patterns.\n"
            "- Be honest: if spending is high, say so clearly.\n"
            "- Focus on actionable advice, not generic tips.\n"
            "- No markdown, JSON only.\n\n"
            "FINANCIAL PROFILE:\n" + context
        )

        model = getattr(settings, 'GEMINI_MODEL', 'gemini-flash-latest')
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        gen_cfg = {
            "temperature": 0.35,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingBudget": 256},
        }
        attempts = [
            {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": gen_cfg},
            {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
             "generationConfig": {k: v for k, v in gen_cfg.items() if k != 'thinkingConfig'}},
        ]

        import requests as _requests
        for payload in attempts:
            try:
                resp = _requests.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json=payload, timeout=30,
                )
                if resp.status_code != 200:
                    continue
                cands = resp.json().get('candidates', [])
                if not cands:
                    continue
                text = "".join(
                    p.get('text', '') for p in cands[0].get('content', {}).get('parts', [])
                    if not p.get('thought')
                ).strip()
                if text.startswith('```'):
                    text = text.strip('`')
                    text = text[text.find('{'):text.rfind('}') + 1]
                data = _json.loads(text)
                if not isinstance(data, dict) or 'overview' not in data:
                    continue
                return self._sanitize_result(data)
            except Exception:
                continue
        return None

    def _build_comprehensive_context(self, analyzer, user):
        """Gather ALL financial data into a single rich context string."""
        lines = []

        # Core analytics
        base_ctx = analyzer._build_finance_context()
        lines.append("=== CORE FINANCIAL DATA ===")
        lines.append(base_ctx)

        # Smart forecast
        fc = analyzer.get_smart_forecast()
        if fc.get('data_state') != 'none':
            lines.append("\n=== 6-MONTH FORECAST ===")
            nm = fc['next_month']
            lines.append(f"Months analyzed: {fc['months_analyzed']}, confidence: {fc['confidence']}")
            lines.append(f"Next month — income: ₨{nm['predicted_income']:,.0f}, "
                         f"expenses: ₨{nm['expected_expenses']:,.0f} "
                         f"(range ₨{nm['expenses_low']:,.0f}–₨{nm['expenses_high']:,.0f}), "
                         f"savings: ₨{nm['predicted_savings']:,.0f} ({nm['savings_rate']}%)")
            lines.append(f"Budget: {fc['budget']['status']} vs {fc['budget']['basis']} "
                         f"(surplus ₨{fc['budget']['surplus']:,.0f})")
            lines.append(f"6-month projected savings: ₨{fc['six_month_savings_total']:,.0f}")
            if fc['category_predictions']:
                lines.append("Category trends: " + "; ".join(
                    f"{c['category']} ₨{c['current_avg']:,.0f}→₨{c['predicted']:,.0f} "
                    f"({c['change_pct']:+.0f}%, {c['risk']} risk)"
                    for c in fc['category_predictions'][:8]))
            if fc['saving_opportunities']:
                lines.append("Saving opportunities: " + "; ".join(
                    f"{o['category']} cut ₨{o['monthly_saving']:,.0f}/mo ({o['difficulty']})"
                    for o in fc['saving_opportunities']))
            for g in fc['goal_accelerator'][:3]:
                lines.append(f"Goal '{g['name']}': target ₨{g['target']:,.0f}, "
                             f"saved ₨{g['current']:,.0f}, pace ₨{g['current_monthly']:,.0f}/mo, "
                             f"recommended ₨{g['recommended_monthly']:,.0f}/mo")

        # Budget data
        try:
            from budgets.models import Budget
            budgets = Budget.objects.filter(user=user)
            if budgets.exists():
                lines.append("\n=== BUDGETS ===")
                for b in budgets:
                    spent = float(getattr(b, 'spent', 0) or 0)
                    limit = float(b.amount)
                    pct = (spent / limit * 100) if limit > 0 else 0
                    status = 'over' if pct > 100 else 'warning' if pct > 80 else 'ok'
                    lines.append(f"{b.category}: ₨{spent:,.0f} / ₨{limit:,.0f} ({pct:.0f}%) [{status}]")
        except Exception:
            pass

        # Savings goals
        try:
            from savings.models import SavingsGoal
            goals = SavingsGoal.objects.filter(user=user)
            if goals.exists():
                lines.append("\n=== SAVINGS GOALS ===")
                for g in goals:
                    current = float(getattr(g, 'current_amount', 0) or 0)
                    target = float(g.target_amount)
                    pct = (current / target * 100) if target > 0 else 0
                    lines.append(f"{g.name}: ₨{current:,.0f} / ₨{target:,.0f} ({pct:.0f}%)")
        except Exception:
            pass

        # Debts
        try:
            from debts.models import Debt
            debts = Debt.objects.filter(user=user).exclude(status='settled')
            if debts.exists():
                lines.append("\n=== OUTSTANDING DEBTS ===")
                for d in debts:
                    remaining = float(d.remaining)
                    direction = 'lent' if d.direction == 'lent' else 'borrowed'
                    overdue = ''
                    if d.due_date and d.due_date < __import__('datetime').date.today():
                        overdue = ' [OVERDUE]'
                    lines.append(f"{d.person_name} ({direction}): ₨{remaining:,.0f} remaining{overdue}")
        except Exception:
            pass

        return "\n".join(lines)

    def _sanitize_result(self, data):
        """Ensure all fields exist and are properly typed."""
        return {
            'overview': str(data.get('overview', ''))[:1500],
            'categoryAnalysis': [
                {
                    'category': str(c.get('category', '')),
                    'amount': float(c.get('amount', 0)),
                    'percentage': float(c.get('percentage', 0)),
                    'assessment': str(c.get('assessment', 'good')),
                    'advice': str(c.get('advice', ''))[:500],
                }
                for c in (data.get('categoryAnalysis') or [])[:10]
            ],
            'spendingPatterns': [str(x) for x in (data.get('spendingPatterns') or [])[:5]],
            'savingsOpportunities': [
                {
                    'area': str(o.get('area', '')),
                    'potentialSaving': str(o.get('potentialSaving', '')),
                    'difficulty': str(o.get('difficulty', 'medium')),
                    'impact': str(o.get('impact', ''))[:300],
                }
                for o in (data.get('savingsOpportunities') or [])[:5]
            ],
            'riskAssessment': {
                'level': str((data.get('riskAssessment') or {}).get('level', 'medium')),
                'reasons': [str(x) for x in ((data.get('riskAssessment') or {}).get('reasons') or [])[:3]],
                'mitigations': [str(x) for x in ((data.get('riskAssessment') or {}).get('mitigations') or [])[:3]],
            },
            'personalizedTips': [str(x) for x in (data.get('personalizedTips') or [])[:6]],
            'actionPlan': [
                {
                    'priority': str(a.get('priority', 'medium')),
                    'action': str(a.get('action', '')),
                    'deadline': str(a.get('deadline', '')),
                    'expectedImpact': str(a.get('expectedImpact', ''))[:300],
                }
                for a in (data.get('actionPlan') or [])[:6]
            ],
            'monthComparison': data.get('monthComparison'),
        }

    def _deterministic_fallback(self, analyzer, fc):
        """Build a fallback analysis from deterministic data when Gemini is unavailable."""
        nm = fc['next_month']
        analysis = analyzer.get_spending_analysis()
        health = analyzer.get_financial_health_score()
        return {
            'overview': (
                f"Your financial health score is {health['score']}/100 ({health['label']}). "
                f"Monthly income ₨{analysis.get('monthly_income', 0):,.0f} vs expenses "
                f"₨{analysis.get('total_expenses', 0):,.0f}, savings rate {analysis.get('savings_rate', 0):.0f}%. "
                f"Next month's predicted savings: ₨{nm['predicted_savings']:,.0f}."
            ),
            'categoryAnalysis': [
                {'category': c['category'], 'amount': c['amount'], 'percentage': c['percentage'],
                 'assessment': 'warning' if c['percentage'] > 25 else 'good',
                 'advice': f"₨{c['amount']:,.0f} spent ({c['percentage']}% of total)."}
                for c in analysis.get('category_breakdown', [])[:6]
            ],
            'spendingPatterns': analysis.get('insights', [])[:4],
            'savingsOpportunities': [
                {'area': o['category'], 'potentialSaving': f"₨{o['monthly_saving']:,.0f}/mo",
                 'difficulty': o['difficulty'], 'impact': o['action']}
                for o in fc.get('saving_opportunities', [])[:4]
            ],
            'riskAssessment': {
                'level': 'high' if health['score'] < 40 else 'medium' if health['score'] < 70 else 'low',
                'reasons': [f"Health score: {health['score']}/100"],
                'mitigations': ['Track all expenses', 'Set category budgets'],
            },
            'personalizedTips': analysis.get('insights', [])[:4],
            'actionPlan': [
                {'priority': 'high', 'action': a, 'deadline': 'This week', 'expectedImpact': 'Improve savings'}
                for a in (fc.get('next_actions', []) or [])[:4]
            ],
            'monthComparison': None,
        }


class AISettingsView(APIView, ProRequiredMixin):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        """Get user's AI settings"""
        # Check Pro access
        allowed, response_data = self.check_pro_access(request)
        if not allowed:
            return Response(response_data, status=status.HTTP_402_PAYMENT_REQUIRED)

        settings, created = AISettings.objects.get_or_create(user=request.user)
        serializer = AISettingsSerializer(settings)
        return Response(serializer.data)

    def put(self, request):
        """Update user's AI settings"""
        settings, created = AISettings.objects.get_or_create(user=request.user)
        serializer = AISettingsSerializer(settings, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def patch(self, request):
        """Partially update user's AI settings"""
        settings, created = AISettings.objects.get_or_create(user=request.user)
        serializer = AISettingsSerializer(settings, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
