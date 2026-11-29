"""
Provider selection.

The active provider is chosen entirely from environment variables — no hardcoded
gateway in the subscription code. `get_provider()` returns a usable adapter, or
`UnconfiguredProvider` when either nothing is selected or the selected provider
lacks credentials. That guarantees the checkout degrades to "unavailable" rather
than a broken redirect, and never simulates a payment.
"""
import os

from .base import PaymentProvider, PaymentUnavailable
from .unconfigured import UnconfiguredProvider
from .stripe_provider import StripeProvider
from .manual_provider import ManualProvider
from .raast_provider import RaastProvider
from .lemonsqueezy_provider import LemonSqueezyProvider
from .safepay_provider import SafepayProvider

# Registry of adapters keyed by the PAYMENT_PROVIDER env value.
PROVIDERS = {
    'stripe': StripeProvider,
    'manual': ManualProvider,
    'raast': RaastProvider,
    'lemonsqueezy': LemonSqueezyProvider,
    'safepay': SafepayProvider,
}


def get_provider() -> PaymentProvider:
    selected = os.getenv('PAYMENT_PROVIDER', '').strip().lower()

    if selected in PROVIDERS:
        provider = PROVIDERS[selected]()
        # A selected provider with missing credentials must not pretend to work.
        if provider.is_configured():
            return provider
    # Nothing configured (or selected provider incomplete) → unavailable.
    return UnconfiguredProvider()


def get_online_available_methods():
    """Payment methods the currently-active provider actually accepts.

    Returns [] when online payment is unavailable (unconfigured), so the
    frontend can hide unavailable methods and/or show the unavailable notice.
    """
    provider = get_provider()
    if not provider.is_configured():
        return []
    return provider.get_available_methods()
