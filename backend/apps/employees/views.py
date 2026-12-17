"""
CIVORA Employee views.

EmployeeViewSet — CRUD for employees (list, create, retrieve, partial_update).

No destroy action — deactivate via PATCH {"is_active": false} instead, so
future collection-task history can keep referencing the employee record.
lookup_field = "employee_id" (user-assigned string, not DB PK).

Requires IsAdminUser (inherits IsAuthenticated from the global DRF default),
matching every other CIVORA API.
"""

from rest_framework import mixins, viewsets
from rest_framework.filters import SearchFilter
from rest_framework.permissions import IsAdminUser

from .models import Employee
from .serializers import EmployeeListSerializer, EmployeeSerializer


class EmployeeViewSet(
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """
    list          GET   /api/employees/                paginated with filters + search
    create        POST  /api/employees/                register a new employee
    retrieve      GET   /api/employees/{employee_id}/   full detail
    partial_update PATCH /api/employees/{employee_id}/  update fields; employee_id is read-only

    Filters (manual query params — no extra dependency required):
      ward, designation, is_active, search (employee_id, names, ward), page
    """

    permission_classes = [IsAdminUser]
    lookup_field       = "employee_id"
    filter_backends    = [SearchFilter]
    search_fields      = ["employee_id", "first_name", "last_name", "ward"]

    def get_queryset(self):
        qs = Employee.objects.all()

        params    = self.request.query_params
        ward      = params.get("ward")
        designation = params.get("designation")
        is_active = params.get("is_active")

        if ward:
            qs = qs.filter(ward__iexact=ward)
        if designation:
            qs = qs.filter(designation=designation)
        if is_active is not None:
            qs = qs.filter(is_active=(is_active.lower() == "true"))

        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return EmployeeListSerializer
        return EmployeeSerializer

    def update(self, request, *args, **kwargs):
        """
        Force partial=True on all update calls so the router's PUT method
        also behaves as a partial update, preventing an accidental PUT from
        clearing optional fields. Callers should use PATCH.
        """
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)
