from rest_framework import generics, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Sum, Q
from django.utils import timezone

from .models import Debt, DebtPayment
from .serializers import DebtSerializer, DebtPaymentSerializer


class DebtListCreateView(generics.ListCreateAPIView):
    serializer_class = DebtSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Debt.objects.filter(user=self.request.user)
        direction = self.request.query_params.get('direction')
        status = self.request.query_params.get('status')
        if direction:
            qs = qs.filter(direction=direction)
        if status:
            qs = qs.filter(status=status)
        return qs

    def perform_create(self, serializer):
        serializer.save()


class DebtDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DebtSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Debt.objects.filter(user=self.request.user)


class DebtPaymentCreateView(generics.CreateAPIView):
    serializer_class = DebtPaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return DebtPayment.objects.filter(debt__user=self.request.user)

    def perform_create(self, serializer):
        debt_id = self.kwargs.get('debt_id')
        debt = Debt.objects.get(id=debt_id, user=self.request.user)
        serializer.save(debt=debt)


class DebtSummaryView(APIView):
    """Summary of all debts"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        debts = Debt.objects.filter(user=user)

        # Lent summary
        lent = debts.filter(direction='lent')
        total_lent = lent.aggregate(total=Sum('amount'))['total'] or 0
        lent_received = lent.aggregate(total=Sum('amount_paid'))['total'] or 0
        lent_pending = total_lent - lent_received

        # Borrowed summary
        borrowed = debts.filter(direction='borrowed')
        total_borrowed = borrowed.aggregate(total=Sum('amount'))['total'] or 0
        borrowed_paid = borrowed.aggregate(total=Sum('amount_paid'))['total'] or 0
        borrowed_pending = total_borrowed - borrowed_paid

        # Overdue
        overdue = debts.filter(
            due_date__lt=timezone.now().date(),
            status__in=['pending', 'partial']
        ).count()

        return Response({
            'total_lent': float(total_lent),
            'lent_received': float(lent_received),
            'lent_pending': float(lent_pending),
            'total_borrowed': float(total_borrowed),
            'borrowed_paid': float(borrowed_paid),
            'borrowed_pending': float(borrowed_pending),
            'overdue_count': overdue,
            'active_debts': debts.exclude(status='settled').count(),
            'settled_debts': debts.filter(status='settled').count(),
        })
