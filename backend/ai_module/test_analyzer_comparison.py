"""
Comparison tests: original analyzer (pandas/numpy/sklearn) vs new pure-Python analyzer.
Run via:  python manage.py test ai_module.test_analyzer_comparison
"""
import json
import math
import tempfile
import os

from django.test import TestCase, TransactionTestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from datetime import date, timedelta

from ai_module.analyzer_original import FinanceAnalyzer as OriginalAnalyzer
from ai_module.analyzer import FinanceAnalyzer as NewAnalyzer

User = get_user_model()

TOLERANCE = 1e-6  # floating-point tolerance for numeric comparisons
AMOUNT_TOLERANCE = 0.01  # for currency amounts (rounded to 2 dp)


def _make_user(email='testcmp@example.com'):
    return User.objects.create_user(
        email=email,
        password='testpass123',
        first_name='Test',
        last_name='Compare',
    )


def _seed_expenses(user, rows):
    """Insert expense records.  rows: list of (amount, category, date_str)"""
    from transactions.models import Expense
    for amt, cat, ds in rows:
        Expense.objects.create(
            user=user, amount=amt, category=cat,
            date=date.fromisoformat(ds),
        )


def _seed_income(user, rows):
    """Insert income records.  rows: list of (amount, source, date_str)"""
    from transactions.models import Income
    for amt, src, ds in rows:
        Income.objects.create(
            user=user, amount=amt, source=src,
            date=date.fromisoformat(ds),
        )


def _diff(a, b, tol=AMOUNT_TOLERANCE):
    """Return True if a and b are close within tolerance."""
    if a is None and b is None:
        return True
    if a is None or b is None:
        return False
    try:
        return abs(float(a) - float(b)) <= tol
    except (TypeError, ValueError):
        return str(a) == str(b)


def _compare_dicts(old, new, path='', skip_keys=None):
    """Recursively compare two dicts/lists, return list of mismatches."""
    skip_keys = skip_keys or set()
    mismatches = []
    if isinstance(old, dict) and isinstance(new, dict):
        all_keys = set(old.keys()) | set(new.keys())
        for k in sorted(all_keys):
            if k in skip_keys:
                continue
            if k not in old:
                mismatches.append(f"{path}.{k}: MISSING in old")
            elif k not in new:
                mismatches.append(f"{path}.{k}: MISSING in new")
            else:
                mismatches.extend(_compare_dicts(old[k], new[k], f"{path}.{k}", skip_keys))
    elif isinstance(old, list) and isinstance(new, list):
        if len(old) != len(new):
            mismatches.append(f"{path}: list length old={len(old)} new={len(new)}")
        for i, (o, n) in enumerate(zip(old, new)):
            mismatches.extend(_compare_dicts(o, n, f"{path}[{i}]", skip_keys))
    elif isinstance(old, float) and isinstance(n if isinstance(new, (int, float)) else new, (int, float)):
        if not _diff(old, new):
            mismatches.append(f"{path}: old={old}, new={new}")
    elif isinstance(old, int) and isinstance(new, (int, float)):
        if not _diff(old, new):
            mismatches.append(f"{path}: old={old}, new={new}")
    elif old != new:
        # String comparison — allow minor wording differences
        s_old, s_new = str(old).strip(), str(new).strip()
        if s_old != s_new:
            mismatches.append(f"{path}: '{s_old[:60]}' != '{s_new[:60]}'")
    return mismatches


class BaseComparisonTestCase(TestCase):
    """Shared setup: create user + seed representative data."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.user = _make_user('base@example.com')
        # 6 months of expenses + 6 months of income
        exp_rows = []
        inc_rows = []
        today = date.today()
        for m_offset in range(6):
            d = today.replace(day=1) - timedelta(days=30 * m_offset)
            ds = d.isoformat()
            y, mo = d.year, d.month
            # Vary amounts slightly each month
            factor = 1.0 + (m_offset * 0.05)
            exp_rows += [
                (round(12000 * factor, 2), 'food', ds),
                (round(8000 * factor, 2), 'transport', ds),
                (round(5000 * factor, 2), 'entertainment', ds),
                (round(3000 * factor, 2), 'utilities', ds),
                (round(2000 * factor, 2), 'shopping', ds),
                (round(1000 * factor, 2), 'health', ds),
            ]
            inc_rows.append((round(50000 * factor, 2), 'salary', ds))
        _seed_expenses(cls.user, exp_rows)
        _seed_income(cls.user, inc_rows)


class TestSpendingAnalysis(BaseComparisonTestCase):
    def test_spending_analysis(self):
        old = OriginalAnalyzer(self.user).get_spending_analysis()
        new = NewAnalyzer(self.user).get_spending_analysis()
        # Compare top-level keys
        for key in ['top_category', 'total_expenses', 'monthly_income', 'savings_rate']:
            self.assertEqual(_diff(old[key], new[key]), True,
                             f"spending_analysis.{key}: old={old[key]} new={new[key]}")
        # Category breakdown length
        self.assertEqual(len(old['category_breakdown']), len(new['category_breakdown']))
        # Compare each category entry
        old_cats = {c['category']: c for c in old['category_breakdown']}
        new_cats = {c['category']: c for c in new['category_breakdown']}
        for cat in old_cats:
            self.assertIn(cat, new_cats)
            for field in ['amount', 'percentage']:
                self.assertEqual(
                    _diff(old_cats[cat][field], new_cats[cat][field]), True,
                    f"category {cat}.{field}: old={old_cats[cat][field]} new={new_cats[cat][field]}"
                )


class TestOverspending(BaseComparisonTestCase):
    def test_overspending(self):
        old = OriginalAnalyzer(self.user).detect_overspending()
        new = NewAnalyzer(self.user).detect_overspending()
        # Alert count should match
        self.assertEqual(len(old['alerts']), len(new['alerts']),
                         f"alerts count mismatch: old={len(old['alerts'])} new={len(new['alerts'])}")
        # Comparison count
        self.assertEqual(len(old['comparison']), len(new['comparison']))
        old_comp = {c['category']: c for c in old['comparison']}
        new_comp = {c['category']: c for c in new['comparison']}
        for cat in old_comp:
            self.assertIn(cat, new_comp)
            for field in ['current', 'previous', 'change_percentage']:
                self.assertEqual(
                    _diff(old_comp[cat][field], new_comp[cat][field]), True,
                    f"overspending {cat}.{field}: old={old_comp[cat][field]} new={new_comp[cat][field]}"
                )


class TestRecommendations(BaseComparisonTestCase):
    def test_recommendations(self):
        old = OriginalAnalyzer(self.user).generate_recommendations()
        new = NewAnalyzer(self.user).generate_recommendations()
        # Both should return lists
        self.assertIsInstance(old, list)
        self.assertIsInstance(new, list)
        # Both should have at least 1 recommendation
        self.assertGreater(len(old), 0)
        self.assertGreater(len(new), 0)
        # Exact content may differ slightly, just verify lengths are similar
        self.assertAlmostEqual(len(old), len(new), delta=2)


class TestPredictions(BaseComparisonTestCase):
    def test_prediction(self):
        old = OriginalAnalyzer(self.user).predict_next_month_expenses()
        new = NewAnalyzer(self.user).predict_next_month_expenses()
        # Main prediction should be close
        self.assertEqual(_diff(old['prediction'], new['prediction'], 1.0), True,
                         f"prediction: old={old['prediction']} new={new['prediction']}")
        self.assertEqual(old['confidence'], new['confidence'])
        # Monthly predictions count
        self.assertEqual(len(old['monthly_predictions']), len(new['monthly_predictions']))

    def test_prediction_by_category(self):
        old = OriginalAnalyzer(self.user).predict_next_month_expenses()
        new = NewAnalyzer(self.user).predict_next_month_expenses()
        old_cats = {c['category']: c for c in old.get('predictions_by_category', [])}
        new_cats = {c['category']: c for c in new.get('predictions_by_category', [])}
        for cat in old_cats:
            self.assertIn(cat, new_cats, f"Category {cat} missing in new predictions")
            self.assertEqual(
                _diff(old_cats[cat]['predicted_amount'], new_cats[cat]['predicted_amount'], 5.0), True,
                f"prediction {cat}: old={old_cats[cat]['predicted_amount']} new={new_cats[cat]['predicted_amount']}"
            )


class TestSavingsPrediction(BaseComparisonTestCase):
    def test_savings(self):
        old = OriginalAnalyzer(self.user).predict_savings()
        new = NewAnalyzer(self.user).predict_savings()
        if old.get('predictions'):
            self.assertEqual(len(old['predictions']), len(new['predictions']))
            for i, (o, n) in enumerate(zip(old['predictions'], new['predictions'])):
                self.assertEqual(
                    _diff(o['predicted_savings'], n['predicted_savings'], 1.0), True,
                    f"savings[{i}]: old={o['predicted_savings']} new={n['predicted_savings']}"
                )


class TestHealthScore(BaseComparisonTestCase):
    def test_health_score(self):
        old = OriginalAnalyzer(self.user).get_financial_health_score()
        new = NewAnalyzer(self.user).get_financial_health_score()
        self.assertEqual(_diff(old['score'], new['score']), True,
                         f"health score: old={old['score']} new={new['score']}")
        self.assertEqual(old['grade'], new['grade'])
        # Breakdown should have same metrics
        old_m = {b['metric'] for b in old['breakdown']}
        new_m = {b['metric'] for b in new['breakdown']}
        self.assertEqual(old_m, new_m, f"breakdown metrics differ: old={old_m} new={new_m}")


class TestSmartForecast(BaseComparisonTestCase):
    def test_smart_forecast_structure(self):
        old = OriginalAnalyzer(self.user).get_smart_forecast()
        new = NewAnalyzer(self.user).get_smart_forecast()
        # Both should have same top-level keys
        for key in ['data_state', 'months_analyzed', 'confidence', 'next_month',
                     'six_month_savings_total', 'forecast', 'category_predictions',
                     'saving_opportunities', 'next_actions', 'explanation']:
            self.assertIn(key, old, f"Key '{key}' missing in old")
            self.assertIn(key, new, f"Key '{key}' missing in new")

    def test_forecast_months(self):
        old = OriginalAnalyzer(self.user).get_smart_forecast()
        new = NewAnalyzer(self.user).get_smart_forecast()
        self.assertEqual(len(old['forecast']), len(new['forecast']))
        for i, (o, n) in enumerate(zip(old['forecast'], new['forecast'])):
            self.assertEqual(
                _diff(o['predicted_expenses'], n['predicted_expenses'], 100.0), True,
                f"forecast[{i}].predicted_expenses: old={o['predicted_expenses']} new={n['predicted_expenses']}"
            )

    def test_budget_status(self):
        old = OriginalAnalyzer(self.user).get_smart_forecast()
        new = NewAnalyzer(self.user).get_smart_forecast()
        self.assertEqual(old['budget']['status'], new['budget']['status'],
                         f"budget status: old={old['budget']['status']} new={new['budget']['status']}")


class TestMoneyLeak(BaseComparisonTestCase):
    def test_money_leak(self):
        old = OriginalAnalyzer(self.user).get_money_leak_detection(range_key='this_month')
        new = NewAnalyzer(self.user).get_money_leak_detection(range_key='this_month')
        self.assertEqual(old['has_data'], new['has_data'])
        self.assertEqual(len(old['leaks']), len(new['leaks']))
        old_leaks = {l['category']: l for l in old['leaks']}
        new_leaks = {l['category']: l for l in new['leaks']}
        for cat in old_leaks:
            self.assertIn(cat, new_leaks)


class TestMonthlyReview(BaseComparisonTestCase):
    def test_monthly_review(self):
        old = OriginalAnalyzer(self.user).get_monthly_review()
        new = NewAnalyzer(self.user).get_monthly_review()
        self.assertEqual(old['has_data'], new['has_data'])
        # Summary income/expenses should match
        for key in ['income', 'expenses', 'savings']:
            for sub in ['current', 'previous']:
                self.assertEqual(
                    _diff(old['summary'][key][sub], new['summary'][key][sub]), True,
                    f"review.summary.{key}.{sub}: old={old['summary'][key][sub]} new={new['summary'][key][sub]}"
                )


class TestHealthDetail(BaseComparisonTestCase):
    def test_health_detail(self):
        old = OriginalAnalyzer(self.user).get_financial_health_detail()
        new = NewAnalyzer(self.user).get_financial_health_detail()
        self.assertEqual(old['has_data'], new['has_data'])
        self.assertEqual(old['overall']['score'], new['overall']['score'])
        self.assertEqual(len(old['cards']), len(new['cards']))
        old_cards = {c['key']: c for c in old['cards']}
        new_cards = {c['key']: c for c in new['cards']}
        for key in old_cards:
            self.assertIn(key, new_cards)
            self.assertEqual(
                _diff(old_cards[key]['score'], new_cards[key]['score']), True,
                f"card {key}.score: old={old_cards[key]['score']} new={new_cards[key]['score']}"
            )


class TestChatResponse(BaseComparisonTestCase):
    def test_rule_based_fallback(self):
        """Chatbot rule-based responses should match (no AI call)."""
        old = OriginalAnalyzer(self.user)._rule_based_response('hello')
        new = NewAnalyzer(self.user)._rule_based_response('hello')
        # Both should return strings with similar structure
        self.assertIsInstance(old, str)
        self.assertIsInstance(new, str)
        self.assertGreater(len(old), 10)
        self.assertGreater(len(new), 10)

    def test_rule_based_saving(self):
        old = OriginalAnalyzer(self.user)._rule_based_response('how to save money')
        new = NewAnalyzer(self.user)._rule_based_response('how to save money')
        self.assertIsInstance(old, str)
        self.assertIsInstance(new, str)
        self.assertIn('save', old.lower())
        self.assertIn('save', new.lower())


class TestEdgeCases(TestCase):
    """Test with empty/minimal data."""

    def test_empty_data(self):
        user = _make_user('empty@example.com')
        old = OriginalAnalyzer(user)
        new = NewAnalyzer(user)

        # Spending analysis
        self.assertEqual(old.get_spending_analysis()['total_expenses'], 0)
        self.assertEqual(new.get_spending_analysis()['total_expenses'], 0)

        # Overspending
        self.assertEqual(old.detect_overspending()['alerts'], [])
        self.assertEqual(new.detect_overspending()['alerts'], [])

        # Predictions
        self.assertEqual(old.predict_next_month_expenses()['prediction'], 0)
        self.assertEqual(new.predict_next_month_expenses()['prediction'], 0)

        # Health score
        self.assertIsInstance(old.get_financial_health_score(), dict)
        self.assertIsInstance(new.get_financial_health_score(), dict)

        # Smart forecast
        old_fc = old.get_smart_forecast()
        new_fc = new.get_smart_forecast()
        self.assertEqual(old_fc['data_state'], 'none')
        self.assertEqual(new_fc['data_state'], 'none')

    def test_one_month_data(self):
        user = _make_user('onemonth@example.com')
        today = date.today()
        ds = today.replace(day=1).isoformat()
        _seed_expenses(user, [(5000, 'food', ds), (3000, 'transport', ds)])
        _seed_income(user, [(40000, 'salary', ds)])

        old = OriginalAnalyzer(user)
        new = NewAnalyzer(user)
        old_pred = old.predict_next_month_expenses()
        new_pred = new.predict_next_month_expenses()
        # With < 3 months, should return low confidence
        self.assertEqual(old_pred['confidence'], 'low')
        self.assertEqual(new_pred['confidence'], 'low')


class TestPolynomialRegression(TestCase):
    """Verify pure Python polynomial fit matches sklearn output."""

    def test_linear_fit(self):
        """Degree 1: y = 2x + 1"""
        xs = [0, 1, 2, 3, 4, 5]
        ys = [1, 3, 5, 7, 9, 11]
        from ai_module.analyzer import _polyfit, _poly_predict
        coeffs = _polyfit(xs, ys, 1)
        # Should get intercept ≈ 1, slope ≈ 2
        self.assertAlmostEqual(coeffs[0], 1.0, places=4)
        self.assertAlmostEqual(coeffs[1], 2.0, places=4)
        # Predictions should be exact
        for x, y_true in zip(xs, ys):
            y_pred = _poly_predict(coeffs, x)
            self.assertAlmostEqual(y_pred, y_true, places=4)

    def test_quadratic_fit(self):
        """Degree 2: y = x²"""
        xs = [0, 1, 2, 3, 4]
        ys = [0, 1, 4, 9, 16]
        from ai_module.analyzer import _polyfit, _poly_predict
        coeffs = _polyfit(xs, ys, 2)
        for x, y_true in zip(xs, ys):
            y_pred = _poly_predict(coeffs, x)
            self.assertAlmostEqual(y_pred, y_true, places=4)

    def test_known_vs_sklearn(self):
        """Compare with sklearn's PolynomialFeatures on real-ish data."""
        try:
            from sklearn.preprocessing import PolynomialFeatures
            from sklearn.linear_model import LinearRegression
            import numpy as np
        except ImportError:
            self.skipTest("sklearn/numpy not installed — cannot cross-validate")

        np.random.seed(42)
        xs = np.arange(1, 13, dtype=float)
        ys = 5000 + 800 * xs + 50 * xs ** 2 + np.random.normal(0, 200, 12)

        # sklearn
        X = xs.reshape(-1, 1)
        poly = PolynomialFeatures(degree=2, include_bias=False)
        X_poly = poly.fit_transform(X)
        model = LinearRegression().fit(X_poly, ys)
        sk_preds = model.predict(poly.transform(np.array([[13], [14], [15]])))

        # pure python
        from ai_module.analyzer import _polyfit, _poly_predict
        coeffs = _polyfit(list(xs), list(ys), 2)
        pp_preds = [_poly_predict(coeffs, x) for x in [13.0, 14.0, 15.0]]

        for i, (sk, pp) in enumerate(zip(sk_preds, pp_preds)):
            self.assertAlmostEqual(sk, pp, delta=0.01,
                                   msg=f"Month {13+i}: sklearn={sk:.2f} python={pp:.2f}")


class TestEdgeCaseValues(TestCase):
    """Edge cases: zero values, negative amounts, missing dates."""

    def test_zero_amounts(self):
        user = _make_user('zero@example.com')
        today = date.today()
        ds = today.replace(day=1).isoformat()
        _seed_expenses(user, [(0, 'food', ds), (0, 'transport', ds)])
        _seed_income(user, [(0, 'salary', ds)])

        old = OriginalAnalyzer(user)
        new = NewAnalyzer(user)

        old_analysis = old.get_spending_analysis()
        new_analysis = new.get_spending_analysis()
        self.assertEqual(old_analysis['total_expenses'], new_analysis['total_expenses'])

    def test_negative_amounts(self):
        """Negative amounts (refunds) should be handled without crashing."""
        user = _make_user('neg@example.com')
        today = date.today()
        ds = today.replace(day=1).isoformat()
        _seed_expenses(user, [(-500, 'food', ds), (3000, 'transport', ds)])
        _seed_income(user, [(50000, 'salary', ds)])

        old = OriginalAnalyzer(user)
        new = NewAnalyzer(user)
        # Should not crash
        old_analysis = old.get_spending_analysis()
        new_analysis = new.get_spending_analysis()
        self.assertIsInstance(old_analysis['total_expenses'], (int, float))
        self.assertIsInstance(new_analysis['total_expenses'], (int, float))


class TestGeminiInsightsMethod(BaseComparisonTestCase):
    """Test get_gemini_financial_insights returns consistent results."""

    def test_both_return_same_type(self):
        """Both should return None (no key) or a dict (key present)."""
        from django.conf import settings
        has_key = bool(getattr(settings, 'GEMINI_API_KEY', ''))
        old = OriginalAnalyzer(self.user).get_gemini_financial_insights()
        new = NewAnalyzer(self.user).get_gemini_financial_insights()
        if has_key:
            # With a key, both should return a dict with expected keys
            self.assertIsInstance(old, (dict, type(None)))
            self.assertIsInstance(new, (dict, type(None)))
            if old and new:
                for key in ['summary', 'keyInsights', 'nextActions']:
                    self.assertIn(key, old)
                    self.assertIn(key, new)
        else:
            self.assertIsNone(old)
            self.assertIsNone(new)
