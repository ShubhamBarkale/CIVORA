"""
CIVORA Smart Bin URL configuration.

Registered routes:

  GET  /api/bins/                           list all bins
  POST /api/bins/                           create a bin
  GET  /api/bins/{bin_id}/                  retrieve a bin
  PATCH /api/bins/{bin_id}/                 partial update a bin
  GET  /api/bins/{bin_id}/readings/         list reading history
  POST /api/bins/{bin_id}/readings/         submit a reading
  GET  /api/bins/geo/                       flat list for map rendering
  GET  /api/bins/wards/                     sorted, deduplicated ward names
  GET  /api/bins/summary/                   aggregated counts by status

PUT and DELETE are not registered — no full replacement or hard deletion.
bin_id is the user-assigned string (e.g. "BIN-001"), not the DB primary key.
"""

from django.urls import path, include
from rest_framework.routers import SimpleRouter

from .views import BinViewSet, ReadingViewSet, geo_list, ward_list, summary

# SimpleRouter generates list + detail routes without a trailing-slash issue.
router = SimpleRouter()
router.register(r"", BinViewSet, basename="bin")

urlpatterns = [
    # geo/ and wards/ must be registered BEFORE the router URLs.
    # The router's detail pattern ^(?P<bin_id>[^/.]+)/$ would otherwise match
    # "geo" and "wards" as bin_id values before these paths are reached.
    # summary/ must be registered BEFORE the router URLs for the same reason
    # as geo/ and wards/ — the router's detail pattern would otherwise match
    # "summary" as a bin_id value.
    path("geo/",     geo_list,   name="bin-geo"),
    path("wards/",   ward_list,  name="bin-wards"),
    path("summary/", summary,    name="bin-summary"),
    # Bin CRUD routes from the router (GET/POST on '', GET/PATCH on '{bin_id}/')
    path("", include(router.urls)),
    # Nested readings routes — manually registered so they sit under {bin_id}/
    path(
        "<str:bin_id>/readings/",
        ReadingViewSet.as_view({"get": "list", "post": "create"}),
        name="bin-readings",
    ),
]
