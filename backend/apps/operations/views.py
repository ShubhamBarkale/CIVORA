"""
CIVORA Vehicle views.

VehicleViewSet — CRUD for vehicles (list, create, retrieve, partial_update).

No destroy action — deactivate via PATCH {"is_active": false} instead, so
future collection-task history can keep referencing the vehicle record.
lookup_field = "registration_number" (canonical upper-case string).

Requires IsAdminUser (inherits IsAuthenticated from the global DRF default),
matching every other CIVORA API.
"""

from django.db.models import Q
from rest_framework import mixins, viewsets
from rest_framework.filters import SearchFilter
from rest_framework.permissions import IsAdminUser

from .models import Vehicle
from .serializers import VehicleListSerializer, VehicleSerializer


# ── Availability predicate — mirrors _compute_status() priority ───────────────
# One definition of each availability bucket, used both by the serializer's
# status derivation and by the ?availability= filter below, so a displayed
# status and its filter can never disagree.

def _availability_filter(value):
    """Translate an ?availability= value into ORM filters, or None if unknown."""
    if value == "inactive":
        return Q(is_active=False)
    if value == "maintenance":
        return Q(is_active=True, under_maintenance=True)
    if value == "assigned":
        return Q(is_active=True, under_maintenance=False,
                 assigned_employee__isnull=False)
    if value == "available":
        return Q(is_active=True, under_maintenance=False,
                 assigned_employee__isnull=True)
    return None


class VehicleViewSet(
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """
    list          GET   /api/vehicles/                          paginated with filters + search
    create        POST  /api/vehicles/                          register a vehicle
    retrieve      GET   /api/vehicles/{registration_number}/    full detail
    partial_update PATCH /api/vehicles/{registration_number}/  update fields; registration is read-only

    Filters (manual query params — no extra dependency required):
      vehicle_type, ward, availability, is_active, page
    Search (?search=) covers registration_number, ward and the assigned
    employee's ID and names.
    """

    permission_classes = [IsAdminUser]
    lookup_field       = "registration_number"
    filter_backends    = [SearchFilter]
    search_fields      = [
        "registration_number", "ward",
        "assigned_employee__employee_id",
        "assigned_employee__first_name",
        "assigned_employee__last_name",
    ]

    def get_queryset(self):
        qs = Vehicle.objects.select_related("assigned_employee")

        params      = self.request.query_params
        vehicle_type = params.get("vehicle_type")
        ward        = params.get("ward")
        availability = params.get("availability")
        is_active   = params.get("is_active")

        if vehicle_type:
            qs = qs.filter(vehicle_type=vehicle_type)
        if ward:
            qs = qs.filter(ward__iexact=ward)
        if availability:
            q = _availability_filter(availability.lower())
            if q is not None:
                qs = qs.filter(q)
        if is_active is not None:
            qs = qs.filter(is_active=(is_active.lower() == "true"))

        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return VehicleListSerializer
        return VehicleSerializer

    def update(self, request, *args, **kwargs):
        """
        Force partial=True on all update calls so the router's PUT method
        also behaves as a partial update, preventing an accidental PUT from
        clearing optional fields. Callers should use PATCH.
        """
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)
