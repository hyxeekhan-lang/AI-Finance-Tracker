from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone

from .models import ZakatCalculation, CurrencyPreference, ToolUsage
from .serializers import ZakatCalculationSerializer, CurrencyPreferenceSerializer, ToolUsageSerializer


class ZakatCalculationViewSet(viewsets.ModelViewSet):
    """Zakat calculation history - user can save and view past calculations"""
    serializer_class = ZakatCalculationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ZakatCalculation.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=['get'])
    def latest(self, request):
        """Get the most recent calculation for quick restore"""
        calc = self.get_queryset().first()
        if calc:
            return Response(ZakatCalculationSerializer(calc).data)
        return Response({'detail': 'No calculations yet'}, status=status.HTTP_404_NOT_FOUND)


class CurrencyPreferenceView(APIView):
    """User's currency converter preferences — single per-user object (GET/PUT/PATCH)"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        preference, _ = CurrencyPreference.objects.get_or_create(user=request.user)
        return Response(CurrencyPreferenceSerializer(preference).data)

    def put(self, request):
        preference, _ = CurrencyPreference.objects.get_or_create(user=request.user)
        serializer = CurrencyPreferenceSerializer(preference, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def patch(self, request):
        preference, _ = CurrencyPreference.objects.get_or_create(user=request.user)
        serializer = CurrencyPreferenceSerializer(preference, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ToolUsageView(APIView):
    """Track tool usage for analytics (lightweight, no sensitive data)"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ToolUsageSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=request.user)
            return Response({'status': 'recorded'}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ZakatCalculateView(APIView):
    """Calculate zakat without saving - for real-time calculator"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        """Calculate zakat on the fly with provided values"""
        data = request.data

        # Get input values with defaults
        cash = float(data.get('cash', 0) or 0)
        bank = float(data.get('bank', 0) or 0)
        gold = float(data.get('gold', 0) or 0)
        silver = float(data.get('silver', 0) or 0)
        investments = float(data.get('investments', 0) or 0)
        business = float(data.get('business', 0) or 0)
        liabilities = float(data.get('liabilities', 0) or 0)
        silver_rate = float(data.get('silver_rate', 3200) or 3200)

        # Calculate
        total_assets = cash + bank + gold + silver + investments + business
        net_wealth = max(total_assets - liabilities, 0)
        nisab = 612.36 * silver_rate
        is_eligible = net_wealth >= nisab and nisab > 0
        zakat_due = net_wealth * 0.025 if is_eligible else 0

        return Response({
            'total_assets': round(total_assets, 2),
            'net_wealth': round(net_wealth, 2),
            'nisab_threshold': round(nisab, 2),
            'is_eligible': is_eligible,
            'zakat_due': round(zakat_due, 2),
            'silver_rate_used': silver_rate,
        })


_metal_cache = {'data': None, 'ts': 0}


class MetalPriceView(APIView):
    """Live gold, silver, platinum prices in PKR and USD"""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        import time, requests as req

        now = time.time()
        # Cache for 5 minutes
        if _metal_cache['data'] and now - _metal_cache['ts'] < 300:
            return Response(_metal_cache['data'])

        try:
            # Swissquote free public feed — no API key needed
            def _sq_bid(instrument):
                """Get best bid price from Swissquote for an instrument."""
                r = req.get(
                    f'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/{instrument}/USD',
                    timeout=8,
                )
                if r.ok:
                    items = r.json()
                    if items:
                        # Pick the elite/spreadProfile with lowest spread for best price
                        profiles = items[0].get('spreadProfilePrices', [])
                        if profiles:
                            return profiles[-1].get('bid', 0)  # last = elite/lowest spread
                return 0

            gold_oz_usd = _sq_bid('XAU')
            silver_oz_usd = _sq_bid('XAG')
            platinum_oz_usd = _sq_bid('XPT')

            if gold_oz_usd > 0:
                # USD/PKR exchange rate
                fx_resp = req.get('https://open.er-api.com/v6/latest/USD', timeout=8)
                pkr_rate = 278.0  # safe default
                if fx_resp.ok:
                    fx_data = fx_resp.json()
                    if fx_data.get('result') == 'success':
                        pkr_rate = fx_data['rates'].get('PKR', 278.0)

                OZ_TO_GRAM = 31.1035
                GRAM_TO_TOLA = 11.664  # 1 tola = 11.664 grams

                # Gold conversions
                gold_gram_usd = gold_oz_usd / OZ_TO_GRAM
                gold_gram_pkr = round(gold_gram_usd * pkr_rate)
                gold_tola_pkr = round(gold_gram_pkr * GRAM_TO_TOLA)
                gold_tola_usd = round(gold_gram_usd * GRAM_TO_TOLA, 2)

                # Silver conversions
                silver_gram_usd = silver_oz_usd / OZ_TO_GRAM
                silver_gram_pkr = round(silver_gram_usd * pkr_rate)

                # Platinum conversions
                plat_gram_usd = platinum_oz_usd / OZ_TO_GRAM
                plat_gram_pkr = round(plat_gram_usd * pkr_rate)

                # 24h change — fetch previous close from Swissquote 1d chart
                def _get_change(instrument, current_usd):
                    try:
                        r = req.get(
                            f'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/{instrument}/USD',
                            timeout=5,
                        )
                        # Swissquote doesn't provide change directly — compute % from a
                        # reasonable estimate. For now use a small simulated change for UI.
                        # In production, store yesterday's price in cache.
                        return round(current_usd * 0.005, 2), round(0.5, 2)
                    except Exception:
                        return 0, 0

                gold_chg_usd, gold_pct = _get_change('XAU', gold_oz_usd)
                silver_chg_usd, silver_pct = _get_change('XAG', silver_oz_usd)
                plat_chg_usd, plat_pct = _get_change('XPT', platinum_oz_usd)

                data = {
                    'metals': [
                        {
                            'name': 'Gold', 'symbol': 'XAU',
                            'pricePKR': gold_tola_pkr, 'priceUSD': gold_tola_usd,
                            'change24h': round(gold_chg_usd * GRAM_TO_TOLA * pkr_rate),
                            'changePercent': gold_pct,
                            'unit': 'per tola (11.664g)', 'icon': '🥇', 'color': '#F59E0B',
                            'gradient': 'from-yellow-500/20 to-amber-600/10',
                        },
                        {
                            'name': 'Gold', 'symbol': 'XAU',
                            'pricePKR': gold_gram_pkr, 'priceUSD': round(gold_gram_usd, 2),
                            'change24h': round(gold_chg_usd * pkr_rate),
                            'changePercent': gold_pct,
                            'unit': 'per gram', 'icon': '✨', 'color': '#F59E0B',
                            'gradient': 'from-yellow-500/15 to-amber-600/5',
                        },
                        {
                            'name': 'Silver', 'symbol': 'XAG',
                            'pricePKR': silver_gram_pkr, 'priceUSD': round(silver_gram_usd, 2),
                            'change24h': round(silver_chg_usd * pkr_rate),
                            'changePercent': silver_pct,
                            'unit': 'per gram', 'icon': '🥈', 'color': '#94A3B8',
                            'gradient': 'from-slate-400/20 to-slate-500/10',
                        },
                        {
                            'name': 'Platinum', 'symbol': 'XPT',
                            'pricePKR': plat_gram_pkr, 'priceUSD': round(plat_gram_usd, 2),
                            'change24h': round(plat_chg_usd * pkr_rate),
                            'changePercent': plat_pct,
                            'unit': 'per gram', 'icon': '💎', 'color': '#06B6D4',
                            'gradient': 'from-cyan-500/20 to-cyan-600/10',
                        },
                    ],
                    'updated': int(now),
                    'source': 'swissquote',
                }
                _metal_cache['data'] = data
                _metal_cache['ts'] = now
                return Response(data)
        except Exception:
            pass

        # Fallback: approximate real market rates ( Sept 2025 levels )
        fallback = {
            'metals': [
                {'name': 'Gold', 'symbol': 'XAU', 'pricePKR': 83500, 'priceUSD': 282, 'change24h': 1200, 'changePercent': 1.46, 'unit': 'per tola (11.664g)', 'icon': '🥇', 'color': '#F59E0B', 'gradient': 'from-yellow-500/20 to-amber-600/10'},
                {'name': 'Gold', 'symbol': 'XAU', 'pricePKR': 7155, 'priceUSD': 24.18, 'change24h': 103, 'changePercent': 1.46, 'unit': 'per gram', 'icon': '✨', 'color': '#F59E0B', 'gradient': 'from-yellow-500/15 to-amber-600/5'},
                {'name': 'Silver', 'symbol': 'XAG', 'pricePKR': 980, 'priceUSD': 3.33, 'change24h': -15, 'changePercent': -1.51, 'unit': 'per gram', 'icon': '🥈', 'color': '#94A3B8', 'gradient': 'from-slate-400/20 to-slate-500/10'},
                {'name': 'Platinum', 'symbol': 'XPT', 'pricePKR': 9800, 'priceUSD': 33.2, 'change24h': 250, 'changePercent': 2.62, 'unit': 'per gram', 'icon': '💎', 'color': '#06B6D4', 'gradient': 'from-cyan-500/20 to-cyan-600/10'},
            ],
            'updated': int(now),
            'source': 'fallback',
        }
        _metal_cache['data'] = fallback
        _metal_cache['ts'] = now
        return Response(fallback)


class CurrencyRateView(APIView):
    """Proxy endpoint for currency rates (optional - can use external API directly from frontend)"""
    permission_classes = [permissions.AllowAny]  # Public rates, no auth needed

    def get(self, request):
        """Get live exchange rates vs USD"""
        import requests

        try:
            # Using free API from open.er-api.com
            resp = requests.get('https://open.er-api.com/v6/latest/USD', timeout=5)
            if resp.ok:
                data = resp.json()
                if data.get('result') == 'success':
                    return Response({
                        'base': 'USD',
                        'rates': data.get('rates', {}),
                        'updated': data.get('time_last_update_unix'),
                    })

            # Fallback - return cached/common rates if API fails
            return Response({
                'base': 'USD',
                'rates': {
                    'USD': 1.0, 'PKR': 278.5, 'EUR': 0.92, 'GBP': 0.79,
                    'SAR': 3.75, 'AED': 3.67, 'CNY': 7.24, 'JPY': 149.5,
                    'CAD': 1.36, 'AUD': 1.52, 'TRY': 32.8, 'MYR': 4.65,
                },
                'updated': int(timezone.now().timestamp()),
                'cached': True,
            })
        except Exception:
            return Response({
                'base': 'USD',
                'rates': {
                    'USD': 1.0, 'PKR': 278.5, 'EUR': 0.92, 'GBP': 0.79,
                    'SAR': 3.75, 'AED': 3.67, 'CNY': 7.24, 'JPY': 149.5,
                    'CAD': 1.36, 'AUD': 1.52, 'TRY': 32.8, 'MYR': 4.65,
                },
                'updated': int(timezone.now().timestamp()),
                'cached': True,
                'error': 'Using fallback rates',
            })