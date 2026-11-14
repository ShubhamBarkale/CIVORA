from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(["GET"])
def health_check(request):
    """
    GET /api/health/
    Returns a simple status confirming the backend is running.
    """
    return Response({"status": "success", "message": "CIVORA backend is running"})
