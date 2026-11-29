from rest_framework import serializers
from .models import WhatsAppConnection, WhatsAppMessage, WhatsAppTransaction


class WhatsAppConnectionSerializer(serializers.ModelSerializer):
    """Serializer for WhatsApp connection configuration."""

    has_app_secret = serializers.SerializerMethodField()

    class Meta:
        model = WhatsAppConnection
        fields = [
            'id', 'phone_number_id', 'phone_number', 'business_account_id',
            'provider', 'is_active', 'has_app_secret', 'last_webhook_at', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'is_active', 'has_app_secret', 'last_webhook_at', 'created_at', 'updated_at']

    def get_has_app_secret(self, obj):
        return bool(obj.app_secret)


class WhatsAppConnectSerializer(serializers.Serializer):
    """Serializer for the initial WhatsApp connection request."""

    phone_number_id = serializers.CharField(max_length=100)
    phone_number = serializers.CharField(max_length=20)
    business_account_id = serializers.CharField(max_length=100)
    provider = serializers.ChoiceField(choices=[('meta', 'Meta WhatsApp'), ('twilio', 'Twilio')], default='meta')
    app_secret = serializers.CharField(max_length=200, required=False, allow_blank=True,
        help_text="Meta App Secret for webhook signature validation (optional but recommended)")

    def validate(self, attrs):
        # Normalize phone number to E.164
        phone = attrs['phone_number']
        if not phone.startswith('+'):
            phone = '+' + phone
        attrs['phone_number'] = phone
        return attrs


class WhatsAppMessageSerializer(serializers.ModelSerializer):
    """Serializer for WhatsApp message logs."""

    class Meta:
        model = WhatsAppMessage
        fields = [
            'id', 'connection', 'provider_message_id', 'from_number', 'to_number',
            'body', 'transaction_type', 'parsed_amount', 'parsed_category',
            'parsed_description', 'parsed_date', 'transaction_created',
            'transaction_created_at', 'processed', 'error_message',
            'received_at', 'processed_at',
        ]
        read_only_fields = [
            'id', 'connection', 'provider_message_id', 'from_number', 'to_number',
            'body', 'transaction_type', 'parsed_amount', 'parsed_category',
            'parsed_description', 'parsed_date', 'transaction_created',
            'transaction_created_at', 'processed', 'error_message',
            'received_at', 'processed_at',
        ]


class WhatsAppTransactionSerializer(serializers.ModelSerializer):
    """Serializer for transactions created via WhatsApp."""

    class Meta:
        model = WhatsAppTransaction
        fields = [
            'id', 'message', 'user', 'transaction_type', 'transaction_id',
            'amount', 'description', 'category_or_source', 'date', 'created_at',
        ]
        read_only_fields = [
            'id', 'message', 'user', 'created_at',
        ]
