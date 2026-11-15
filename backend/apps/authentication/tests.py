"""
Authentication endpoint tests for Phase 2 Stage 1.

Covers:
  T1  Health check still public (Phase 1 regression)
  T2  Successful admin login by username  → access + refresh tokens returned
  T3  Successful admin login by email     → access + refresh tokens returned
  T4  Wrong password                      → 401, generic message
  T5  Non-existent username               → 401, generic message
  T6  Non-staff user login rejected       → 401, generic message
  T7  Inactive user login rejected        → 401, generic message
  T8  GET /api/auth/me/ with valid token  → 200, user fields
  T9  GET /api/auth/me/ without token     → 401
  T10 POST /api/auth/token/refresh/       → new access token returned
  T11 POST /api/auth/logout/              → 200, refresh token blacklisted
  T12 Reuse blacklisted refresh token     → 401
  T13 Access protected endpoint after logout (access token still valid until expiry) — not tested here;
      short-lived access tokens are the mitigation (see SIMPLE_JWT settings).
"""

from django.contrib.auth.models import User
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken


def _make_staff(username="admin", password="StrongPass1!", email="admin@civora.test"):
    """Create an is_staff user for auth tests."""
    return User.objects.create_user(
        username=username, password=password, email=email, is_staff=True
    )


def _make_regular(username="user", password="StrongPass1!", email="user@civora.test"):
    """Create a plain (non-staff) user."""
    return User.objects.create_user(
        username=username, password=password, email=email, is_staff=False
    )


class HealthCheckRegressionTest(APITestCase):
    """T1 — health check must remain public after the global IsAuthenticated default."""

    def test_health_check_public(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "success")


class LoginTest(APITestCase):
    """T2–T7 — login endpoint."""

    def setUp(self):
        self.url = "/api/auth/login/"
        self.staff = _make_staff()
        self.regular = _make_regular()

    # T2
    def test_staff_login_by_username(self):
        r = self.client.post(
            self.url, {"username": "admin", "password": "StrongPass1!"}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("access", r.data)
        self.assertIn("refresh", r.data)
        self.assertIn("user", r.data)
        self.assertTrue(r.data["user"]["is_staff"])

    # T3
    def test_staff_login_by_email(self):
        r = self.client.post(
            self.url,
            {"username": "admin@civora.test", "password": "StrongPass1!"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("access", r.data)

    # T4
    def test_wrong_password_rejected(self):
        r = self.client.post(
            self.url, {"username": "admin", "password": "wrongpassword"}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)
        # Must not reveal whether the username was correct or the password was wrong.
        self.assertNotIn("access", r.data)
        self.assertIn("detail", r.data)

    # T5
    def test_nonexistent_user_rejected(self):
        r = self.client.post(
            self.url,
            {"username": "doesnotexist", "password": "anything"},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn("access", r.data)

    # T6
    def test_non_staff_user_rejected(self):
        r = self.client.post(
            self.url, {"username": "user", "password": "StrongPass1!"}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn("access", r.data)

    # T7
    def test_inactive_user_rejected(self):
        self.staff.is_active = False
        self.staff.save()
        r = self.client.post(
            self.url, {"username": "admin", "password": "StrongPass1!"}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn("access", r.data)


class MeEndpointTest(APITestCase):
    """T8–T9 — /api/auth/me/"""

    def setUp(self):
        self.staff = _make_staff()
        self.refresh = RefreshToken.for_user(self.staff)
        self.access = str(self.refresh.access_token)

    # T8
    def test_me_with_valid_token(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.access}")
        r = self.client.get("/api/auth/me/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.data["username"], "admin")
        self.assertTrue(r.data["is_staff"])

    # T9
    def test_me_without_token(self):
        r = self.client.get("/api/auth/me/")
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)


class TokenRefreshTest(APITestCase):
    """T10 — /api/auth/token/refresh/"""

    def setUp(self):
        self.staff = _make_staff()
        self.refresh = RefreshToken.for_user(self.staff)

    # T10
    def test_token_refresh_returns_new_access(self):
        r = self.client.post(
            "/api/auth/token/refresh/",
            {"refresh": str(self.refresh)},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertIn("access", r.data)
        # Rotation: a new refresh token must also be issued.
        self.assertIn("refresh", r.data)
        # The new refresh token must differ from the old one (it was rotated).
        self.assertNotEqual(r.data["refresh"], str(self.refresh))


class LogoutAndBlacklistTest(APITestCase):
    """T11–T12 — logout blacklists the refresh token."""

    def setUp(self):
        self.staff = _make_staff()
        self.refresh = RefreshToken.for_user(self.staff)
        self.access = str(self.refresh.access_token)

    # T11
    def test_logout_succeeds_and_blacklists_token(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.access}")
        r = self.client.post(
            "/api/auth/logout/", {"refresh": str(self.refresh)}, format="json"
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    # T12
    def test_blacklisted_refresh_token_cannot_be_reused(self):
        # Blacklist the token via logout.
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.access}")
        self.client.post(
            "/api/auth/logout/", {"refresh": str(self.refresh)}, format="json"
        )
        # Attempt to use the same refresh token again.
        r = self.client.post(
            "/api/auth/token/refresh/",
            {"refresh": str(self.refresh)},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)
