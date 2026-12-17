"""
CIVORA Employee URL configuration.

Registered routes:

  GET   /api/employees/                  list all employees
  POST  /api/employees/                  create an employee
  GET   /api/employees/{employee_id}/   retrieve an employee
  PATCH /api/employees/{employee_id}/   partial update an employee

PUT and DELETE are not registered — no full replacement or hard deletion.
employee_id is the user-assigned string (e.g. "EMP-001"), not the DB PK.
No custom sub-routes exist yet, so no paths precede the router include.
"""

from django.urls import path, include
from rest_framework.routers import SimpleRouter

from .views import EmployeeViewSet

# SimpleRouter generates list + detail routes without a trailing-slash issue.
router = SimpleRouter()
router.register(r"", EmployeeViewSet, basename="employee")

urlpatterns = [
    path("", include(router.urls)),
]
