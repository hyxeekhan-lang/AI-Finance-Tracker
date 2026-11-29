"""
Privacy-safe analytics ingest + staff admin analytics.

Public ingest endpoints (``track/``, ``event/``) accept anonymous visitors, hash
IPs server-side, validate payloads, and are rate-limited. All emails for
important business events are decisioned here (never on ordinary page views or
clicks) so the owner is not spammed — each business event emails at most once
per cooldown window per user/visitor.
"""
import re

from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Visitor, PageView, AnalyticsEvent, hash_ip

# ── Ingest hardening ─────────────────────────────────────────────────────────
TRACK_MIN_INTERVAL_SECONDS = 2          # dedupe double-beacon + basic abuse cap
MAX_VISITOR_ID = 64
MAX_EVENT_NAME = 64
MAX_PATH = 255
MAX_META_KEYS = 20
MAX_META_CHARS = 1024
EVENT_NAME_RE = re.compile(r'^[a-z0-9_]{1,64}$')

# Events worth an owner email. Everything else stays in the admin panel only.
EMAIL_EVENT_NAMES = {
    'user_registered',
    'payment_initiated',
    'payment_success',
    'payment_failed',
    'payment_cancelled',
    'premium_activated',
    'contact_submission',
}
EMAIL_COOLDOWN_MINUTES = 10

# ── Permissions ──────────────────────────────────────────────────────────────
class IsStaff(AllowAny):
    """Staff-only. Normal users must never read analytics."""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_staff)


# ── UA → device / browser / OS (lightweight, dependency-free) ────────────────
def _parse_ua(ua: str):
    if not ua:
        return {'device_type': '', 'browser': '', 'os': ''}
    u = ua.lower()
    device = 'desktop'
    if 'mobile' in u or 'android' in u or 'iphone' in u:
        device = 'mobile'
    elif 'ipad' in u or 'tablet' in u:
        device = 'tablet'
    browser = ''
    if 'edg/' in u:
        browser = 'Edge'
    elif 'chrome' in u and 'crios' not in u:
        browser = 'Chrome'
    elif 'firefox' in u:
        browser = 'Firefox'
    elif 'safari' in u:
        browser = 'Safari'
    elif 'opera' in u or 'opr/' in u:
        browser = 'Opera'
    elif 'samsungbrowser' in u:
        browser = 'Samsung Internet'
    os = ''
    if 'windows' in u:
        os = 'Windows'
    elif 'android' in u:
        os = 'Android'
    elif 'iphone' in u or 'ipad' in u or 'ios' in u:
        os = 'iOS'
    elif 'mac os' in u or 'macintosh' in u:
        os = 'macOS'
    elif 'linux' in u:
        os = 'Linux'
    return {'device_type': device, 'browser': browser, 'os': os}


def _client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')


def _authed_user(request):
    """Return the authenticated user, or None. JWT auth runs before permission
    checks, so even AllowAny views can read request.user here."""
    user = getattr(request, 'user', None)
    if user is not None and user.is_authenticated:
        return user
    return None


def _sanitize_event_data(data):
    if not isinstance(data, dict):
        return {}
    out = {}
    for key, val in list(data.items())[:MAX_META_KEYS]:
        k = str(key).lower()
        if k in {'password', 'token', 'authorization', 'card', 'cvv', 'otp',
                 'secret', 'billing', 'account_number'}:
            continue
        if isinstance(val, bool):
            out[str(key)[:32]] = val
        elif isinstance(val, (int, float)):
            out[str(key)[:32]] = val
        else:
            s = str(val)
            out[str(key)[:32]] = s[:200]
    return out


# ── Ingest: page view ────────────────────────────────────────────────────────
class TrackView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        visitor_id = str(data.get('visitor_id') or '').strip()
        path = str(data.get('path') or '/').strip()[:MAX_PATH]
        referrer = str(data.get('referrer') or '').strip()[:512]
        ua = request.META.get('HTTP_USER_AGENT', '') or ''

        # Invalid/oversized identity + path: drop silently (never break the page).
        if not visitor_id or len(visitor_id) > MAX_VISITOR_ID:
            return Response({'ok': True}, status=status.HTTP_200_OK)

        info = _parse_ua(ua)
        user = _authed_user(request)
        ip_hash = hash_ip(_client_ip(request))
        now = timezone.now()

        visitor, created = Visitor.objects.get_or_create(visitor_id=visitor_id)

        # Rate-limit: skip recording a near-duplicate track (e.g. sendBeacon plus
        # a fetch fire together). Still refresh last_seen so the visitor is seen.
        last = PageView.objects.filter(visitor=visitor).order_by('-timestamp').first()
        if last and (now - last.timestamp).total_seconds() < TRACK_MIN_INTERVAL_SECONDS:
            visitor.last_seen = now
            visitor.save(update_fields=['last_seen', 'updated_at'])
            return Response({'ok': True}, status=status.HTTP_200_OK)

        if created:
            visitor.first_page = path
            visitor.is_returning = False
        else:
            visitor.is_returning = True
        visitor.last_page = path
        visitor.last_seen = now
        visitor.page_views = (visitor.page_views or 0) + 1
        visitor.ip_hash = ip_hash
        if info['device_type']:
            visitor.device_type = info['device_type']
        if info['browser']:
            visitor.browser = info['browser']
        if info['os']:
            visitor.operating_system = info['os']
        if user:
            visitor.user = user
        visitor.save(update_fields=[
            'ip_hash', 'user', 'device_type', 'browser', 'operating_system',
            'first_page', 'last_page', 'last_seen', 'page_views', 'is_returning',
            'updated_at',
        ])

        PageView.objects.create(
            visitor=visitor, user=user, path=path, referrer=referrer,
            device_type=visitor.device_type, country=visitor.country,
            timestamp=now,
        )
        return Response({'ok': True}, status=status.HTTP_200_OK)


# ── Shared event recording + email decisioning ───────────────────────────────
def record_event_and_notify(*, visitor_id='', event_name='', page='',
                            user=None, event_data=None, user_agent='', visitor=None):
    """Create an AnalyticsEvent and, for high-value business events, notify the
    owner by email. Single decision point used by both the public EventView and
    internal app hooks (registration), so email logic lives in one place."""
    if not event_name or not EVENT_NAME_RE.fullmatch(event_name):
        return None
    event_data = _sanitize_event_data(event_data)

    if visitor is None and visitor_id and len(visitor_id) <= MAX_VISITOR_ID:
        visitor, _ = Visitor.objects.get_or_create(visitor_id=visitor_id)

    if visitor is not None:
        info = _parse_ua(user_agent)
        if info['device_type'] and not visitor.device_type:
            visitor.device_type = info['device_type']
            visitor.save(update_fields=['device_type', 'updated_at'])
        if user and not visitor.user_id:
            visitor.user = user
            visitor.save(update_fields=['user', 'updated_at'])

    event = AnalyticsEvent.objects.create(
        visitor=visitor, user=user, event_name=event_name,
        page=page, event_data=event_data, timestamp=timezone.now(),
    )

    if event_name in EMAIL_EVENT_NAMES and settings.RESEND_API_KEY:
        _maybe_email_owner(event, page, visitor, user)
    return event


def _maybe_email_owner(event, page, visitor, user):
    """Email the owner at most once per cooldown per user/visitor per event."""
    cutoff = timezone.now() - timedelta(minutes=EMAIL_COOLDOWN_MINUTES)
    q = AnalyticsEvent.objects.filter(event_name=event.event_name, timestamp__gte=cutoff)
    if user:
        q = q.filter(user=user)
    elif visitor:
        q = q.filter(visitor=visitor)
    if q.exclude(pk=event.pk).exists():
        return  # already emailed for this event recently
    recipients = _resolve_notify_emails()
    if not recipients:
        return
    _send_resend_owner_email(
        recipients, event.event_name, page=page,
        visitor_kind='Returning' if (visitor and visitor.is_returning) else 'New',
        device=visitor.device_type if visitor else '',
        country=visitor.country if visitor else '',
    )


def _resolve_notify_emails():
    cfg = getattr(settings, 'ANALYTICS_NOTIFY_EMAILS', [])
    if cfg:
        return cfg
    email = (get_user_model().objects.filter(is_superuser=True)
             .values_list('email', flat=True).first())
    return [email] if email else []


# ── Ingest: event ────────────────────────────────────────────────────────────
class EventView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        visitor_id = str(data.get('visitor_id') or '').strip()
        event_name = str(data.get('event_name') or '').strip()
        page = str(data.get('page') or '').strip()[:MAX_PATH]
        raw_data = data.get('event_data')
        user_agent = str(data.get('user_agent') or '') or request.META.get('HTTP_USER_AGENT', '')

        if not event_name or not EVENT_NAME_RE.fullmatch(event_name):
            return Response({'ok': True}, status=status.HTTP_200_OK)  # drop invalid

        # Per-visitor throttle: ignore event spam from the same visitor. Email-
        # worthy business events are exempt so a fast checkout can never drop a
        # payment/registration notification.
        if (visitor_id and len(visitor_id) <= MAX_VISITOR_ID
                and event_name not in EMAIL_EVENT_NAMES):
            visitor_now = Visitor.objects.filter(visitor_id=visitor_id).first()
            if visitor_now:
                last_event = (AnalyticsEvent.objects.filter(visitor=visitor_now)
                              .order_by('-timestamp').first())
                if (last_event and
                        (timezone.now() - last_event.timestamp).total_seconds() < TRACK_MIN_INTERVAL_SECONDS):
                    return Response({'ok': True}, status=status.HTTP_200_OK)

        user = _authed_user(request)
        record_event_and_notify(
            visitor_id=visitor_id, event_name=event_name, page=page,
            user=user, event_data=raw_data, user_agent=user_agent,
        )
        return Response({'ok': True}, status=status.HTTP_200_OK)


def _send_resend_owner_email(recipients, event_name, page='', visitor_kind='',
                             device='', country=''):
    """Best-effort owner notification. A failure here must NEVER affect the
    user action that triggered the event."""
    import requests as _rq

    labels = {
        'user_registered': ('New User Registration — AI Finance', 'New user registration'),
        'payment_initiated': ('New Premium Activity — AI Finance', 'Payment initiated'),
        'payment_success': ('Payment Successful — AI Finance', 'Payment successful'),
        'payment_failed': ('Payment Failed — AI Finance', 'Payment failed'),
        'payment_cancelled': ('Payment Cancelled — AI Finance', 'Payment cancelled'),
        'premium_activated': ('Premium Activated — AI Finance', 'Premium activated'),
        'contact_submission': ('New Contact Submission — AI Finance', 'Contact submission'),
    }
    subject, title = labels.get(event_name, (f'{event_name} — AI Finance', event_name))

    lines = [f'A new event was recorded on AI Finance.', '']
    lines.append(f'Event: {title}')
    if page:
        lines.append(f'Page: {page}')
    if device:
        lines.append(f'Device: {device}')
    if country:
        lines.append(f'Country: {country}')
    lines.append(f'Visitor: {visitor_kind} Visitor')
    lines.append(f'Time: {timezone.now():%Y-%m-%d %H:%M} (PKT)')

    text = '\n'.join(lines)
    html = (
        '<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;'
        'background:#0a120b;color:#f8fafc;border-radius:16px;">'
        f'<h2 style="color:#4ADE80;margin-bottom:8px;">AI Finance Tracker</h2>'
        f'<h3 style="color:#f8fafc;margin-bottom:16px;">{title}</h3>'
        f'<p style="color:#cbd5e1;white-space:pre-line;">{text}</p>'
        '<p style="color:#475569;font-size:12px;margin-top:24px;">'
        'You are receiving this because notifications for important business events '
        'are enabled for this site.</p></div>'
    )

    key = settings.RESEND_API_KEY
    headers = {'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'}
    payload = {
        'from': 'AI Finance <no-reply@aifinancepk.site>',
        'to': recipients, 'subject': subject, 'html': html,
    }
    try:
        resp = _rq.post('https://api.resend.com/emails', headers=headers, json=payload, timeout=10)
        if resp.status_code != 200:
            payload['from'] = 'AI Finance Tracker <onboarding@resend.dev>'
            _rq.post('https://api.resend.com/emails', headers=headers, json=payload, timeout=10)
    except Exception:
        pass


# ── Admin helpers ────────────────────────────────────────────────────────────
def _window(range_key=""):
    """Return (start, end) for a named range. Empty range_key => all time."""
    now = timezone.now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    r = (range_key or '').lower()
    if r == 'today':
        return today_start, now
    if r == 'yesterday':
        yday = today_start - timedelta(days=1)
        return yday, today_start
    if r == '7d':
        return today_start - timedelta(days=7), now
    if r == '30d':
        return today_start - timedelta(days=30), now
    if r == 'month':
        return today_start.replace(day=1), now
    return None, None


def _filtered(queryset, range_key):
    start, end = _window(range_key)
    if start is not None:
        return queryset.filter(timestamp__gte=start, timestamp__lt=end)
    return queryset


def _mask_visitor_id(vid):
    return (vid[:4].upper() + '…') if vid else ''


class AnalyticsOverviewView(APIView):
    permission_classes = [IsStaff]

    def get(self, request):
        r = request.query_params.get('range', '')
        start, end = _window(r)

        qs_visitors = Visitor.objects.all()
        qs_views = PageView.objects.all()
        qs_events = AnalyticsEvent.objects.all()

        if start is not None:
            qs_visitors = qs_visitors.filter(last_seen__gte=start, last_seen__lt=end)
            qs_views = qs_views.filter(timestamp__gte=start, timestamp__lt=end)
            qs_events = qs_events.filter(timestamp__gte=start, timestamp__lt=end)

        brand_new = Visitor.objects.filter(first_seen__gte=start).count() if start is not None else 0

        return Response({
            'range': r or 'all',
            'today_visitors': Visitor.objects.filter(last_seen__date=timezone.localtime().date()).count(),
            'unique_visitors': qs_visitors.count(),
            'total_visitors': Visitor.objects.count(),
            'new_visitors': brand_new,
            'returning_visitors': qs_visitors.filter(is_returning=True).count(),
            'page_views': qs_views.count(),
            'total_page_views': PageView.objects.count(),
            'events': qs_events.count(),
            'total_events': AnalyticsEvent.objects.count(),
        })


class AnalyticsVisitorsView(APIView):
    permission_classes = [IsStaff]

    def get(self, request):
        p = request.query_params
        qs = Visitor.objects.all()
        qs = _filtered(qs, p.get('range', ''))

        device = (p.get('device') or '').strip()
        country = (p.get('country') or '').strip()
        vtype = (p.get('type') or '').strip()
        auth = (p.get('auth') or '').strip()
        search = (p.get('search') or '').strip()

        if device:
            qs = qs.filter(device_type__iexact=device)
        if country:
            qs = qs.filter(country__iexact=country)
        if vtype == 'new':
            qs = qs.filter(is_returning=False)
        elif vtype == 'returning':
            qs = qs.filter(is_returning=True)
        if auth == 'authenticated':
            qs = qs.filter(user__isnull=False)
        elif auth == 'guest':
            qs = qs.filter(user__isnull=True)
        if search:
            qs = qs.filter(visitor_id__icontains=search)

        qs = qs.order_by('-last_seen')[:60]
        items = [{
            'id': _mask_visitor_id(v.visitor_id),
            'visitor_id': v.visitor_id,
            'device': v.device_type,
            'browser': v.browser,
            'os': v.operating_system,
            'country': v.country,
            'page_views': v.page_views,
            'is_returning': v.is_returning,
            'authenticated': bool(v.user_id),
            'first_page': v.first_page,
            'last_page': v.last_page,
            'last_seen': v.last_seen.isoformat(),
        } for v in qs]
        return Response({'visitors': items})


class AnalyticsTopPagesView(APIView):
    permission_classes = [IsStaff]

    def get(self, request):
        qs = _filtered(PageView.objects.all(), request.query_params.get('range', ''))
        top = (qs.values('path').annotate(count=Count('id'))
                 .order_by('-count')[:25])
        return Response({'pages': [{'path': t['path'], 'count': t['count']} for t in top]})


class AnalyticsEventsView(APIView):
    permission_classes = [IsStaff]

    def get(self, request):
        p = request.query_params
        qs = _filtered(AnalyticsEvent.objects.all(), p.get('range', ''))
        event = (p.get('event') or '').strip()
        if event:
            qs = qs.filter(event_name=event)
        counts = (qs.values('event_name').annotate(count=Count('id'))
                   .order_by('-count'))
        return Response({
            'counts': [{'event_name': c['event_name'], 'count': c['count']} for c in counts],
            'total': qs.count(),
        })


class AnalyticsActivityView(APIView):
    permission_classes = [IsStaff]

    def get(self, request):
        start, end = _window(request.query_params.get('range', ''))

        events = AnalyticsEvent.objects.all()
        views = PageView.objects.all()
        if start is not None:
            events = events.filter(timestamp__gte=start, timestamp__lt=end)
            views = views.filter(timestamp__gte=start, timestamp__lt=end)

        feed = []
        for e in events.order_by('-timestamp')[:15]:
            feed.append({
                'kind': 'event',
                'event_name': e.event_name,
                'page': e.page,
                'device': e.visitor.device_type if e.visitor else '',
                'country': e.visitor.country if e.visitor else '',
                'kind_of_visitor': 'Returning' if (e.visitor and e.visitor.is_returning) else 'New',
                'time': e.timestamp.isoformat(),
            })
        for v in views.order_by('-timestamp')[:15]:
            feed.append({
                'kind': 'pageview',
                'path': v.path,
                'device': v.device_type,
                'country': v.country,
                'kind_of_visitor': 'Returning' if (v.visitor and v.visitor.is_returning) else 'New',
                'time': v.timestamp.isoformat(),
            })
        feed.sort(key=lambda x: x['time'], reverse=True)
        return Response({'activity': feed[:30]})