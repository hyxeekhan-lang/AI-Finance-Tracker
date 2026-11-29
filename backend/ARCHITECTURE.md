# AI Finance Tracker — PRO Subscription System Architecture

## Overview

This document describes the architecture of the PRO subscription system for the AI Finance Tracker application. The system implements a three-tier model (Free / Pro / Team) with a 14-day free trial, provider-agnostic payment abstraction, and comprehensive access control.

---

## System Components

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           AI FINANCE TRACKER                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐                   │
│  │   FRONTEND   │    │   BACKEND    │    │  EXTERNAL    │                   │
│  │  (React/Vite)│◄──►│  (Django)    │◄──►│  PROVIDERS   │                   │
│  └──────────────┘    └──────────────┘    └──────────────┘                   │
│         │                   │                     │                          │
│         │                   │                     │                          │
│  ┌──────▼──────┐    ┌──────▼──────┐    ┌─────────▼─────────┐               │
│  │ Zustand     │    │ JWT Auth    │    │ Stripe          │               │
│  │ Store       │    │ (SimpleJWT) │    │ Lemon Squeezy   │               │
│  └─────────────┘    └─────────────┘    │ Raast           │               │
│                                        │ Manual (Admin)  │               │
│                                        └─────────────────┘               │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Data Models

### User Model (`users/models.py`)

```python
User {
  id: UUID (PK)
  email: EmailField (unique)
  first_name: CharField
  last_name: CharField
  is_pro: BooleanField (legacy flag)
  pro_since: DateTimeField (legacy)
  subscription: OneToOne → Subscription
  ...
}
```

**Tier Helper Properties:**
- `is_pro_active` — Primary check for Pro/Team access (includes active trial)
- `is_trial_eligible` — New users within 14 days, never had Pro
- `subscription_plan` — Returns 'free', 'pro', or 'team'
- `get_usage_limits()` — Returns dict of limits for current tier
- `check_limit(feature, count)` — Validates usage against limits

### Subscription Model (`users/payment_models.py`)

```python
Subscription {
  id: UUID (PK)
  user: OneToOne → User
  plan: free | pro | team
  status: active | cancelled | expired | pending | trialing
  provider: CharField (stripe, lemon_squeezy, raast, manual)
  provider_subscription_id: CharField
  started_at: DateTimeField (auto_now_add)
  expires_at: DateTimeField (for paid plans)
  trial_ends_at: DateTimeField (for trialing status)
  cancel_reason: TextField
  created_at, updated_at: DateTimeFields
}
```

**Key Properties:**
- `is_active` — Read-only check (active + valid expiry OR trialing + valid trial_ends_at)
- `is_trial` — True if status == 'trialing'
- `days_until_trial_ends` — Days remaining in trial

**Methods:**
- `start_trial(plan='pro', days=14)` — Initiates trial, sets user.is_pro=True
- `activate(plan, provider, provider_subscription_id, days=30)` — Activates paid plan
- `renew(days=30)` — Extends active subscription
- `cancel(reason)` — Cancels subscription

### Payment Model (`users/payment_models.py`)

```python
Payment {
  id: UUID (PK)
  user: FK → User
  subscription: FK → Subscription (nullable)
  amount, currency: DecimalField
  payment_method: card | jazzcash | easypaise | bank_transfer | raast | wallet | online
  status: pending | completed | failed | refunded | cancelled | expired
  provider: CharField (stripe, lemon_squeezy, raast, manual)
  order_id: CharField (unique, for idempotency)
  provider_transaction_id: CharField
  redirect_url: URLField
  webhook_verified: BooleanField
  plan: free | pro | team
  created_at, completed_at, refunded_at: DateTimeFields
}
```

### Invoice Model (`users/payment_models.py`)

```python
Invoice {
  id: UUID (PK)
  user: FK → User
  payment: OneToOne → Payment
  invoice_number: CharField (unique, format: INV-{user_id_hex}-{date}-{uuid_hex})
  pdf_url: URLField
  created_at: DateTimeField
}
```

### WebhookEvent Model (`users/payment_models.py`)

```python
WebhookEvent {
  id: UUID (PK)
  provider: CharField
  event_id: CharField
  event_type: CharField
  payload: JSONField
  processed: BooleanField
  created_at, processed_at: DateTimeFields
  
  UNIQUE constraint: (provider, event_id) — ensures idempotency
}
```

---

## Service Layer

### SubscriptionService (`users/payment_service.py`)

```python
class SubscriptionService:
    @staticmethod
    def start_trial(user, plan='pro') → Subscription
    @staticmethod
    def activate(user, plan, provider='manual', provider_subscription_id='', days=30) → Subscription
    @staticmethod
    def deactivate(user) → bool
    @staticmethod
    def get_subscription_status(user) → dict
```

**Key Behaviors:**
- `start_trial` — Idempotent: returns existing trialing sub; skipped if user already has active/paid plan
- `activate` — Extends from existing expiry if renewal, else from now
- `get_subscription_status` — Returns unified dict: `plan`, `status`, `is_pro`, `is_trial`, `days_remaining`, `trial_ends_at`, `expires_at`, `provider`

### PaymentService (`users/payment_service.py`)

```python
class PaymentService:
    @staticmethod
    def create_payment(user, plan, provider, payment_method, amount, currency='PKR', ...) → Payment
    @staticmethod
    def get_redirect_url(payment) → str
    @staticmethod
    def handle_webhook(provider, payload) → dict
```

### VerificationService (`users/payment_service.py`)

```python
class VerificationService:
    @staticmethod
    def verify_and_fulfil(provider, payload) → dict
    
    # Internal: called after successful payment verification
    def _fulfil(payment) → dict
    def _generate_invoice(payment) → Invoice
```

**Invoice Generation:**
- Format: `INV-{user_id_hex[:8]}-{YYYYMMDD}-{uuid_hex[:8]}`
- Only generated for Pro/Team plans on successful payment
- Stored as `Invoice` record linked to `Payment`

---

## Provider Abstraction (`users/payment_providers/`)

```
payment_providers/
├── __init__.py          # get_provider(name) → BasePaymentProvider
├── base.py              # Abstract BasePaymentProvider
├── stripe_provider.py   # Stripe implementation
├── lemon_squeezy_provider.py  # Lemon Squeezy implementation
├── raast_provider.py    # Raast implementation
└── manual_provider.py   # Admin manual processing
```

**Base Interface:**
```python
class BasePaymentProvider:
    def create_payment(self, user, plan, amount, currency, ...) → Payment
    def get_redirect_url(self, payment) → str
    def verify_webhook(self, payload, signature) → bool
    def parse_webhook(self, payload) → dict  # Returns {order_id, status, amount, ...}
```

**Configuration (settings.py):**
```python
PAYMENT_PROVIDERS = {
    'stripe': {
        'enabled': True,
        'secret_key': env('STRIPE_SECRET_KEY'),
        'webhook_secret': env('STRIPE_WEBHOOK_SECRET'),
    },
    'lemon_squeezy': {
        'enabled': True,
        'api_key': env('LEMONSQUEEZY_API_KEY'),
        'webhook_secret': env('LEMONSQUEEZY_WEBHOOK_SECRET'),
    },
    'raast': {
        'enabled': True,
        'merchant_id': env('RAAST_MERCHANT_ID'),
        'secret_key': env('RAAST_SECRET_KEY'),
    },
    'manual': {'enabled': True},  # Always available for admin
}
```

---

## Access Control

### ProRequiredMixin (`ai_module/views.py`)

```python
class ProRequiredMixin:
    def check_pro_access(self, request) → tuple[bool, dict]:
        # Uses user.is_pro_active property
        # Returns 402 with upgrade info if not Pro
```

**402 Response Format:**
```json
{
  "error": "Pro subscription required",
  "code": "PRO_REQUIRED",
  "upgrade_url": "/pricing",
  "current_plan": "free",
  "is_trial": false,
  "days_remaining": 0,
  "trial_ends_at": null
}
```

### Usage Limit Enforcement

Applied in `perform_create()` of viewsets:

```python
# transactions/views.py
def perform_create(self, serializer):
    allowed, msg = self.request.user.check_limit('transactions_monthly', 
                                                 self.get_monthly_count())
    if not allowed:
        raise PermissionDenied(msg)
    serializer.save(user=self.request.user)
```

**Free Tier Limits:**
- `transactions_monthly`: 50
- `budgets`: 3
- `savings_goals`: 1
- `ai_features`: False
- `export`: False
- `reports`: False
- `receipt_scans_monthly`: 0

**Pro/Team Tier:** All limits `None` (unlimited), all features `True`

---

## Trial Flow

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│  Register   │────►│ Auto-start   │────►│ 14-day Trial    │
│  (new user) │     │ trial if     │     │ (trialing)      │
└─────────────┘     │ eligible     │     └────────┬────────┘
                    └──────────────┘              │
                                                   ▼
                    ┌──────────────┐     ┌─────────────────┐
                    │ Trial Ends   │────►│ Status → expired│
                    │ (auto or     │     │ is_pro_active=F │
                    │ admin)       │     │ 402 on AI views │
                    └──────────────┘     └────────┬────────┘
                                                   │
                    ┌──────────────┐     ┌────────▼────────┐
                    │ Upgrade to   │◄────│ Pricing Page    │
                    │ Pro/Team     │     │ (upgrade_url)   │
                    └──────────────┘     └─────────────────┘
```

---

## Webhook Processing (Idempotent)

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ Provider sends  │────►│ WebhookEvent     │────►│ Check UNIQUE     │
│ webhook         │     │ create attempt   │     │ (provider,       │
└─────────────────┘     └──────────────────┘     │  event_id)       │
                                                 └────────┬─────────┘
                                                          │
                              ┌───────────────────────────┼───────────┐
                              ▼                           ▼           ▼
                     ┌─────────────────┐         ┌─────────────────┐  ┌─────────┐
                     │ New event       │         │ Duplicate event │  │ Error   │
                     │ processed=True  │         │ returned,       │  │ 500/400 │
                     │ → fulfilment    │         │ processed=False │  │         │
                     │ → invoice gen   │         └─────────────────┘  └─────────┘
                     └─────────────────┘
```

---

## Admin Endpoints (`users/views.py`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/admin/users/{id}/trial/start/` | POST | Start trial for user |
| `/api/admin/users/{id}/trial/extend/` | POST | Extend trial (days param) |
| `/api/admin/users/{id}/trial/end/` | POST | End trial immediately |
| `/api/admin/users/{id}/toggle-pro/` | POST | Manual Pro upgrade/downgrade |

All require `is_staff=True`.

---

## Frontend Integration

### Pricing Page (`frontend/src/pages/PricingPage.tsx`)

- Schema.org `Product` / `Offer` markup for SEO
- Three tiers: Free, Pro (₨499/mo), Team (₨999/mo)
- Feature comparison table
- "Start Free Trial" CTA for new users
- "Upgrade" button for existing users

### Zustand Store (`frontend/src/store/useSubscription.ts`)

```typescript
interface SubscriptionState {
  plan: 'free' | 'pro' | 'team';
  status: 'active' | 'trialing' | 'expired' | 'cancelled';
  trialEndsAt: string | null;
  expiresAt: string | null;
  isProActive: boolean;
  daysRemaining: number;
  limits: UsageLimits;
  // Actions
  fetchStatus: () => Promise<void>;
  checkLimit: (feature: string, count: number) => { allowed: boolean; message: string };
}
```

### Pro Feature Badges

Applied to AI feature pages:
- `AIInsightsPage` — "Pro Feature" badge
- `FinancialHealthPage` — "Pro Feature" badge  
- `MoneyLeaksPage` — "Pro Feature" badge
- `MonthlyReviewPage` — "Pro Feature" badge
- `ScanReceiptPage` — "Pro Feature" badge

Each shows upgrade prompt with `upgrade_url` from 402 response.

---

## Database Schema Diagram

```
┌──────────────┐       ┌──────────────────┐       ┌─────────────┐
│    User      │◄─────►│   Subscription   │       │   Payment   │
├──────────────┤  1:1  ├──────────────────┤  1:N  ├─────────────┤
│ id (PK)      │       │ id (PK)          │       │ id (PK)     │
│ email        │       │ user_id (FK,UQ)  │◄──────│ user_id (FK)│
│ is_pro       │       │ plan             │       │ sub_id (FK) │
│ pro_since    │       │ status           │       │ amount      │
│ ...          │       │ provider         │       │ status      │
└──────────────┘       │ provider_sub_id  │       │ provider    │
                       │ expires_at       │       │ order_id    │
                       │ trial_ends_at    │       │ webhook_vfy │
                       └────────┬─────────┘       └──────┬──────┘
                                │                      │
                       ┌────────▼─────────┐       ┌─────▼──────────┐
                       │     Invoice      │       │  WebhookEvent  │
                       ├──────────────────┤       ├────────────────┤
                       │ id (PK)          │       │ id (PK)        │
                       │ user_id (FK)     │       │ provider       │
                       │ payment_id (FK,UQ)│      │ event_id       │
                       │ invoice_number   │       │ (UQ w/provider)│
                       │ pdf_url          │       │ payload (JSON) │
                       └──────────────────┘       │ processed      │
                                                  └────────────────┘
```

---

## Security Considerations

1. **Provider secrets** — Stored in environment variables, never in code
2. **Webhook verification** — Each provider implements signature validation
3. **Idempotency** — `WebhookEvent` unique constraint prevents double-processing
4. **Admin endpoints** — Require `is_staff`, audit-logged
5. **Trial eligibility** — Server-side only, cannot be spoofed from frontend
6. **Payment amounts** — Verified against expected plan prices in webhook handler

---

## Deployment Notes

- Run migrations: `python manage.py migrate`
- Set provider env vars in production
- Configure webhook URLs in provider dashboards
- Run `python manage.py expire_subscriptions` periodically (management command)

---

## Version History

- v1.0 (2026-08-28): Initial PRO subscription system with 3 tiers, trial, provider abstraction, invoicing, admin management, and full test coverage.