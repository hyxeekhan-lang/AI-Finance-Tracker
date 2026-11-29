from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'zakat', views.ZakatCalculationViewSet, basename='zakat')

# Custom paths MUST come before the router include, otherwise `zakat/calculate/`
# gets captured by the router's `zakat/{pk}/` detail route (pk = "calculate")
# and `currency-preference/` PUT never reaches a collection handler.
urlpatterns = [
    path('tool-usage/', views.ToolUsageView.as_view(), name='tool_usage'),
    path('zakat/calculate/', views.ZakatCalculateView.as_view(), name='zakat_calculate'),
    path('prices/metals/', views.MetalPriceView.as_view(), name='metal_prices'),
    path('currency/rates/', views.CurrencyRateView.as_view(), name='currency_rates'),
    path('currency-preference/', views.CurrencyPreferenceView.as_view(), name='currency_preference'),
    path('', include(router.urls)),
]