"""
CIVORA root URL configuration.

API routes live under /api/.
Each app in apps/ registers its own urls.py and is included here.
"""

from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
    path("api/auth/", include("apps.authentication.urls")),
    path("api/bins/", include("apps.bins.urls")),
    path("api/employees/", include("apps.employees.urls")),
    path("api/vehicles/", include("apps.operations.urls")),
]
