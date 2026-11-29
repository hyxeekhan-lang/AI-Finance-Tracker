from django.urls import path
from . import views

urlpatterns = [
    path('', views.DebtListCreateView.as_view(), name='debt_list'),
    path('<uuid:pk>/', views.DebtDetailView.as_view(), name='debt_detail'),
    path('<uuid:pk>/payments/', views.DebtPaymentCreateView.as_view(), name='debt_payment_create'),
    path('summary/', views.DebtSummaryView.as_view(), name='debt_summary'),
]
