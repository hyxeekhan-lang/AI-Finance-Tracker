from django.urls import path
from . import views
from . import whatsapp_notif_views

app_name = 'whatsapp'

urlpatterns = [
    # Quick parse & add (no WhatsApp Business required)
    path('parse/', views.WhatsAppQuickParseView.as_view(), name='quick-parse'),
    path('quick-add/', views.WhatsAppQuickAddView.as_view(), name='quick-add'),

    # Public webhook endpoints (no authentication)
    path('webhook/<uuid:connection_id>/', views.WhatsAppWebhookView.as_view(), name='connection-webhook'),

    # Connection management (authenticated)
    path('connections/', views.WhatsAppConnectionListCreateView.as_view(), name='connection-list'),
    path('connections/<uuid:pk>/', views.WhatsAppConnectionDetailView.as_view(), name='connection-detail'),
    path('connect/', views.WhatsAppConnectView.as_view(), name='connect'),

    # Message logs
    path('messages/', views.WhatsAppMessageListView.as_view(), name='message-list'),
    path('messages/<uuid:pk>/', views.WhatsAppMessageDetailView.as_view(), name='message-detail'),

    # Transaction records
    path('transactions/', views.WhatsAppTransactionListView.as_view(), name='transaction-list'),

    # Provider info
    path('providers/', views.WhatsAppProviderListView.as_view(), name='provider-list'),

    # Admin
    path('admin/connections/', views.AdminWhatsAppConnectionListView.as_view(), name='admin-connection-list'),

    # WhatsApp Notifications (instant alerts on transactions)
    path('notif/connect/', whatsapp_notif_views.whatsapp_notif_connect, name='notif-connect'),
    path('notif/status/', whatsapp_notif_views.whatsapp_notif_status, name='notif-status'),
    path('notif/disconnect/', whatsapp_notif_views.whatsapp_notif_disconnect, name='notif-disconnect'),
    path('notif/test/', whatsapp_notif_views.whatsapp_notif_test, name='notif-test'),
]
