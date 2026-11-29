from django.apps import AppConfig


class WhatsappConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'whatsapp'

    def ready(self):
        # Register the WhatsApp provider in the provider registry.
        # Imported lazily to avoid circular imports during Django startup.
        from whatsapp.providers import registry  # noqa: F401
