"""
load_nashik_demo — populate the database with 10 Nashik demo bins.

IMPORTANT NOTES
───────────────
1. All coordinates are APPROXIMATE LANDMARK-BASED LOCATIONS for demonstration
   purposes only.  They identify the general vicinity of named public areas in
   Nashik and do NOT represent actual installed dustbin positions or verified
   municipal GPS surveys.

2. Never run this command automatically on startup.  It is a deliberate
   administrator action.

3. Demo bins are tagged is_demo=True.  They are NEVER confused with real bins
   (is_demo=False) by any application logic.

4. Use `python manage.py clear_demo` to remove all demo bins safely.

Usage
─────
    python manage.py load_nashik_demo          # load / recover partial load
    python manage.py load_nashik_demo --dry-run  # preview only, no DB writes

Idempotency
───────────
Running the command multiple times is safe:
  • A bin that already exists as a demo (is_demo=True) is SKIPPED, never
    overwritten.
  • A reading is added only if the bin currently has zero readings.
  • If a proposed ID belongs to a REAL bin (is_demo=False), the command
    raises CommandError and exits with a non-zero status BEFORE making any
    database changes.
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.bins.models import Bin, FillLevelReading


# ── Demo bin specifications ───────────────────────────────────────────────────
# Source references are cited inline.  Approximate coordinates flagged below.

NASHIK_DEMO_BINS = [
    # (1) CBS — latlong.net CBS entry: 20.0011961, 73.7820646
    {
        "bin_id":            "DEMO-NSK-001",
        "name":              "Near CBS Junction",
        "bin_type":          "general",
        "capacity_litres":   120,
        "latitude":          "20.001200",
        "longitude":         "73.782100",
        "ward":              "Nashik CBS",
        "installation_date": "2025-01-01",
        "fill_percentage":   45,  # → normal
        "approximate":       False,
    },
    # (2) Nashik Road Railway Station — Wikimedia Commons geotagged photo: 19.948905, 73.842747
    {
        "bin_id":            "DEMO-NSK-002",
        "name":              "Near Nashik Road Railway Station",
        "bin_type":          "general",
        "capacity_litres":   120,
        "latitude":          "19.948900",
        "longitude":         "73.842700",
        "ward":              "Nashik Road",
        "installation_date": "2025-01-01",
        "fill_percentage":   78,  # → high (≥70, <90)
        "approximate":       False,
    },
    # (3) Panchavati — latlong.net Panchavati, Nashik: 20.007357, 73.792992
    {
        "bin_id":            "DEMO-NSK-003",
        "name":              "Panchavati Area",
        "bin_type":          "recycling",
        "capacity_litres":   120,
        "latitude":          "20.007400",
        "longitude":         "73.793000",
        "ward":              "Panchavati",
        "installation_date": "2025-01-01",
        "fill_percentage":   92,  # → critical (≥90)
        "approximate":       False,
    },
    # (4) Ashok Stambh — APPROXIMATE: adjacent to CBS (20.0012, 73.7821) per TOI sources
    {
        "bin_id":            "DEMO-NSK-004",
        "name":              "Ashok Stambh Area",
        "bin_type":          "general",
        "capacity_litres":   120,
        "latitude":          "20.001000",
        "longitude":         "73.782000",
        "ward":              "Nashik CBS",
        "installation_date": "2025-01-01",
        "fill_percentage":   55,  # → normal
        "approximate":       True,
    },
    # (5) Satpur MIDC — MapQuest NN4-967 Satpur MIDC Road: 19.98845, 73.75283
    {
        "bin_id":            "DEMO-NSK-005",
        "name":              "Satpur MIDC Area",
        "bin_type":          "hazardous",
        "capacity_litres":   80,
        "latitude":          "19.988500",
        "longitude":         "73.752800",
        "ward":              "Satpur",
        "installation_date": "2025-01-01",
        "fill_percentage":   83,  # → high
        "approximate":       False,
    },
    # (6) Gangapur Road, Canada Corner — latlong.net Chopda Medicare on Gangapur Road,
    #     Vasant Market (OpenGovernmentData source): 20.0064180, 73.7689488
    {
        "bin_id":            "DEMO-NSK-006",
        "name":              "Gangapur Road, Canada Corner Area",
        "bin_type":          "general",
        "capacity_litres":   120,
        "latitude":          "20.006400",
        "longitude":         "73.768900",
        "ward":              "Gangapur Road",
        "installation_date": "2025-01-01",
        "fill_percentage":   95,  # → critical
        "approximate":       False,
    },
    # (7) Nashik city centre — latlong.net Nashik, Maharashtra: 19.997454, 73.789803
    {
        "bin_id":            "DEMO-NSK-007",
        "name":              "Nashik City Centre",
        "bin_type":          "organic",
        "capacity_litres":   120,
        "latitude":          "19.997500",
        "longitude":         "73.789800",
        "ward":              "Central Nashik",
        "installation_date": "2025-01-01",
        "fill_percentage":   30,  # → normal
        "approximate":       False,
    },
    # (8) Sharanpur Road — APPROXIMATE: ~100 m north of CBS (20.0012, 73.7821);
    #     Sharanpur Road connects to CBS per TOI sources
    {
        "bin_id":            "DEMO-NSK-008",
        "name":              "Sharanpur Road Area",
        "bin_type":          "recycling",
        "capacity_litres":   120,
        "latitude":          "20.001800",
        "longitude":         "73.783200",
        "ward":              "Sharanpur",
        "installation_date": "2025-01-01",
        "fill_percentage":   71,  # → high (≥70, <90)
        "approximate":       True,
    },
    # (9) Western Nashik, Trimbak Road corridor — latlong.net Maher Hospital, Nashik:
    #     19.9867190, 73.7210767.  Located in western Nashik on the Trimbak Road corridor.
    {
        "bin_id":            "DEMO-NSK-009",
        "name":              "Western Nashik, Trimbak Road Corridor",
        "bin_type":          "general",
        "capacity_litres":   120,
        "latitude":          "19.986700",
        "longitude":         "73.721100",
        "ward":              "Trimbak Road",
        "installation_date": "2025-01-01",
        "fill_percentage":   None,  # → offline (no reading submitted)
        "approximate":       False,
    },
    # (10) Nashik Road suburb — APPROXIMATE: displaced north from geotagged railway
    #      station photo (19.9489, 73.8427) for the broader suburb area
    {
        "bin_id":            "DEMO-NSK-010",
        "name":              "Nashik Road Suburb Area",
        "bin_type":          "general",
        "capacity_litres":   120,
        "latitude":          "19.955000",
        "longitude":         "73.835000",
        "ward":              "Nashik Road",
        "installation_date": "2025-01-01",
        "fill_percentage":   None,  # → offline (no reading submitted)
        "approximate":       True,
    },
]

DEMO_IDS = [b["bin_id"] for b in NASHIK_DEMO_BINS]


class Command(BaseCommand):
    help = (
        "Load 10 Nashik demo bins (is_demo=True) for map demonstration. "
        "Safe to re-run — existing demo bins are skipped. "
        "Aborts with an error if any proposed ID belongs to a real bin."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Preview what would be created without making any database changes.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]

        self.stdout.write(
            "NOTE: Demo coordinates are approximate landmark-based locations "
            "for demonstration purposes only, not verified dustbin installation "
            "coordinates.\n"
        )

        if dry_run:
            self.stdout.write("DRY RUN — no database changes will be made.\n")

        # ── Phase 1: pre-flight collision check (read-only) ───────────────────
        # Check ALL 10 proposed IDs before making a single write.
        collisions = list(
            Bin.objects.filter(bin_id__in=DEMO_IDS, is_demo=False)
            .values_list("bin_id", flat=True)
        )
        if collisions:
            msg = (
                "ABORT: the following proposed demo ID(s) already belong to "
                "real bins (is_demo=False):\n"
            )
            for cid in collisions:
                msg += f"  • {cid}\n"
            msg += "Remove or rename these bins manually before loading demo data."
            raise CommandError(msg)

        if dry_run:
            # Describe what would happen without touching the DB.
            existing_demo_ids = set(
                Bin.objects.filter(bin_id__in=DEMO_IDS, is_demo=True)
                .values_list("bin_id", flat=True)
            )
            to_create = [b for b in NASHIK_DEMO_BINS if b["bin_id"] not in existing_demo_ids]
            to_skip   = [b for b in NASHIK_DEMO_BINS if b["bin_id"] in existing_demo_ids]

            self.stdout.write(f"Would create {len(to_create)} bin(s):")
            for b in to_create:
                approx = " (approximate)" if b["approximate"] else ""
                fill   = f"{b['fill_percentage']}%" if b["fill_percentage"] is not None else "no reading (offline)"
                self.stdout.write(f"  + {b['bin_id']} — {b['name']}{approx}, fill={fill}")
            if to_skip:
                self.stdout.write(f"Would skip {len(to_skip)} already-loaded demo bin(s):")
                for b in to_skip:
                    self.stdout.write(f"  ~ {b['bin_id']}")
            return  # dry-run ends here — zero DB changes

        # ── Phase 2: atomic creation ──────────────────────────────────────────
        counts = {"created": 0, "skipped": 0, "readings_added": 0}

        with transaction.atomic():
            for spec in NASHIK_DEMO_BINS:
                bin_obj, created = Bin.objects.get_or_create(
                    bin_id=spec["bin_id"],
                    defaults={
                        "name":              spec["name"],
                        "bin_type":          spec["bin_type"],
                        "capacity_litres":   spec["capacity_litres"],
                        "latitude":          spec["latitude"],
                        "longitude":         spec["longitude"],
                        "ward":              spec["ward"],
                        "installation_date": spec["installation_date"],
                        "is_active":         True,
                        "is_demo":           True,
                    },
                )

                if created:
                    counts["created"] += 1
                    approx = " (approximate)" if spec["approximate"] else ""
                    self.stdout.write(f"  CREATED  {spec['bin_id']} — {spec['name']}{approx}")
                else:
                    counts["skipped"] += 1
                    self.stdout.write(f"  SKIPPED  {spec['bin_id']} (already exists)")

                # Add a sample reading only if this bin has none.
                # Covers partial-load recovery: bin exists but reading was
                # not yet written.
                if spec["fill_percentage"] is not None:
                    already_has_reading = FillLevelReading.objects.filter(bin=bin_obj).exists()
                    if not already_has_reading:
                        FillLevelReading.objects.create(
                            bin=bin_obj,
                            fill_percentage=spec["fill_percentage"],
                            source="manual",
                        )
                        counts["readings_added"] += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"\nDone: {counts['created']} bin(s) created, "
                f"{counts['skipped']} skipped, "
                f"{counts['readings_added']} reading(s) added."
            )
        )
