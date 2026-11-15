from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import login, logout, me

urlpatterns = [
    path("login/", login, name="auth-login"),
    # Token refresh uses simplejwt's built-in view — no custom code needed.
    # It honours ROTATE_REFRESH_TOKENS and BLACKLIST_AFTER_ROTATION from settings.
    path("token/refresh/", TokenRefreshView.as_view(), name="auth-token-refresh"),
    path("logout/", logout, name="auth-logout"),
    path("me/", me, name="auth-me"),
]
