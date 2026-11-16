"""
CIVORA Smart Bin URL configuration.

Registered routes:

  GET  /api/bins/                           list all bins
  POST /api/bins/                           create a bin
  GET  /api/bins/{bin_id}/                  retrieve a bin
  PATCH /api/bins/{bin_id}/                 partial update a bin
  GET  /api/bins/{bin_id}/readings/         list reading history
  POST /api/bins/{bin_id}/readings/         submit a reading

PUT and DELETE are not registered — no full replacement or hard deletion.
bin_id is the user-assigned string (e.g. "BIN-001"), not the DB primary key.
"""

from django.urls import path, include
from rest_framework.routers import SimpleRouter

from .views import BinViewSet, ReadingViewSet, geo_list, ward_list

# SimpleRouter generates list + detail routes without a trailing-slash issue.
router = SimpleRouter()
router.register(r"", BinViewSet, basename="bin")

urlpatterns = [
    # geo/ and wards/ must be registered BEFORE the router URLs.
    # The router's detail pattern ^(?P<bin_id>[^/.]+)/$ would otherwise match
    # "geo" and "wards" as bin_id values before these paths are reached.
    path("geo/",   geo_list,   name="bin-geo"),
    path("wards/", ward_list,  name="bin-wards"),
    # Bin CRUD routes from the router (GET/POST on '', GET/PATCH on '{bin_id}/')
    path("", include(router.urls)),
    # Nested readings routes — manually registered so they sit under {bin_id}/
    path(
        "<str:bin_id>/readings/",
        ReadingViewSet.as_view({"get": "list", "post": "create"}),
        name="bin-readings",
    ),
]
