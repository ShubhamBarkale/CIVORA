"""
CIVORA Smart Bin views.

BinViewSet    — CRUD for bins (list, create, retrieve, partial_update).
                No destroy — deactivate via PATCH {"is_active": false}.
                lookup_field = "bin_id" (user-assigned string, not DB PK).

ReadingViewSet — list and create fill-level readings for a specific bin.
                 No update or delete endpoints.

Both require IsAdminUser (inherits IsAuthenticated from global DRF default).

Status filtering uses a Subquery annotation so the database applies thresholds;
no Python-side list loading regardless of dataset size.
"""

from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Q, OuterRef, Subquery
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.filters import SearchFilter
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .models import Bin, FillLevelReading
from .serializers import BinListSerializer, BinSerializer, BinGeoSerializer, FillLevelReadingSerializer


# ── Queryset helpers ──────────────────────────────────────────────────────────

def _annotated_bins_qs():
    """
    Annotate the Bin queryset with the latest reading's fill_percentage and
    recorded_at per bin. These drive status computation in serializers and the
    ?status= filter without loading any rows into Python memory.
    """
    latest = FillLevelReading.objects.filter(
        bin=OuterRef("pk")
    ).order_by("-recorded_at")

    return Bin.objects.annotate(
        latest_fill=Subquery(latest.values("fill_percentage")[:1]),
        latest_at=Subquery(latest.values("recorded_at")[:1]),
    )


def _apply_status_filter(qs, status_param):
    """
    Translate a ?status= query string value into ORM filters on an annotated
    Bin queryset. Returns qs unchanged for unrecognised values.

    Status priority mirrors _compute_status() in serializers.py:
      inactive → offline → critical → high → normal
    """
    if not status_param:
        return qs

    high     = settings.BIN_THRESHOLD_HIGH
    critical = settings.BIN_THRESHOLD_CRITICAL
    cutoff   = timezone.now() - timedelta(hours=settings.BIN_OFFLINE_HOURS)

    offline_q = Q(latest_at__isnull=True) | Q(latest_at__lt=cutoff)

    if status_param == "inactive":
        return qs.filter(is_active=False)

    if status_param == "offline":
        # Active bins with no reading ever, or whose last reading is too old.
        return qs.filter(is_active=True).filter(offline_q)

    if status_param == "critical":
        return qs.filter(
            is_active=True,
            latest_fill__gte=critical,
            latest_at__gte=cutoff,
        )

    if status_param == "high":
        return qs.filter(
            is_active=True,
            latest_fill__gte=high,
            latest_fill__lt=critical,
            latest_at__gte=cutoff,
        )

    if status_param == "normal":
        return qs.filter(
            is_active=True,
            latest_fill__lt=high,
            latest_at__gte=cutoff,
        )

    return qs


# ── BinViewSet ────────────────────────────────────────────────────────────────

class BinViewSet(
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """
    list        GET   /api/bins/            paginated with filters + search
    create      POST  /api/bins/            register a new bin
    retrieve    GET   /api/bins/{bin_id}/   full detail + 10 recent readings
    partial_update PATCH /api/bins/{bin_id}/ update fields; bin_id is read-only

    No destroy action — use PATCH {"is_active": false} to deactivate.
    """

    permission_classes = [IsAdminUser]
    lookup_field       = "bin_id"
    filter_backends    = [SearchFilter]
    # DRF SearchFilter searches across these fields with ?search=
    search_fields      = ["bin_id", "name", "ward"]

    def get_queryset(self):
        qs = _annotated_bins_qs()

        # Manual filters — no extra dependency required.
        params = self.request.query_params
        ward      = params.get("ward")
        bin_type  = params.get("bin_type")
        is_active = params.get("is_active")
        status_p  = params.get("status")

        if ward:
            qs = qs.filter(ward__iexact=ward)
        if bin_type:
            qs = qs.filter(bin_type=bin_type)
        if is_active is not None:
            qs = qs.filter(is_active=(is_active.lower() == "true"))
        if status_p:
            qs = _apply_status_filter(qs, status_p.lower())

        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return BinListSerializer
        return BinSerializer

    def update(self, request, *args, **kwargs):
        """
        Force partial=True on all update calls so the router's PUT method
        also behaves as a partial update. Callers should use PATCH, but this
        prevents an accidental PUT from clearing optional fields.
        """
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)


# ── ReadingViewSet ────────────────────────────────────────────────────────────

class ReadingViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """
    list   GET  /api/bins/{bin_id}/readings/   paginated reading history
    create POST /api/bins/{bin_id}/readings/   submit a fill-level reading

    No update or delete endpoints — readings are immutable historical records.
    bin_id comes from the URL kwarg; recorded_at is set by auto_now_add.
    """

    permission_classes = [IsAdminUser]
    serializer_class   = FillLevelReadingSerializer

    def _get_bin(self):
        """Resolve bin_id URL kwarg to a Bin instance (404 if not found)."""
        return get_object_or_404(Bin, bin_id=self.kwargs["bin_id"])

    def get_queryset(self):
        return FillLevelReading.objects.filter(
            bin=self._get_bin()
        ).order_by("-recorded_at")

    def perform_create(self, serializer):
        serializer.save(bin=self._get_bin())


# ── geo_list ──────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAdminUser])
def geo_list(request):
    """
    GET /api/bins/geo/

    Returns all bins with valid GPS coordinates as a flat (non-paginated) list
    suitable for rendering map markers.

    Includes ALL bins, including inactive ones, so all five status values
    can appear on the map. Clients filter by status client-side.

    Uses _annotated_bins_qs() so status computation in BinGeoSerializer
    runs from annotations rather than issuing a per-row DB query.
    """
    qs = _annotated_bins_qs()
    # latitude and longitude are non-nullable in the model, so this filter
    # is defensive — it protects against any future model change.
    qs = qs.exclude(latitude__isnull=True).exclude(longitude__isnull=True)
    serializer = BinGeoSerializer(qs, many=True)
    return Response(serializer.data)


# ── ward_list ─────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAdminUser])
def ward_list(request):
    """
    GET /api/bins/wards/

    Returns a sorted list of distinct ward values, case-insensitively
    deduplicated to prevent "Ward 1", "ward 1" and "WARD 1" appearing as
    separate entries.

    Uses Lower() to group variants, then Min() to pick the alphabetically
    first actual value as the canonical readable name. The Bin model and
    BinFormPage are unchanged — wards remain free-text strings.
    """
    from django.db.models import Min
    from django.db.models.functions import Lower

    wards = (
        Bin.objects
           .exclude(ward__exact="")
           .exclude(ward__isnull=True)
           .annotate(lower_ward=Lower("ward"))
           .values("lower_ward")
           .annotate(canonical=Min("ward"))
           .order_by("lower_ward")
           .values_list("canonical", flat=True)
    )
    # Strip any whitespace-only entries that passed model-level validation
    result = [w for w in wards if w.strip()]
    return Response(result)


# ── summary ──────────────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAdminUser])
def summary(request):
    """
    GET /api/bins/summary/

    Returns aggregated bin counts by status for the dashboard overview:
      {total, normal, high, critical, offline, inactive}

    Buckets are mutually exclusive and mirror the priority order of
    _compute_status() / _apply_status_filter(): inactive → offline →
    critical → high → normal. Each bucket therefore counts exactly the
    bins that GET /api/bins/?status=<bucket> would return, and the five
    status buckets always sum to "total".

    Count(..., filter=Q(...)) compiles to a single SQL CASE WHEN
    aggregation over the annotated queryset — one query, no per-bin
    queries and no rows loaded into Python.
    """
    high     = settings.BIN_THRESHOLD_HIGH
    critical = settings.BIN_THRESHOLD_CRITICAL
    cutoff   = timezone.now() - timedelta(hours=settings.BIN_OFFLINE_HOURS)

    fresh = Q(is_active=True, latest_at__gte=cutoff)
    stale = Q(latest_at__isnull=True) | Q(latest_at__lt=cutoff)

    counts = _annotated_bins_qs().aggregate(
        total=Count("pk"),
        inactive=Count("pk", filter=Q(is_active=False)),
        offline=Count("pk", filter=Q(is_active=True) & stale),
        critical=Count("pk", filter=fresh & Q(latest_fill__gte=critical)),
        high=Count(
            "pk",
            filter=fresh & Q(latest_fill__gte=high, latest_fill__lt=critical),
        ),
        normal=Count("pk", filter=fresh & Q(latest_fill__lt=high)),
    )
    return Response(counts)
