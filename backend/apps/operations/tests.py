"""
Vehicle backend tests — 24 test cases (T1–T24).

Classes:
  VehicleCRUDTest        T1–T10  CRUD, registration canonicalisation, validation
  VehicleAssignmentTest  T11–T16 Driver assignment rules and inactive drivers
  VehiclePermissionTest  T17–T18 Authentication and authorisation
  VehicleFilterTest     T19–T24 Search, filters (incl. availability) and pagination
"""

import datetime
from urllib.parse import quote

from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.employees.models import Employee

from .models import Vehicle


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


VALID_VEHICLE = {
    "registration_number": "MH15 AB 1234",
    "vehicle_type":        "tipper",
    "ward":                "Nashik CBS",
    "capacity_kg":         5000,
    "insurance_expiry_date": "2026-12-31",
    "fitness_expiry_date":   "2026-09-30",
}


def _create_employee(**kwargs):
    data = {
        "employee_id": "EMP-DRV",
        "first_name":  "Ravi",
        "last_name":   "Patil",
        "email":       None,
        "phone":       "9876543210",
        "address":     "",
        "designation": "driver",
        "ward":        "Nashik CBS",
        "date_joined": datetime.date(2025, 3, 1),
        "is_active":   True,
    }
    data.update(kwargs)
    return Employee.objects.create(**data)


def _create_vehicle(**kwargs):
    data = {
        "registration_number": "MH15 AB 1234",
        "vehicle_type":        "tipper",
        "ward":                "Nashik CBS",
        "assigned_employee":   None,
        "capacity_kg":        None,
        "under_maintenance":  False,
        "is_active":          True,
    }
    data.update(kwargs)
    return Vehicle.objects.create(**data)


# ── T1–T10  Vehicle CRUD ─────────────────────────────────────────────────────

class VehicleCRUDTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)

    # T1 — empty list returns pagination envelope
    def test_T1_list_empty(self):
        r = self.client.get("/api/vehicles/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("count",   r.data)
        self.assertIn("results", r.data)
        self.assertEqual(r.data["count"], 0)

    # T2 — create with valid data incl. spaced registration + compliance dates
    def test_T2_create_valid(self):
        r = self.client.post("/api/vehicles/", VALID_VEHICLE, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["registration_number"], "MH15 AB 1234")
        self.assertEqual(r.data["status"], "available")
        self.assertIsNone(r.data["assigned_driver"])
        self.assertEqual(r.data["insurance_expiry_date"], "2026-12-31")
        self.assertEqual(r.data["fitness_expiry_date"],   "2026-09-30")

        # Detail lookup for a spaced registration works via percent-encoding
        r2 = self.client.get(f"/api/vehicles/{quote('MH15 AB 1234')}/")
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(r2.data["vehicle_type"], "tipper")

    # T3 — messy registration input is canonicalised (trim/collapse/uppercase)
    def test_T3_registration_canonicalisation(self):
        payload = {**VALID_VEHICLE,
                   "registration_number": "  mh15   cd 4321 ",
                   "vehicle_type": "pickup"}
        r = self.client.post("/api/vehicles/", payload, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["registration_number"], "MH15 CD 4321")

        # Stored value is canonical, so the canonical URL retrieves it
        r2 = self.client.get(f"/api/vehicles/{quote('MH15 CD 4321')}/")
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(Vehicle.objects.get().registration_number, "MH15 CD 4321")

    # T4 — duplicate registration (case/space variant) → 400 field error
    def test_T4_duplicate_registration(self):
        _create_vehicle()
        dup = {**VALID_VEHICLE,
               "registration_number": "  mh15 ab   1234 ",
               "vehicle_type": "pickup"}
        r = self.client.post("/api/vehicles/", dup, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("registration_number", str(r.data))

    # T5 — invalid vehicle_type → 400
    def test_T5_invalid_type(self):
        data = {**VALID_VEHICLE, "vehicle_type": "hovercraft"}
        r = self.client.post("/api/vehicles/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("vehicle_type", str(r.data))

    # T6 — capacity_kg=0 → 400
    def test_T6_zero_capacity(self):
        data = {**VALID_VEHICLE, "capacity_kg": 0}
        r = self.client.post("/api/vehicles/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("capacity_kg", str(r.data))

    # T7 — missing ward → 400
    def test_T7_missing_ward(self):
        data = {**VALID_VEHICLE, "ward": ""}
        r = self.client.post("/api/vehicles/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("ward", str(r.data))

    # T8 — retrieve returns full detail fields
    def test_T8_retrieve_detail(self):
        emp = _create_employee()
        _create_vehicle(assigned_employee=emp, capacity_kg=3500)
        r = self.client.get(f"/api/vehicles/{quote('MH15 AB 1234')}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["status"], "assigned")
        self.assertEqual(r.data["assigned_driver"], "EMP-DRV — Ravi Patil")
        self.assertEqual(r.data["assigned_employee"], "EMP-DRV")
        self.assertEqual(r.data["assigned_employee_detail"]["designation"], "driver")
        self.assertFalse(r.data["driver_inactive"])

    # T9 — registration_number immutable on PATCH; other fields update
    def test_T9_registration_immutable_on_patch(self):
        _create_vehicle()
        r = self.client.patch(
            f"/api/vehicles/{quote('MH15 AB 1234')}/",
            {"registration_number": "MH15 ZZ 9999", "ward": "Panchavati",
             "capacity_kg": 4000},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["registration_number"], "MH15 AB 1234")
        self.assertEqual(r.data["ward"], "Panchavati")
        self.assertEqual(r.data["capacity_kg"], 4000)

    # T10 — deactivate via PATCH flips derived status to "inactive"
    def test_T10_deactivate_vehicle(self):
        emp = _create_employee()
        _create_vehicle(assigned_employee=emp)
        r = self.client.patch(
            f"/api/vehicles/{quote('MH15 AB 1234')}/",
            {"is_active": False}, format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertFalse(r.data["is_active"])
        self.assertEqual(r.data["status"], "inactive")
        # Assignment survives deactivation
        self.assertEqual(r.data["assigned_driver"], "EMP-DRV — Ravi Patil")


# ── T11–T16  Driver assignment rules ─────────────────────────────────────────

class VehicleAssignmentTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)
        self.driver = _create_employee()

    # T11 — assign an active employee on create
    def test_T11_assign_active_employee(self):
        payload = {**VALID_VEHICLE, "assigned_employee": "EMP-DRV"}
        r = self.client.post("/api/vehicles/", payload, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["assigned_driver"], "EMP-DRV — Ravi Patil")
        self.assertEqual(r.data["status"], "assigned")

    # T12 — assigning an inactive employee → 400 with the employee identified
    def test_T12_assign_inactive_employee_rejected(self):
        self.driver.is_active = False
        self.driver.save()
        payload = {**VALID_VEHICLE, "assigned_employee": "EMP-DRV"}
        r = self.client.post("/api/vehicles/", payload, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("assigned_employee", str(r.data))
        self.assertIn("EMP-DRV", str(r.data["assigned_employee"]))

    # T13 — reassign to a different active employee via PATCH
    def test_T13_reassign_employee(self):
        other = _create_employee(
            employee_id="EMP-DRV2", first_name="Asha", last_name="Shinde",
            email="drv2@civora.test",
        )
        _create_vehicle(assigned_employee=self.driver)
        r = self.client.patch(
            f"/api/vehicles/{quote('MH15 AB 1234')}/",
            {"assigned_employee": "EMP-DRV2"}, format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["assigned_driver"], "EMP-DRV2 — Asha Shinde")

    # T14 — no one-vehicle-per-employee restriction: same driver on two vehicles
    # (final approved rule — assignment exclusivity was deliberately relaxed)
    def test_T14_two_vehicles_share_driver(self):
        _create_vehicle(registration_number="MH15 EF 1111",
                        assigned_employee=self.driver)
        payload = {**VALID_VEHICLE,
                   "registration_number": "MH15 GH 2222",
                   "assigned_employee": "EMP-DRV"}
        r = self.client.post("/api/vehicles/", payload, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["status"], "assigned")

    # T15 — clear assignment with null → available again
    def test_T15_clear_assignment(self):
        _create_vehicle(assigned_employee=self.driver)
        r = self.client.patch(
            f"/api/vehicles/{quote('MH15 AB 1234')}/",
            {"assigned_employee": None}, format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIsNone(r.data["assigned_driver"])
        self.assertEqual(r.data["status"], "available")

    # T16 — deactivating the EMPLOYEE keeps the assignment and surfaces the flag
    def test_T16_driver_inactive_indicator(self):
        _create_vehicle(assigned_employee=self.driver)
        self.driver.is_active = False
        self.driver.save()

        r = self.client.get(f"/api/vehicles/{quote('MH15 AB 1234')}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["assigned_driver"], "EMP-DRV — Ravi Patil")
        self.assertTrue(r.data["driver_inactive"])
        # Employment status and vehicle availability stay separate axes
        self.assertEqual(r.data["status"], "assigned")


# ── T17–T18  Permissions ──────────────────────────────────────────────────────

class VehiclePermissionTest(APITestCase):

    # T17 — unauthenticated → 401
    def test_T17_unauthenticated(self):
        r = self.client.get("/api/vehicles/")
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    # T18 — non-staff (is_staff=False) → 403
    def test_T18_non_staff_forbidden(self):
        regular = _make_regular()
        _auth(self.client, regular)
        r = self.client.get("/api/vehicles/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)


# ── T19–T24  Search, Filters, Pagination ────────────────────────────────────

class VehicleFilterTest(APITestCase):

    def setUp(self):
        self.staff  = _make_staff()
        self.driver = _create_employee(last_name="Zaveri")
        _auth(self.client, self.staff)

        # Availability matrix — MNT carries BOTH a driver and maintenance so
        # the maintenance-over-assigned priority is observable in filters.
        _create_vehicle(registration_number="AV-001", vehicle_type="pickup",
                        ward="Satpur")
        _create_vehicle(registration_number="ASG-001", vehicle_type="tipper",
                        ward="Panchavati", assigned_employee=self.driver)
        _create_vehicle(registration_number="MNT-001", vehicle_type="compactor",
                        ward="Nashik CBS", assigned_employee=self.driver,
                        under_maintenance=True)
        _create_vehicle(registration_number="INA-001", vehicle_type="mini_truck",
                        ward="Nashik CBS", is_active=False)

    # T19 — ?vehicle_type= filter
    def test_T19_filter_type(self):
        r = self.client.get("/api/vehicles/?vehicle_type=tipper")
        ids = [v["registration_number"] for v in r.data["results"]]
        self.assertIn("ASG-001",  ids)
        self.assertNotIn("AV-001", ids)

    # T20 — ?ward= filter is case-insensitive
    def test_T20_filter_ward(self):
        r = self.client.get("/api/vehicles/?ward=satpur")
        ids = [v["registration_number"] for v in r.data["results"]]
        self.assertIn("AV-001",    ids)
        self.assertNotIn("ASG-001", ids)

    # T21 — ?availability=available returns exactly the unassigned active set
    def test_T21_availability_available(self):
        r = self.client.get("/api/vehicles/?availability=available")
        ids = [v["registration_number"] for v in r.data["results"]]
        self.assertEqual(ids, ["AV-001"])

    # T22 — availability priority: maintenance wins over assigned; inactive is
    # reachable through its own bucket
    def test_T22_availability_priority(self):
        assigned = self.client.get("/api/vehicles/?availability=assigned")
        ids = [v["registration_number"] for v in assigned.data["results"]]
        self.assertEqual(ids, ["ASG-001"])

        maintenance = self.client.get("/api/vehicles/?availability=maintenance")
        ids = [v["registration_number"] for v in maintenance.data["results"]]
        self.assertEqual(ids, ["MNT-001"])

        inactive = self.client.get("/api/vehicles/?availability=inactive")
        ids = [v["registration_number"] for v in inactive.data["results"]]
        self.assertEqual(ids, ["INA-001"])

    # T23 — ?search= by registration prefix AND by driver last name
    def test_T23_search_registration_and_driver(self):
        r = self.client.get("/api/vehicles/?search=ASG")
        ids = [v["registration_number"] for v in r.data["results"]]
        self.assertEqual(ids, ["ASG-001"])

        r2 = self.client.get("/api/vehicles/?search=zaveri")
        ids2 = [v["registration_number"] for v in r2.data["results"]]
        self.assertIn("ASG-001", ids2)
        self.assertIn("MNT-001", ids2)
        self.assertNotIn("AV-001", ids2)

    # T24 — pagination: existing rows plus 25 new split 20/5 across two pages
    def test_T24_pagination(self):
        existing = Vehicle.objects.count()
        for i in range(25):
            _create_vehicle(registration_number=f"PAG-{i:03d}")

        r1 = self.client.get("/api/vehicles/?page=1")
        self.assertEqual(r1.data["count"], existing + 25)
        self.assertEqual(len(r1.data["results"]), 20)
        r2 = self.client.get("/api/vehicles/?page=2")
        self.assertEqual(len(r2.data["results"]), existing + 25 - 20)
