"""
CIVORA Employee serializers.

Two serializers, mirroring the bins pattern:

  EmployeeListSerializer
    - Lean representation for the list endpoint: identification, designation,
      ward and derived status. Contact details are detail-only so list
      responses stay small and expose no unnecessary personal information.

  EmployeeSerializer
    - Full representation for create / retrieve / update.
    - Enforces employee_id immutability on updates.
    - Validates phone format, email uniqueness and date_joined.
"""

import re

from django.utils import timezone
from rest_framework import serializers

from .models import Employee

# digits, optional leading +, spaces/dashes/hyphens as separators, 7–15 digits
_PHONE_RE = re.compile(r"^\+?[\d\s\-]{7,20}$")


# ── Shared helpers ─────────────────────────────────────────────────────────────

def _compute_status(is_active):
    """Derive display status from the stored flag — nothing is persisted."""
    return "active" if is_active else "inactive"


# ── EmployeeListSerializer ────────────────────────────────────────────────────

class EmployeeListSerializer(serializers.ModelSerializer):
    """
    Lean employee representation for GET /api/employees/.
    """

    status = serializers.SerializerMethodField()

    class Meta:
        model  = Employee
        fields = [
            "employee_id", "first_name", "last_name",
            "designation", "ward", "date_joined",
            "is_active", "status",
            "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_status(self, obj):
        return _compute_status(obj.is_active)


# ── EmployeeSerializer ────────────────────────────────────────────────────────

class EmployeeSerializer(serializers.ModelSerializer):
    """
    Full employee representation for create / retrieve / update.
    """

    status = serializers.SerializerMethodField()

    class Meta:
        model  = Employee
        fields = [
            "employee_id", "first_name", "last_name",
            "email", "phone", "address",
            "designation", "ward", "date_joined",
            "is_active", "status",
            "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at", "status"]

    # ── Field-level validation ────────────────────────────────────────────────

    def validate_employee_id(self, value):
        """
        employee_id is immutable after creation — on updates the submitted
        value is silently replaced with the stored one, exactly as bin_id.
        """
        if self.instance is not None:
            return self.instance.employee_id
        return value

    def validate_email(self, value):
        """Explicit uniqueness check for a clear error message on create."""
        if not value:
            return value
        qs = Employee.objects.exclude(pk=self.instance.pk) \
            if self.instance else Employee.objects.all()
        if qs.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                f"An employee with email '{value}' already exists."
            )
        return value

    def validate_phone(self, value):
        if not _PHONE_RE.match(value):
            raise serializers.ValidationError(
                "phone must contain 7–15 digits, optionally starting with '+'."
            )
        return value

    def validate_date_joined(self, value):
        if value > timezone.now().date():
            raise serializers.ValidationError(
                "date_joined cannot be in the future."
            )
        return value

    def validate(self, data):
        """Cross-field: enforce employee_id uniqueness on create only."""
        if self.instance is None:
            employee_id = data.get("employee_id", "")
            if Employee.objects.filter(employee_id=employee_id).exists():
                raise serializers.ValidationError(
                    {"employee_id": f"An employee with ID '{employee_id}' already exists."}
                )
        return data

    # ── Computed fields ──────────────────────────────────────────────────────

    def get_status(self, obj):
        return _compute_status(obj.is_active)
