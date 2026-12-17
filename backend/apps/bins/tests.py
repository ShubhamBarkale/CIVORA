"""
Smart Bin backend tests — 70 test cases (T1–T58 + 12 auth).

Classes:
  BinCRUDTest           T1–T10   CRUD operations and validation
  BinPermissionTest     T11–T12  Authentication and authorisation
  BinStatusFilterTest   T13–T21  All five statuses + search/filter/pagination
  ReadingTest           T22–T28  Reading creation, validation, history
  GeoAndWardTest        T29–T40  Geo and ward API endpoints
  IsDemoTest            T41–T49  is_demo field, management commands, API safety
  SummaryTest           T50–T58  GET /api/bins/summary/ aggregated status counts
"""

import datetime
from io import StringIO

from django.contrib.auth.models import User
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Bin, FillLevelReading


# ── Helpers ───────────────────────────────────────────────────────────────────

def _make_staff(username="admin", password="StrongPass1!", email="admin@civora.test"):
    return User.objects.create_user(
        username=username, password=password, email=email, is_staff=True
    )


def _make_regular(username="user", password="StrongPass1!", email="user@civora.test"):
    return User.objects.create_user(
        username=username, password=password, email=email, is_staff=False
    )


def _auth(client, user):
    """Attach a valid JWT Bearer token for *user* to *client*."""
    token = str(RefreshToken.for_user(user).access_token)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")


VALID_BIN = {
    "bin_id":            "BIN-001",
    "name":              "Main Street Bin",
    "bin_type":          "general",
    "capacity_litres":   120,
    "latitude":          "19.076090",
    "longitude":         "72.877426",
    "ward":              "Ward 1",
    "installation_date": "2025-01-15",
}


def _create_bin(**kwargs):
    """Create and return a Bin instance; override any VALID_BIN field via kwargs."""
    data = {**VALID_BIN, **kwargs}
    return Bin.objects.create(
        bin_id=data["bin_id"],
        name=data["name"],
        bin_type=data["bin_type"],
        capacity_litres=data["capacity_litres"],
        latitude=data["latitude"],
        longitude=data["longitude"],
        ward=data["ward"],
        installation_date=data["installation_date"],
        is_active=data.get("is_active", True),
        is_demo=data.get("is_demo", False),   # always real by default
    )


def _add_reading(bin_obj, fill, hours_ago=0):
    """
    Create a FillLevelReading and backdate recorded_at by *hours_ago*.
    auto_now_add prevents direct assignment, so we use update() after create().
    """
    r = FillLevelReading.objects.create(bin=bin_obj, fill_percentage=fill)
    if hours_ago:
        past = timezone.now() - datetime.timedelta(hours=hours_ago)
        FillLevelReading.objects.filter(pk=r.pk).update(recorded_at=past)
        r.refresh_from_db()
    return r


# ── T1–T10  Bin CRUD ──────────────────────────────────────────────────────────

class BinCRUDTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)

    # T1 — empty list returns pagination envelope
    def test_T1_list_empty(self):
        r = self.client.get("/api/bins/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("count",    r.data)
        self.assertIn("results",  r.data)
        self.assertEqual(r.data["count"], 0)

    # T2 — create with valid data
    def test_T2_create_valid(self):
        r = self.client.post("/api/bins/", VALID_BIN, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["bin_id"], "BIN-001")
        self.assertTrue(r.data["is_active"])
        self.assertIn("status",          r.data)
        self.assertIn("fill_percentage", r.data)
        self.assertIn("last_reading_at", r.data)
        self.assertIn("recent_readings", r.data)
        # Fresh bin with no readings → offline
        self.assertEqual(r.data["status"], "offline")

    # T3 — duplicate bin_id → 400
    def test_T3_duplicate_bin_id(self):
        self.client.post("/api/bins/", VALID_BIN, format="json")
        r = self.client.post("/api/bins/", VALID_BIN, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    # T4 — invalid latitude (91.0) → 400
    def test_T4_invalid_latitude(self):
        data = {**VALID_BIN, "bin_id": "BIN-002", "latitude": "91.0"}
        r = self.client.post("/api/bins/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("latitude", str(r.data))

    # T5 — invalid longitude (−181.0) → 400
    def test_T5_invalid_longitude(self):
        data = {**VALID_BIN, "bin_id": "BIN-003", "longitude": "-181.0"}
        r = self.client.post("/api/bins/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("longitude", str(r.data))

    # T6 — future installation_date → 400
    def test_T6_future_installation_date(self):
        future = (timezone.now().date() + datetime.timedelta(days=1)).isoformat()
        data = {**VALID_BIN, "bin_id": "BIN-004", "installation_date": future}
        r = self.client.post("/api/bins/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("installation_date", str(r.data))

    # T7 — capacity_litres=0 → 400
    def test_T7_zero_capacity(self):
        data = {**VALID_BIN, "bin_id": "BIN-005", "capacity_litres": 0}
        r = self.client.post("/api/bins/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("capacity_litres", str(r.data))

    # T8 — retrieve returns recent_readings
    def test_T8_retrieve_detail(self):
        _create_bin()
        r = self.client.get("/api/bins/BIN-001/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("recent_readings", r.data)
        self.assertIsInstance(r.data["recent_readings"], list)

    # T9 — deactivate via PATCH
    def test_T9_deactivate_bin(self):
        _create_bin()
        r = self.client.patch("/api/bins/BIN-001/", {"is_active": False}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertFalse(r.data["is_active"])
        self.assertEqual(r.data["status"], "inactive")

    # T10 — bin_id is read-only on update (silently preserved)
    def test_T10_bin_id_immutable_on_patch(self):
        _create_bin()
        r = self.client.patch(
            "/api/bins/BIN-001/", {"bin_id": "BIN-999", "name": "Updated"}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        # bin_id must remain unchanged
        self.assertEqual(r.data["bin_id"], "BIN-001")
        # Other field was updated
        self.assertEqual(r.data["name"], "Updated")


# ── T11–T12  Permissions ──────────────────────────────────────────────────────

class BinPermissionTest(APITestCase):

    # T11 — unauthenticated → 401
    def test_T11_unauthenticated(self):
        r = self.client.get("/api/bins/")
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    # T12 — non-staff (is_staff=False) → 403
    def test_T12_non_staff_forbidden(self):
        regular = _make_regular()
        _auth(self.client, regular)
        r = self.client.get("/api/bins/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)


# ── T13–T21  Status, Filters, Search, Pagination ─────────────────────────────

class BinStatusFilterTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)

    # T13 — status "normal": recent reading, fill below high threshold
    def test_T13_status_normal(self):
        b = _create_bin()
        _add_reading(b, fill=50)   # 50 < 70 (HIGH), recent
        r = self.client.get(f"/api/bins/{b.bin_id}/")
        self.assertEqual(r.data["status"], "normal")
        self.assertEqual(r.data["fill_percentage"], 50)

    # T14 — status "high": fill >= HIGH (70), < CRITICAL (90)
    def test_T14_status_high(self):
        b = _create_bin()
        _add_reading(b, fill=75)
        r = self.client.get(f"/api/bins/{b.bin_id}/")
        self.assertEqual(r.data["status"], "high")

    # T15 — status "critical": fill >= CRITICAL (90)
    def test_T15_status_critical(self):
        b = _create_bin()
        _add_reading(b, fill=92)
        r = self.client.get(f"/api/bins/{b.bin_id}/")
        self.assertEqual(r.data["status"], "critical")

    # T16 — status "offline": last reading older than BIN_OFFLINE_HOURS (24 h)
    def test_T16_status_offline(self):
        b = _create_bin()
        _add_reading(b, fill=40, hours_ago=25)  # 25 h ago → offline
        r = self.client.get(f"/api/bins/{b.bin_id}/")
        self.assertEqual(r.data["status"], "offline")

    # T17 — status "inactive": is_active=False overrides everything
    def test_T17_status_inactive(self):
        b = _create_bin(is_active=False)
        _add_reading(b, fill=92)   # critical fill, but bin is inactive
        r = self.client.get(f"/api/bins/{b.bin_id}/")
        self.assertEqual(r.data["status"], "inactive")

    # T18 — ?status=critical filter
    def test_T18_filter_status_critical(self):
        b1 = _create_bin(bin_id="BIN-C")
        b2 = _create_bin(bin_id="BIN-N", name="Normal Bin")
        _add_reading(b1, fill=92)
        _add_reading(b2, fill=20)
        r = self.client.get("/api/bins/?status=critical")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        ids = [b["bin_id"] for b in r.data["results"]]
        self.assertIn("BIN-C",    ids)
        self.assertNotIn("BIN-N", ids)

    # T19 — ?ward= exact filter
    def test_T19_filter_ward(self):
        _create_bin(bin_id="BIN-W1", ward="North")
        _create_bin(bin_id="BIN-W2", ward="South", name="South Bin")
        r = self.client.get("/api/bins/?ward=North")
        ids = [b["bin_id"] for b in r.data["results"]]
        self.assertIn("BIN-W1",    ids)
        self.assertNotIn("BIN-W2", ids)

    # T20 — ?is_active=false
    def test_T20_filter_inactive(self):
        _create_bin(bin_id="BIN-A", is_active=True)
        _create_bin(bin_id="BIN-I", name="Inactive Bin", is_active=False)
        r = self.client.get("/api/bins/?is_active=false")
        ids = [b["bin_id"] for b in r.data["results"]]
        self.assertIn("BIN-I",    ids)
        self.assertNotIn("BIN-A", ids)

    # T21 — ?search= matches bin_id prefix
    def test_T21_search_bin_id(self):
        _create_bin(bin_id="BIN-SEARCH-001")
        _create_bin(bin_id="TRASH-001", name="Other Bin")
        r = self.client.get("/api/bins/?search=BIN-SEARCH")
        ids = [b["bin_id"] for b in r.data["results"]]
        self.assertIn("BIN-SEARCH-001", ids)
        self.assertNotIn("TRASH-001",   ids)


# ── T22–T28  Readings + Regression ───────────────────────────────────────────

class ReadingTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)
        self.bin = _create_bin()
        self.url = f"/api/bins/{self.bin.bin_id}/readings/"

    # T22 — valid reading submission → 201
    def test_T22_submit_valid_reading(self):
        r = self.client.post(self.url, {"fill_percentage": 55}, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["fill_percentage"], 55)
        self.assertIn("recorded_at", r.data)
        self.assertEqual(r.data["source"], "manual")

    # T23 — fill_percentage=101 → 400
    def test_T23_fill_over_100(self):
        r = self.client.post(self.url, {"fill_percentage": 101}, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    # T24 — negative fill_percentage → 400
    # PositiveSmallIntegerField rejects negatives at the DB/model level;
    # the serializer validate_fill_percentage catches it at 0–100.
    # Django's PositiveSmallIntegerField min is 0, so -1 → model validation error.
    def test_T24_fill_negative(self):
        r = self.client.post(self.url, {"fill_percentage": -1}, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    # T25 — detail view returns at most 10 recent_readings
    def test_T25_max_10_recent_readings(self):
        for i in range(15):
            FillLevelReading.objects.create(bin=self.bin, fill_percentage=i * 5)
        r = self.client.get(f"/api/bins/{self.bin.bin_id}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertLessEqual(len(r.data["recent_readings"]), 10)

    # T26 — readings list endpoint returns paginated full history
    def test_T26_readings_list_paginated(self):
        for i in range(5):
            FillLevelReading.objects.create(bin=self.bin, fill_percentage=i * 10)
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("count",   r.data)
        self.assertIn("results", r.data)
        self.assertEqual(r.data["count"], 5)

    # T27 — REGRESSION: health check still public (Phase 1)
    def test_T27_health_check_still_public(self):
        self.client.credentials()   # remove auth header
        r = self.client.get("/api/health/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["status"], "success")
        # Health response must NOT be wrapped in a pagination envelope
        self.assertNotIn("count",   r.data)
        self.assertNotIn("results", r.data)

    # T28 — REGRESSION: auth login still works, response not paginated (Phase 2)
    def test_T28_auth_login_still_works(self):
        self.client.credentials()   # unauthenticated
        r = self.client.post(
            "/api/auth/login/",
            {"username": "admin", "password": "StrongPass1!"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("access",  r.data)
        self.assertIn("refresh", r.data)
        self.assertIn("user",    r.data)
        # Login response must NOT be wrapped in a pagination envelope
        self.assertNotIn("count",   r.data)
        self.assertNotIn("results", r.data)


# ── T29–T40  Geo and Ward API ─────────────────────────────────────────────────

class GeoAndWardTest(APITestCase):
    """
    Tests for the two new geographical endpoints added in Stage 3.3A:
      GET /api/bins/geo/    — flat list of all bins for map rendering
      GET /api/bins/wards/  — sorted, case-insensitively deduplicated wards

    Helper _make_staff / _make_regular / _auth / _create_bin / _add_reading
    are defined at module level and reused here without redefinition.
    """

    def setUp(self):
        self.staff   = _make_staff()
        self.regular = _make_regular()
        _auth(self.client, self.staff)

    # ── /api/bins/geo/ ────────────────────────────────────────────────────────

    # T29 — geo returns active bins with all required fields
    def test_T29_geo_returns_required_fields(self):
        _create_bin(bin_id="GEO-001")
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIsInstance(r.data, list)
        self.assertEqual(len(r.data), 1)
        item = r.data[0]
        for field in ("bin_id", "name", "ward", "latitude", "longitude",
                      "is_active", "status", "fill_percentage"):
            self.assertIn(field, item, msg=f"Missing field: {field}")

    # T30 — geo includes inactive bins
    def test_T30_geo_includes_inactive_bins(self):
        _create_bin(bin_id="GEO-ACTIVE",   is_active=True)
        _create_bin(bin_id="GEO-INACTIVE", is_active=False, name="Inactive Bin")
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        ids = [b["bin_id"] for b in r.data]
        self.assertIn("GEO-ACTIVE",   ids)
        self.assertIn("GEO-INACTIVE", ids)
        # Inactive bin must carry the inactive status
        inactive = next(b for b in r.data if b["bin_id"] == "GEO-INACTIVE")
        self.assertEqual(inactive["status"], "inactive")
        self.assertFalse(inactive["is_active"])

    # T31 — geo returns all five status values correctly
    def test_T31_geo_all_five_statuses(self):
        b_normal   = _create_bin(bin_id="GEO-NRM")
        b_high     = _create_bin(bin_id="GEO-HI",  name="High Bin")
        b_critical = _create_bin(bin_id="GEO-CRI", name="Critical Bin")
        b_offline  = _create_bin(bin_id="GEO-OFF", name="Offline Bin")
        b_inactive = _create_bin(bin_id="GEO-INA", name="Inactive Bin", is_active=False)

        _add_reading(b_normal,   fill=50)        # < 70  → normal
        _add_reading(b_high,     fill=75)        # ≥ 70  → high
        _add_reading(b_critical, fill=92)        # ≥ 90  → critical
        _add_reading(b_offline,  fill=40, hours_ago=25)  # stale → offline
        # b_inactive has a recent critical reading — inactive overrides it
        _add_reading(b_inactive, fill=92)

        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)

        statuses = {b["bin_id"]: b["status"] for b in r.data}
        self.assertEqual(statuses["GEO-NRM"], "normal")
        self.assertEqual(statuses["GEO-HI"],  "high")
        self.assertEqual(statuses["GEO-CRI"], "critical")
        self.assertEqual(statuses["GEO-OFF"], "offline")
        self.assertEqual(statuses["GEO-INA"], "inactive")

    # T32 — geo returns exactly the contracted fields (no extra bulk fields)
    def test_T32_geo_no_extra_fields(self):
        _create_bin(bin_id="GEO-FLD")
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        item = r.data[0]
        allowed = {
            "bin_id", "name", "ward", "latitude", "longitude",
            "is_active", "is_demo", "status", "fill_percentage",
        }
        extra = set(item.keys()) - allowed
        self.assertEqual(extra, set(),
                         msg=f"Unexpected fields in geo response: {extra}")
        # Specifically confirm heavy fields are absent
        self.assertNotIn("recent_readings", item)
        self.assertNotIn("created_at",      item)
        self.assertNotIn("updated_at",      item)

    # T33 — geo response is a flat list, not a paginated envelope
    def test_T33_geo_is_flat_list_not_paginated(self):
        _create_bin(bin_id="GEO-PAG")
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        # Must be a list, not a dict with 'count'/'results'
        self.assertIsInstance(r.data, list)
        self.assertNotIn("count",   r.data)
        self.assertNotIn("results", r.data)

    # T34 — geo requires authentication (unauthenticated → 401)
    def test_T34_geo_unauthenticated(self):
        self.client.credentials()
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    # T35 — geo requires staff (non-staff → 403)
    def test_T35_geo_non_staff_forbidden(self):
        _auth(self.client, self.regular)
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

    # ── /api/bins/wards/ ──────────────────────────────────────────────────────

    # T36 — wards returns sorted, case-insensitively deduplicated values
    def test_T36_wards_sorted_and_deduplicated(self):
        # Create bins whose ward values are case variants of the same ward
        # plus a second distinct ward to verify ordering.
        _create_bin(bin_id="WRD-001", ward="North Ward")
        _create_bin(bin_id="WRD-002", ward="north ward", name="Bin 2")
        _create_bin(bin_id="WRD-003", ward="NORTH WARD", name="Bin 3")
        _create_bin(bin_id="WRD-004", ward="South Ward", name="Bin 4")

        r = self.client.get("/api/bins/wards/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIsInstance(r.data, list)

        # Only two distinct wards after case-insensitive deduplication
        self.assertEqual(len(r.data), 2,
                         msg=f"Expected 2 deduplicated wards, got: {r.data}")

        # Must be alphabetically sorted (case-insensitive basis)
        lower = [w.lower() for w in r.data]
        self.assertEqual(lower, sorted(lower))

        # North Ward variant must appear exactly once
        north_matches = [w for w in r.data if w.lower() == "north ward"]
        self.assertEqual(len(north_matches), 1)

    # T37 — wards excludes empty strings and whitespace-only values
    def test_T37_wards_excludes_empty_and_whitespace(self):
        # The model requires ward to be non-empty via form validation,
        # but we bypass the serializer here to test the view's own filtering.
        Bin.objects.create(
            bin_id="WRD-MT1", name="Empty Ward Bin", bin_type="general",
            capacity_litres=100, latitude="19.0", longitude="72.0",
            ward="",        installation_date="2025-01-01",
        )
        Bin.objects.create(
            bin_id="WRD-MT2", name="Space Ward Bin", bin_type="general",
            capacity_litres=100, latitude="19.0", longitude="72.0",
            ward="   ",     installation_date="2025-01-01",
        )
        _create_bin(bin_id="WRD-REAL", ward="Real Ward")

        r = self.client.get("/api/bins/wards/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        # Only "Real Ward" should appear; empty/whitespace are excluded
        self.assertEqual(r.data, ["Real Ward"],
                         msg=f"Expected ['Real Ward'], got: {r.data}")

    # T38 — wards returns empty list when no bins exist
    def test_T38_wards_empty_when_no_bins(self):
        r = self.client.get("/api/bins/wards/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data, [])

    # T39 — wards requires authentication (unauthenticated → 401)
    def test_T39_wards_unauthenticated(self):
        self.client.credentials()
        r = self.client.get("/api/bins/wards/")
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    # T40 — wards requires staff (non-staff authenticated → 403)
    def test_T40_wards_non_staff_forbidden(self):
        _auth(self.client, self.regular)
        r = self.client.get("/api/bins/wards/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)


# ── T41–T49  is_demo field and management commands ────────────────────────────

class IsDemoTest(APITestCase):
    """
    Tests for the is_demo field, load_nashik_demo and clear_demo commands.

    All tests use the in-memory test database.  No production data
    (including V32-001) is involved — real bins are created explicitly in
    setUp where needed.
    """

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)

    # ── API field exposure ────────────────────────────────────────────────────

    # T41 — list response includes is_demo; real bin created in-test has is_demo=False
    def test_T41_list_returns_is_demo_false_for_real_bin(self):
        # Create a real bin directly — independent of any production record
        _create_bin(bin_id="REAL-001", is_demo=False)
        r = self.client.get("/api/bins/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        item = next(b for b in r.data["results"] if b["bin_id"] == "REAL-001")
        self.assertIn("is_demo", item)
        self.assertFalse(item["is_demo"])

    # T42 — geo response includes is_demo field; demo bin has is_demo=True
    def test_T42_geo_includes_is_demo(self):
        _create_bin(bin_id="DEMO-T42", is_demo=True)
        _create_bin(bin_id="REAL-T42", is_demo=False, name="Real Bin T42")
        r = self.client.get("/api/bins/geo/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        ids_map = {b["bin_id"]: b for b in r.data}
        self.assertIn("is_demo", ids_map["DEMO-T42"])
        self.assertTrue(ids_map["DEMO-T42"]["is_demo"])
        self.assertFalse(ids_map["REAL-T42"]["is_demo"])

    # T47 — POST with is_demo=True creates a bin with is_demo=False (read-only)
    def test_T47_post_cannot_set_is_demo(self):
        payload = {**VALID_BIN, "bin_id": "T47-BIN", "is_demo": True}
        r = self.client.post("/api/bins/", payload, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertFalse(r.data["is_demo"])

    # T48 — PATCH with is_demo=True does not change the bin's is_demo value
    def test_T48_patch_cannot_change_is_demo(self):
        _create_bin(bin_id="T48-BIN", is_demo=False)
        r = self.client.patch("/api/bins/T48-BIN/", {"is_demo": True}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertFalse(r.data["is_demo"])

    # ── Management commands ───────────────────────────────────────────────────

    # T43 — clear_demo deletes only is_demo=True; real bins untouched
    def test_T43_clear_demo_preserves_real_bins(self):
        _create_bin(bin_id="REAL-T43", is_demo=False)
        _create_bin(bin_id="DEMO-T43A", is_demo=True, name="Demo A")
        _create_bin(bin_id="DEMO-T43B", is_demo=True, name="Demo B")

        call_command("clear_demo", stdout=StringIO())

        self.assertTrue(Bin.objects.filter(bin_id="REAL-T43").exists())
        self.assertFalse(Bin.objects.filter(bin_id="DEMO-T43A").exists())
        self.assertFalse(Bin.objects.filter(bin_id="DEMO-T43B").exists())

    # T44 — load_nashik_demo is idempotent: running twice creates the same bins
    def test_T44_loader_idempotent(self):
        out = StringIO()
        call_command("load_nashik_demo", stdout=out)
        first_bin_count    = Bin.objects.filter(is_demo=True).count()
        first_reading_count = FillLevelReading.objects.filter(bin__is_demo=True).count()

        out2 = StringIO()
        call_command("load_nashik_demo", stdout=out2)
        second_bin_count    = Bin.objects.filter(is_demo=True).count()
        second_reading_count = FillLevelReading.objects.filter(bin__is_demo=True).count()

        self.assertEqual(first_bin_count,     second_bin_count)
        self.assertEqual(first_reading_count, second_reading_count)
        # All 10 bins must exist
        self.assertEqual(second_bin_count, 10)

    # T45 — loader recovers from partial load: bin exists but reading missing
    def test_T45_loader_adds_missing_reading(self):
        # Pre-create one demo bin with no reading (simulates a partial crash)
        Bin.objects.create(
            bin_id="DEMO-NSK-001",
            name="Pre-existing demo bin",
            bin_type="general",
            capacity_litres=120,
            latitude="20.001200",
            longitude="73.782100",
            ward="Nashik CBS",
            installation_date="2025-01-01",
            is_active=True,
            is_demo=True,
        )
        self.assertEqual(
            FillLevelReading.objects.filter(bin__bin_id="DEMO-NSK-001").count(), 0
        )

        call_command("load_nashik_demo", stdout=StringIO())

        # The missing reading must now exist
        self.assertEqual(
            FillLevelReading.objects.filter(bin__bin_id="DEMO-NSK-001").count(), 1
        )
        # Only one reading — no duplicates
        call_command("load_nashik_demo", stdout=StringIO())
        self.assertEqual(
            FillLevelReading.objects.filter(bin__bin_id="DEMO-NSK-001").count(), 1
        )

    # T46 — loader aborts if a proposed demo ID belongs to a real bin
    def test_T46_loader_aborts_on_real_bin_collision(self):
        # Create a REAL bin whose ID matches one of the demo IDs
        Bin.objects.create(
            bin_id="DEMO-NSK-001",
            name="Real bin with colliding ID",
            bin_type="general",
            capacity_litres=100,
            latitude="19.0",
            longitude="72.0",
            ward="Test",
            installation_date="2025-01-01",
            is_active=True,
            is_demo=False,   # real bin
        )
        bin_count_before = Bin.objects.count()

        with self.assertRaises(CommandError) as ctx:
            call_command("load_nashik_demo", stdout=StringIO(), stderr=StringIO())

        # Error message must identify the colliding ID
        self.assertIn("DEMO-NSK-001", str(ctx.exception))
        # No new bins created
        self.assertEqual(Bin.objects.count(), bin_count_before)

    # T49 — clear_demo --dry-run makes zero database changes
    def test_T49_clear_demo_dry_run_no_changes(self):
        _create_bin(bin_id="DEMO-T49", is_demo=True, name="Demo bin T49")
        _create_bin(bin_id="REAL-T49", is_demo=False, name="Real bin T49")

        before_demo = Bin.objects.filter(is_demo=True).count()
        before_real = Bin.objects.filter(is_demo=False).count()

        call_command("clear_demo", dry_run=True, stdout=StringIO())

        self.assertEqual(Bin.objects.filter(is_demo=True).count(),  before_demo)
        self.assertEqual(Bin.objects.filter(is_demo=False).count(), before_real)


# ── T50–T58  GET /api/bins/summary/ ──────────────────────────────────────────

class SummaryTest(APITestCase):
    """
    Tests for the dashboard aggregation endpoint added in Stage 4.2 Phase A.

    Bucket definitions must stay mutually exclusive and must agree with the
    ?status= filters of GET /api/bins/ (same thresholds, same offline window,
    same inactive-first priority).
    """

    SUMMARY_URL = "/api/bins/summary/"
    BUCKETS = ("total", "normal", "high", "critical", "offline", "inactive")

    def setUp(self):
        self.staff   = _make_staff()
        self.regular = _make_regular()
        _auth(self.client, self.staff)

    # T50 — empty database: every bucket present and zero
    def test_T50_empty_database_all_zero(self):
        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        for bucket in self.BUCKETS:
            self.assertIn(bucket, r.data, msg=f"Missing bucket: {bucket}")
            self.assertEqual(r.data[bucket], 0,
                             msg=f"Expected 0 for '{bucket}', got {r.data[bucket]}")

    # T51 — one bin per status: each bucket counts exactly one
    def test_T51_counts_each_status(self):
        b_normal   = _create_bin(bin_id="SUM-NRM")
        b_high     = _create_bin(bin_id="SUM-HI",  name="High Bin")
        b_critical = _create_bin(bin_id="SUM-CRI", name="Critical Bin")
        b_offline  = _create_bin(bin_id="SUM-OFF", name="Offline Bin")
        b_inactive = _create_bin(bin_id="SUM-INA", name="Inactive Bin",
                                 is_active=False)

        _add_reading(b_normal,   fill=50)
        _add_reading(b_high,     fill=75)
        _add_reading(b_critical, fill=92)
        _add_reading(b_offline,  fill=40, hours_ago=25)
        _add_reading(b_inactive, fill=92)   # inactive overrides critical fill

        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["total"],     5)
        self.assertEqual(r.data["normal"],   1)
        self.assertEqual(r.data["high"],      1)
        self.assertEqual(r.data["critical"], 1)
        self.assertEqual(r.data["offline"],   1)
        self.assertEqual(r.data["inactive"], 1)

    # T52 — mutual exclusivity: inactive bin with critical reading is only inactive
    def test_T52_inactive_overrides_critical(self):
        b = _create_bin(bin_id="SUM-OVR", is_active=False, name="Inactive Bin")
        _add_reading(b, fill=92)
        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.data["inactive"], 1)
        self.assertEqual(r.data["critical"], 0)
        self.assertEqual(r.data["total"],    1)

    # T53 — offline: active bin with no reading at all
    def test_T53_offline_when_no_reading(self):
        _create_bin(bin_id="SUM-NOREAD", name="No Reading Bin")
        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.data["offline"], 1)
        self.assertEqual(r.data["normal"],  0)
        self.assertEqual(r.data["total"],   1)

    # T54 — threshold boundaries: 69→normal, 70→high, 89→high, 90→critical
    def test_T54_threshold_boundaries(self):
        bins = {
            69: _create_bin(bin_id="SUM-B69", name="Boundary 69"),
            70: _create_bin(bin_id="SUM-B70", name="Boundary 70"),
            89: _create_bin(bin_id="SUM-B89", name="Boundary 89"),
            90: _create_bin(bin_id="SUM-B90", name="Boundary 90"),
        }
        for fill, b in bins.items():
            _add_reading(b, fill=fill)

        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.data["total"],    4)
        self.assertEqual(r.data["normal"],   1)
        self.assertEqual(r.data["high"],     2)
        self.assertEqual(r.data["critical"], 1)

    # T55 — unauthenticated → 401
    def test_T55_unauthenticated(self):
        self.client.credentials()
        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    # T56 — non-staff (is_staff=False) → 403
    def test_T56_non_staff_forbidden(self):
        _auth(self.client, self.regular)
        r = self.client.get(self.SUMMARY_URL)
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

    # T57 — buckets are mutually exclusive: the five statuses sum to total
    def test_T57_buckets_sum_to_total(self):
        b1 = _create_bin(bin_id="SUM-M1")
        b2 = _create_bin(bin_id="SUM-M2", name="Mixed Two")
        b3 = _create_bin(bin_id="SUM-M3", name="Inactive Mixed", is_active=False)
        _add_reading(b1, fill=85)              # high
        _add_reading(b2, fill=95)              # critical
        # b3 has no reading → but inactive takes priority

        r = self.client.get(self.SUMMARY_URL)
        counted = sum(r.data[b] for b in
                      ("normal", "high", "critical", "offline", "inactive"))
        self.assertEqual(counted, r.data["total"])
        self.assertEqual(r.data["total"], 3)

    # T58 — consistency with the list API: ?status= count matches each bucket
    def test_T58_consistent_with_status_filter_counts(self):
        b_normal   = _create_bin(bin_id="SUM-C-NRM")
        b_high     = _create_bin(bin_id="SUM-C-HI",  name="High Bin C")
        b_critical = _create_bin(bin_id="SUM-C-CRI", name="Critical Bin C")
        b_offline  = _create_bin(bin_id="SUM-C-OFF", name="Offline Bin C")
        b_inactive = _create_bin(bin_id="SUM-C-INA", name="Inactive Bin C",
                                 is_active=False)

        _add_reading(b_normal,   fill=50)
        _add_reading(b_high,     fill=75)
        _add_reading(b_critical, fill=92)
        _add_reading(b_offline,  fill=40, hours_ago=25)
        _add_reading(b_inactive, fill=92)

        s = self.client.get(self.SUMMARY_URL).data
        for bucket in ("normal", "high", "critical", "offline", "inactive"):
            r = self.client.get(f"/api/bins/?status={bucket}")
            self.assertEqual(
                r.data["count"], s[bucket],
                msg=(f"List count for status='{bucket}' ({r.data['count']}) "
                     f"disagrees with summary bucket ({s[bucket]})")
            )
        # Total must equal the unfiltered list count too
        r = self.client.get("/api/bins/")
        self.assertEqual(r.data["count"], s["total"])
