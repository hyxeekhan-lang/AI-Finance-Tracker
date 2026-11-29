from django.urls import path
from . import views

urlpatterns = [
    path('spending-analysis/', views.SpendingAnalysisView.as_view(), name='spending_analysis'),
    path('overspending/', views.OverspendingDetectionView.as_view(), name='overspending'),
    path('recommendations/', views.RecommendationsView.as_view(), name='recommendations'),
    path('predictions/', views.PredictionView.as_view(), name='predictions'),
    path('insights/', views.FullInsightsView.as_view(), name='full_insights'),
    path('forecast/', views.SmartForecastView.as_view(), name='smart_forecast'),
    path('financial-insights/', views.FinancialInsightsView.as_view(), name='financial_insights'),
    path('financial-health/', views.FinancialHealthView.as_view(), name='financial_health'),
    path('money-leaks/', views.MoneyLeakView.as_view(), name='money_leaks'),
    path('monthly-review/', views.MonthlyReviewView.as_view(), name='monthly_review'),
    path('scan-receipt/', views.ScanReceiptView.as_view(), name='scan_receipt'),
    path('weekly-summary/', views.WeeklySummaryView.as_view(), name='weekly_summary'),
    path('chat/', views.ChatView.as_view(), name='ai_chat'),
    path('gemini-analysis/', views.GeminiAnalysisView.as_view(), name='gemini_analysis'),
    path('settings/', views.AISettingsView.as_view(), name='ai_settings'),
]
