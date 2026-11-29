from .base import PaymentProvider, PaymentUnavailable


class UnconfiguredProvider(PaymentProvider):
    """The default provider when no gateway credentials are present.

    This keeps the site fully functional without a merchant account: it simply
    reports that online payment is unavailable. It never creates a Payment row
    and never simulates a success — `create_order` raises PaymentUnavailable so
    the caller returns a clean 503 instead of a fake transaction.
    """

    name = 'unconfigured'

    def is_configured(self) -> bool:
        return False

    def get_available_methods(self):
        return []

    def create_order(self, payment, plan_config, method):
        raise PaymentUnavailable('Online payment is currently unavailable.')
