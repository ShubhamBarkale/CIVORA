from django.db import models


class Bin(models.Model):
    """
    Represents a physical smart bin registered in the CIVORA system.

    bin_id is the user-assigned identifier (e.g. "BIN-001") used as the
    API URL lookup key. It is unique and immutable after creation — the
    serializer enforces read-only on updates.

    Status (normal/high/critical/offline/inactive) is derived at query time
    from the latest FillLevelReading and is_active. It is never stored here
    so it cannot become stale.
    """

    BIN_TYPE_CHOICES = [
        ("general",   "General"),
        ("recycling", "Recycling"),
        ("organic",   "Organic"),
        ("hazardous", "Hazardous"),
    ]

    bin_id            = models.CharField(max_length=50, unique=True)
    name              = models.CharField(max_length=100)
    bin_type          = models.CharField(max_length=50, choices=BIN_TYPE_CHOICES)
    capacity_litres   = models.PositiveIntegerField()
    latitude          = models.DecimalField(max_digits=9, decimal_places=6)
    longitude         = models.DecimalField(max_digits=9, decimal_places=6)
    ward              = models.CharField(max_length=100)
    installation_date = models.DateField()
    is_active         = models.BooleanField(default=True)
    is_demo           = models.BooleanField(default=False)
    created_at        = models.DateTimeField(auto_now_add=True)
    updated_at        = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["bin_id"]

    def __str__(self):
        return f"{self.bin_id} — {self.name}"


class FillLevelReading(models.Model):
    """
    An immutable fill-level reading for a bin.

    Records are written by administrators (manual entry) or future IoT
    devices (esp32/api source). No update or delete endpoint is exposed.
    recorded_at is set by auto_now_add and cannot be changed via the API.

    The composite index on (bin, -recorded_at) makes the latest-reading
    subquery used by the status annotation efficient at scale.
    """

    SOURCE_CHOICES = [
        ("manual", "Manual"),
        ("esp32",  "ESP32"),
        ("api",    "API"),
    ]

    bin             = models.ForeignKey(Bin, on_delete=models.CASCADE, related_name="readings")
    fill_percentage = models.PositiveSmallIntegerField()
    recorded_at     = models.DateTimeField(auto_now_add=True)
    source          = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="manual")

    class Meta:
        ordering = ["-recorded_at"]
        indexes  = [
            # Speeds up the Subquery that fetches the latest reading per bin.
            models.Index(fields=["bin", "-recorded_at"], name="bins_reading_bin_time_idx"),
        ]

    def __str__(self):
        return f"{self.bin.bin_id} @ {self.recorded_at:%Y-%m-%d %H:%M} — {self.fill_percentage}%"
