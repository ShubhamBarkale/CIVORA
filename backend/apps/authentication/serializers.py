from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import serializers


class LoginSerializer(serializers.Serializer):
    """
    Accepts username or email together with a password.
    Validates that:
      - the credentials are correct, and
      - the account has is_staff=True (admin-only API).
    Returns the authenticated User on success.
    """

    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    # Generic message used for every failure — prevents username enumeration.
    _INVALID = "Invalid credentials or insufficient permissions."

    def validate(self, data):
        identifier = data["username"].strip()
        password = data["password"]

        # Support login by email: look up the username that owns this email.
        if "@" in identifier:
            try:
                identifier = User.objects.get(email__iexact=identifier).username
            except User.DoesNotExist:
                raise serializers.ValidationError(self._INVALID)

        user = authenticate(username=identifier, password=password)

        if user is None:
            raise serializers.ValidationError(self._INVALID)

        if not user.is_active:
            raise serializers.ValidationError(self._INVALID)

        # Only staff accounts may use the admin API.
        if not user.is_staff:
            raise serializers.ValidationError(self._INVALID)

        data["user"] = user
        return data
