"""
CIVORA Vehicle URL configuration.

Registered routes:

  GET   /api/vehicles/                            list all vehicles
  POST  /api/vehicles/                            create a vehicle
  GET   /api/vehicles/{registration_number}/      retrieve a vehicle
  PATCH /api/vehicles/{registration_number}/      partial update a vehicle

PUT and DELETE are not registered — no full replacement or hard deletion.
registration_number is the canonical upper-case string (e.g. "MH15 AB 1234"),
not the DB PK. Registration numbers containing '/' are rejected at the
serializer, so the default lookup regex ([^/.]+) is always sufficient; spaces
are percent-encoded by clients. No custom sub-routes exist yet, so no paths
precede the router include.
"""

from django.urls import path, include
from rest_framework.routers import SimpleRouter

from .views import VehicleViewSet

# SimpleRouter generates list + detail routes without a trailing-slash issue.
router = SimpleRouter()
router.register(r"", VehicleViewSet, basename="vehicle")

urlpatterns = [
    path("", include(router.urls)),
]
