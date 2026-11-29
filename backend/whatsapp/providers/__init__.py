from whatsapp.providers.base import WhatsAppProvider, ProviderRegistry, registry
from whatsapp.providers.meta import MetaWhatsAppProvider

# Auto-register the Meta provider
registry.register(MetaWhatsAppProvider())
