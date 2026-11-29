<p align="center">
  <img src="frontend/public/logo-readme.png" alt="AI Finance Tracker logo" width="92">
</p>

<h1 align="center">AI Finance Tracker</h1>

<p align="center">
  A full-stack personal finance platform for tracking income, expenses, budgets, savings, and financial health in PKR.
</p>

<p align="center">
  <a href="https://aifinancepk.site">Live application</a> ·
  <a href="https://backend-jade-eight-14.vercel.app/">API health</a> ·
  <a href="backend/API_DOCUMENTATION.md">API documentation</a>
</p>

<p align="center">
  React 18 · TypeScript · Vite · Django REST Framework · PostgreSQL/SQLite
</p>

## Marketing site preview

These are public marketing-page screenshots from the app. No private account data is included.

<p align="center">
  <img src="frontend/public/uptodown-screenshots/home.png" alt="AI Finance Tracker home page" width="250">
  <img src="frontend/public/uptodown-screenshots/pricing.png" alt="AI Finance Tracker pricing page" width="250">
  <img src="frontend/public/uptodown-screenshots/about.png" alt="AI Finance Tracker about page" width="250">
</p>

## Finance app screenshots

The following captures show the actual dashboard and feature screens. Profile details have been redacted; the displayed finance views contain no saved transaction data.

<table>
  <tr>
    <td align="center">
      <a href="frontend/public/screenshots/dashboard-overview.png"><img src="frontend/public/screenshots/dashboard-overview.png" alt="AI Finance Tracker dashboard overview" width="480"></a><br>
      <strong>Dashboard overview</strong>
    </td>
    <td align="center">
      <a href="frontend/public/screenshots/budget-planning.png"><img src="frontend/public/screenshots/budget-planning.png" alt="Budget planning and alerts" width="480"></a><br>
      <strong>Budget planning</strong>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="frontend/public/screenshots/ai-insights.png"><img src="frontend/public/screenshots/ai-insights.png" alt="AI financial insights" width="480"></a><br>
      <strong>AI insights</strong>
    </td>
    <td align="center">
      <a href="frontend/public/screenshots/voice-finance.png"><img src="frontend/public/screenshots/voice-finance.png" alt="Voice finance entry screen" width="480"></a><br>
      <strong>Voice finance</strong>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="frontend/public/screenshots/receipt-scanner.png"><img src="frontend/public/screenshots/receipt-scanner.png" alt="AI receipt scanner" width="480"></a><br>
      <strong>Receipt scanner</strong>
    </td>
    <td align="center">
      <a href="frontend/public/hero-dashboard.svg"><img src="frontend/public/hero-dashboard.svg" alt="Privacy-safe sample dashboard illustration" width="480"></a><br>
      <strong>Sample dashboard illustration</strong>
    </td>
  </tr>
</table>

## Overview

AI Finance Tracker is a responsive finance-management application designed around the way people manage money in Pakistan. It brings day-to-day transactions, budgets, savings goals, reports, and practical finance tools into one interface, with PKR as a first-class currency.

The project is split into a TypeScript single-page application and a Django REST API. The API provides authenticated finance features, while the frontend handles navigation, visualizations, forms, and API communication.

## Product capabilities

- **Personal finance:** record income and expenses, organize transactions, and review balances and cash flow.
- **Budgets and savings:** set category budgets, track spending progress, and monitor savings goals.
- **Reports and insights:** review trends, financial-health metrics, forecasts, and spending patterns.
- **Finance tools:** receipt scanning, statement/CSV import, bill splitting, debt tracking, committee tracking, currency tools, and Zakat calculations.
- **Planning:** recurring transactions, reminders, calendar views, net-worth tracking, and monthly reviews.
- **Account management:** registration, email verification, login, password recovery, profile settings, and JWT-based API sessions.
- **Progressive web app:** installable web experience with offline-related support and mobile-friendly layouts.
- **Optional integrations:** payment-provider, email, Firebase, WhatsApp, and notification integrations are configurable and require their own credentials.

Direct bank credential linking is not part of the application. Transactions can be entered manually or imported from supported statement files.

## Architecture

```mermaid
flowchart LR
    U[Browser or mobile web app] --> F[React + TypeScript frontend]
    F -->|JSON over HTTPS / JWT| A[Django REST Framework API]
    A --> D[(PostgreSQL in production)]
    A --> L[(SQLite for local development)]
    A --> X[Optional external providers]
```

### Technology

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router |
| UI and charts | Tailwind CSS, Framer Motion, Recharts, Lucide |
| Client state and API | Zustand, TanStack Query, Axios |
| Backend | Python 3.12, Django 4.2, Django REST Framework |
| Authentication | SimpleJWT access/refresh tokens |
| Data | PostgreSQL for production deployments; SQLite can be used locally |
| Delivery | Vercel configuration, Vite PWA support |

### Main API areas

The API is organized into Django apps for authentication/users, transactions, budgets, savings, ledger, AI insights, reports, analytics, WhatsApp integration, finance tools, and debts. The common API prefix is `/api/`; the health endpoint is `/api/health/`.

See [API documentation](backend/API_DOCUMENTATION.md), [architecture notes](backend/ARCHITECTURE.md), and the [operations runbook](backend/RUNBOOK.md) for endpoint details and deployment configuration.

## Repository layout

```text
.
├── frontend/
│   ├── public/                 # logos, fonts, screenshots, and static assets
│   ├── scripts/                # production build and prerender helpers
│   ├── src/
│   │   ├── components/         # shared UI, layout, and feature components
│   │   ├── content/            # blog and guide content
│   │   ├── hooks/              # reusable React hooks
│   │   ├── pages/              # application and marketing routes
│   │   ├── services/           # API and integration clients
│   │   ├── store/              # client-side state
│   │   └── utils/              # shared helpers
│   └── package.json
└── backend/
    ├── users/                  # identity, profiles, and subscriptions
    ├── transactions/           # income and expense records
    ├── budgets/                 # budget rules and alerts
    ├── savings/                 # savings goals
    ├── ai_module/              # analysis and insight endpoints
    ├── reports/                 # report generation
    ├── analytics/              # analytics endpoints
    ├── tools/                   # finance utilities
    ├── finance_tracker/        # Django settings and URL routing
    ├── API_DOCUMENTATION.md
    └── requirements.txt
```

## Run locally

### Prerequisites

- Python 3.12
- Node.js 20 or newer and npm
- PostgreSQL for a production-like database; SQLite is available for local development

### 1. Start the API

From the repository root, in PowerShell:

```powershell
Set-Location .\backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver 8000
```

The API is available at `http://localhost:8000/`; its health check is `http://localhost:8000/api/health/`.

### 2. Start the frontend

Open a second terminal from the repository root:

```powershell
Set-Location .\frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The Vite development server proxies `/api` requests to `http://localhost:8000`.

### Configuration

The example files contain placeholders only:

- `frontend/.env.example` — API URL and optional public Firebase/Turnstile configuration.
- `backend/.env.example` — Django key, local database selection, allowed hosts, and optional provider settings.

Set real credentials in local environment files or your hosting provider's secret manager. Never commit `.env` files, production keys, tokens, or a database containing user records. Use PostgreSQL for durable production data; serverless local filesystems are not a persistent database.

## Quality checks

```powershell
# Frontend
Set-Location .\frontend
npm run build
npm run check:blog

# Backend (from a separate terminal)
Set-Location .\backend
python manage.py check
python manage.py test
```

## Deployment notes

The frontend and API are deployed as separate Vercel projects. Before deploying:

1. Configure production environment variables in the correct project.
2. Use PostgreSQL or another durable database for production data.
3. Configure CORS, allowed hosts, email, and any payment or identity providers that are enabled.
4. Run database migrations and verify `/api/health/`.
5. Confirm the production API URL in `VITE_API_URL` and run the frontend production build.

Deployment credentials and production environment values are intentionally not included in this repository. Follow the [backend runbook](backend/RUNBOOK.md) for provider-specific setup.

## Security and privacy

- JWT authentication protects API routes; never paste tokens or credentials into issues or commits.
- No production `.env` files or database are included.
- Financial tools are for tracking and planning, not professional financial, tax, or legal advice.
- Any real deployment should be reviewed for its database, authentication, and provider configuration before accepting user data.

## License

No license file is included. Contact the project owner before reusing or redistributing this code.
