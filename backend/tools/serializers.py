from rest_framework import serializers
from .models import ZakatCalculation, CurrencyPreference, ToolUsage


class ZakatCalculationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ZakatCalculation
        fields = [
            'id',
            'cash', 'bank_balance', 'gold_value', 'silver_value',
            'investments', 'business_assets', 'liabilities', 'silver_rate',
            'total_assets', 'net_wealth', 'nisab_threshold',
            'is_eligible', 'zakat_due',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'total_assets', 'net_wealth',
                            'nisab_threshold', 'is_eligible', 'zakat_due']

    def validate_silver_rate(self, value):
        """Silver rate must be positive"""
        if value <= 0:
            raise serializers.ValidationError('Silver rate must be positive.')
        return value

    def create(self, validated_data):
        """Calculate zakat values on creation"""
        # Cast to float to avoid Decimal/float mixing (DecimalField returns Decimal)
        cash = float(validated_data.get('cash', 0) or 0)
        bank = float(validated_data.get('bank_balance', 0) or 0)
        gold = float(validated_data.get('gold_value', 0) or 0)
        silver = float(validated_data.get('silver_value', 0) or 0)
        investments = float(validated_data.get('investments', 0) or 0)
        business = float(validated_data.get('business_assets', 0) or 0)
        liabilities = float(validated_data.get('liabilities', 0) or 0)
        silver_rate = float(validated_data.get('silver_rate', 3200) or 3200)

        total_assets = cash + bank + gold + silver + investments + business
        net_wealth = max(total_assets - liabilities, 0)
        nisab = 612.36 * silver_rate  # Silver nisab (lower threshold)
        is_eligible = net_wealth >= nisab and nisab > 0
        zakat_due = net_wealth * 0.025 if is_eligible else 0

        validated_data.update({
            'total_assets': total_assets,
            'net_wealth': net_wealth,
            'nisab_threshold': nisab,
            'is_eligible': is_eligible,
            'zakat_due': zakat_due,
        })

        return super().create(validated_data)


class CurrencyPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CurrencyPreference
        fields = ['base_currency', 'target_currency', 'favorite_currencies', 'updated_at', 'created_at']
        read_only_fields = ['updated_at', 'created_at']

    def validate_base_currency(self, value):
        """Validate currency code is 3 characters"""
        if len(value) != 3:
            raise serializers.ValidationError('Currency code must be 3 characters (ISO 4217).')
        return value.upper()

    def validate_target_currency(self, value):
        if len(value) != 3:
            raise serializers.ValidationError('Currency code must be 3 characters (ISO 4217).')
        return value.upper()

    def validate_favorite_currencies(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError('Favorite currencies must be a list.')
        # Validate each is 3 chars
        for curr in value:
            if not isinstance(curr, str) or len(curr) != 3:
                raise serializers.ValidationError('Each currency must be a 3-character code.')
        return [c.upper() for c in value]


class ToolUsageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ToolUsage
        fields = ['tool_name', 'action', 'metadata']
        read_only_fields = ['created_at']