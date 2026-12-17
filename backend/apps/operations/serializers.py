"""
CIVORA Vehicle serializers.

Two serializers, mirroring the employees/bins pattern:

  VehicleListSerializer
    - Lean representation for the list endpoint: registration, type,
      capacity, ward, driver summary and derived status. No nested objects.

  VehicleSerializer
    - Full representation for create / retrieve / update.
    - Enforces registration_number immutability on updates and case-insensitive
      duplicate prevention on create.
    - Validates driver assignments (active employees only) and capacity.

Availability status is derived by _compute_status() — the single helper also
used to translate the ?availability= filter, so displayed status and
filtering can never disagree.
"""

from rest_framework import serializers

from apps.employees.models import Employee

from .models import Vehicle


# ── Shared status helper ──────────────────────────────────────────────────────

def _compute_status(vehicle):
    """
    Derive availability priority: inactive → maintenance → assigned → available.

    Stored facts only — is_active, under_maintenance, assigned_employee — so
    the value can never be stale. views._availability_q() mirrors these exact
    predicates for ?availability= filtering.
    """
    if not vehicle.is_active:
        return "inactive"
    if vehicle.under_maintenance:
        return "maintenance"
    if vehicle.assigned_employee_id is not None:
        return "assigned"
    return "available"


def _driver_summary(vehicle):
    """Render the assigned employee as "EMP-001 — Ravi Patil" or None."""
    emp = vehicle.assigned_employee
    if emp is None:
        return None
    return f"{emp.employee_id} — {emp.first_name} {emp.last_name}"


# ── VehicleListSerializer ────────────────────────────────────────────────────

class VehicleListSerializer(serializers.ModelSerializer):
    """
    Lean vehicle representation for GET /api/vehicles/.
    """

    status          = serializers.SerializerMethodField()
    assigned_driver = serializers.SerializerMethodField()

    class Meta:
        model  = Vehicle
        fields = [
            "registration_number", "vehicle_type", "capacity_kg",
            "ward", "assigned_driver",
            "is_active", "under_maintenance", "status",
            "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_status(self, obj):
        return _compute_status(obj)

    def get_assigned_driver(self, obj):
        return _driver_summary(obj)


# ── VehicleSerializer ────────────────────────────────────────────────────────

class VehicleSerializer(serializers.ModelSerializer):
    """
    Full vehicle representation for create / retrieve / update.
    """

    status          = serializers.SerializerMethodField()
    assigned_driver = serializers.SerializerMethodField()
    driver_inactive = serializers.SerializerMethodField()
    # Small read-only employee block — enough to render a detail page
    # without a second request. Contact fields stay in the employees API.
    assigned_employee_detail = serializers.SerializerMethodField()

    assigned_employee = serializers.SlugRelatedField(
        slug_field="employee_id",
        queryset=Employee.objects.all(),
        allow_null=True,
        required=False,
    )

    class Meta:
        model  = Vehicle
        fields = [
            "registration_number", "vehicle_type", "ward",
            "assigned_employee", "assigned_driver", "assigned_employee_detail",
            "driver_inactive",
            "capacity_kg", "under_maintenance", "is_active",
            "insurance_expiry_date", "fitness_expiry_date",
            "status",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "created_at", "updated_at", "status",
            "assigned_driver", "assigned_employee_detail", "driver_inactive",
        ]

    # ── Field-level validation ────────────────────────────────────────────────

    def validate_registration_number(self, value):
        """
        Immutable after creation — on updates the submitted value is silently
        replaced with the stored one, exactly like bin_id/employee_id.
        On create, '/' is rejected because it cannot appear in a URL lookup
        path segment; canonicalisation happens in Vehicle.save().
        """
        if self.instance is not None:
            return self.instance.registration_number
        if "/" in value:
            raise serializers.ValidationError(
                "registration_number cannot contain '/'."
            )
        return value

    def validate_assigned_employee(self, emp):
        """Only active employees may be newly assigned as drivers."""
        if emp is not None and not emp.is_active:
            raise serializers.ValidationError(
                f"Employee '{emp.employee_id}' is inactive and cannot be assigned."
            )
        return emp

    def validate_capacity_kg(self, value):
        if value is not None and value < 1:
            raise serializers.ValidationError(
                "capacity_kg must be at least 1."
            )
        return value

    def validate(self, data):
        """Cross-field: case-insensitive registration uniqueness on create only."""
        if self.instance is None:
            raw = data.get("registration_number", "")
            if raw and Vehicle.objects.filter(
                registration_number__iexact=" ".join(raw.split()).upper()
            ).exists():
                raise serializers.ValidationError(
                    {"registration_number": f"A vehicle with registration '{raw}' already exists."}
                )
        return data

    # ── Computed fields ───────────────────────────────────────────────────────

    def get_status(self, obj):
        return _compute_status(obj)

    def get_assigned_driver(self, obj):
        return _driver_summary(obj)

    def get_driver_inactive(self, obj):
        # Assignment is preserved when an employee is deactivated; this flag
        # surfaces the mismatch instead of silently unassigning the driver.
        return obj.assigned_employee is not None and not obj.assigned_employee.is_active

    def get_assigned_employee_detail(self, obj):
        emp = obj.assigned_employee
        if emp is None:
            return None
        return {
            "employee_id": emp.employee_id,
            "first_name":  emp.first_name,
            "last_name":   emp.last_name,
            "designation": emp.designation,
            "ward":        emp.ward,
        }
