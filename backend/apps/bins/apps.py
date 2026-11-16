from django.apps import AppConfig
from django.core.exceptions import ImproperlyConfigured


class BinsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.bins"
    label = "bins"

    def ready(self):
        """
        Validate threshold configuration at startup.
        Raises ImproperlyConfigured if any threshold value is out of range
        or if the threshold ordering is logically inconsistent.
        This mirrors the SECRET_KEY check in settings.py — fail loudly on
        misconfiguration rather than silently producing wrong status values.
        """
        from django.conf import settings

        high     = getattr(settings, "BIN_THRESHOLD_HIGH", 70)
        critical = getattr(settings, "BIN_THRESHOLD_CRITICAL", 90)
        offline  = getattr(settings, "BIN_OFFLINE_HOURS", 24)

        if not (1 <= high <= 99):
            raise ImproperlyConfigured(
                f"BIN_THRESHOLD_HIGH must be between 1 and 99 (got {high})."
            )
        if not (1 <= critical <= 99):
            raise ImproperlyConfigured(
                f"BIN_THRESHOLD_CRITICAL must be between 1 and 99 (got {critical})."
            )
        if high >= critical:
            raise ImproperlyConfigured(
                f"BIN_THRESHOLD_HIGH ({high}) must be less than "
                f"BIN_THRESHOLD_CRITICAL ({critical})."
            )
        if offline < 1:
            raise ImproperlyConfigured(
                f"BIN_OFFLINE_HOURS must be at least 1 (got {offline})."
            )
