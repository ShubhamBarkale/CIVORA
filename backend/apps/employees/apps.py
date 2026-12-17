from django.apps import AppConfig


class EmployeesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.employees"
    label = "employees"

    # No ready() validation: unlike bins, this app introduces no env-driven
    # thresholds — there is nothing to misconfigure at startup.
