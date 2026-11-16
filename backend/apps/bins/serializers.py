"""
CIVORA Smart Bin serializers.

Three serializers:

  FillLevelReadingSerializer
    - Read: all fields (id, bin, fill_percentage, recorded_at, source).
    - Write: only fill_percentage and source are accepted; recorded_at and
      bin are set by the view/model.

  BinListSerializer
    - Lean representation for the list endpoint.
    - Includes computed read-only fields: status, fill_percentage, last_reading_at.
    - Does NOT nest recent_readings to keep list responses small.

  BinSerializer
    - Full representation for create/retrieve/update.
    - Adds recent_readings (last 10, read-only nested).
    - Enforces bin_id immutability on updates.
    - Shared status/fill computation with BinListSerializer via _compute_status().
"""

from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework import serializers

from .models import Bin, FillLevelReading


# ── Shared status helper ──────────────────────────────────────────────────────

def _compute_status(is_active, latest_fill, latest_at):
    """
    Derive a bin's display status from stored data.

    Priority order (matches approved spec):
      1. inactive  — is_active=False
      2. offline   — no reading, or last reading older than BIN_OFFLINE_HOURS
      3. critical  — fill_percentage >= BIN_THRESHOLD_CRITICAL
      4. high      — fill_percentage >= BIN_THRESHOLD_HIGH
      5. normal    — otherwise

    Parameters
    ----------
    is_active   : bool
    latest_fill : int | None   fill_percentage of the most recent reading
    latest_at   : datetime | None  recorded_at of the most recent reading
    """
    if not is_active:
        return "inactive"

    offline_cutoff = timezone.now() - timedelta(hours=settings.BIN_OFFLINE_HOURS)
    if latest_at is None or latest_at < offline_cutoff:
        return "offline"

    if latest_fill >= settings.BIN_THRESHOLD_CRITICAL:
        return "critical"
    if latest_fill >= settings.BIN_THRESHOLD_HIGH:
        return "high"
    return "normal"


# ── FillLevelReadingSerializer ────────────────────────────────────────────────

class FillLevelReadingSerializer(serializers.ModelSerializer):
    """
    Read: id, fill_percentage, recorded_at, source.
    Write: fill_percentage (required, 0–100), source (optional, default "manual").
    bin and recorded_at are set by the view/model; they are excluded from input.
    """

    class Meta:
        model  = FillLevelReading
        fields = ["id", "fill_percentage", "recorded_at", "source"]
        read_only_fields = ["id", "recorded_at"]

    def validate_fill_percentage(self, value):
        if not (0 <= value <= 100):
            raise serializers.ValidationError(
                "fill_percentage must be between 0 and 100."
            )
        return value


# ── BinListSerializer ─────────────────────────────────────────────────────────

class BinListSerializer(serializers.ModelSerializer):
    """
    Lean bin representation for GET /api/bins/.
    Computed fields (status, fill_percentage, last_reading_at) are populated
    from pre-annotated queryset values attached by the view — no extra DB hits
    per row.
    """

    # These are populated from queryset annotations (latest_fill, latest_at)
    # set by BinViewSet.get_queryset(). They are None when no reading exists.
    status          = serializers.SerializerMethodField()
    fill_percentage = serializers.SerializerMethodField()
    last_reading_at = serializers.SerializerMethodField()

    class Meta:
        model  = Bin
        fields = [
            "bin_id", "name", "bin_type", "capacity_litres",
            "latitude", "longitude", "ward", "installation_date",
            "is_active", "is_demo", "created_at", "updated_at",
            "status", "fill_percentage", "last_reading_at",
        ]
        read_only_fields = fields

    def get_status(self, obj):
        # Annotation values set by the view; fall back to None if absent
        # (e.g. when this serializer is used outside the annotated queryset).
        latest_fill = getattr(obj, "latest_fill", None)
        latest_at   = getattr(obj, "latest_at",   None)
        return _compute_status(obj.is_active, latest_fill, latest_at)

    def get_fill_percentage(self, obj):
        return getattr(obj, "latest_fill", None)

    def get_last_reading_at(self, obj):
        return getattr(obj, "latest_at", None)


# ── BinSerializer ─────────────────────────────────────────────────────────────

class BinSerializer(serializers.ModelSerializer):
    """
    Full bin representation for create / retrieve / update.
    """

    status          = serializers.SerializerMethodField()
    fill_percentage = serializers.SerializerMethodField()
    last_reading_at = serializers.SerializerMethodField()
    recent_readings = serializers.SerializerMethodField()

    class Meta:
        model  = Bin
        fields = [
            "bin_id", "name", "bin_type", "capacity_litres",
            "latitude", "longitude", "ward", "installation_date",
            "is_active", "is_demo", "created_at", "updated_at",
            "status", "fill_percentage", "last_reading_at",
            "recent_readings",
        ]
        read_only_fields = ["created_at", "updated_at", "is_demo"]

    # ── Field-level validation ────────────────────────────────────────────────

    def validate_bin_id(self, value):
        """
        bin_id is immutable after creation.
        On updates (self.instance is set) the field is silently ignored — the
        view passes it through validation but we override it back to the
        existing value so PUT/PATCH cannot rename a bin.
        """
        if self.instance is not None:
            # Return the existing value unchanged regardless of what was sent.
            return self.instance.bin_id
        return value

    def validate_capacity_litres(self, value):
        if value < 1:
            raise serializers.ValidationError("capacity_litres must be at least 1.")
        return value

    def validate_latitude(self, value):
        if not (-90 <= value <= 90):
            raise serializers.ValidationError(
                "latitude must be between -90 and 90."
            )
        return value

    def validate_longitude(self, value):
        if not (-180 <= value <= 180):
            raise serializers.ValidationError(
                "longitude must be between -180 and 180."
            )
        return value

    def validate_installation_date(self, value):
        if value > timezone.now().date():
            raise serializers.ValidationError(
                "installation_date cannot be in the future."
            )
        return value

    def validate(self, data):
        """
        Cross-field: enforce bin_id uniqueness on create only.
        Individual field validators handle the rest.
        """
        if self.instance is None:
            # Create path — check uniqueness explicitly for a clear error message.
            bin_id = data.get("bin_id", "")
            if Bin.objects.filter(bin_id=bin_id).exists():
                raise serializers.ValidationError(
                    {"bin_id": f"A bin with ID '{bin_id}' already exists."}
                )
        return data

    # ── Computed fields ───────────────────────────────────────────────────────

    def _latest(self, obj):
        """Return (fill_percentage, recorded_at) of the most recent reading."""
        # Use prefetched/annotated value when available (list views with annotation).
        if hasattr(obj, "latest_fill") and obj.latest_fill is not None:
            return obj.latest_fill, getattr(obj, "latest_at", None)
        # Detail view: fetch the single most-recent reading.
        reading = obj.readings.order_by("-recorded_at").first()
        if reading:
            return reading.fill_percentage, reading.recorded_at
        return None, None

    def get_status(self, obj):
        fill, at = self._latest(obj)
        return _compute_status(obj.is_active, fill, at)

    def get_fill_percentage(self, obj):
        fill, _ = self._latest(obj)
        return fill

    def get_last_reading_at(self, obj):
        _, at = self._latest(obj)
        return at

    def get_recent_readings(self, obj):
        qs = obj.readings.order_by("-recorded_at")[:10]
        return FillLevelReadingSerializer(qs, many=True).data


# ── BinGeoSerializer ──────────────────────────────────────────────────────────

class BinGeoSerializer(serializers.ModelSerializer):
    """
    Minimal bin representation for the geographical map endpoint.

    Returns only the fields needed to render a map marker and populate a
    popup. Intentionally excludes recent_readings, created_at, updated_at
    and other fields not needed by the map — keeping the payload small.

    Includes ALL bins with valid coordinates, including inactive ones, so
    all five status values can appear on the map.

    status and fill_percentage are computed from the latest reading using
    the same _compute_status helper and _latest pattern as BinSerializer.
    The view must annotate the queryset with latest_fill and latest_at via
    _annotated_bins_qs() so the status computation works without extra
    per-row queries.
    """

    status          = serializers.SerializerMethodField()
    fill_percentage = serializers.SerializerMethodField()

    class Meta:
        model  = Bin
        fields = [
            "bin_id", "name", "ward",
            "latitude", "longitude",
            "is_active", "is_demo", "status", "fill_percentage",
        ]

    def _latest(self, obj):
        """Return (fill_percentage, recorded_at) using annotation when available."""
        if hasattr(obj, "latest_fill") and obj.latest_fill is not None:
            return obj.latest_fill, getattr(obj, "latest_at", None)
        reading = obj.readings.order_by("-recorded_at").first()
        if reading:
            return reading.fill_percentage, reading.recorded_at
        return None, None

    def get_status(self, obj):
        fill, at = self._latest(obj)
        return _compute_status(obj.is_active, fill, at)

    def get_fill_percentage(self, obj):
        fill, _ = self._latest(obj)
        return fill
