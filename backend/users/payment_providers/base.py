"""
Provider-agnostic payment abstraction.

The subscription system never talks to a specific gateway directly. Every
payment method (cards, Raast P2M, wallets, bank) goes through a PaymentProvider
adapter. Adapters live in this package; which one is active is decided by the
`PAYMENT_PROVIDER` environment variable (see `registry.py`).

Nothing in this module hardcodes a real gateway URL, signature scheme or
credential. Those details belong to each concrete adapter and must come from the
official provider documentation. The `base` module only defines the contract so
providers can be swapped later without touching the subscription code.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any, Dict, List, Optional


class ProviderError(Exception):
    """Base error for provider-level failures."""


class ProviderNotConfigured(ProviderError):
    """Raised when a provider is selected but its credentials are missing."""


class PaymentUnavailable(ProviderError):
    """Raised when no payment provider is configured (online payment off)."""


class UnsupportedMethod(ProviderError):
    """Raised when a requested payment method is not offered by the provider."""


class InvalidPlan(ProviderError):
    """Raised when the requested plan does not exist on the backend."""


@dataclass
class CheckoutData:
    """Safe data returned to the client after an order is created.

    Never contains secrets — only what the frontend needs to redirect the user
    (a provider-hosted URL or, for offline/manual methods, instructions).
    """
    redirect_url: str = ''
    provider_transaction_id: str = ''
    method: str = 'online'
    extra: Dict[str, Any] = field(default_factory=dict)


@dataclass
class WebhookPayload:
    """Normalised webhook/IPN payload regardless of provider wire format."""
    provider: str
    event_id: str
    order_id: str                    # our internal order_id (from provider metadata)
    provider_transaction_id: str = ''
    amount: str = ''                 # major units, e.g. "999.00"
    currency: str = ''               # "PKR"
    status: str = 'pending'          # paid | failed | cancelled | expired | refunded
    raw: Dict[str, Any] = field(default_factory=dict)


class PaymentProvider(ABC):
    """Contract every payment provider adapter must implement."""

    # Machine-readable provider key, e.g. 'stripe', 'raast', 'manual'.
    name: str = 'base'

    @abstractmethod
    def is_configured(self) -> bool:
        """True when all required credentials for this provider are present.

        This is the single gate used to decide whether online payment is on or
        off. A provider must never be "configured" with empty secrets.
        """

    def get_available_methods(self) -> List[str]:
        """Payment methods this provider actually offers (only what is real).

        Values align with Payment.payment_method: card, raast, jazzcash,
        easypaise, bank_transfer, wallet. Unknown/unsupported methods are not
        listed, so the checkout never shows methods the provider can't take.
        """
        return []

    def create_order(self, payment, plan_config: dict, method: str) -> CheckoutData:
        """Send a new order to the gateway.

        :param payment: the pending Payment row (has order_id, amount, currency,
                        user, plan already set).
        :param plan_config: backend-controlled plan dict (amount, currency, name).
        :param method: the requested payment method.
        :return: CheckoutData for the client.
        """
        raise ProviderNotConfigured(self.name)

    def verify_payment(self, payment) -> bool:
        """Independently confirm a payment with the gateway where supported.

        Always returns True for manual/offline methods (there is no gateway to
        query) — those rely on human verification instead. Online providers
        should re-query the gateway rather than trusting the webhook body alone.
        """
        return True

    def parse_webhook(self, request) -> WebhookPayload:
        """Authenticate and normalise an incoming webhook/IPN request.

        Must validate the signature/authenticity before returning a payload.
        Raises ProviderError on an unauthenticated/invalid webhook.
        """
        raise NotImplementedError

    def refund_payment(self, payment, amount: Optional[Decimal]) -> None:
        raise ProviderNotConfigured(self.name)
