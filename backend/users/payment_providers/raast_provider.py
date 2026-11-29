"""
Raast P2M adapter — placeholder until a licensed provider is onboarded.

This file intentionally does NOT contain a fabricated Raast API, signature or
endpoint. Raast P2M is available through licensed payment aggregators / banks in
Pakistan, and each has its own official API (order creation, dynamic QR, status
inquiry and IPN/webhook). Those details must be filled in from the chosen
provider's OFFICIAL documentation once a merchant account is approved.

Until then this adapter is never "configured", so the checkout reports online
payment as unavailable and no fake transaction is ever created.
"""
import os

from .base import (
    PaymentProvider,
    ProviderNotConfigured,
    CheckoutData,
)


class RaastProvider(PaymentProvider):
    """Base for a Raast P2M-capable aggregator.

    To activate, set `PAYMENT_PROVIDER=raast` AND the provider credentials, then
    implement the concrete HTTP calls in `create_order` / `parse_webhook` /
    `verify_payment` using the official API docs. See backend/.env.example.
    """

    name = 'raast'

    def __init__(self):
        # Generic credential slots — the actual env var names depend on the
        # licensed aggregator chosen. Kept provider-agnostic on purpose.
        self.merchant_id = os.getenv('PAYMENT_MERCHANT_ID', '').strip()
        self.api_key = os.getenv('PAYMENT_API_KEY', '').strip()
        self.api_secret = os.getenv('PAYMENT_API_SECRET', '').strip()
        self.base_url = os.getenv('PAYMENT_BASE_URL', '').strip()

    def is_configured(self) -> bool:
        # Not configured until a real Raast aggregator + credentials exist.
        return bool(self.base_url and self.merchant_id)

    def get_available_methods(self):
        # Only advertise Raast/bank coverage once actually wired up.
        if self.is_configured():
            return ['raast', 'bank_transfer', 'wallet']
        return []

    def create_order(self, payment, plan_config, method):
        # TODO(provider): call the licensed aggregator's create-order endpoint per
        # its official documentation (dynamic QR / redirect / request-to-pay).
        raise ProviderNotConfigured(
            'raast adapter is a placeholder. Configure a licensed Raast P2M '
            'aggregator and implement create_order() per its official docs.'
        )

    def parse_webhook(self, request):
        # TODO(provider): validate the aggregator's IPN signature per official docs.
        raise ProviderNotConfigured('raast adapter is a placeholder.')
