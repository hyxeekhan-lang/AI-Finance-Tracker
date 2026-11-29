"""
Django Settings for AI Finance Tracker
"""
import os
import socket as _socket
from pathlib import Path
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

# Force IPv4 for all outgoing connections (Railway doesn't support IPv6 to Supabase)
_orig_getaddrinfo = _socket.getaddrinfo
def _ipv4_only(host, port, family=0, type=0, proto=0, flags=0):
    return _orig_getaddrinfo(host, port, _socket.AF_INET, type, proto, flags)
_socket.getaddrinfo = _ipv4_only

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv('SECRET_KEY', 'django-insecure-change-this-in-production-xyz123')
FIREBASE_API_KEY = os.getenv('FIREBASE_API_KEY', '')

DEBUG = os.getenv('DEBUG', 'False') == 'True'

if not DEBUG and os.getenv('SECRET_KEY', '').startswith('django-insecure-'):
    import logging as _logging
    _logging.warning('SECRET_KEY is using an insecure default in production — set a real SECRET_KEY env var.')

ALLOWED_HOSTS = os.getenv(
    'ALLOWED_HOSTS',
    'localhost,127.0.0.1,.vercel.app,.now.sh,.onrender.com,aifinancepk.site'
).split(',')

# Trust Vercel proxy headers
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

# ── HTTPS / transport security (production only) ──────────────────────
# The backend sits behind Vercel/Railway, which terminate TLS and forward the
# original scheme in X-Forwarded-Proto. So the Django process itself never sees
# a raw HTTP request — these settings harden the headers and cookies it emits
# behind that proxy. They are gated on DEBUG so local development over plain
# http://localhost keeps working. Each is overridable via env for flexibility.
if not DEBUG:
    SECURE_SSL_REDIRECT = os.getenv('SECURE_SSL_REDIRECT', 'True') == 'True'
    # 1 year HSTS so browsers never fall back to a plaintext connection.
    SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '31536000'))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
    # Allow Firebase auth popup to communicate with opener window
    SECURE_CROSS_ORIGIN_OPENER_POLICY = 'unsafe-none'
    # Cookies (JWT lives in localStorage, but Django sessions/CSRF for admin
    # and any cookie-based flows must never cross a plaintext connection).
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third party
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    # Local apps
    'users',
    'transactions',
    'ledger',
    'budgets',
    'savings',
    'ai_module',
    'reports',
    'analytics',
    'whatsapp',
    'tools',
    'debts',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',        # must be first
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'finance_tracker.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'finance_tracker.wsgi.application'

# Database
_database_url = os.getenv('DATABASE_URL', '')
_use_sqlite   = os.getenv('USE_SQLITE', 'False') == 'True'

# Detect Vercel serverless environment
_on_vercel = os.getenv('VERCEL', '') == '1' or os.getenv('VERCEL_ENV', '') != ''

if _database_url:
    # Parse postgresql://user:pass@host:port/dbname
    import urllib.parse as _urlparse
    _u = _urlparse.urlparse(_database_url)
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME':     _u.path.lstrip('/'),
            'USER':     _urlparse.unquote(_u.username or ''),
            'PASSWORD': _urlparse.unquote(_u.password or ''),
            'HOST':     _u.hostname,
            'PORT':     str(_u.port or 5432),
            'OPTIONS':  {'sslmode': 'require', 'connect_timeout': 10},
            'CONN_MAX_AGE': 600,
        }
    }
elif not _use_sqlite and os.getenv('DB_HOST', ''):
    # Individual env vars
    DATABASES = {
        'default': {
            'ENGINE':   'django.db.backends.postgresql',
            'NAME':     os.getenv('DB_NAME', 'postgres'),
            'USER':     os.getenv('DB_USER', 'postgres'),
            'PASSWORD': os.getenv('DB_PASSWORD', ''),
            'HOST':     os.getenv('DB_HOST'),
            'PORT':     os.getenv('DB_PORT', '5432'),
            'OPTIONS':  {'sslmode': 'require', 'connect_timeout': 10},
            'CONN_MAX_AGE': 600,
        }
    }
else:
    # Use /tmp for SQLite on Vercel (read-only filesystem elsewhere).
    # Copy the bundled db.sqlite3 to /tmp so it's writable.
    # On Vercel serverless, ALWAYS copy on each cold start because /tmp is ephemeral
    # and a new container gets a fresh /tmp. The bundled db.sqlite3 contains the
    # initial schema + admin user; runtime data (users, tokens) should ideally use
    # PostgreSQL. For now we re-copy on each start so logins work across containers.
    if _on_vercel:
        import shutil
        source_db = BASE_DIR / 'db.sqlite3'
        target_db = Path('/tmp/db.sqlite3')
        if source_db.exists():
            try:
                shutil.copy2(source_db, target_db)
            except Exception:
                pass  # fallback to empty db if copy fails
        sqlite_path = target_db
    else:
        sqlite_path = BASE_DIR / 'db.sqlite3'
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': sqlite_path,
        }
    }

AUTH_USER_MODEL = 'users.User'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'finance_tracker.authentication.ActiveUserJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}

# JWT Settings
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    # Stamps User.last_login on every token issue. The column already exists
    # (AbstractBaseUser), so this needs no migration — it powers the "last seen"
    # and "active today" figures in the admin panel. Google sign-in does not go
    # through this serializer; GoogleAuthView stamps it explicitly.
    'UPDATE_LAST_LOGIN': True,
}

# CORS — specific origins only; CORS_ALLOW_ALL_ORIGINS + credentials violates the spec
_cors_origins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://aifinancepk.site',
    'https://www.aifinancepk.site',
]
_frontend_url = os.getenv('FRONTEND_URL', '')
if _frontend_url and _frontend_url not in _cors_origins:
    _cors_origins.append(_frontend_url)
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = _cors_origins
CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^https://[\w-]+\.vercel\.app$',
    r'^https://(?:.*\.)?aifinancepk\.site$',
]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]
CORS_ALLOW_METHODS = ['DELETE', 'GET', 'OPTIONS', 'PATCH', 'POST', 'PUT']

# CSRF trusted origins for cross-origin POST/PUT/PATCH from the frontend
CSRF_TRUSTED_ORIGINS = [
    'https://aifinancepk.site',
    'https://www.aifinancepk.site',
]

# Email
RESEND_API_KEY = os.getenv('RESEND_API_KEY', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'noreply@aifinancetracker.com')

# Comma-separated list of addresses that receive important business-event
# emails (new registrations, payments, premium activation, contact submissions).
# When empty, the system falls back to a superuser's email so no email is sent
# to nobody.
ANALYTICS_NOTIFY_EMAILS = [e.strip() for e in os.getenv('ANALYTICS_NOTIFY_EMAILS', '').split(',') if e.strip()]

# Gemini (AI chatbot). When set, the chatbot uses Gemini grounded in the user's
# real financial data; otherwise it falls back to the rule-based engine.
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', '')
GEMINI_MODEL = os.getenv('GEMINI_MODEL', 'gemini-1.5-flash')

# OpenRouter (AI chatbot - general questions). Used for chat responses.
OPENROUTER_API_KEY = os.getenv('OPENROUTER_API_KEY', '')

# SMS notification provider (optional — leave empty to skip SMS)
# Supports any REST API-based SMS provider (Twilio, local Pakistani providers, etc.)
SMS_API_URL = os.getenv('SMS_API_URL', '')
SMS_API_KEY = os.getenv('SMS_API_KEY', '')
SMS_SENDER = os.getenv('SMS_SENDER', '')

# Telegram Bot for instant notifications (free)
TELEGRAM_BOT_TOKEN = os.getenv('TELEGRAM_BOT_TOKEN', '')

# WhatsApp Cloud API notifications (free — 1,000 conversations/month)
WHATSAPP_ACCESS_TOKEN = os.getenv('WHATSAPP_ACCESS_TOKEN', '')
WHATSAPP_PHONE_NUMBER_ID = os.getenv('WHATSAPP_PHONE_NUMBER_ID', '')

# Browser Push Notifications (100% free — no third-party service needed)
VAPID_PRIVATE_KEY = os.getenv('VAPID_PRIVATE_KEY', '')
VAPID_PUBLIC_KEY = os.getenv('VAPID_PUBLIC_KEY', '')
VAPID_CLAIMS_EMAIL = os.getenv('VAPID_CLAIMS_EMAIL', 'mailto:admin@aifinancepk.site')
OPENROUTER_MODEL = os.getenv('OPENROUTER_MODEL', 'anthropic/claude-3.5-sonnet')

# Safepay payment gateway
SAFEPAY_API_KEY = os.getenv('SAFEPAY_API_KEY', '')
SAFEPAY_WEBHOOK_SECRET = os.getenv('SAFEPAY_WEBHOOK_SECRET', '')
SAFEPAY_API_HOST = os.getenv('SAFEPAY_API_HOST', 'https://sandbox.api.getsafepay.com')

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Asia/Karachi'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173')

# Redis & Celery (disabled on Vercel serverless)
REDIS_URL = os.getenv('REDIS_URL', '')
if REDIS_URL:
    CELERY_BROKER_URL = REDIS_URL
    CELERY_RESULT_BACKEND = REDIS_URL
