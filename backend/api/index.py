import os
import sys
import json
import traceback
import shutil
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'finance_tracker.settings')

# ── Vercel serverless: ensure /tmp/db.sqlite3 is writable ────────────────
# On Vercel serverless each container gets a fresh /tmp. Copy the bundled
# db.sqlite3 (which contains the schema + initial data) so Django can write
# user records, tokens, etc. across cold starts. Always copy on cold start
# so every new container gets the full dataset.
_on_vercel = os.getenv('VERCEL', '') == '1' or os.getenv('VERCEL_ENV', '') != ''
if _on_vercel:
    source = Path(ROOT) / 'db.sqlite3'
    target = Path('/tmp/db.sqlite3')
    try:
        shutil.copy2(str(source), str(target))
        # Django already pointed DATABASES at /tmp/db.sqlite3 via settings.py;
        # just confirm the copy succeeded so we can log it without breaking.
        if target.exists():
            import sqlite3 as _sq
            cn = _sq.connect(str(target))
            usr = cn.execute('SELECT COUNT(*) FROM users').fetchone()[0]
            print(f'[setup] Copied {source} -> {target}, users in DB: {usr}')
            cn.close()
        else:
            print(f'[setup] Copy target not found after copy: {target}')
    except Exception as e:
        print(f'[setup] copy warning: {e}')

_ALLOWED_CORS_ORIGINS = {
    'https://aifinancepk.site',
    'https://www.aifinancepk.site',
}

def _cors_headers_for(origin):
    """Return CORS headers — echo the origin if it is allowed, else '*'."""
    if origin and origin in _ALLOWED_CORS_ORIGINS:
        acao = origin
    else:
        acao = '*'
    return [
        ('Access-Control-Allow-Origin', acao),
        ('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS'),
        ('Access-Control-Allow-Headers',
         'Authorization, Content-Type, Accept, X-CSRFToken, X-Requested-With'),
        ('Access-Control-Allow-Credentials', 'true'),
        ('Access-Control-Max-Age', '86400'),
        ('Cross-Origin-Opener-Policy', 'unsafe-none'),
        ('Cross-Origin-Embedder-Policy', 'unsafe-none'),
    ]

# Default headers (used when Origin header is absent, e.g. same-site requests)
CORS_HEADERS = _cors_headers_for(None)

_init_error = None
_django_app  = None

# Step 1: Django setup
try:
    import django
    django.setup()
except Exception:
    _init_error = traceback.format_exc()

# Step 2: Run migrations
if _init_error is None:
    try:
        from django.core.management import call_command
        call_command('migrate', '--run-syncdb', verbosity=0)
    except Exception:
        pass  # Log but don't block startup

# Step 3: Build WSGI app
if _init_error is None:
    try:
        from django.core.wsgi import get_wsgi_application
        _django_app = get_wsgi_application()
    except Exception:
        _init_error = traceback.format_exc()


def app(environ, start_response):
    origin = environ.get('HTTP_ORIGIN', '')
    hdrs = _cors_headers_for(origin)

    # Preflight
    if environ.get('REQUEST_METHOD') == 'OPTIONS':
        start_response('200 OK', hdrs + [('Content-Length', '0')])
        return [b'']

    # Init failed
    if _django_app is None:
        body = json.dumps({'error': _init_error}).encode()
        start_response('500 Internal Server Error', hdrs + [
            ('Content-Type', 'application/json'),
            ('Content-Length', str(len(body))),
        ])
        return [body]

    # Inject CORS into every response
    def cors_start_response(status, headers, exc_info=None):
        clean = [(k, v) for k, v in headers
                 if not k.lower().startswith('access-control-')]
        return start_response(status, clean + hdrs, exc_info)

    return _django_app(environ, cors_start_response)
