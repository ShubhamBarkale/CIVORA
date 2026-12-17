from django.conf import settings
from django.db import models


class Employee(models.Model):
    """
    A municipal workforce member managed by CIVORA administrators.

    Employees are operational records, NOT login accounts. The optional
    OneToOne link to Django's User is reserved for the future employee
    mobile application and is excluded from every API serializer — creating
    it now would grant nothing (all endpoints are admin-only) and exposing
    it would leak account internals.

    employee_id is the user-assigned identifier (e.g. "EMP-001") used as the
    API URL lookup key. It is unique and immutable after creation — the
    serializer enforces read-only on updates.

    Employment status is NOT stored: "active"/"inactive" is derived from
    is_active at serialization time so it can never go stale, mirroring how
    Bin status is never persisted. Deactivation replaces deletion so future
    collection-task history can keep referencing the employee.
    """

    DESIGNATION_CHOICES = [
        ("driver",     "Driver"),
        ("collector",  "Collector"),
        ("supervisor", "Supervisor"),
        ("technician", "Technician"),
    ]

    employee_id = models.CharField(max_length=50, unique=True)
    first_name  = models.CharField(max_length=100)
    last_name   = models.CharField(max_length=100)
    email       = models.EmailField(
        null=True, blank=True, unique=True,
        help_text="Optional; unique among employees when provided.",
    )
    phone       = models.CharField(max_length=20)
    address     = models.TextField(blank=True, default="")
    designation = models.CharField(max_length=50, choices=DESIGNATION_CHOICES)
    ward        = models.CharField(max_length=100)
    date_joined = models.DateField()
    is_active   = models.BooleanField(default=True)
    # Reserved for future mobile-app login integration; never exposed via API.
    user        = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="employee",
    )
    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["employee_id"]

    def __str__(self):
        return f"{self.employee_id} — {self.first_name} {self.last_name}"
