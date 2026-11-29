from django.urls import path

from . import views

urlpatterns = [
    # Public ingest (AllowAny by design, but validated + rate-limited server-side)
    path('track/', views.TrackView.as_view(), name='analytics_track'),
    path('event/', views.EventView.as_view(), name='analytics_event'),

    # Staff-only administration
    path('admin/stats/', views.AnalyticsOverviewView.as_view(), name='analytics_stats'),
    path('admin/visitors/', views.AnalyticsVisitorsView.as_view(), name='analytics_visitors'),
    path('admin/top-pages/', views.AnalyticsTopPagesView.as_view(), name='analytics_top_pages'),
    path('admin/events/', views.AnalyticsEventsView.as_view(), name='analytics_events'),
    path('admin/activity/', views.AnalyticsActivityView.as_view(), name='analytics_activity'),
]