"""
Base provider interface for WhatsApp business message providers.
Each provider (Meta, Twilio, etc.) implements these methods.
"""
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List


class WhatsAppProvider(ABC):
    """
    Abstract base class for WhatsApp message providers.
    Implementations handle webhook verification, message extraction,
    and optional message sending.
    """

    @property
    @abstractmethod
    def name(self) -> str:
        """Unique provider identifier (e.g. 'meta', 'twilio')."""
        pass

    @property
    @abstractmethod
    def label(self) -> str:
        """Human-readable provider name."""
        pass

    @abstractmethod
    def verify_webhook(self, request) -> bool:
        """
        Handle webhook verification challenge.
        Returns True if verification succeeds, False otherwise.
        """
        pass

    @abstractmethod
    def extract_message(self, request) -> Optional[Dict[str, Any]]:
        """
        Extract message data from an incoming webhook request.
        Returns a dict with: provider_message_id, from_number, to_number, body
        Returns None if no message found.
        """
        pass

    def send_message(self, connection, to_number: str, body: str) -> bool:
        """
        Optional: send a message via this provider.
        Default implementation returns False (read-only providers).
        """
        return False

    def get_webhook_instructions(self) -> str:
        """Return instructions for configuring this provider's webhook."""
        return f"Configure your webhook URL to point to your server endpoint."


class ProviderRegistry:
    """Registry of available WhatsApp providers."""

    def __init__(self):
        self._providers: Dict[str, WhatsAppProvider] = {}

    def register(self, provider: WhatsAppProvider) -> None:
        """Register a provider instance."""
        self._providers[provider.name] = provider

    def get(self, name: str) -> Optional[WhatsAppProvider]:
        """Retrieve a provider by name."""
        return self._providers.get(name)

    def all(self) -> List[WhatsAppProvider]:
        """Get all registered providers."""
        return list(self._providers.values())

    def get_provider_label(self, name: str) -> str:
        """Get human-readable label for a provider, or the name itself if not found."""
        provider = self._providers.get(name)
        return provider.label if provider else name

    def choices(self):
        """Return choices tuple for Django model fields."""
        return [(p.name, p.label) for p in self.all()]


# Global registry instance
registry = ProviderRegistry()
