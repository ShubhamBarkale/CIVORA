"""
clear_demo — safely remove all demo bins and their associated readings.

The command filters strictly on is_demo=True.  It cannot delete any bin
where is_demo=False, so real bins are always protected.

Associated FillLevelReading records are removed automatically via the
ForeignKey CASCADE constraint.

Usage
─────
    python manage.py clear_demo              # delete demo bins
    python manage.py clear_demo --dry-run    # preview only, no DB writes

Rollback procedure (if you need to reverse migration 0002_bin_is_demo)
───────────────────────────────────────────────────────────────────────
  Step 1: Clear demo data first (required — the migration reversal drops the
          is_demo column; if demo bins exist when it is dropped they become
          indistinguishable from real bins).

      python manage.py clear_demo

  Step 2: Verify no demo bins remain.

      python manage.py clear_demo --dry-run
      # Must print: No demo bins found.

  Step 3: Reverse the migration.

      python manage.py migrate bins 0001_initial

  Step 4: Confirm.

      python manage.py showmigrations bins
      # bins: [X] 0001_initial  [ ] 0002_bin_is_demo
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.bins.models import Bin


class Command(BaseCommand):
    help = (
        "Delete all demo bins (is_demo=True) and their readings. "
        "Real bins (is_demo=False) are never touched. "
        "Use --dry-run to preview without making changes."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Preview what would be deleted without making any database changes.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        demo_qs = Bin.objects.filter(is_demo=True)
        demo_bins = list(demo_qs.values("bin_id", "name"))

        if not demo_bins:
            self.stdout.write("No demo bins found.")
            return

        # Count cascade-deleted readings
        from apps.bins.models import FillLevelReading
        reading_count = FillLevelReading.objects.filter(
            bin__is_demo=True
        ).count()

        real_count = Bin.objects.filter(is_demo=False).count()

        if dry_run:
            self.stdout.write("DRY RUN — no database changes will be made.\n")
            self.stdout.write(f"Would delete {len(demo_bins)} demo bin(s):")
            for b in demo_bins:
                self.stdout.write(f"  • {b['bin_id']} — {b['name']}")
            self.stdout.write(f"Would delete {reading_count} associated reading(s).")
            self.stdout.write(f"Real bins (untouched): {real_count}")
            return

        with transaction.atomic():
            deleted_count, _ = demo_qs.delete()

        self.stdout.write(
            self.style.SUCCESS(
                f"Deleted {len(demo_bins)} demo bin(s) and "
                f"{reading_count} associated reading(s).\n"
                f"Real bins (untouched): {real_count}"
            )
        )
