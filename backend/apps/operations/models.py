from django.db import models


class Vehicle(models.Model):
    """
    A municipal waste-management fleet vehicle.

    registration_number is the real-world identifier and the API URL lookup
    key. It is unique and immutable after creation — the serializer enforces
    read-only on updates. save() canonicalises it (trim, collapse internal
    whitespace, uppercase) so every writer — API, tests, future management
    commands — stores the same form, and case/space variants can never both
    exist.

    Availability status (inactive/maintenance/assigned/available) is NOT
    stored: it is derived at query/serialization time from is_active,
    under_maintenance and the assigned_employee FK, so it can never go stale —
    the same philosophy as Bin and Employee status. Deactivation replaces
    deletion so future collection-task history keeps its reference.

    assigned_employee uses SET_NULL: losing the Employee row must not destroy
    fleet records. Deactivating the EMPLOYEE never touches this FK; the API
    surfaces a derived driver_inactive indicator instead.
    """

    VEHICLE_TYPE_CHOICES = [
        ("pickup",    "Pickup"),
        ("tipper",    "Tipper"),
        ("compactor", "Compactor"),
        ("mini_truck", "Mini Truck"),
    ]

    registration_number   = models.CharField(max_length=20, unique=True)
    vehicle_type          = models.CharField(max_length=50, choices=VEHICLE_TYPE_CHOICES)
    ward                  = models.CharField(max_length=100)
    assigned_employee     = models.ForeignKey(
        "employees.Employee",
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="vehicles",
    )
    capacity_kg           = models.PositiveIntegerField(null=True, blank=True)
    under_maintenance     = models.BooleanField(default=False)
    is_active             = models.BooleanField(default=True)
    insurance_expiry_date = models.DateField(null=True, blank=True)
    fitness_expiry_date   = models.DateField(null=True, blank=True)
    created_at            = models.DateTimeField(auto_now_add=True)
    updated_at            = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["registration_number"]

    def save(self, *args, **kwargs):
        # Canonical form: trimmed, single internal spaces, upper-case.
        self.registration_number = " ".join(self.registration_number.split()).upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.registration_number} — {self.get_vehicle_type_display()}"
