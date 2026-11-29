from django.urls import path
from . import views
from . import telegram_views
from . import push_views

urlpatterns = [
    path('income/', views.IncomeListCreateView.as_view(), name='income_list'),
    path('income/<uuid:pk>/', views.IncomeDetailView.as_view(), name='income_detail'),
    path('expenses/', views.ExpenseListCreateView.as_view(), name='expense_list'),
    path('expenses/<uuid:pk>/', views.ExpenseDetailView.as_view(), name='expense_detail'),
    path('charts/monthly/', views.MonthlyChartDataView.as_view(), name='monthly_chart'),
    path('charts/categories/', views.CategorySpendingView.as_view(), name='category_chart'),
    # Auto Finance Tracking
    path('analyze/', views.AnalyzeTransactionView.as_view(), name='analyze_transaction'),
    path('analyze-batch/', views.AnalyzeBatchView.as_view(), name='analyze_batch'),
    path('check-duplicate/', views.TransactionDuplicateCheckView.as_view(), name='check_duplicate'),
    # SMS Gateway — receives forwarded bank SMS via Twilio
    path('sms-webhook/', views.sms_webhook_view, name='sms_webhook'),
    # SMS Relay — generic webhook for relaysms.cloud / any SMS relay service
    path('sms-relay/', views.sms_relay_webhook_view, name='sms_relay'),
    # Telegram Bot
    path('telegram/webhook/', telegram_views.telegram_webhook, name='telegram_webhook'),
    path('telegram/connect/', telegram_views.telegram_connect, name='telegram_connect'),
    path('telegram/status/', telegram_views.telegram_status, name='telegram_status'),
    path('telegram/disconnect/', telegram_views.telegram_disconnect, name='telegram_disconnect'),
    path('telegram/test/', telegram_views.telegram_test, name='telegram_test'),
    # Browser Push Notifications (free, instant)
    path('push/subscribe/', push_views.push_subscribe, name='push_subscribe'),
    path('push/unsubscribe/', push_views.push_unsubscribe, name='push_unsubscribe'),
    path('push/status/', push_views.push_status, name='push_status'),
    path('push/test/', push_views.push_test, name='push_test'),
    path('push/vapid-key/', push_views.push_vapid_key, name='push_vapid_key'),
]
