"""
Manual / offline adapter — bank transfer or wallet transfer verified by a human.

This is the fallback the site already used: the user is shown the merchant's
bank/wallet details, sends the money outside the app, then submits the
transaction ID (TID). An admin verifies and activates the plan. There is no
gateway to call, so `verify_payment` returns True and fulfilment happens through
the existing admin approval endpoints rather than a webhook.

Not a real-time gateway — it exists so the subscription service can keep working
offline while no online provider is configured.
"""
from .base import PaymentProvider, CheckoutData


class ManualProvider(PaymentProvider):
    name = 'manual'

    def is_configured(self) -> bool:
        # Always usable: no gateway credentials required, human-verified.
        return True

    def get_available_methods(self):
        return ['bank_transfer']

    def create_order(self, payment, plan_config, method):
        return CheckoutData(
            redirect_url='',
            provider_transaction_id=payment.transaction_id,
            method='manual',
            extra={
                'bank_name': 'Your Bank',
                'account_title': 'AI Finance Tracker',
                'account_number': '0000000000000',
                'iban': 'N/A',
            },
        )
