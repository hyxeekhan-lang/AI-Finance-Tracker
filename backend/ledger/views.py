from rest_framework import serializers, viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone

from .models import Committee, Loan


class CommitteeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Committee
        fields = ['id', 'name', 'monthly_amount', 'members_count', 'my_turn',
                  'start_date', 'notes', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate(self, data):
        members = data.get('members_count', getattr(self.instance, 'members_count', None))
        my_turn = data.get('my_turn', getattr(self.instance, 'my_turn', 1))
        if members and my_turn and my_turn > members:
            raise serializers.ValidationError('Aapki bari members ki total tadaad se zyada nahi ho sakti.')
        return data


class LoanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Loan
        fields = ['id', 'person_name', 'direction', 'amount', 'description',
                  'date', 'due_date', 'is_settled', 'settled_at', 'created_at']
        read_only_fields = ['id', 'settled_at', 'created_at']


class CommitteeViewSet(viewsets.ModelViewSet):
    serializer_class = CommitteeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Committee.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class LoanViewSet(viewsets.ModelViewSet):
    serializer_class = LoanSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Loan.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'])
    def settle(self, request, pk=None):
        loan = self.get_object()
        loan.is_settled = not loan.is_settled
        loan.settled_at = timezone.now() if loan.is_settled else None
        loan.save()
        return Response(LoanSerializer(loan).data)


