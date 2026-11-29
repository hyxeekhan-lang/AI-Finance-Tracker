from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from django.utils import timezone

def health_check(request):
    return JsonResponse({
        'status': 'ok',
        'timestamp': timezone.now().isoformat(),
        'service': 'AI Finance Tracker API',
    })

def api_root(request):
    return JsonResponse({
        'message': 'AI Finance Tracker API',
        'version': '1.0',
        'endpoints': {
            'health': '/api/health/',
            'auth': '/api/auth/',
            'transactions': '/api/transactions/',
            'budgets': '/api/budgets/',
            'savings': '/api/savings/',
            'ai': '/api/ai/',
            'ledger': '/api/ledger/',
            'reports': '/api/reports/',
            'analytics': '/api/analytics/',
            'whatsapp': '/api/whatsapp/',
            'tools': '/api/tools/',
            'debts': '/api/debts/',
            'sms_webhook': '/api/transactions/sms-webhook/',
            'sms_relay': '/api/transactions/sms-relay/',
        }
    })

urlpatterns = [
    path('', health_check),
    path('admin/', admin.site.urls),
    path('api/', api_root),
    path('api/health/', health_check),
    path('api/auth/', include('users.urls')),
    path('api/transactions/', include('transactions.urls')),
    path('api/budgets/', include('budgets.urls')),
    path('api/savings/', include('savings.urls')),
    path('api/ai/', include('ai_module.urls')),
    path('api/ledger/', include('ledger.urls')),
    path('api/reports/', include('reports.urls')),
    path('api/analytics/', include('analytics.urls')),
    path('api/whatsapp/', include('whatsapp.urls')),
    path('api/tools/', include('tools.urls')),
    path('api/debts/', include('debts.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
