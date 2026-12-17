from django.apps import AppConfig


class OperationsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.operations"
    label = "operations"

    # No ready() validation: this app introduces no env-driven settings —
    # there is nothing to misconfigure at startup.
    # Part 4.3 will add the CollectionTask model to this same app.
