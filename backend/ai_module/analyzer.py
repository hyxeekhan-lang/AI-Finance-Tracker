"""
AI Finance Analyzer — pure Python implementation.
No pandas, numpy, or scikit-learn required.
All ML/forecasting uses hand-rolled polynomial regression (Normal Equation).
"""

from datetime import datetime, timedelta, date
from django.utils import timezone
from django.db.models import Sum
import warnings
import math
import statistics
from collections import defaultdict

warnings.filterwarnings('ignore')

# ═══════════════════════════════════════════════════════════════════════════════
# PURE PYTHON MATH HELPERS (replacements for numpy / sklearn)
# ═══════════════════════════════════════════════════════════════════════════════


def _dot(a, b):
    """Dot product of two flat sequences."""
    return sum(x * y for x, y in zip(a, b))


def _mat_vec_mul(mat, vec):
    """Multiply a square matrix (list of lists) by a column vector."""
    return [_dot(row, vec) for row in mat]


def _mat_mul(A, B):
    """Multiply two square matrices."""
    n = len(A)
    m = len(B[0])
    p = len(B)
    return [[sum(A[i][k] * B[k][j] for k in range(p)) for j in range(m)] for i in range(n)]


def _mat_transpose(A):
    """Transpose a matrix."""
    return [list(row) for row in zip(*A)]


def _mat_inv_3x3(M):
    """Inverse of a 3×3 matrix using the explicit formula.  Returns list of lists."""
    ((a, b, c),
     (d, e, f),
     (g, h, k)) = M
    det = (a * (e * k - f * h)
           - b * (d * k - f * g)
           + c * (d * h - e * g))
    if abs(det) < 1e-12:
        return None
    inv_det = 1.0 / det
    return [
        [(e * k - f * h) * inv_det, (c * h - b * k) * inv_det, (b * f - c * e) * inv_det],
        [(f * g - d * k) * inv_det, (a * k - c * g) * inv_det, (c * d - a * f) * inv_det],
        [(d * h - e * g) * inv_det, (b * g - a * h) * inv_det, (a * e - b * d) * inv_det],
    ]


def _polyfit(xs, ys, degree):
    """
    Polynomial least-squares fit.
    Returns coefficient list [c0, c1, …, c_degree] where
    y ≈ c0 + c1*x + c2*x² + …
    """
    n = len(xs)
    if n == 0:
        return [0.0] * (degree + 1)
    # Build the design matrix X  (n × (degree+1))
    X = [[x ** d for d in range(degree + 1)] for x in xs]
    Xt = _mat_transpose(X)
    XtX = _mat_mul(Xt, X)
    Xty = _mat_vec_mul(Xt, list(ys))

    if degree == 1:
        # Direct formula for speed / numerical stability
        x_mean = sum(xs) / n
        y_mean = sum(ys) / n
        ss_xy = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
        ss_xx = sum((x - x_mean) ** 2 for x in xs)
        if abs(ss_xx) < 1e-12:
            return [y_mean, 0.0]
        slope = ss_xy / ss_xx
        intercept = y_mean - slope * x_mean
        return [intercept, slope]

    inv = _mat_inv_3x3(XtX)
    if inv is None:
        # Singular — fall back to means
        return [sum(ys) / n] + [0.0] * degree
    coeffs = _mat_vec_mul(inv, Xty)
    return coeffs


def _poly_predict(coeffs, x):
    """Evaluate polynomial at x.  coeffs = [c0, c1, …]"""
    return sum(c * (x ** i) for i, c in enumerate(coeffs))


def _moving_average(values, window=6):
    """Simple moving average of the last *window* values."""
    v = values[-window:]
    return sum(v) / len(v) if v else 0.0


def _stddev(vals):
    """Population standard deviation."""
    n = len(vals)
    if n < 2:
        return 0.0
    mean = sum(vals) / n
    return math.sqrt(sum((v - mean) ** 2 for v in vals) / n)


def _clamp(value, low, high):
    return max(low, min(high, value))


# ═══════════════════════════════════════════════════════════════════════════════
# PURE PYTHON DATA HELPERS (replacements for pandas DataFrame operations)
# ═══════════════════════════════════════════════════════════════════════════════


def _parse_date(val):
    """Parse a date/datetime/string into a date object."""
    if isinstance(val, date) and not isinstance(val, datetime):
        return val
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, str):
        try:
            return date.fromisoformat(val[:10])
        except Exception:
            return None
    return None


def _to_float(val):
    """Safely convert to float."""
    try:
        return float(val)
    except (TypeError, ValueError):
        return 0.0


def _records_from_queryset(qs, fields):
    """Convert a Django .values() queryset to a list of dicts with parsed dates/floats."""
    records = []
    for row in qs:
        rec = {}
        for f in fields:
            rec[f] = row.get(f)
        # Parse 'date' field if present
        if 'date' in rec:
            rec['date'] = _parse_date(rec['date'])
            if rec['date']:
                rec['month'] = rec['date'].month
                rec['year'] = rec['date'].year
        # Parse 'amount' field if present
        if 'amount' in rec:
            rec['amount'] = _to_float(rec['amount'])
        # Parse 'created_at' if present
        if 'created_at' in rec:
            dt = rec['created_at']
            if isinstance(dt, datetime):
                rec['_created_date'] = dt.date()
        records.append(rec)
    return records


def _filter_month(records, month, year):
    """Filter records where month == month and year == year."""
    return [r for r in records if r.get('month') == month and r.get('year') == year]


def _groupby(records, key):
    """Group records by a key. Returns dict key → list of records."""
    groups = defaultdict(list)
    for r in records:
        groups[r.get(key)].append(r)
    return dict(groups)


def _groupby_amount_sum(records, group_key):
    """Group by group_key and sum 'amount'. Returns dict key → float."""
    groups = defaultdict(float)
    for r in records:
        groups[r.get(group_key)] += r.get('amount', 0.0)
    return dict(groups)


def _sum_amount(records):
    """Sum the 'amount' field."""
    return sum(r.get('amount', 0.0) for r in records)


def _mean_amount(records):
    """Mean of 'amount' field."""
    amounts = [r.get('amount', 0.0) for r in records]
    return sum(amounts) / len(amounts) if amounts else 0.0


def _year_month_key(record):
    """Return (year, month) tuple for grouping."""
    return (record.get('year'), record.get('month'))


# Period helpers (replaces pd.Period with freq='M')
def _period_key(dt):
    """Return an integer representing a month-period: year*12 + month."""
    if isinstance(dt, date):
        return dt.year * 12 + dt.month
    if isinstance(dt, datetime):
        return dt.year * 12 + dt.month
    return 0


def _period_from_ym(year, month):
    return year * 12 + month


def _period_to_str(period_int):
    """Convert period int back to 'YYYY-MM' string."""
    y = period_int // 12
    m = period_int - y * 12
    return f'{y}-{m:02d}'


# ═══════════════════════════════════════════════════════════════════════════════
# FinanceAnalyzer class
# ═══════════════════════════════════════════════════════════════════════════════


class FinanceAnalyzer:
    """AI-powered finance analysis engine — pure Python, no heavy dependencies."""

    def __init__(self, user):
        self.user = user
        self._prediction_cache = None
        self._load_data()

    def _load_data(self):
        from transactions.models import Income, Expense

        expenses_qs = Expense.objects.filter(user=self.user).values(
            'amount', 'category', 'date', 'created_at'
        )
        self.expenses = _records_from_queryset(
            expenses_qs, ['amount', 'category', 'date', 'created_at']
        )

        income_qs = Income.objects.filter(user=self.user).values(
            'amount', 'source', 'date'
        )
        self.income = _records_from_queryset(
            income_qs, ['amount', 'source', 'date']
        )

    # Convenience helpers that mimic old DataFrame checks ─────────────────────
    @property
    def _expenses_empty(self):
        return len(self.expenses) == 0

    @property
    def _income_empty(self):
        return len(self.income) == 0

    # ──────────────────────────────────────────────────────────────────────────
    def get_spending_analysis(self):
        """Analyze current month spending patterns"""
        if self._expenses_empty:
            return {
                'insights': ['Start adding your expenses to get AI insights!'],
                'category_breakdown': [],
                'top_category': None,
                'total_expenses': 0,
                'monthly_income': 0,
                'savings_rate': 0,
            }

        now = timezone.now()
        current = _filter_month(self.expenses, now.month, now.year)

        if not current:
            return {
                'insights': ['No expenses recorded this month yet.'],
                'category_breakdown': [],
                'top_category': None,
                'total_expenses': 0,
                'monthly_income': 0,
                'savings_rate': 0,
            }

        total_expenses = _sum_amount(current)
        cat_totals = _groupby_amount_sum(current, 'category')
        # Sort descending by amount
        cat_sorted = sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)

        monthly_income = 0.0
        if not self._income_empty:
            inc_cur = _filter_month(self.income, now.month, now.year)
            monthly_income = _sum_amount(inc_cur)

        savings_rate = 0.0
        if monthly_income > 0:
            savings_rate = round(((monthly_income - total_expenses) / monthly_income) * 100, 1)

        insights = []
        category_breakdown = []

        for cat, amount in cat_sorted:
            pct = (amount / total_expenses * 100) if total_expenses > 0 else 0
            pct_income = (amount / monthly_income * 100) if monthly_income > 0 else 0
            category_breakdown.append({
                'category': cat,
                'amount': round(amount, 2),
                'percentage': round(pct, 1),
                'percentage_of_income': round(pct_income, 1),
            })
            if pct > 30:
                insights.append(
                    f"⚠️ {cat.capitalize()} is your biggest expense at {pct:.0f}% of total spending (₨{amount:,.0f})."
                )
            if pct_income > 25:
                insights.append(
                    f"📌 {cat.capitalize()} is consuming {pct_income:.0f}% of your monthly income — consider cutting back."
                )

        if monthly_income > 0:
            if savings_rate < 0:
                insights.append(f"🚨 You are spending ₨{abs(monthly_income - total_expenses):,.0f} MORE than your income this month!")
            elif savings_rate < 10:
                insights.append(f"⚠️ Your savings rate is only {savings_rate:.0f}%. Financial experts recommend saving at least 20%.")
            elif savings_rate >= 30:
                insights.append(f"🌟 Outstanding! You're saving {savings_rate:.0f}% of your income. Keep it up!")
            elif savings_rate >= 20:
                insights.append(f"✅ Good job! You're saving {savings_rate:.0f}% of your income this month.")

        top_category = cat_sorted[0][0] if cat_sorted else None

        return {
            'insights': insights or ['Your spending looks balanced this month!'],
            'category_breakdown': category_breakdown,
            'top_category': top_category,
            'total_expenses': round(total_expenses, 2),
            'monthly_income': round(monthly_income, 2),
            'savings_rate': savings_rate,
        }

    # ──────────────────────────────────────────────────────────────────────────
    def detect_overspending(self):
        """Compare current month to previous month"""
        if self._expenses_empty:
            return {'alerts': [], 'comparison': []}

        now = timezone.now()
        prev_month = now.month - 1 if now.month > 1 else 12
        prev_year = now.year if now.month > 1 else now.year - 1

        cur = _groupby_amount_sum(
            _filter_month(self.expenses, now.month, now.year), 'category'
        )
        prev = _groupby_amount_sum(
            _filter_month(self.expenses, prev_month, prev_year), 'category'
        )

        alerts = []
        comparison = []

        for cat in set(list(cur.keys()) + list(prev.keys())):
            curr_amt = cur.get(cat, 0.0)
            prev_amt = prev.get(cat, 0.0)
            change_pct = ((curr_amt - prev_amt) / prev_amt * 100) if prev_amt > 0 else (100 if curr_amt > 0 else 0)

            comparison.append({
                'category': cat,
                'current': round(curr_amt, 2),
                'previous': round(prev_amt, 2),
                'change_percentage': round(change_pct, 1),
            })

            if change_pct > 20 and curr_amt > 0:
                alerts.append(
                    f"⚠️ {cat.capitalize()} expenses increased by {change_pct:.0f}% vs last month (₨{prev_amt:,.0f} → ₨{curr_amt:,.0f})."
                )

        return {
            'alerts': alerts or ['✅ Spending is stable compared to last month.'],
            'comparison': sorted(comparison, key=lambda x: abs(x['change_percentage']), reverse=True),
        }

    # ──────────────────────────────────────────────────────────────────────────
    def generate_recommendations(self):
        """Generate personalized money-saving recommendations"""
        if self._expenses_empty:
            return ['Add your transactions to receive personalized recommendations.']

        now = timezone.now()
        current_month_expenses = _filter_month(self.expenses, now.month, now.year)

        if not current_month_expenses:
            return ['Start tracking expenses to get personalized advice!']

        cat_totals = _groupby_amount_sum(current_month_expenses, 'category')
        total = sum(cat_totals.values())

        if not self._income_empty:
            inc_cur = _filter_month(self.income, now.month, now.year)
            monthly_income = _sum_amount(inc_cur)
        else:
            monthly_income = total * 1.5

        recommendations = []

        if 'food' in cat_totals and monthly_income > 0:
            food_pct = cat_totals['food'] / monthly_income * 100
            if food_pct > 20:
                save = cat_totals['food'] * 0.15
                recommendations.append(
                    f"🍳 Cook at home more often — you could save ₨{save:,.0f}/month by reducing restaurant visits by 15%."
                )

        if 'entertainment' in cat_totals:
            ent = cat_totals['entertainment']
            if ent > 5000:
                recommendations.append(
                    f"🎬 Consider streaming services instead of cinema outings — could save ₨{ent * 0.3:,.0f}/month."
                )

        if 'shopping' in cat_totals and monthly_income > 0:
            shop_pct = cat_totals['shopping'] / monthly_income * 100
            if shop_pct > 15:
                recommendations.append(
                    f"🛍️ Apply the 24-hour rule before non-essential purchases — your shopping is {shop_pct:.0f}% of income."
                )

        if 'transport' in cat_totals:
            tr = cat_totals['transport']
            if tr > 8000:
                recommendations.append(
                    f"🚌 Carpooling or public transport could cut your ₨{tr:,.0f} transport cost by up to 40%."
                )

        if monthly_income > 0:
            savings_rate = (monthly_income - total) / monthly_income * 100
            if savings_rate < 20:
                shortfall = max(monthly_income * 0.20 - max(monthly_income - total, 0), 0)
                recommendations.append(
                    f"💰 To reach the 20% savings goal, reduce your expenses by ₨{shortfall:,.0f} more this month."
                )
            if savings_rate >= 20:
                invest_amt = max(monthly_income - total, 0) * 0.5
                recommendations.append(
                    f"📈 Great savings! Consider investing ₨{invest_amt:,.0f} monthly in a savings account or mutual funds."
                )

        return recommendations or ['🏆 Excellent financial management! Keep maintaining your current habits.']

    # ──────────────────────────────────────────────────────────────────────────
    def predict_next_month_expenses(self):
        """Use Polynomial Regression to predict next 3 months expenses"""
        if self._prediction_cache is not None:
            return self._prediction_cache

        if self._expenses_empty or len(self.expenses) < 3:
            return {
                'prediction': 0,
                'confidence': 'low',
                'predictions_by_category': [],
                'monthly_predictions': [],
                'message': 'Need at least 3 expense entries for predictions.',
            }

        # Group by (year, month) and sum amounts
        ym_groups = defaultdict(float)
        for r in self.expenses:
            ym_groups[(r['year'], r['month'])] += r['amount']
        monthly_totals = sorted(ym_groups.items())  # [( (y,m), amount ), …]

        if len(monthly_totals) < 2:
            avg = sum(amt for _, amt in monthly_totals) / len(monthly_totals)
            now = timezone.now()
            return {
                'prediction': round(avg, 2),
                'confidence': 'low',
                'predictions_by_category': [],
                'monthly_predictions': [
                    {
                        'month': (now + timedelta(days=30 * i)).strftime('%b %Y'),
                        'predicted': round(avg, 2),
                    }
                    for i in range(1, 4)
                ],
                'message': 'Limited data — prediction based on average.',
            }

        xs = list(range(len(monthly_totals)))
        ys = [amt for _, amt in monthly_totals]

        degree = 2 if len(monthly_totals) >= 4 else 1
        coeffs = _polyfit(xs, ys, degree)

        now = timezone.now()
        n = len(monthly_totals)

        # Next 3 months predictions
        monthly_predictions = []
        for i in range(1, 4):
            pred = _poly_predict(coeffs, n + i - 1)
            target = now + timedelta(days=30 * i)
            monthly_predictions.append({
                'month': target.strftime('%b %Y'),
                'predicted': round(max(pred, 0), 2),
            })

        prediction = monthly_predictions[0]['predicted']

        # Category predictions
        categories = list(set(r['category'] for r in self.expenses))
        cat_predictions = []
        for cat in categories:
            cat_recs = [r for r in self.expenses if r['category'] == cat]
            cat_ym = defaultdict(float)
            for r in cat_recs:
                cat_ym[(r['year'], r['month'])] += r['amount']
            cat_monthly = sorted(cat_ym.items())

            if len(cat_monthly) >= 2:
                cat_xs = list(range(len(cat_monthly)))
                cat_ys = [amt for _, amt in cat_monthly]
                cat_coeffs = _polyfit(cat_xs, cat_ys, 1)  # linear
                cat_pred = _poly_predict(cat_coeffs, len(cat_monthly))
            else:
                cat_pred = _sum_amount(cat_recs) / len(cat_recs) if cat_recs else 0.0
            cat_predictions.append({
                'category': cat,
                'predicted_amount': round(max(cat_pred, 0), 2),
            })

        cat_predictions.sort(key=lambda x: x['predicted_amount'], reverse=True)

        confidence = 'high' if n >= 4 else 'medium' if n >= 2 else 'low'

        self._prediction_cache = {
            'prediction': prediction,
            'confidence': confidence,
            'predictions_by_category': cat_predictions,
            'monthly_predictions': monthly_predictions,
            'months_analyzed': n,
            'message': f'Prediction based on {n} months of data using Polynomial Regression.',
        }
        return self._prediction_cache

    # ──────────────────────────────────────────────────────────────────────────
    def predict_savings(self):
        """Predict future savings based on income and expense trends"""
        if self._income_empty:
            return {'predictions': [], 'message': 'Add income records for savings predictions.'}

        now = timezone.now()
        inc_cur = _filter_month(self.income, now.month, now.year)
        monthly_income = _sum_amount(inc_cur)

        exp_data = self.predict_next_month_expenses()
        next_month_expenses = exp_data['prediction']
        predicted_savings = monthly_income - next_month_expenses

        predictions = []
        monthly_preds = exp_data.get('monthly_predictions', [])
        cumulative = 0.0
        for i in range(1, 7):
            target_date = now + timedelta(days=30 * i)
            if i <= len(monthly_preds):
                exp = monthly_preds[i - 1]['predicted']
            else:
                exp = next_month_expenses
            sav = max(monthly_income - exp, 0)
            cumulative += sav
            predictions.append({
                'month': target_date.strftime('%B %Y'),
                'predicted_savings': round(sav, 2),
                'cumulative_savings': round(cumulative, 2),
                'predicted_expenses': round(exp, 2),
            })

        return {
            'predictions': predictions,
            'monthly_income': round(monthly_income, 2),
            'predicted_expenses': round(next_month_expenses, 2),
            'predicted_savings': round(max(predicted_savings, 0), 2),
            'message': 'Based on current income and ML expense trend.',
        }

    # ──────────────────────────────────────────────────────────────────────────
    def get_financial_health_score(self):
        """Calculate a 0-100 financial health score with breakdown"""
        now = timezone.now()
        score = 0
        breakdown = []

        # 1. Income tracking — 20 pts
        if not self._income_empty:
            cur_income = _sum_amount(_filter_month(self.income, now.month, now.year))
            pts = 20 if cur_income > 0 else 8
            score += pts
            breakdown.append({
                'metric': 'Income Recorded',
                'score': pts, 'max': 20,
                'status': 'good' if pts == 20 else 'warning',
                'value': f'₨{cur_income:,.0f}',
            })
        else:
            breakdown.append({'metric': 'Income Recorded', 'score': 0, 'max': 20, 'status': 'bad', 'value': 'None'})

        # 2. Savings rate — 30 pts
        if not self._income_empty and not self._expenses_empty:
            mi = _sum_amount(_filter_month(self.income, now.month, now.year))
            me = _sum_amount(_filter_month(self.expenses, now.month, now.year))
            sr = max((mi - me) / mi * 100, 0) if mi > 0 else 0
            if sr >= 30:
                pts, st = 30, 'excellent'
            elif sr >= 20:
                pts, st = 24, 'good'
            elif sr >= 10:
                pts, st = 15, 'warning'
            else:
                pts, st = 5, 'bad'
            score += pts
            breakdown.append({'metric': 'Savings Rate', 'score': pts, 'max': 30, 'status': st, 'value': f'{sr:.0f}%'})
        else:
            breakdown.append({'metric': 'Savings Rate', 'score': 0, 'max': 30, 'status': 'bad', 'value': 'N/A'})

        # 3. Expense history — 20 pts
        if not self._expenses_empty:
            months = len(set(_year_month_key(r) for r in self.expenses))
            pts = min(months * 5, 20)
            score += pts
            breakdown.append({
                'metric': 'Expense History',
                'score': pts, 'max': 20,
                'status': 'good' if months >= 4 else 'warning',
                'value': f'{months} month{"s" if months != 1 else ""}',
            })
        else:
            breakdown.append({'metric': 'Expense History', 'score': 0, 'max': 20, 'status': 'bad', 'value': '0 months'})

        # 4. Spending control — 15 pts
        if not self._income_empty and not self._expenses_empty:
            mi = _sum_amount(_filter_month(self.income, now.month, now.year))
            me_cur = _filter_month(self.expenses, now.month, now.year)
            if mi > 0 and me_cur:
                cat_totals = _groupby_amount_sum(me_cur, 'category')
                max_pct = max(cat_totals.values()) / mi * 100
                if max_pct <= 20:
                    pts, st = 15, 'good'
                elif max_pct <= 35:
                    pts, st = 10, 'warning'
                else:
                    pts, st = 3, 'bad'
                score += pts
                breakdown.append({'metric': 'Spending Control', 'score': pts, 'max': 15, 'status': st, 'value': f'Top cat: {max_pct:.0f}% of income'})
            else:
                breakdown.append({'metric': 'Spending Control', 'score': 5, 'max': 15, 'status': 'warning', 'value': 'N/A'})
                score += 5
        else:
            breakdown.append({'metric': 'Spending Control', 'score': 0, 'max': 15, 'status': 'bad', 'value': 'N/A'})

        # 5. Prediction accuracy — 15 pts
        conf = self.predict_next_month_expenses().get('confidence', 'low')
        pts = {'high': 15, 'medium': 10, 'low': 5}.get(conf, 5)
        score += pts
        breakdown.append({'metric': 'Data Richness', 'score': pts, 'max': 15, 'status': 'good' if conf == 'high' else 'warning' if conf == 'medium' else 'bad', 'value': f'{conf.capitalize()} confidence'})

        # Grade
        if score >= 80:
            grade, label, color = 'A', 'Excellent', 'success'
        elif score >= 65:
            grade, label, color = 'B', 'Good', 'primary'
        elif score >= 50:
            grade, label, color = 'C', 'Fair', 'warning'
        else:
            grade, label, color = 'D', 'Needs Work', 'danger'

        return {
            'score': score,
            'grade': grade,
            'label': label,
            'color': color,
            'breakdown': breakdown,
        }

    # ──────────────────────────────────────────────────────────────────────────
    #  SMART FORECAST ENGINE — 6-month prediction, opportunities, goals
    # ──────────────────────────────────────────────────────────────────────────

    ESSENTIAL_CATEGORIES = {'bills', 'utilities', 'health', 'education', 'rent'}
    CUT_RULES = {
        'shopping':      (0.20, 'Easy',   'Apply the 24-hour rule before non-essential purchases and set a monthly shopping cap.'),
        'entertainment': (0.25, 'Easy',   'Switch paid outings to cheaper alternatives (streaming, free events).'),
        'other':         (0.15, 'Medium', 'Review uncategorized spending — recurring small charges add up.'),
        'food':          (0.15, 'Medium', 'Reduce restaurant/delivery orders and set a monthly food limit.'),
        'transport':     (0.15, 'Medium', 'Use carpooling or public transport 2-3 days a week.'),
        'bills':         (0.05, 'Hard',   'Audit subscriptions and utility usage for waste.'),
        'health':        (0.00, 'Hard',   ''),
        'education':     (0.00, 'Hard',   ''),
    }

    _CUT_HINT = {
        'shopping':      'Apply a 24-hour pause before non-essential purchases.',
        'entertainment': 'Consider cheaper alternatives (streaming, free events).',
        'other':         'Review uncategorized spending — small charges add up.',
        'food':          'Review dining out and delivery frequency.',
        'transport':     'Consider carpooling or public transport a few days a week.',
        'bills':         'Audit subscriptions and utility usage.',
        'health':        '',
        'education':     '',
    }

    def _monthly_frames(self, exclude_current_partial=True):
        """Aligned monthly expense/income series (oldest → newest).
        Returns (periods, exp_series, inc_series) as plain lists of floats."""
        now = timezone.now()
        cur_period = _period_from_ym(now.year, now.month)

        exp_by_m = {}
        if not self._expenses_empty:
            groups = defaultdict(float)
            for r in self.expenses:
                p = _period_from_ym(r['year'], r['month'])
                groups[p] += r['amount']
            exp_by_m = dict(groups)

        inc_by_m = {}
        if not self._income_empty:
            groups = defaultdict(float)
            for r in self.income:
                if r.get('date'):
                    p = _period_from_ym(r['date'].year, r['date'].month)
                    groups[p] += r['amount']
            inc_by_m = dict(groups)

        periods = sorted(set(list(exp_by_m.keys()) + list(inc_by_m.keys())))
        if exclude_current_partial and len([p for p in periods if p != cur_period]) >= 2:
            periods = [p for p in periods if p != cur_period]

        exps = [exp_by_m.get(p, 0.0) for p in periods]
        incs = [inc_by_m.get(p, 0.0) for p in periods]
        return periods, exps, incs

    @staticmethod
    def _wma(values, window=6):
        """Weighted moving average, recent months weigh more."""
        v = values[-window:]
        if not v:
            return 0.0
        total = sum(val * (i + 1) for i, val in enumerate(v))
        weights = sum(range(1, len(v) + 1))
        return total / weights

    @staticmethod
    def _trend_forecast(values, steps, window=12):
        """Damped linear-trend forecast for `steps` future months."""
        v = values[-window:]
        if len(v) < 2:
            base = v[0] if len(v) else 0.0
            return [base] * steps
        xs = list(range(len(v)))
        coeffs = _polyfit(xs, v, 1)  # [intercept, slope]
        intercept, slope = coeffs[0], coeffs[1]
        last_fit = intercept + slope * (len(v) - 1)
        damped = slope * 0.7
        return [last_fit + damped * s for s in range(1, steps + 1)]

    def get_smart_forecast(self):
        """Deterministic 6-month financial forecast + guidance, from real data only."""
        from budgets.models import Budget
        from savings.models import SavingsGoal

        now = timezone.now()
        periods, exps, incs = self._monthly_frames()
        months_analyzed = len([e for e in exps if e > 0]) or len(periods)

        # ── no-data / limited states ──
        if self._expenses_empty or months_analyzed == 0:
            return {
                'data_state': 'none',
                'months_analyzed': 0,
                'message': 'Add transactions to unlock personalized AI predictions.',
            }

        limited = months_analyzed < 3

        # ── expense forecast: blend WMA + damped trend, bounded ──
        wma_exp = self._wma(exps)
        trend6 = self._trend_forecast(exps, 6)
        exp_hist = [e for e in exps if e > 0]
        exp_std = _stddev(exp_hist) if len(exp_hist) >= 2 else wma_exp * 0.25
        exp_mean = sum(exp_hist) / len(exp_hist) if exp_hist else 0.0
        cv = (exp_std / exp_mean) if len(exp_hist) >= 2 and exp_mean > 0 else 1.0

        # ── income forecast ──
        inc_hist = [i for i in incs if i > 0]
        wma_inc = self._wma(inc_hist) if len(inc_hist) else 0.0
        inc_stable = False
        if len(inc_hist) >= 2:
            inc_mean = sum(inc_hist) / len(inc_hist)
            inc_stable = (_stddev(inc_hist) / inc_mean) < 0.2 if inc_mean > 0 else False

        # ── confidence ──
        if months_analyzed >= 6 and cv < 0.30:
            confidence = 'high'
        elif months_analyzed >= 3 and cv < 0.60:
            confidence = 'medium'
        else:
            confidence = 'low'
        confidence_factors = {
            'months_of_history': months_analyzed,
            'spending_consistency': 'consistent' if cv < 0.3 else 'variable' if cv < 0.6 else 'highly variable',
            'income_pattern': 'stable recurring' if inc_stable else 'irregular',
        }

        # ── build 6-month forecast ──
        forecast = []
        cumulative_savings = 0.0
        running_balance = 0.0
        for i in range(1, 7):
            target = now + timedelta(days=30 * i)
            expected = max(0.6 * wma_exp + 0.4 * trend6[i - 1], 0.0)
            # keep within sane bounds of history
            expected = _clamp(expected, wma_exp * 0.5, wma_exp * 1.6) if wma_exp > 0 else expected
            low = max(expected - exp_std, 0.0)
            high = expected + exp_std
            inc = wma_inc
            sav = inc - expected
            cumulative_savings += max(sav, 0.0)
            running_balance += sav
            forecast.append({
                'month': target.strftime('%b %Y'),
                'predicted_income': round(inc, 2),
                'predicted_expenses': round(expected, 2),
                'expenses_low': round(low, 2),
                'expenses_high': round(high, 2),
                'predicted_savings': round(max(sav, 0.0), 2),
                'predicted_balance': round(running_balance, 2),
                'savings_rate': round((sav / inc * 100), 1) if inc > 0 else 0.0,
            })

        next_m = forecast[0]
        avg_exp = sum(exp_hist) / len(exp_hist) if exp_hist else wma_exp
        vs_avg_pct = ((next_m['predicted_expenses'] - avg_exp) / avg_exp * 100) if avg_exp > 0 else 0.0

        # ── budget status: compare against real budgets, else income ──
        budgets = Budget.objects.filter(user=self.user, month=now.month, year=now.year)
        total_budget = float(sum(float(b.amount) for b in budgets))
        pred_exp = next_m['predicted_expenses']
        if total_budget > 0:
            ratio, basis = pred_exp / total_budget, f'monthly budget of ₨{total_budget:,.0f}'
            surplus = total_budget - pred_exp
        elif wma_inc > 0:
            ratio, basis = pred_exp / wma_inc, 'predicted income'
            surplus = wma_inc - pred_exp
        else:
            ratio, basis, surplus = 0.0, 'no budget or income set', 0.0
        if ratio > 1.0:
            budget_status = 'OVER BUDGET'
        elif ratio > 0.95:
            budget_status = 'AT RISK'
        elif ratio > 0.80:
            budget_status = 'WATCH'
        else:
            budget_status = 'SAFE'

        # ── category predictions ──
        cat_predictions = []
        recurring_cats = []
        if not self._expenses_empty:
            n_months = max(len(periods), 1)
            categories = list(set(r['category'] for r in self.expenses))
            for cat in categories:
                cat_recs = [r for r in self.expenses if r['category'] == cat]
                cat_ym = defaultdict(float)
                for r in cat_recs:
                    cat_ym[_period_from_ym(r['year'], r['month'])] += r['amount']
                cvals = [cat_ym.get(p, 0.0) for p in periods]
                if not cvals:
                    cvals = [cat_ym.get(list(cat_ym.keys())[-1], 0.0)] if cat_ym else [0.0]
                present = len([x for x in cvals if x > 0])
                if present >= max(2, int(0.8 * n_months)) and n_months >= 2:
                    recurring_cats.append(cat)
                last_3 = cvals[-3:] if len(cvals) >= 3 else cvals
                cur_avg = (sum(x for x in last_3 if x > 0) / len([x for x in last_3 if x > 0])) if any(x > 0 for x in last_3) else 0.0
                prev_month = cvals[-1] if cvals else 0.0
                pred = max(0.6 * self._wma(cvals) + 0.4 * self._trend_forecast(cvals, 1)[0], 0.0)
                change = ((pred - cur_avg) / cur_avg * 100) if cur_avg > 0 else 0.0
                share = (pred / wma_inc * 100) if wma_inc > 0 else 0.0
                risk = 'high' if (change > 20 and share > 15) else 'medium' if change > 10 else 'low'
                cat_predictions.append({
                    'category': cat,
                    'current_avg': round(cur_avg, 2),
                    'previous_month': round(prev_month, 2),
                    'predicted': round(pred, 2),
                    'change_pct': round(change, 1),
                    'risk': risk,
                })
            cat_predictions.sort(key=lambda c: c['predicted'], reverse=True)

        # ── saving opportunities (top 3-5, realistic) ──
        opportunities = []
        for c in cat_predictions:
            rule = self.CUT_RULES.get(c['category'], (0.10, 'Medium', 'Review this category for non-essential spending.'))
            cut_pct, difficulty, hint = rule
            if cut_pct <= 0 or c['current_avg'] <= 0:
                continue
            monthly_saving = c['current_avg'] * cut_pct
            if monthly_saving < 500:
                continue
            share_inc = (c['current_avg'] / wma_inc * 100) if wma_inc > 0 else 0
            opportunities.append({
                'category': c['category'],
                'current': round(c['current_avg'], 2),
                'recommended': round(c['current_avg'] * (1 - cut_pct), 2),
                'monthly_saving': round(monthly_saving, 2),
                'six_month_saving': round(monthly_saving * 6, 2),
                'reason': f"{c['category'].capitalize()} averages ₨{c['current_avg']:,.0f}/month"
                          + (f" ({share_inc:.0f}% of income)" if share_inc > 0 else "")
                          + (f" and is trending up {c['change_pct']:.0f}%." if c['change_pct'] > 10 else "."),
                'action': hint,
                'difficulty': difficulty,
            })
        opportunities.sort(key=lambda o: o['monthly_saving'], reverse=True)
        opportunities = opportunities[:5]
        total_opportunity = sum(o['monthly_saving'] for o in opportunities)

        # ── goal accelerator ──
        goals_out = []
        disposable = max(wma_inc - pred_exp, 0.0)
        extra = min(total_opportunity, disposable) if disposable > 0 else 0.0
        for g in SavingsGoal.objects.filter(user=self.user, is_completed=False)[:4]:
            target_amt = float(g.target_amount)
            cur_amt = float(g.current_amount)
            remaining = max(target_amt - cur_amt, 0.0)
            months_active = max((now.date() - g.created_at.date()).days / 30.0, 1.0)
            pace = cur_amt / months_active
            headroom = max(disposable - pace, 0.0)
            rec_monthly = pace + min(extra, headroom)
            months_current = (remaining / pace) if pace > 0 else None
            months_optimized = (remaining / rec_monthly) if rec_monthly > 0 else None
            goals_out.append({
                'name': g.name,
                'icon': g.icon,
                'target': round(target_amt, 2),
                'current': round(cur_amt, 2),
                'remaining': round(remaining, 2),
                'current_monthly': round(pace, 2),
                'recommended_monthly': round(rec_monthly, 2),
                'months_current': round(months_current, 1) if months_current else None,
                'months_optimized': round(months_optimized, 1) if months_optimized else None,
                'funding_sources': [
                    {'category': o['category'], 'amount': round(o['monthly_saving'], 2)}
                    for o in opportunities[:3]
                ] if extra > 0 else [],
            })

        # ── next 3 actions ──
        actions = []
        if opportunities:
            o = opportunities[0]
            actions.append(f"Reduce {o['category'].capitalize()} from ₨{o['current']:,.0f} to ₨{o['recommended']:,.0f}/month (saves ₨{o['monthly_saving']:,.0f}).")
        if len(opportunities) > 1:
            o = opportunities[1]
            actions.append(f"Keep {o['category'].capitalize()} spending below ₨{o['recommended']:,.0f}/month.")
        if goals_out and goals_out[0]['recommended_monthly'] > goals_out[0]['current_monthly'] * 1.01 and goals_out[0]['months_optimized']:
            g = goals_out[0]
            actions.append(f"Increase '{g['name']}' contribution to ₨{g['recommended_monthly']:,.0f}/month to finish ~{g['months_optimized']:.0f} months from now.")
        if len(actions) < 3 and next_m['predicted_savings'] > 0:
            actions.append(f"Auto-transfer ₨{next_m['predicted_savings']:,.0f} to savings on income day (pay yourself first).")
        if len(actions) < 3 and budget_status in ('AT RISK', 'OVER BUDGET', 'WATCH'):
            actions.append(f"Set category budgets — predicted spending is {ratio * 100:.0f}% of your {basis}.")
        while len(actions) < 3:
            actions.append("Record every expense this month — more history makes predictions sharper.")
        actions = actions[:3]

        # ── explanation ("Why this prediction?") ──
        half = max(len(exps) // 2, 1)
        first_half = sum(exps[:half]) / len(exps[:half]) if exps[:half] else 0
        second_half = sum(exps[half:]) / len(exps[half:]) if exps[half:] else 0
        spend_trend = 'rising' if second_half > first_half * 1.1 else 'falling' if second_half < first_half * 0.9 else 'stable'
        inc_first = sum(incs[:half]) / len(incs[:half]) if incs[:half] else 0
        inc_second = sum(incs[half:]) / len(incs[half:]) if incs[half:] else 0
        income_trend = 'rising' if inc_second > inc_first * 1.1 else 'falling' if inc_second < inc_first * 0.9 else 'stable'
        rising_cats = [c['category'] for c in cat_predictions if c['change_pct'] > 10][:3]
        explanation = {
            'summary': (
                f"This forecast uses {months_analyzed} month{'s' if months_analyzed != 1 else ''} of transaction history. "
                f"Overall spending is {spend_trend} and income is {income_trend}."
                + (f" {', '.join(x.capitalize() for x in rising_cats)} spending is trending up." if rising_cats else "")
            ),
            'months_analyzed': months_analyzed,
            'spending_trend': spend_trend,
            'income_trend': income_trend,
            'rising_categories': rising_cats,
            'recurring_categories': recurring_cats,
            'method': 'Weighted moving average blended with a damped linear trend; range from historical variation.',
            'assumptions': [
                'Income continues at its recent average.',
                'No large one-off purchases are planned.',
                'Spending patterns stay similar to recent months.',
            ],
        }

        return {
            'data_state': 'limited' if limited else 'ok',
            'months_analyzed': months_analyzed,
            'confidence': confidence,
            'confidence_factors': confidence_factors,
            'next_month': {
                'expected_expenses': next_m['predicted_expenses'],
                'expenses_low': next_m['expenses_low'],
                'expenses_high': next_m['expenses_high'],
                'vs_avg_pct': round(vs_avg_pct, 1),
                'pct_of_income': round(pred_exp / wma_inc * 100, 1) if wma_inc > 0 else None,
                'predicted_income': next_m['predicted_income'],
                'predicted_savings': next_m['predicted_savings'],
                'savings_rate': next_m['savings_rate'],
            },
            'six_month_savings_total': round(cumulative_savings, 2),
            'budget': {
                'status': budget_status,
                'basis': basis,
                'surplus': round(surplus, 2),
                'usage_pct': round(ratio * 100, 1),
                'has_budgets': total_budget > 0,
            },
            'forecast': forecast,
            'category_predictions': cat_predictions,
            'saving_opportunities': opportunities,
            'goal_accelerator': goals_out,
            'next_actions': actions,
            'explanation': explanation,
            'message': ('Limited history — predictions will improve as more transactions are recorded.'
                        if limited else f'Based on {months_analyzed} months of history.'),
        }

    # ──────────────────────────────────────────────────────────────────────────
    def get_gemini_financial_insights(self):
        """Structured Gemini insights grounded in the deterministic forecast."""
        from django.conf import settings
        import json as _json
        import requests as _requests

        api_key = getattr(settings, 'GEMINI_API_KEY', '')
        if not api_key:
            return None

        fc = self.get_smart_forecast()
        if fc.get('data_state') == 'none':
            return None

        nm = fc['next_month']
        ctx_lines = [
            f"Months of history: {fc['months_analyzed']} (confidence: {fc['confidence']})",
            f"Predicted next-month income: ₨{nm['predicted_income']:,.0f}, expenses: ₨{nm['expected_expenses']:,.0f} "
            f"(range ₨{nm['expenses_low']:,.0f}–₨{nm['expenses_high']:,.0f}), savings: ₨{nm['predicted_savings']:,.0f} ({nm['savings_rate']}% rate)",
            f"Budget status: {fc['budget']['status']} vs {fc['budget']['basis']} (surplus ₨{fc['budget']['surplus']:,.0f})",
            f"6-month projected savings: ₨{fc['six_month_savings_total']:,.0f}",
            "Category predictions (avg → next month): " + "; ".join(
                f"{c['category']} ₨{c['current_avg']:,.0f}→₨{c['predicted']:,.0f} ({c['change_pct']:+.0f}%, {c['risk']} risk)"
                for c in fc['category_predictions'][:8]),
        ]
        if fc['saving_opportunities']:
            ctx_lines.append("Saving opportunities: " + "; ".join(
                f"{o['category']} cut ₨{o['monthly_saving']:,.0f}/mo ({o['difficulty']})"
                for o in fc['saving_opportunities']))
        for g in fc['goal_accelerator'][:3]:
            ctx_lines.append(
                f"Goal '{g['name']}': target ₨{g['target']:,.0f}, saved ₨{g['current']:,.0f}, "
                f"pace ₨{g['current_monthly']:,.0f}/mo, recommended ₨{g['recommended_monthly']:,.0f}/mo")

        prompt = (
            "You are a financial insights writer for a Pakistani personal-finance app. "
            "Using ONLY the pre-calculated data below (never invent numbers), return STRICT JSON with keys: "
            '"summary" (2-3 sentence overview), "keyInsights" (3-5 short strings), '
            '"savingOpportunities" (2-4 short actionable strings referencing the given amounts), '
            '"goalStrategies" (0-3 strings, only if goals exist), '
            '"nextActions" (exactly 3 specific strings), "warnings" (0-3 strings). '
            "Use ₨ amounts from the data. Use words like estimated/projected, never guarantee. "
            "No markdown, JSON only.\n\nDATA:\n" + "\n".join(ctx_lines)
        )

        model = getattr(settings, 'GEMINI_MODEL', 'gemini-flash-latest')
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        gen_cfg = {
            "temperature": 0.4,
            "maxOutputTokens": 2048,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingBudget": 128},
        }
        attempts = [
            {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": gen_cfg},
            {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
             "generationConfig": {k: v for k, v in gen_cfg.items() if k != 'thinkingConfig'}},
        ]

        for payload in attempts:
            try:
                resp = _requests.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json=payload, timeout=20,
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
                if not isinstance(data, dict) or 'summary' not in data:
                    continue
                return {
                    'summary': str(data.get('summary', ''))[:1000],
                    'keyInsights': [str(x) for x in data.get('keyInsights', [])][:5],
                    'savingOpportunities': [str(x) for x in data.get('savingOpportunities', [])][:4],
                    'goalStrategies': [str(x) for x in data.get('goalStrategies', [])][:3],
                    'nextActions': [str(x) for x in data.get('nextActions', [])][:3],
                    'warnings': [str(x) for x in data.get('warnings', [])][:3],
                }
            except Exception:
                continue
        return None

    # ──────────────────────────────────────────────────────────────────────────
    def _gemini_structured(self, prompt, max_tokens=2048):
        """Call Gemini and return a parsed JSON dict, or None on any failure."""
        from django.conf import settings
        import json as _json
        import requests as _requests

        api_key = getattr(settings, 'GEMINI_API_KEY', '')
        if not api_key:
            return None

        model = getattr(settings, 'GEMINI_MODEL', 'gemini-flash-latest')
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        gen_cfg = {
            "temperature": 0.4,
            "maxOutputTokens": max_tokens,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingBudget": 128},
        }
        attempts = [
            {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": gen_cfg},
            {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
             "generationConfig": {k: v for k, v in gen_cfg.items() if k != 'thinkingConfig'}},
        ]
        for payload in attempts:
            try:
                resp = _requests.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json=payload, timeout=20,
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
                if isinstance(data, dict) and data:
                    return data
            except Exception:
                continue
        return None

    # ──────────────────────────────────────────────────────────────────────────
    def _monthly_health_series(self, months=6):
        """Real historical monthly health sub-scores (savings-rate based)."""
        periods, exps, incs = self._monthly_frames(exclude_current_partial=False)
        series = []
        for p, inc, exp in zip(periods, exps, incs):
            if inc <= 0:
                series.append({'month': str(p), 'score': None, 'savings_rate': None})
                continue
            sr = max((inc - exp) / inc, 0.0)
            score = min(100.0, (min(sr, 0.5) / 0.5) * 100.0)
            series.append({'month': str(p), 'score': round(score, 1), 'savings_rate': round(sr * 100, 1)})
        return series[-months:]

    def _recurring_category_names(self):
        """Categories present in >=80% of the months analysed."""
        periods, _, _ = self._monthly_frames()
        if len(periods) < 2 or self._expenses_empty:
            return []
        rec = []
        categories = list(set(r['category'] for r in self.expenses))
        for cat in categories:
            cat_recs = [r for r in self.expenses if r['category'] == cat]
            cat_ym = defaultdict(float)
            for r in cat_recs:
                cat_ym[_period_from_ym(r['year'], r['month'])] += r['amount']
            present = len([p for p in periods if cat_ym.get(p, 0) > 0])
            if present >= max(2, int(0.8 * len(periods))):
                rec.append(cat)
        return rec

    # ──────────────────────────────────────────────────────────────────────────
    def get_financial_health_detail(self):
        """Financial Health page: overall score, six breakdown cards, AI
        improvement plan and historical trend."""
        from budgets.models import Budget
        from savings.models import SavingsGoal
        from ledger.models import Loan

        now = timezone.now()
        base = self.get_financial_health_score()
        fc = self.get_smart_forecast()

        cur_income = _sum_amount(_filter_month(self.income, now.month, now.year)) if not self._income_empty else 0.0
        cur_expense = _sum_amount(_filter_month(self.expenses, now.month, now.year)) if not self._expenses_empty else 0.0
        savings = max(cur_income - cur_expense, 0.0)
        savings_rate = (savings / cur_income * 100) if cur_income > 0 else None

        def band(score):
            if score is None:
                return 'unknown'
            if score >= 80:
                return 'excellent'
            if score >= 60:
                return 'good'
            if score >= 40:
                return 'warning'
            return 'poor'

        cards = []

        # 1 — Savings Health
        if savings_rate is None:
            cards.append({'key': 'savings', 'title': 'Savings Health', 'score': None, 'status': 'unknown',
                          'explanation': 'No income recorded this month.', 'suggestion': 'Add your monthly income to see your savings health.'})
        else:
            sc = min(100.0, savings_rate * 2)
            cards.append({'key': 'savings', 'title': 'Savings Health', 'score': round(sc, 1), 'status': band(sc),
                          'explanation': f"You saved {savings:,.0f} of {cur_income:,.0f} income ({savings_rate:.0f}% savings rate).",
                          'suggestion': 'Keep it up — a savings rate above 20% is a strong habit.' if savings_rate >= 20 else 'Try to set aside 20% of income before spending the rest.'})

        # 2 — Spending Health
        if cur_income <= 0 or cur_expense <= 0:
            cards.append({'key': 'spending', 'title': 'Spending Health', 'score': None, 'status': 'unknown',
                          'explanation': 'Need both income and expense data for this month.', 'suggestion': 'Record your expenses to measure spending health.'})
        else:
            ratio = cur_expense / cur_income
            sc = min(max(0.0, 100.0 - (ratio - 0.5) * 200), 100.0)
            cards.append({'key': 'spending', 'title': 'Spending Health', 'score': round(sc, 1), 'status': band(sc),
                          'explanation': f"Spending is {ratio*100:.0f}% of income this month.",
                          'suggestion': 'Healthy balance — expenses are well under income.' if ratio <= 0.7 else 'Aim to keep total spending below 70% of income.'})

        # 3 — Budget Health
        budgets = list(Budget.objects.filter(user=self.user, month=now.month, year=now.year))
        total_budget = sum(float(b.amount) for b in budgets)
        if budgets and cur_expense > 0 and total_budget > 0:
            usage = cur_expense / total_budget * 100
            sc = max(0.0, 100.0 - max(usage - 80, 0) * 2)
            cards.append({'key': 'budget', 'title': 'Budget Health', 'score': round(sc, 1), 'status': band(sc),
                          'explanation': f"Spent {usage:.0f}% of your {total_budget:,.0f} monthly budget.",
                          'suggestion': 'Within budget — keep tracking.' if usage <= 100 else 'Your spending is above budget — review the categories driving it.'})
        else:
            cards.append({'key': 'budget', 'title': 'Budget Health', 'score': None, 'status': 'unknown',
                          'explanation': 'No budget set for this month.', 'suggestion': 'Create a budget to measure budget health.'})

        # 4 — Debt Health
        loans = [l for l in Loan.objects.filter(user=self.user, is_settled=False)]
        outstanding = sum(float(l.amount) for l in loans if l.direction == 'borrowed')
        if outstanding <= 0:
            cards.append({'key': 'debt', 'title': 'Debt Health', 'score': 100.0, 'status': 'excellent',
                          'explanation': 'No outstanding borrowed loans recorded.', 'suggestion': 'Keep tracking any loans you take to protect this score.'})
        elif cur_income > 0:
            ratio = outstanding / (cur_income * 12)
            sc = max(0.0, 100.0 - ratio * 200)
            cards.append({'key': 'debt', 'title': 'Debt Health', 'score': round(min(sc, 100.0), 1), 'status': band(sc),
                          'explanation': f"Outstanding borrowed debt is {outstanding:,.0f} — about {ratio*100:.0f}% of estimated annual income.",
                          'suggestion': 'Consider a repayment plan to reduce outstanding debt.'})
        else:
            cards.append({'key': 'debt', 'title': 'Debt Health', 'score': None, 'status': 'unknown',
                          'explanation': f"Outstanding borrowed debt is {outstanding:,.0f}.", 'suggestion': 'Add income to assess debt burden.'})

        # 5 — Emergency Readiness
        saved = sum(float(g.current_amount) for g in SavingsGoal.objects.filter(user=self.user))
        if not self._expenses_empty:
            exp_by_m_groups = defaultdict(float)
            for r in self.expenses:
                exp_by_m_groups[(r['year'], r['month'])] += r['amount']
            avg_monthly_exp = sum(exp_by_m_groups.values()) / len(exp_by_m_groups) if exp_by_m_groups else 0.0
        else:
            avg_monthly_exp = 0.0
        if saved <= 0 or avg_monthly_exp <= 0:
            cards.append({'key': 'emergency', 'title': 'Emergency Readiness', 'score': None, 'status': 'unknown',
                          'explanation': 'Not enough data — no saved balance or expense baseline recorded.',
                          'suggestion': 'Add a savings goal with some saved amount to measure this.'})
        else:
            buffer_months = saved / avg_monthly_exp
            sc = min(100.0, buffer_months / 3 * 100)
            cards.append({'key': 'emergency', 'title': 'Emergency Readiness', 'score': round(sc, 1), 'status': band(sc),
                          'explanation': f"Your saved balance covers about {buffer_months:.1f} months of your average monthly spending.",
                          'suggestion': 'Consider growing a savings buffer you are comfortable with for unexpected costs.' if buffer_months < 1 else 'You have a savings buffer — keep contributing to it.'})

        # 6 — Goal Progress
        goals = list(SavingsGoal.objects.filter(user=self.user, is_completed=False))
        if not goals:
            cards.append({'key': 'goals', 'title': 'Goal Progress', 'score': None, 'status': 'unknown',
                          'explanation': 'No active savings goals.', 'suggestion': 'Create a savings goal to track progress.'})
        else:
            pcts = [min(float(g.current_amount) / float(g.target_amount) * 100, 100) for g in goals if float(g.target_amount) > 0]
            avg_pct = sum(pcts) / len(pcts) if pcts else 0
            cards.append({'key': 'goals', 'title': 'Goal Progress', 'score': round(avg_pct, 1), 'status': band(avg_pct),
                          'explanation': f"You've saved an average of {avg_pct:.0f}% toward {len(goals)} active goal(s).",
                          'suggestion': 'Keep contributing regularly.' if avg_pct >= 80 else 'Increase monthly contributions to reach goals sooner.'})

        has_data = (not self._expenses_empty or not self._income_empty or bool(goals) or bool(loans))
        recommendations = self._health_recommendations(cards)

        return {
            'has_data': has_data,
            'overall': {'score': base['score'], 'grade': base['grade'], 'label': base['label'],
                        'color': base['color'], 'breakdown': base['breakdown']},
            'cards': cards,
            'trend': self._monthly_health_series(),
            'recommendations': recommendations,
        }

    def _health_recommendations(self, cards):
        """3 'how to improve your score' items. Gemini-backed with fallback."""
        fallback = []
        for c in cards:
            if c['status'] in ('poor', 'warning') and c.get('suggestion'):
                fallback.append({'what': c['title'], 'why': c['explanation'], 'benefit': c['suggestion']})
            if len(fallback) >= 3:
                break
        while len(fallback) < 3:
            fallback.append({'what': 'Track consistently',
                             'why': 'Regular income & expense data sharpens every health metric',
                             'benefit': 'A more accurate score and better guidance'})

        card_lines = " | ".join(f"{c['title']}: {c['explanation']}" for c in cards if c['status'] != 'unknown')
        if not card_lines:
            card_lines = 'No financial data recorded yet.'
        prompt = (
            "You are a financial coach for a Pakistani personal-finance app. Using ONLY the "
            "pre-calculated health data below (never invent numbers), return STRICT JSON with key "
            "\"recommendations\": an array of exactly 3 objects, each with keys "
            "\"what\" (the specific change), \"why\" (why it matters), \"benefit\" (expected positive outcome). "
            "Frame each as a personalized educational suggestion, not guaranteed advice. "
            "No markdown, JSON only.\n\nDATA:\n" + card_lines
        )
        data = self._gemini_structured(prompt, 1024)
        recs = (data.get('recommendations') or [])[:3] if data else []
        cleaned = [{'what': str(r.get('what', ''))[:160], 'why': str(r.get('why', ''))[:200], 'benefit': str(r.get('benefit', ''))[:200]}
                   for r in recs if isinstance(r, dict) and r.get('what')]
        if cleaned:
            return {'ai_available': True, 'items': cleaned}
        return {'ai_available': False, 'items': fallback[:3]}

    # ──────────────────────────────────────────────────────────────────────────
    def get_money_leak_detection(self, range_key='this_month', category=None):
        """Analyze spending for potential money leaks. Real data only, non-judgmental."""
        from datetime import timedelta
        from budgets.models import Budget
        from transactions.models import Expense

        today = timezone.now().date()
        now_ts = timezone.now()

        if range_key == 'this_month':
            start = today.replace(day=1)
        elif range_key == 'last_month':
            first = today.replace(day=1) - timedelta(days=1)
            start = first.replace(day=1)
            now_ts = first
        elif range_key == 'last_3_months':
            start = today - timedelta(days=90)
        elif range_key == 'last_6_months':
            start = today - timedelta(days=180)
        else:
            start = None

        qs = Expense.objects.filter(user=self.user)
        if start:
            qs = qs.filter(date__gte=start)
        if category:
            qs = qs.filter(category=category)
        expenses = list(qs)

        if not expenses:
            return {'has_data': False, 'leaks': [], 'patterns': [],
                    'message': 'We need more transaction history to identify spending opportunities.'}

        cat_totals = defaultdict(float)
        for e in expenses:
            cat_totals[e.category] += float(e.amount)
        total = sum(cat_totals.values())

        # Month-over-month
        prev_totals = defaultdict(float)
        if range_key == 'this_month':
            prev_end = today.replace(day=1) - timedelta(days=1)
            prev_start = prev_end.replace(day=1)
            for e in Expense.objects.filter(user=self.user, date__gte=prev_start, date__lte=prev_end):
                prev_totals[e.category] += float(e.amount)

        leaks = []
        for cat, amt in cat_totals.items():
            prev_amt = prev_totals.get(cat, 0)
            change_pct = ((amt - prev_amt) / prev_amt * 100) if prev_amt > 0 else None
            if change_pct is not None and change_pct > 30 and amt > 3000:
                severity = 'High'
            elif (change_pct is not None and change_pct > 15) or amt > 8000:
                severity = 'Moderate'
            else:
                severity = 'Low'
            if change_pct is not None:
                why = f"{cat.capitalize()} totals {amt:,.0f} — a {change_pct:+.0f}% {'increase' if change_pct > 0 else 'decrease'} vs last month."
            else:
                why = f"{cat.capitalize()} totals {amt:,.0f} this period."
            hint = self._CUT_HINT.get(cat) or 'Review this category for non-essential spending.'
            leaks.append({
                'category': cat,
                'amount': round(amt, 2),
                'change_pct': round(change_pct, 1) if change_pct is not None else None,
                'severity': severity,
                'why': why,
                'potential_saving': round(amt * 0.20, 2),
                'suggested_action': f"Reducing {cat} by 20% could save ~{amt * 0.20:,.0f} this period.",
                'hint': hint,
            })
        leaks.sort(key=lambda l: l['amount'], reverse=True)

        patterns = []
        small = [e for e in expenses if float(e.amount) <= 500]
        if len(small) >= 5:
            small_total = sum(float(e.amount) for e in small)
            patterns.append({'type': 'small_frequent', 'title': 'Small Frequent Purchases',
                             'detail': f"{len(small)} purchases under Rs.500 this period totaling {small_total:,.0f}.",
                             'note': 'These add up quietly. Review whether each is necessary.'})
        recurring = self._recurring_category_names()
        if recurring:
            patterns.append({'type': 'recurring', 'title': 'Recurring Charges',
                             'detail': ', '.join(recurring),
                             'note': 'Regular charges across months — audit these for value.'})
        budgets = list(Budget.objects.filter(user=self.user, month=now_ts.month, year=now_ts.year))
        if budgets:
            overruns = []
            for b in budgets:
                spent = cat_totals.get(b.category, 0)
                if spent > float(b.amount):
                    overruns.append({'category': b.category, 'budget': round(float(b.amount), 2),
                                     'spent': round(spent, 2), 'over': round(spent - float(b.amount), 2)})
            if overruns:
                patterns.append({'type': 'budget_overrun', 'title': 'Budget Overruns',
                                 'detail': '; '.join(f"{o['category']} over by {o['over']:,.0f}" for o in overruns[:3]),
                                 'note': 'Spending exceeded your monthly budget for these categories.'})

        return {'has_data': True, 'total': round(total, 2), 'leaks': leaks[:8],
                'patterns': patterns, 'ai_available': False}

    # ──────────────────────────────────────────────────────────────────────────
    def get_monthly_review(self):
        """Monthly AI Review: current vs previous month + AI summary + forecast."""
        now = timezone.now()
        cur_p, prev_p = (now.year, now.month), (now.year, now.month - 1 if now.month > 1 else 12)

        def month_totals(year, month):
            inc = _sum_amount(_filter_month(self.income, month, year)) if not self._income_empty else 0.0
            exp = _sum_amount(_filter_month(self.expenses, month, year)) if not self._expenses_empty else 0.0
            return inc, exp

        def pct(a, b):
            return round((a - b) / b * 100, 1) if b else None

        cur_inc, cur_exp = month_totals(*cur_p)
        prev_inc, prev_exp = month_totals(*prev_p)
        cur_sav = max(cur_inc - cur_exp, 0)
        prev_sav = max(prev_inc - prev_exp, 0)
        cur_rate = (cur_sav / cur_inc * 100) if cur_inc > 0 else None
        prev_rate = (prev_sav / prev_inc * 100) if prev_inc > 0 else None

        def cat_map(year, month):
            if self._expenses_empty:
                return {}
            filtered = _filter_month(self.expenses, month, year)
            return _groupby_amount_sum(filtered, 'category')

        cur_cats, prev_cats = cat_map(*cur_p), cat_map(*prev_p)
        top_categories = []
        for c in set(cur_cats) | set(prev_cats):
            a, b = cur_cats.get(c, 0), prev_cats.get(c, 0)
            top_categories.append({'category': c, 'current': round(a, 2), 'previous': round(b, 2),
                                   'difference': round(a - b, 2), 'change_pct': pct(a, b)})
        top_categories.sort(key=lambda x: -x['current'])
        top_categories = top_categories[:5]

        from budgets.models import Budget
        budget_rows = [{'category': b.category, 'budget': round(float(b.amount), 2),
                        'spent': round(cur_cats.get(b.category, 0), 2)}
                       for b in Budget.objects.filter(user=self.user, month=now.month, year=now.year)]

        has_data = (cur_inc > 0 or cur_exp > 0 or prev_inc > 0 or prev_exp > 0)

        summary = {
            'month_label': now.strftime('%B %Y'),
            'income': {'current': round(cur_inc, 2), 'previous': round(prev_inc, 2), 'change_pct': pct(cur_inc, prev_inc)},
            'expenses': {'current': round(cur_exp, 2), 'previous': round(prev_exp, 2), 'change_pct': pct(cur_exp, prev_exp)},
            'savings': {'current': round(cur_sav, 2), 'previous': round(prev_sav, 2), 'change_pct': pct(cur_sav, prev_sav)},
            'savings_rate': {'current': cur_rate, 'previous': prev_rate},
            'biggest_expense_category': max(cur_cats, key=cur_cats.get) if cur_cats else None,
            'top_categories': top_categories,
            'budget': budget_rows,
        }

        ai = self._monthly_review_ai(summary) if has_data else None
        fc = self.get_smart_forecast()
        next_month = fc.get('next_month') if fc.get('data_state') != 'none' else None
        forecast6 = fc.get('forecast', []) if fc.get('data_state') != 'none' else []

        return {'has_data': has_data, 'summary': summary, 'ai': ai,
                'next_month': next_month, 'forecast': forecast6}

    def _monthly_review_ai(self, summary):
        s = summary
        went_well, needs_attention, opportunity, actions = [], [], [], []
        if s['savings']['change_pct'] is not None and s['savings']['change_pct'] >= 0:
            went_well.append("Savings " + ('rose' if s['savings']['change_pct'] > 0 else 'held steady') + " vs last month.")
        if s['expenses']['change_pct'] is not None and s['expenses']['change_pct'] <= 0:
            went_well.append(f"Expenses fell {abs(s['expenses']['change_pct']):.0f}% vs last month.")
        if not went_well:
            went_well.append('Steady month — keep recording income and expenses.')
        for c in s['top_categories']:
            if c['change_pct'] is not None and c['change_pct'] > 15:
                needs_attention.append(f"{c['category'].capitalize()} rose {c['change_pct']:.0f}% ({c['previous']:,.0f} → {c['current']:,.0f}).")
            if len(needs_attention) >= 2:
                break
        if not needs_attention:
            needs_attention.append('No category showed a large spike this month.')
        big = s['biggest_expense_category']
        if big and s['savings_rate']['current'] is not None and s['savings_rate']['current'] < 20:
            opportunity.append(f"Reducing {big} spending could improve your monthly savings rate.")
        if not opportunity:
            opportunity.append("Keep tracking — consistent data improves next month's review.")
        if s['savings_rate']['current'] is not None and s['savings_rate']['current'] < 20:
            actions.append('Increase your monthly savings contribution toward 20% of income.')
        for c in s['top_categories'][:1]:
            if c['change_pct'] is not None and c['change_pct'] > 15:
                actions.append(f"Keep {c['category']} spending within budget — it rose {c['change_pct']:.0f}%.")
        if len(actions) < 3 and big:
            actions.append(f"Review {big} spending for non-essential parts.")
        while len(actions) < 3:
            actions.append("Record every expense so next month's review is sharper.")

        prompt = (
            "You are a financial reviewer for a Pakistani personal-finance app. Using ONLY the data "
            "below (never invent numbers), return STRICT JSON with keys: \"wentWell\" (1-2 short strings), "
            "\"needsAttention\" (1-2 short strings), \"opportunity\" (1 string), \"actions\" (exactly 3 strings). "
            "Frame as personalized educational insight, not guaranteed advice. No markdown, JSON only.\n\nDATA:\n"
            f"Income: {s['income']['current']:,.0f} (prev {s['income']['previous']:,.0f}, {s['income']['change_pct']}%). "
            f"Expenses: {s['expenses']['current']:,.0f} (prev {s['expenses']['previous']:,.0f}, {s['expenses']['change_pct']}%). "
            f"Savings rate: {s['savings_rate']['current']}% (prev {s['savings_rate']['previous']}%). "
            "Top categories: " + "; ".join(f"{c['category']} {c['current']:,.0f} ({c['change_pct']}%)" for c in s['top_categories'][:5])
        )
        data = self._gemini_structured(prompt, 1024)
        if data and data.get('wentWell'):
            return {
                'ai_available': True,
                'wentWell': [str(x) for x in data.get('wentWell', [])][:2],
                'needsAttention': [str(x) for x in data.get('needsAttention', [])][:2],
                'opportunity': str(data.get('opportunity', ''))[:220],
                'actions': [str(x) for x in data.get('actions', [])][:3],
            }
        return {'ai_available': False, 'wentWell': went_well[:2], 'needsAttention': needs_attention[:2],
                'opportunity': opportunity[0], 'actions': actions[:3]}

    # ──────────────────────────────────────────────────────────────────────────
    def _fmt(self, amount):
        return f"₨{amount:,.0f}"

    def chat_response(self, question):
        """Answer a user question."""
        from django.conf import settings
        import logging
        logger = logging.getLogger(__name__)

        api_key = getattr(settings, 'GEMINI_API_KEY', '')
        model = getattr(settings, 'GEMINI_MODEL', 'gemini-flash-latest')
        logger.info(f"chat_response: api_key present={bool(api_key)}, model={model}, question={question[:50]}")
        if api_key:
            try:
                answer = self._gemini_response(question, api_key)
                if answer:
                    logger.info("chat_response: returning Gemini answer")
                    return answer
                else:
                    logger.warning("chat_response: Gemini returned None, falling back")
            except Exception as e:
                logger.error(f"chat_response: Gemini exception: {e}")
        else:
            logger.warning("chat_response: NO GEMINI_API_KEY in settings!")
        return self._rule_based_response(question)

    def _openrouter_response(self, question, api_key, model):
        """Call OpenRouter grounded in the user's data. Returns text or None."""
        import requests
        import logging

        logger = logging.getLogger(__name__)
        context = self._build_finance_context()

        system_prompt = (
            "You are the AI Finance Assistant inside a Pakistani personal-finance app. "
            "Your PRIMARY job is to help the user understand and improve their money — saving, "
            "budgeting, spending habits, and reaching goals. "
            "BUT you are ALSO a helpful general assistant: answer ANY question the user asks — "
            "coding, cooking, trivia, jokes, science, history, tech, life advice, whatever. "
            "Do NOT refuse non-finance questions.\n\n"
            "STYLE RULES:\n"
            "- LANGUAGE: Reply in the SAME language the user writes in. English question -> "
            "English answer. Urdu/Roman Urdu -> reply in that. Any other language (Arabic, "
            "Hindi, Punjabi, Pashto, Spanish, French, Chinese, etc.) -> reply in that language. "
            "If unclear, default to English.\n"
            "- Be concise and scannable: short lines, `•` bullets, and **bold** for key numbers.\n"
            "- All money is Pakistani Rupees; write amounts like ₨80,000.\n"
            "- For finance questions: GROUND answers in the USER DATA below. Never invent transactions "
            "or numbers that are not present in the data.\n"
            "- For non-finance questions: Answer normally from your knowledge. Be helpful and engaging.\n"
            "- Give practical, Pakistan-relevant advice for finance topics (local banks, savings schemes, habits).\n"
            "- Keep answers under ~200 words unless the user asks for detail.\n\n"
            "USER FINANCIAL DATA (current, real):\n" + context
        )

        url = "https://openrouter.ai/api/v1/chat/completions"
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": question}
            ],
            "temperature": 0.9,
            "top_p": 0.95,
            "max_tokens": 2048,
        }

        try:
            resp = requests.post(
                url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://aifinancepk.site",
                    "X-Title": "AI Finance Tracker"
                },
                json=payload,
                timeout=30,
            )
            if resp.status_code != 200:
                logger.error(f"OpenRouter API error {resp.status_code}: {resp.text[:500]}")
                return None
            data = resp.json()
            choices = data.get('choices', [])
            if not choices:
                logger.error("OpenRouter API returned no choices")
                return None
            text = choices[0].get('message', {}).get('content', '').strip()
            return text or None
        except Exception as e:
            logger.error(f"OpenRouter request failed: {e}")
            return None

    def _build_finance_context(self):
        """Compact plain-text summary of the user's real finances for the LLM."""
        analysis        = self.get_spending_analysis()
        predictions     = self.predict_next_month_expenses()
        recommendations = self.generate_recommendations()
        overspending    = self.detect_overspending()
        health          = self.get_financial_health_score()
        savings_pred    = self.predict_savings()

        total_exp     = analysis.get('total_expenses', 0)
        monthly_inc   = analysis.get('monthly_income', 0)
        savings_rate  = analysis.get('savings_rate', 0)
        cat_breakdown = analysis.get('category_breakdown', [])

        lines = [
            f"Monthly income: {self._fmt(monthly_inc)}",
            f"This month's total expenses: {self._fmt(total_exp)}",
            f"Net savings this month: {self._fmt(max(monthly_inc - total_exp, 0))}",
            f"Savings rate: {savings_rate:.0f}%",
            f"Financial health score: {health['score']}/100 "
            f"(Grade {health['grade']}, {health['label']})",
        ]
        if cat_breakdown:
            cats = ", ".join(
                f"{c['category']} {self._fmt(c['amount'])} ({c['percentage']}%)"
                for c in cat_breakdown[:6]
            )
            lines.append(f"Spending by category: {cats}")
        if predictions.get('prediction'):
            lines.append(
                f"Predicted next-month expenses: {self._fmt(predictions['prediction'])} "
                f"({predictions.get('confidence', '')} confidence)"
            )
        if savings_pred.get('predicted_savings'):
            lines.append(f"Predicted next-month savings: {self._fmt(savings_pred['predicted_savings'])}")
        alerts = overspending.get('alerts', [])
        if alerts:
            lines.append("Overspending alerts: " + " | ".join(alerts[:4]))
        if recommendations:
            lines.append("Recommendations: " + " | ".join(recommendations[:5]))
        if analysis.get('insights'):
            lines.append("Insights: " + " | ".join(analysis['insights'][:3]))
        return "\n".join(lines)

    def _gemini_response(self, question, api_key):
        """Call Gemini grounded in the user's data. Returns text or None."""
        import requests
        from django.conf import settings
        import logging

        logger = logging.getLogger(__name__)
        context = self._build_finance_context()
        primary_model = getattr(settings, 'GEMINI_MODEL', 'gemini-flash-latest')

        system_prompt = (
            "You are the AI Finance Assistant inside a Pakistani personal-finance app. "
            "Your PRIMARY job is to help the user understand and improve their money — saving, "
            "budgeting, spending habits, and reaching goals. "
            "BUT you are ALSO a helpful general assistant: answer ANY question the user asks — "
            "coding, cooking, trivia, jokes, science, history, tech, life advice, whatever. "
            "Do NOT refuse non-finance questions.\n\n"
            "STYLE RULES:\n"
            "- LANGUAGE: Reply in the SAME language the user writes in. English question -> "
            "English answer. Urdu/Roman Urdu -> reply in that. Any other language (Arabic, "
            "Hindi, Punjabi, Pashto, Spanish, French, Chinese, etc.) -> reply in that language. "
            "If unclear, default to English.\n"
            "- Be concise and scannable: short lines, `•` bullets, and **bold** for key numbers.\n"
            "- All money is Pakistani Rupees; write amounts like ₨80,000.\n"
            "- For finance questions: GROUND answers in the USER DATA below. Never invent transactions "
            "or numbers that are not present in the data.\n"
            "- For non-finance questions: Answer normally from your knowledge. Be helpful and engaging.\n"
            "- Give practical, Pakistan-relevant advice for finance topics (local banks, savings schemes, habits).\n"
            "- Keep answers under ~200 words unless the user asks for detail.\n\n"
            "USER FINANCIAL DATA (current, real):\n" + context
        )

        models_to_try = [
            primary_model,
            'gemini-flash-lite-latest',
            'gemini-1.5-flash',
            'gemini-1.5-flash-8b',
        ]

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": question}]}],
            "generationConfig": {
                "temperature": 0.9,
                "top_p": 0.95,
                "top_k": 40,
                "maxOutputTokens": 2048,
            },
        }

        for model in models_to_try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            try:
                resp = requests.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json=payload,
                    timeout=25,
                )
                if resp.status_code == 200:
                    candidates = resp.json().get('candidates', [])
                    if candidates:
                        parts = candidates[0].get('content', {}).get('parts', [])
                        text = "".join(p.get('text', '') for p in parts if not p.get('thought')).strip()
                        if text:
                            logger.info(f"Gemini response from model: {model}")
                            return text
                    logger.warning(f"Gemini model {model} returned no candidates")
                elif resp.status_code == 503:
                    logger.warning(f"Gemini model {model} overloaded (503), trying next...")
                    continue
                else:
                    logger.error(f"Gemini API error {resp.status_code} on {model}: {resp.text[:500]}")
            except Exception as e:
                logger.error(f"Gemini request failed on {model}: {e}")
                continue

        logger.error("All Gemini models failed")
        return None

    def _rule_based_response(self, question):
        """Generate intelligent AI chat responses about user's finances"""
        q = question.lower()

        analysis      = self.get_spending_analysis()
        predictions   = self.predict_next_month_expenses()
        recommendations = self.generate_recommendations()
        overspending  = self.detect_overspending()
        health        = self.get_financial_health_score()
        savings_pred  = self.predict_savings()

        total_exp     = analysis.get('total_expenses', 0)
        monthly_inc   = analysis.get('monthly_income', 0)
        savings_rate  = analysis.get('savings_rate', 0)
        cat_breakdown = analysis.get('category_breakdown', [])

        # ── Greetings / help ──────────────────────────────────────────────
        if any(w in q for w in ['hello', 'hi', 'hey', 'help', 'kya kar', 'what can']):
            return (
                "👋 **Assalam o Alaikum! Main aapka AI Finance Assistant hoon.**\n\n"
                "Main aapki in chezon mein madad kar sakta hoon:\n\n"
                "💰 Paisa kaise bachayein?\n"
                "📊 Sabse zyada kahan kharcha ho raha hai?\n"
                "🔮 Agla mahina kitna kharcha hoga?\n"
                "⚠️ Kahan overspend ho raha hoon?\n"
                "🏆 Mera financial health score kya hai?\n"
                "📉 Kharcha kaise kam karein?\n"
                "🎯 Savings goal kaise poora karein?\n"
                "💳 Budget tips?\n\n"
                "Koi bhi sawal poochein — main aapki real data se jawab dunga! 🤖"
            )

        # ── How to save money ─────────────────────────────────────────────
        if any(w in q for w in ['save', 'saving', 'bachaon', 'bachao', 'paisa bacha', 'savings', 'kam karo', 'reduce', 'cut']):
            resp = "💡 **Paisa Bachane ke Tarike — Aapki Data ke Mutabiq:**\n\n"

            if monthly_inc > 0 and savings_rate < 20:
                needed = monthly_inc * 0.20 - max(monthly_inc - total_exp, 0)
                resp += f"📌 Abhi aap {savings_rate:.0f}% save kar rahe hain. 20% target ke liye {self._fmt(max(needed,0))} aur bachana hoga.\n\n"

            if recommendations:
                resp += "**Personalized Tips:**\n"
                for rec in recommendations:
                    resp += f"• {rec}\n"
            else:
                resp += (
                    "**General Tips:**\n"
                    "• 🍳 Ghar ka khana khayein — restaurant se 30-40% bachta hai\n"
                    "• 📱 Subscriptions review karein — koi unnecessary nahi?\n"
                    "• 🛍️ 24-ghante rule: Koi cheez khareedne se pehle ek din sochein\n"
                    "• ⚡ Bijli/paani ka bill kam karein — AC temperature 1-2 degree badhayein\n"
                    "• 🚌 Haftay mein 2-3 baar public transport use karein\n"
                )

            if savings_pred.get('predicted_savings', 0) > 0:
                resp += f"\n📈 **Predicted savings next month: {self._fmt(savings_pred['predicted_savings'])}**"
                if savings_pred.get('predictions'):
                    cum = savings_pred['predictions'][-1].get('cumulative_savings', 0) if len(savings_pred['predictions']) >= 6 else 0
                    if cum > 0:
                        resp += f"\n🎯 6 mahinon mein {self._fmt(cum)} jama ho sakta hai!"
            return resp

        # ── Highest / top spending category ──────────────────────────────
        if any(w in q for w in ['most', 'highest', 'sabse zyada', 'top', 'costs most', 'biggest', 'maximum', 'bari category', 'costly']):
            if cat_breakdown:
                top = cat_breakdown[0]
                resp = (
                    f"📊 **Sabse Badi Expense Category:**\n\n"
                    f"🥇 **{top['category'].capitalize()}** — {self._fmt(top['amount'])} "
                    f"({top['percentage']}% of total spending"
                )
                if monthly_inc > 0:
                    resp += f", {top['percentage_of_income']}% of income"
                resp += ")\n\n**Poora Breakdown:**\n"
                for i, item in enumerate(cat_breakdown[:6]):
                    bar = '█' * max(1, int(item['percentage'] / 5))
                    resp += f"{i+1}. {item['category'].capitalize()}: {self._fmt(item['amount'])} {bar} {item['percentage']}%\n"
                if top['percentage'] > 35:
                    resp += f"\n⚠️ {top['category'].capitalize()} pe bahut zyada kharcha hai — thoda kam karein!"
            else:
                resp = "Abhi koi expense data nahi hai. Pehle transactions add karein!"
            return resp

        # ── Forecast / predictions ────────────────────────────────────────
        if any(w in q for w in ['next month', 'predict', 'forecast', 'future', 'expected', 'agla', 'agle mahine', 'kitna hoga', 'aney wala']):
            resp = (
                f"🔮 **Aglay Mahine ka Expense Forecast:**\n\n"
                f"📍 Predicted: **{self._fmt(predictions['prediction'])}** "
                f"({predictions['confidence'].upper()} confidence)\n\n"
            )
            if predictions.get('monthly_predictions'):
                resp += "**3-Month Outlook:**\n"
                for m in predictions['monthly_predictions']:
                    resp += f"• {m['month']}: {self._fmt(m['predicted'])}\n"
            if monthly_inc > 0:
                next_saving = monthly_inc - predictions['prediction']
                resp += f"\n💰 Agar income same rahe ({self._fmt(monthly_inc)}), to next month savings: **{self._fmt(max(next_saving,0))}**"
            resp += f"\n\n📊 _{predictions.get('message', '')}_"
            return resp

        # ── Overspending ──────────────────────────────────────────────────
        if any(w in q for w in ['overspend', 'over budget', 'exceed', 'too much', 'zyada', 'badh gaya', 'limit', 'budget cross']):
            resp = "⚠️ **Overspending Analysis:**\n\n"
            alerts = overspending.get('alerts', [])
            if alerts and alerts[0] != '✅ Spending is stable compared to last month.':
                for alert in alerts[:4]:
                    resp += f"• {alert}\n"
            else:
                resp += "✅ Kharcha pichle mahine se stable hai — achha hai!\n"
            comparison = overspending.get('comparison', [])
            if comparison:
                resp += "\n**Month-on-Month Change:**\n"
                for c in comparison[:4]:
                    arrow = '📈' if c['change_percentage'] > 0 else '📉'
                    resp += f"• {c['category'].capitalize()}: {arrow} {abs(c['change_percentage']):.0f}% ({self._fmt(c['previous'])} → {self._fmt(c['current'])})\n"
            return resp

        # ── Income ────────────────────────────────────────────────────────
        if any(w in q for w in ['income', 'earning', 'salary', 'kamai', 'tawana', 'tankhwa', 'amdani']):
            if not self._income_empty:
                total_all = _sum_amount(self.income)
                from django.utils import timezone as tz
                now = tz.now()
                inc_cur = _filter_month(self.income, now.month, now.year)
                this_month = _sum_amount(inc_cur)
                src_groups = _groupby_amount_sum(self.income, 'source')
                sources = sorted(src_groups.items(), key=lambda x: x[1], reverse=True)
                resp = (
                    f"💰 **Income Summary:**\n\n"
                    f"• Is mahine: **{self._fmt(this_month)}**\n"
                    f"• Total (all time): {self._fmt(total_all)}\n\n"
                    f"**Income Sources:**\n"
                )
                for src, amt in sources[:5]:
                    resp += f"• {str(src).capitalize()}: {self._fmt(amt)}\n"
                if this_month > 0 and total_exp > 0:
                    resp += f"\n📊 Is mahine {self._fmt(total_exp)} kharcha, {self._fmt(max(this_month - total_exp, 0))} bacha."
            else:
                resp = "💰 Koi income record nahi hai. Pehle income add karein!"
            return resp

        # ── Health score ──────────────────────────────────────────────────
        if any(w in q for w in ['score', 'health', 'grade', 'status', 'kitna acha', 'financial health', 'rating']):
            resp = (
                f"🏆 **Financial Health Score: {health['score']}/100 "
                f"(Grade {health['grade']} — {health['label']})**\n\n"
            )
            for b in health['breakdown']:
                icon = '✅' if b['status'] in ('good','excellent') else '⚠️' if b['status'] == 'warning' else '❌'
                resp += f"{icon} {b['metric']}: {b['score']}/{b['max']} — {b['value']}\n"
            resp += "\n**Score Improve karne ke Tips:**\n"
            for b in health['breakdown']:
                if b['status'] == 'bad':
                    resp += f"• {b['metric']} fix karein — abhi {b['score']}/{b['max']} hai\n"
                elif b['status'] == 'warning':
                    resp += f"• {b['metric']} thoda improve karein ({b['value']})\n"
            if not any(b['status'] in ('bad','warning') for b in health['breakdown']):
                resp += "• Bohat acha! Sab metrics theek hain 🎉\n"
            return resp

        # ── Budget tips ───────────────────────────────────────────────────
        if any(w in q for w in ['budget', 'plan', 'manage', 'handle', 'tips', 'advice', 'rule', 'formula']):
            resp = "📋 **Budget Tips — Aapke Liye Personalized:**\n\n"
            if monthly_inc > 0:
                resp += (
                    f"**50/30/20 Rule ({self._fmt(monthly_inc)} income ke liye):**\n"
                    f"• 🏠 Zaroorat (50%): {self._fmt(monthly_inc * 0.50)} — rent, khana, transport\n"
                    f"• 🎉 Chahaton (30%): {self._fmt(monthly_inc * 0.30)} — entertainment, shopping\n"
                    f"• 💰 Savings (20%): {self._fmt(monthly_inc * 0.20)} — emergency fund, invest\n\n"
                )
                if total_exp > 0:
                    resp += f"**Abhi ka haal:** {self._fmt(total_exp)} kharcha ({savings_rate:.0f}% savings rate)\n\n"
            resp += (
                "**Practical Budget Hacks:**\n"
                "• 💵 Mahine ki shuruat mein hi savings alag kar lein (pay yourself first)\n"
                "• 📝 Weekly expense review karein — sirf 5 minute\n"
                "• 🏦 Emergency fund: kam az kam 3 mahine ka kharcha\n"
                "• 📱 Apps use karein (jaise yeh!) — tracking se 15-20% kharcha automatic kam hota hai\n"
                "• 🛒 Grocery list bana ke jayein — impulse buying se bachein\n"
            )
            return resp

        # ── Specific category queries ─────────────────────────────────────
        for cat_kw, cat_key in [
            (['food', 'khana', 'restaurant', 'groceries'], 'food'),
            (['transport', 'petrol', 'fuel', 'car', 'ride', 'safar'], 'transport'),
            (['entertainment', 'cinema', 'movies', 'tafrih'], 'entertainment'),
            (['shopping', 'clothes', 'khareedari'], 'shopping'),
            (['utilities', 'bijli', 'paani', 'gas', 'bill'], 'utilities'),
            (['health', 'medical', 'doctor', 'medicine'], 'health'),
            (['education', 'school', 'tuition', 'books'], 'education'),
        ]:
            if any(w in q for w in cat_kw):
                cat_data = next((c for c in cat_breakdown if c['category'] == cat_key), None)
                if cat_data:
                    resp = (
                        f"📊 **{cat_key.capitalize()} Expenses:**\n\n"
                        f"• Is mahine: **{self._fmt(cat_data['amount'])}**\n"
                        f"• Total kharche ka: {cat_data['percentage']}%\n"
                    )
                    if monthly_inc > 0:
                        resp += f"• Income ka: {cat_data['percentage_of_income']}%\n"
                    tips = {
                        'food': ["Ghar pe khana pakayein — 40% tak bachta hai", "Grocery list bana ke jayein", "Weekly meal prep karein"],
                        'transport': ["Carpooling try karein", "Public transport haftay mein 2-3 baar", "Qareeb ki jagah paidal jayein"],
                        'entertainment': ["Streaming services cinema se sasti hain", "Free events aur parks explore karein", "Friends ke sath ghar pe time spend karein"],
                        'shopping': ["24-hour rule — pehle sochein", "Discount/sale ka intezaar karein", "Zaroorat vs chahat ka farq samjhein"],
                        'utilities': ["AC 24-25°C pe rakhen", "LED bulbs use karein", "Paani waste na karein"],
                        'health': ["Preventive checkup regular rakhein", "Exercise se doctor visits kam hote hain", "Health insurance lo"],
                        'education': ["Online courses sasti hain", "Library resources free hain", "Group study se kitabein share karein"],
                    }
                    if cat_key in tips:
                        resp += f"\n**{cat_key.capitalize()} Kharcha Kam Karne ke Tips:**\n"
                        for tip in tips[cat_key]:
                            resp += f"• {tip}\n"
                else:
                    resp = f"📊 Is mahine {cat_key} category mein koi expense record nahi hai."
                return resp

        # ── Savings goals ─────────────────────────────────────────────────
        if any(w in q for w in ['goal', 'target', 'manzil', 'dream', 'khwab', 'kab tak', 'kitne din']):
            resp = "🎯 **Savings Goals ke liye Plan:**\n\n"
            if savings_pred.get('predictions'):
                resp += "**Projected Monthly Savings:**\n"
                for p in savings_pred['predictions'][:4]:
                    resp += f"• {p['month']}: {self._fmt(p['predicted_savings'])} (cumulative: {self._fmt(p['cumulative_savings'])})\n"
                resp += (
                    "\n**Common Goals Planning:**\n"
                    f"• 📱 Phone (₨80,000): {max(1, int(80000 / max(savings_pred['predicted_savings'],1)))} mahine\n"
                    f"• 🏍️ Bike (₨200,000): {max(1, int(200000 / max(savings_pred['predicted_savings'],1)))} mahine\n"
                    f"• ✈️ Trip (₨50,000): {max(1, int(50000 / max(savings_pred['predicted_savings'],1)))} mahine\n"
                    f"• 🏠 Down Payment (₨500,000): {max(1, int(500000 / max(savings_pred['predicted_savings'],1)))} mahine\n"
                )
            else:
                resp += "Income aur expenses add karein taake main aapke goals calculate kar sakun!"
            return resp

        # ── Current month summary ─────────────────────────────────────────
        if any(w in q for w in ['summary', 'total', 'is mahine', 'this month', 'current', 'abhi', 'overall', 'kitna kharcha']):
            resp = "📋 **Is Mahine ki Financial Summary:**\n\n"
            resp += f"• 💵 Income: {self._fmt(monthly_inc)}\n"
            resp += f"• 💸 Total Expenses: {self._fmt(total_exp)}\n"
            resp += f"• 💰 Net Savings: {self._fmt(max(monthly_inc - total_exp, 0))}\n"
            resp += f"• 📊 Savings Rate: {savings_rate:.0f}%\n"
            resp += f"• 🏆 Health Score: {health['score']}/100 ({health['grade']})\n"
            if cat_breakdown:
                resp += f"\n**Top Categories:**\n"
                for c in cat_breakdown[:3]:
                    resp += f"• {c['category'].capitalize()}: {self._fmt(c['amount'])} ({c['percentage']}%)\n"
            if analysis.get('insights'):
                resp += f"\n**AI Insights:**\n"
                for ins in analysis['insights'][:2]:
                    resp += f"• {ins}\n"
            return resp

        # ── Invest / mutual funds / growth ────────────────────────────────
        if any(w in q for w in ['invest', 'mutual fund', 'stocks', 'profit', 'grow', 'multiply', 'return']):
            saved = max(monthly_inc - total_exp, 0)
            resp = "📈 **Investment Advice — Pakistan ke Context Mein:**\n\n"
            if saved > 0:
                resp += f"Aap is mahine {self._fmt(saved)} bacha rahe hain. Iska ek hissa invest karein:\n\n"
            resp += (
                "**Beginners ke liye Options:**\n"
                "• 🏦 **National Savings** — Government-backed, 15-20% annual return, risk-free\n"
                "• 📊 **Mutual Funds** (Meezan, UBL, MCB) — 12-18% average return, start from ₨5,000\n"
                "• 💰 **Defense Savings Certificates** — 3-10 saal, guaranteed return\n"
                "• 📱 **Roshan Digital Account** — NRPs ke liye, online kholein\n\n"
                "**Golden Rule:**\n"
                "• Pehle emergency fund (3 mahine ka kharcha)\n"
                "• Phir high-interest debt clear karein\n"
                "• Phir invest karein — 10-15% income se shuru karein\n"
            )
            return resp

        # ── Default: full financial summary ──────────────────────────────
        resp = "💬 **Aapki Financial Overview:**\n\n"
        if monthly_inc > 0:
            resp += f"📊 Income: {self._fmt(monthly_inc)} | Expenses: {self._fmt(total_exp)} | Savings: {savings_rate:.0f}%\n\n"
        if analysis.get('insights'):
            resp += "**AI Insights:**\n"
            for ins in analysis['insights'][:3]:
                resp += f"• {ins}\n"
        if recommendations:
            resp += "\n**Top Recommendations:**\n"
            for rec in recommendations[:3]:
                resp += f"• {rec}\n"
        resp += "\n💬 _Koi specific sawal poochein jaise: 'paisa kaise bachayein', 'health score', 'budget tips', ya 'investment advice'_"
        return resp
