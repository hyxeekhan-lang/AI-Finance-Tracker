from rest_framework import serializers
from .models import Debt, DebtPayment


class DebtPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = DebtPayment
        fields = ['id', 'amount', 'date', 'note', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Amount must be greater than 0.')
        return value

    def create(self, validated_data):
        debt = validated_data.pop('debt')
        payment = DebtPayment.objects.create(debt=debt, **validated_data)
        # Update debt amount_paid and status
        total_paid = debt.payments.aggregate(total=serializers.models.Sum('amount'))['total'] or 0
        debt.amount_paid = total_paid
        if total_paid >= debt.amount:
            debt.status = 'settled'
        elif total_paid > 0:
            debt.status = 'partial'
        else:
            debt.status = 'pending'
        debt.save()
        return payment


class DebtSerializer(serializers.ModelSerializer):
    remaining = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    progress_percent = serializers.FloatField(read_only=True)
    payments = DebtPaymentSerializer(many=True, read_only=True)

    class Meta:
        model = Debt
        fields = [
            'id', 'person_name', 'person_phone', 'direction', 'amount',
            'amount_paid', 'remaining', 'progress_percent', 'reason',
            'date_given', 'due_date', 'status', 'notes', 'payments',
            'created_at',
        ]
        read_only_fields = ['id', 'amount_paid', 'status', 'created_at']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Amount must be greater than 0.')
        return value

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)
