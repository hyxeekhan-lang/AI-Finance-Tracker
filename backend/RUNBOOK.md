# AI Finance Tracker PRO Subscription — Runbook

## Table of Contents

1. [Deployment](#deployment)
2. [Environment Variables](#environment-variables)
3. [Database Migrations](#database-migrations)
4. [Payment Provider Setup](#payment-provider-setup)
5. [Monitoring & Maintenance](#monitoring--maintenance)
6. [Troubleshooting](#troubleshooting)
7. [Admin Operations](#admin-operations)

---

## Deployment

### Prerequisites

- Python 3.11+
- Django 4.2.7
- PostgreSQL
- Node.js 18+ (for frontend)

### Build & Deploy (Vercel)

```bash
# Backend
cd backend
python -m pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate
vercel --prod

# Frontend
cd frontend
npm run build
vercel --prod
```

### Local Development

```bash
cd backend
source .venv/bin/activate  # or .venv/Scripts/activate on Windows
python manage.py migrate
python manage.py runserver

cd frontend
npm install
npm run dev
```

---

## Environment Variables

### Backend (.env)

| Variable | Required | Description |
|----------|----------|-------------|
| `SECRET_KEY` | Yes | Django secret key |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `STRIPE_SECRET_KEY` | No | Stripe API key (if Stripe enabled) |
| `STRIPE_WEBHOOK_SECRET` | No | Stripe webhook signing secret |
| `LEMONSQUEEZY_API_KEY` | No | Lemon Squeezy API key |
| `LEMONSQUEEZY_WEBHOOK_SECRET` | No | Lemon Squeezy webhook secret |
| `RAAST_MERCHANT_ID` | No | Raast merchant ID |
| `RAAST_SECRET_KEY` | No | Raast secret key |
| `TURNSTILE_SECRET_KEY` | No | Cloudflare Turnstile for registration |
| `RESEND_API_KEY` | No | Email verification service |
| `DEBUG` | No | Default: False |

### Frontend (.env)

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend API URL |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile public key |

---

## Database Migrations

```bash
# Always run migrations before deploying
python manage.py migrate --plan

# If migration needed
python manage.py migrate

# Create new migration
python manage.py makemigrations users
```

### Key Migrations

- `0010_subscription_trial_ends_at_alter_subscription_status` — Adds `trial_ends_at` field and `trialing` status
- `0007_payment_provider_fields` — Adds provider abstraction fields
- `0005_payment_system` — Initial subscription/payment system

---

## Payment Provider Setup

### Stripe

1. Create account at [stripe.com](https://stripe.com)
2. Set `STRIPE_SECRET_KEY` in env
3. Configure webhook endpoint:
   - URL: `https://api.ai-finance.pk/api/payments/webhook/stripe/`
   - Events: `checkout.session.completed`, `invoice.payment_succeeded`, `customer.subscription.deleted`
4. Set `STRIPE_WEBHOOK_SECRET` from webhook signing secret

### Lemon Squeezy

1. Create account at [lemonsqueezy.com](https://lemonsqueezy.com)
2. Set `LEMONSQUEEZY_API_KEY` in env
3. Configure webhook endpoint:
   - URL: `https://api.ai-finance.pk/api/payments/webhook/lemon-squeezy/`
   - Events: `order_completed`, `subscription_created`, `subscription_cancelled`
4. Set `LEMONSQUEEZY_WEBHOOK_SECRET` from webhook signing secret

### Raast (Pakistan)

1. Register with State Bank of Pakistan's Raast system
2. Set `RAAST_MERCHANT_ID` and `RAAST_SECRET_KEY` in env
3. Configure callback URL for payment confirmations

### Manual

- Always available for admin processing
- Admin can mark payments as completed via Django admin
- No external webhook needed

---

## Monitoring & Maintenance

### Daily Tasks

```bash
# Check for expired trials/subscriptions
python manage.py expire_subscriptions

# This should be scheduled via cron or Celery beat
```

### Cron Setup (Production)

```bash
# Run every hour at 15 minutes past
15 * * * * cd /app/backend && python manage.py expire_subscriptions >> /var/log/ai-finance/cron.log 2>&1
```

### Health Check

```bash
# Check subscription states
python manage.py shell -c "
from django.contrib.auth import get_user_model
from users.payment_models import Subscription
User = get_user_model()
print('Total users:', User.objects.count())
print('Active subs:', Subscription.objects.filter(status='active').count())
print('Trialing subs:', Subscription.objects.filter(status='trialing').count())
print('Expired subs:', Subscription.objects.filter(status='expired').count())
"
```

### Webhook Monitoring

```bash
python manage.py shell -c "
from users.payment_models import WebhookEvent
recent = WebhookEvent.objects.filter(processed=False).count()
print(f'Unprocessed webhooks: {recent}')
"
```

---

## Troubleshooting

### Issue: Webhooks not updating subscriptions

**Diagnosis:**
1. Check WebhookEvent table for unprocessed events:
   ```sql
   SELECT * FROM webhook_events WHERE processed = false ORDER BY created_at DESC LIMIT 10;
   ```
2. Check provider dashboard for delivery failures
3. Verify webhook secret is correct

**Resolution:**
- Re-send webhook from provider dashboard (idempotency handles replays)
- Check logs for `VerificationService` errors
- Verify provider credentials in settings

### Issue: User can't access Pro features despite paying

**Diagnosis:**
1. Check subscription status:
   ```python
   user = User.objects.get(email="user@example.com")
   print(user.subscription.status)
   print(user.subscription.expires_at)
   print(user.is_pro_active)
   ```
2. Check if subscription exists:
   ```python
   Subscription.objects.filter(user=user).exists()
   ```

**Resolution:**
- Use admin endpoint to activate: POST `/api/admin/users/{id}/toggle-pro/`
- Check webhook was processed successfully
- Verify payment amount matches plan price

### Issue: Trial not starting on registration

**Diagnosis:**
1. Check if user is trial-eligible:
   ```python
   user.is_trial_eligible  # Must be True
   ```
2. Check RegisterView logs for exceptions in trial auto-start

**Resolution:**
- Trial auto-start errors are caught and logged — check backend logs
- Admin can manually start trial via `/api/admin/users/{id}/trial/start/`

### Issue: Invoice not generated after payment

**Diagnosis:**
1. Check if payment is marked completed:
   ```python
   payment = Payment.objects.filter(user=user, status='completed').first()
   print(payment.invoice)  # Should exist
   ```

**Resolution:**
- Only generated for Pro/Team plans
- Check VerificationService logs
- Manual invoice generation: `python manage.py shell` + `VerificationService._generate_invoice(payment)`

---

## Admin Operations

### Django Admin

Access `/admin/` and log in as superuser.

**Models registered:**
- User
- Subscription
  - Filter by: plan, status, provider
  - Actions: Activate, Cancel, Extend, Mark Expired
- Payment
  - Filter by: status, provider, plan
  - Actions: Mark Completed, Mark Failed, Generate Invoice

### API Endpoints (Admin)

All require `is_staff=True` (or `is_superuser=True`).

#### Start Trial
```
POST /api/admin/users/{user_id}/trial/start/
{
  "plan": "pro"
}
```

#### Extend Trial
```
POST /api/admin/users/{user_id}/trial/extend/
{
  "days": 7
}
```

#### End Trial
```
POST /api/admin/users/{user_id}/trial/end/
```

#### Toggle Pro Status
```
POST /api/admin/users/{user_id}/toggle-pro/
{
  "plan": "pro",        # or "team" or "free"
  "provider": "manual"  # optional, default "manual"
}
```

### CLI Commands

```bash
# Expire trials and subscriptions past their end date
python manage.py expire_subscriptions

# Reset a user's subscription (testing only)
python manage.py reset_subscription user@example.com

# Send trial expiration notifications
python manage.py send_trial_notifications
```

---

## Testing

```bash
# Run subscription tests
python manage.py test users.tests_subscription -v 2

# Run all tests
python manage.py test -v 2

# Coverage
coverage run -m pytest && coverage report
```

### Key Test Cases

| Test | Description |
|------|-------------|
| `test_start_trial_creates_trialing_subscription` | Trial starts correctly |
| `test_registration_starts_trial_for_new_user` | Auto-start on registration |
| `test_is_pro_active_false_for_expired` | Expired subs blocked |
| `test_all_ai_views_gate_free_users` | AI views return 402 |
| `test_trial_user_not_blocked_by_402` | Trial users have Pro access |
| `test_invoice_created_on_paid_webhook` | Invoices generated |
| `test_invoice_idempotent` | No duplicate invoices |
| `test_duplicate_event_returns_duplicate_flag` | Webhook idempotency |

---

## Recovery Procedures

### Restore from Backup

```bash
# PostgreSQL
pg_restore -d ai_finance_production_backup_$(date +%F).sql

# Re-run migrations (no-op for existing)
python manage.py migrate --fake-initial
```

### Rollback Migration

```bash
# Rollback one migration
python manage.py migrate users 0009_walletconnectconfig_walletconnectlog

# Then fix and re-apply
python manage.py migrate users
```

### Emergency: All Users Locked Out

```python
# Via Django shell
python manage.py shell -c "
from django.contrib.auth import get_user_model
from users.models import User
for u in User.objects.all():
    u.is_pro = True
    u.save(update_fields=['is_pro'])
print('Emergency: All users set to is_pro=True')
"
```

> Note: This is a temporary measure. Investigate root cause and revert after resolving.