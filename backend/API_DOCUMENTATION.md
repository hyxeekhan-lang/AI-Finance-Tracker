# AI Finance Tracker — API Documentation

**Version:** 1.0.0
**Base URL (local):** `http://localhost:8000/api`
**Base URL (prod):** `https://your-domain.vercel.app/api` *(set after deploy)*

---

## Table of Contents
1. [Overview](#overview)
2. [Authentication](#authentication)
3. [Health](#health)
4. [Auth Endpoints](#auth-endpoints)
5. [Tools — Zakat Calculator](#tools--zakat-calculator)
6. [Tools — Currency Converter](#tools--currency-converter)
7. [Tools — Usage Analytics](#tools--usage-analytics)
8. [Error Codes](#error-codes)
9. [Quick Start (cURL)](#quick-start-curl)

---

## Overview

The AI Finance Tracker API is a REST API built with Django REST Framework.
It powers the frontend SPA (React + Vite). All responses are JSON.

**Content-Type:** `application/json` for all requests and responses.

**Protected routes** require a JWT access token:
```
Authorization: Bearer <access_token>
```

**Public routes** (no token needed) are marked with 🔓.

---

## Authentication

The API uses **JWT (SimpleJWT)**.

1. **Login** → receive `access` + `refresh` tokens.
2. Send `access` token in `Authorization: Bearer` header on every protected request.
3. When `access` expires (~5 min), call `/auth/token/refresh/` with the `refresh` token
   to get a new `access` token.
4. **Logout** blacklists the `refresh` token.

> The frontend (`src/services/api.ts`) handles token attach + auto-refresh automatically.

---

## Health

### `GET /health/` 🔓
Health check.

**Response 200:**
```json
{
  "status": "ok",
  "timestamp": "2026-08-21T14:22:41.564362+00:00",
  "service": "AI Finance Tracker API"
}
```

---

## Auth Endpoints

### `POST /auth/register/` 🔓
Register a new user.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "Str0ngPass!",
  "password2": "Str0ngPass!",
  "first_name": "Ali",
  "last_name": "Khan",
  "phone": "+923001234567",
  "currency": "PKR",
  "referral_code": "optional"
}
```
**Response 201:** user object.
**Response 400:** validation error (e.g. passwords mismatch).

---

### `POST /auth/login/` 🔓
Login — returns JWT pair.

**Request:**
```json
{ "email": "user@example.com", "password": "Str0ngPass!" }
```
**Response 200:**
```json
{
  "access": "eyJhbGciOiJIUzI1NiIs...",
  "refresh": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": "uuid", "email": "user@example.com", "...": "..." }
}
```
**Response 401:** invalid credentials.

---

### `POST /auth/token/refresh/` 🔓
Refresh an expired access token.

**Request:** `{ "refresh": "<refresh_token>" }`
**Response 200:** `{ "access": "<new_access_token>" }`

---

### `POST /auth/logout/`
Blacklist the refresh token.

**Request:** `{ "refresh": "<refresh_token>" }`
**Response 205:** logged out.

---

### `GET /auth/profile/`
Get current user profile.
**Response 200:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "first_name": "Ali",
  "last_name": "Khan",
  "full_name": "Ali Khan",
  "phone": "+923001234567",
  "currency": "PKR",
  "is_verified": true,
  "is_pro": false,
  "created_at": "2026-01-01T00:00:00Z"
}
```

### `PATCH /auth/profile/`
Update profile.
**Request:** `{ "first_name": "Ali", "last_name": "Khan", "phone": "...", "currency": "PKR", "avatar": "url" }`
**Response 200:** updated user object.

### `POST /auth/change-password/`
**Request:** `{ "old_password": "...", "new_password": "...", "new_password2": "..." }`
**Response 200:** success. **Response 400:** validation error.

### Other auth routes
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/forgot-password/` | Request password reset email |
| `POST` | `/auth/verify-otp/` | Verify OTP |
| `POST` | `/auth/verify-email/` | Verify email (token) |
| `POST` | `/auth/resend-verification/` | Resend verification email |
| `POST` | `/auth/reset-password/` | Reset password |
| `GET` | `/auth/notifications/` | List notifications |
| `POST` | `/auth/notifications/mark-read/` | Mark all read |
| `POST` | `/auth/notifications/{id}/mark-read/` | Mark one read |
| `GET` | `/auth/dashboard/stats/` | Dashboard stats |
| `POST` | `/auth/reset-data/` | Nuclear reset (body: `{"confirm":"RESET"}`) |
| `GET` | `/auth/streak/` | Streak info |
| `POST` | `/auth/streak/` | Punch daily streak |
| `GET` | `/auth/weekly-summary/` | Weekly summary |
| `GET` | `/auth/badges/` | Earned badges |

---

## Tools — Zakat Calculator

All Zakat routes are **protected** (require login).

### `GET /tools/zakat/`
List all saved calculations (newest first).

**Response 200:**
```json
[
  {
    "id": "uuid",
    "cash": "100000.00",
    "bank_balance": "50000.00",
    "gold_value": "200000.00",
    "silver_value": "0.00",
    "investments": "0.00",
    "business_assets": "0.00",
    "liabilities": "0.00",
    "silver_rate": "3200.00",
    "total_assets": "350000.00",
    "net_wealth": "350000.00",
    "nisab_threshold": "1959552.00",
    "is_eligible": false,
    "zakat_due": "0.00",
    "created_at": "2026-08-21T14:30:00Z"
  }
]
```

### `POST /tools/zakat/`
Save a calculation. The server **auto-computes** `total_assets`, `net_wealth`,
`nisab_threshold`, `is_eligible`, `zakat_due`.

**Request:**
```json
{
  "cash": 100000,
  "bank_balance": 50000,
  "gold_value": 200000,
  "silver_value": 0,
  "investments": 0,
  "business_assets": 0,
  "liabilities": 0,
  "silver_rate": 3200
}
```
**Response 201:** the saved object (with computed fields).
**Response 400:** validation error (e.g. `silver_rate` must be > 0).

**Calculation logic (server-side):**
```
total_assets  = cash + bank + gold + silver + investments + business
net_wealth    = max(total_assets - liabilities, 0)
nisab         = 612.36 × silver_rate          # silver nisab (lower threshold)
is_eligible   = net_wealth >= nisab
zakat_due     = net_wealth × 0.025 if eligible else 0
```

### `GET /tools/zakat/latest/`
Get the most recent calculation (used to auto-restore the form on page load).
**Response 200:** calculation object. **Response 404:** no calculations yet.

### `POST /tools/zakat/calculate/`
Calculate on the fly **without saving** (real-time calculator).

**Request:**
```json
{
  "cash": 100000, "bank": 50000, "gold": 200000, "silver": 0,
  "investments": 0, "business": 0, "liabilities": 0, "silver_rate": 3200
}
```
**Response 200:**
```json
{
  "total_assets": 350000.0,
  "net_wealth": 350000.0,
  "nisab_threshold": 1959552.0,
  "is_eligible": false,
  "zakat_due": 0.0,
  "silver_rate_used": 3200.0
}
```

---

## Tools — Currency Converter

### `GET /tools/currency/rates/` 🔓
Live exchange rates vs USD (public, no auth).

**Response 200:**
```json
{
  "base": "USD",
  "rates": { "USD": 1, "PKR": 277.76, "EUR": 0.856, "GBP": 0.733, "...": "..." },
  "updated": 1787270551,
  "cached": false
}
```
> `cached: true` means fallback rates are being used (external API unavailable).

### `GET /tools/currency-preference/` *(protected)*
Get the user's saved currency preferences.
**Response 200:**
```json
{
  "base_currency": "USD",
  "target_currency": "PKR",
  "favorite_currencies": ["USD", "EUR", "SAR", "AED"],
  "updated_at": "2026-08-21T14:30:00Z",
  "created_at": "2026-01-01T00:00:00Z"
}
```

### `PUT /tools/currency-preference/` *(protected)*
Save / replace preferences.

**Request:**
```json
{
  "base_currency": "USD",
  "target_currency": "PKR",
  "favorite_currencies": ["USD", "EUR", "SAR", "AED"]
}
```
- `base_currency` & `target_currency` must be **3-letter ISO 4217** codes.
- `favorite_currencies` must be a list of 3-letter codes.
**Response 200:** saved preference. **Response 400:** invalid currency code.

### `PATCH /tools/currency-preference/` *(protected)*
Partially update preferences (send only the fields you want to change).
**Response 200:** updated preference.

---

## Tools — Usage Analytics

### `POST /tools/tool-usage/` *(protected)*
Track tool usage (lightweight analytics — no sensitive data stored).

**Request:**
```json
{
  "tool_name": "zakat",
  "action": "calculate",
  "metadata": { "source": "dashboard" }
}
```
**Response 201:** `{ "status": "recorded" }`
**Response 400:** validation error.

---

## Error Codes

| Status | Meaning |
|--------|---------|
| `200` / `201` | Success |
| `205` | Logged out (logout) |
| `400` | Validation error (check response body) |
| `401` | Unauthorized — missing/invalid/expired token |
| `403` | Forbidden — not enough permission (e.g. non-staff admin route) |
| `404` | Not found (e.g. no zakat calculation yet) |
| `500` | Server error |

**Typical 401 body:**
```json
{ "detail": "Authentication credentials were not provided." }
```

---

## Quick Start (cURL)

```bash
# 1. Health (public)
curl http://localhost:8000/api/health/

# 2. Register
curl -X POST http://localhost:8000/api/auth/register/ \
  -H "Content-Type: application/json" \
  -d '{"email":"u@e.com","password":"Str0ngPass!","password2":"Str0ngPass!"}'

# 3. Login → copy access token
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"email":"u@e.com","password":"Str0ngPass!"}' | python -c "import sys,json;print(json.load(sys.stdin)['access'])")

# 4. Save a zakat calculation (protected)
curl -X POST http://localhost:8000/api/tools/zakat/ \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"cash":100000,"bank_balance":50000,"gold_value":200000,"silver_rate":3200}'

# 5. Get latest (protected)
curl http://localhost:8000/api/tools/zakat/latest/ \
  -H "Authorization: Bearer $TOKEN"

# 6. Public currency rates
curl http://localhost:8000/api/tools/currency/rates/
```

---

## Related Files
- **OpenAPI spec:** `backend/openapi.yaml`
- **Frontend API client:** `frontend/src/services/api.ts`
- **Tools backend:** `backend/tools/` (models, serializers, views, urls)
