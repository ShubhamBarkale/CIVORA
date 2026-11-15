from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    """
    GET /api/health/
    Public endpoint — explicitly overrides the global IsAuthenticated default.
    Returns a simple status confirming the backend is running.
    """
    return Response({"status": "success", "message": "CIVORA backend is running"})
