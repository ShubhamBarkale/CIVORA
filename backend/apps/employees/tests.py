"""
Employee backend tests — 21 test cases (T1–T21).

Classes:
  EmployeeCRUDTest       T1–T10  CRUD operations, validation, immutability
  EmployeePermissionTest T11–T12 Authentication and authorisation
  EmployeeFilterTest     T13–T18 Search, filters and pagination
  EmployeeModelTest      T19–T21 Model constraints and reserved user link
"""

import datetime

from django.contrib.auth.models import User
from django.db import IntegrityError
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Employee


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


VALID_EMPLOYEE = {
    "employee_id":  "EMP-001",
    "first_name":   "Ravi",
    "last_name":    "Patil",
    "email":         "ravi.patil@civora.test",
    "phone":         "9876543210",
    "address":       "12 College Road, Nashik",
    "designation":   "driver",
    "ward":          "Nashik CBS",
    "date_joined":   "2025-03-01",
}


def _create_employee(**kwargs):
    """Create and return an Employee; override any VALID_EMPLOYEE field."""
    data = {**VALID_EMPLOYEE, **kwargs}
    return Employee.objects.create(
        employee_id=data["employee_id"],
        first_name=data["first_name"],
        last_name=data["last_name"],
        email=data.get("email"),
        phone=data["phone"],
        address=data.get("address", ""),
        designation=data["designation"],
        ward=data["ward"],
        date_joined=data.get("date_joined", datetime.date(2025, 3, 1)),
        is_active=data.get("is_active", True),
    )


# ── T1–T10  Employee CRUD ─────────────────────────────────────────────────────

class EmployeeCRUDTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)

    # T1 — empty list returns pagination envelope
    def test_T1_list_empty(self):
        r = self.client.get("/api/employees/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("count",   r.data)
        self.assertIn("results", r.data)
        self.assertEqual(r.data["count"], 0)

    # T2 — create with valid data
    def test_T2_create_valid(self):
        r = self.client.post("/api/employees/", VALID_EMPLOYEE, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["employee_id"], "EMP-001")
        self.assertTrue(r.data["is_active"])
        self.assertEqual(r.data["status"], "active")
        self.assertIn("email", r.data)
        self.assertIn("phone", r.data)
        self.assertIn("address", r.data)

    # T3 — duplicate employee_id → 400 with a clear field message
    def test_T3_duplicate_employee_id(self):
        self.client.post("/api/employees/", VALID_EMPLOYEE, format="json")
        dup = {**VALID_EMPLOYEE, "email": "other@civora.test"}
        r = self.client.post("/api/employees/", dup, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("employee_id", str(r.data))

    # T4 — duplicate email → 400
    def test_T4_duplicate_email(self):
        self.client.post("/api/employees/", VALID_EMPLOYEE, format="json")
        dup = {**VALID_EMPLOYEE, "employee_id": "EMP-002"}
        r = self.client.post("/api/employees/", dup, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", str(r.data))

    # T5 — invalid phone format → 400
    def test_T5_invalid_phone(self):
        data = {**VALID_EMPLOYEE, "phone": "call-me"}
        r = self.client.post("/api/employees/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("phone", str(r.data))

    # T6 — invalid email format → 400
    def test_T6_invalid_email(self):
        data = {**VALID_EMPLOYEE, "email": "not-an-email"}
        r = self.client.post("/api/employees/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", str(r.data))

    # T7 — future date_joined → 400
    def test_T7_future_date_joined(self):
        future = (timezone.now().date() + datetime.timedelta(days=1)).isoformat()
        data = {**VALID_EMPLOYEE, "date_joined": future}
        r = self.client.post("/api/employees/", data, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("date_joined", str(r.data))

    # T8 — retrieve returns full detail fields
    def test_T8_retrieve_detail(self):
        _create_employee()
        r = self.client.get("/api/employees/EMP-001/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["first_name"], "Ravi")
        self.assertEqual(r.data["designation"], "driver")
        self.assertIn("status", r.data)

    # T9 — employee_id is read-only on update (silently preserved)
    def test_T9_employee_id_immutable_on_patch(self):
        _create_employee()
        r = self.client.patch(
            "/api/employees/EMP-001/",
            {"employee_id": "EMP-999", "ward": "Panchavati"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["employee_id"], "EMP-001")
        self.assertEqual(r.data["ward"], "Panchavati")

    # T10 — deactivate via PATCH flips derived status to "inactive"
    def test_T10_deactivate_employee(self):
        _create_employee()
        r = self.client.patch(
            "/api/employees/EMP-001/", {"is_active": False}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertFalse(r.data["is_active"])
        self.assertEqual(r.data["status"], "inactive")


# ── T11–T12  Permissions ──────────────────────────────────────────────────────

class EmployeePermissionTest(APITestCase):

    # T11 — unauthenticated → 401
    def test_T11_unauthenticated(self):
        r = self.client.get("/api/employees/")
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    # T12 — non-staff (is_staff=False) → 403
    def test_T12_non_staff_forbidden(self):
        regular = _make_regular()
        _auth(self.client, regular)
        r = self.client.get("/api/employees/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)


# ── T13–T18  Search, Filters, Pagination ────────────────────────────────────

class EmployeeFilterTest(APITestCase):

    def setUp(self):
        self.staff = _make_staff()
        _auth(self.client, self.staff)

    # T13 — ?ward= exact (case-insensitive) filter
    def test_T13_filter_ward(self):
        _create_employee(employee_id="EMP-W1", ward="Panchavati")
        _create_employee(employee_id="EMP-W2", ward="Satpur",
                         email="w2@civora.test", last_name="Shinde")
        r = self.client.get("/api/employees/?ward=panchavati")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        ids = [e["employee_id"] for e in r.data["results"]]
        self.assertIn("EMP-W1",    ids)
        self.assertNotIn("EMP-W2", ids)

    # T14 — ?designation= filter
    def test_T14_filter_designation(self):
        _create_employee(employee_id="EMP-D1", designation="driver")
        _create_employee(employee_id="EMP-D2", designation="supervisor",
                         email="d2@civora.test", last_name="Jadhav")
        r = self.client.get("/api/employees/?designation=supervisor")
        ids = [e["employee_id"] for e in r.data["results"]]
        self.assertIn("EMP-D2",    ids)
        self.assertNotIn("EMP-D1", ids)

    # T15 — ?is_active=false returns only deactivated employees
    def test_T15_filter_inactive(self):
        _create_employee(employee_id="EMP-A1")
        _create_employee(employee_id="EMP-A2", is_active=False,
                         email="a2@civora.test", last_name="Kulkarni")
        r = self.client.get("/api/employees/?is_active=false")
        ids = [e["employee_id"] for e in r.data["results"]]
        self.assertIn("EMP-A2",    ids)
        self.assertNotIn("EMP-A1", ids)

    # T16 — ?search= matches employee_id prefix
    def test_T16_search_employee_id(self):
        _create_employee(employee_id="EMP-SEARCH-001")
        _create_employee(employee_id="WRK-001",
                         email="s2@civora.test", last_name="More")
        r = self.client.get("/api/employees/?search=EMP-SEARCH")
        ids = [e["employee_id"] for e in r.data["results"]]
        self.assertIn("EMP-SEARCH-001", ids)
        self.assertNotIn("WRK-001",      ids)

    # T17 — ?search= matches last name
    def test_T17_search_last_name(self):
        _create_employee(employee_id="EMP-S1", last_name="Zaveri")
        _create_employee(employee_id="EMP-S2",
                         email="s2b@civora.test", last_name="Bhosale")
        r = self.client.get("/api/employees/?search=zaveri")
        ids = [e["employee_id"] for e in r.data["results"]]
        self.assertIn("EMP-S1",    ids)
        self.assertNotIn("EMP-S2", ids)

    # T18 — pagination: 25 employees split across pages of 20
    def test_T18_pagination(self):
        for i in range(25):
            _create_employee(
                employee_id=f"EMP-P{i:03d}",
                email=f"p{i}@civora.test",
                last_name=f"Patil{i}",
            )
        r1 = self.client.get("/api/employees/?page=1")
        self.assertEqual(r1.data["count"], 25)
        self.assertEqual(len(r1.data["results"]), 20)
        r2 = self.client.get("/api/employees/?page=2")
        self.assertEqual(len(r2.data["results"]), 5)


# ── T19–T21  Model constraints and reserved user link ────────────────────────

class EmployeeModelTest(APITestCase):

    # T19 — duplicate employee_id violates the unique constraint at DB level
    def test_T19_unique_employee_id_constraint(self):
        _create_employee()
        with self.assertRaises(IntegrityError):
            _create_employee(email="dup@civora.test")

    # T20 — __str__ includes the employee ID and full name
    def test_T20_str_representation(self):
        e = _create_employee()
        self.assertIn("EMP-001", str(e))
        self.assertIn("Ravi Patil", str(e))

    # T21 — reserved user link exists, is null by default and stays out of
    # every API serializer payload (workforce record, not a login account)
    def test_T21_reserved_user_link(self):
        e = _create_employee()
        self.assertIsNone(e.user)
        from .serializers import EmployeeSerializer, EmployeeListSerializer
        self.assertNotIn("user", EmployeeSerializer().fields)
        self.assertNotIn("user", EmployeeListSerializer().fields)
