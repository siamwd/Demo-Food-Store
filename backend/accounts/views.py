from django.conf import settings
from django.db.models import Count
from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.permissions import IsAdmin

from .models import Address, User
from .serializers import (AddressSerializer, LoginSerializer, RegisterSerializer, StaffUserSerializer,
                          UserSerializer, tokens_for)


class AuthThrottled(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class RegisterView(AuthThrottled):
    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response(tokens_for(s.save()), status=status.HTTP_201_CREATED)


class LoginView(AuthThrottled):
    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response(tokens_for(s.validated_data["user"]))


class GoogleLoginView(AuthThrottled):
    """Continue with Google: the frontend sends Google's ID token (credential)."""

    def post(self, request):
        credential = request.data.get("credential")
        if not credential:
            return Response({"detail": "Missing Google credential."}, status=400)
        if not settings.GOOGLE_CLIENT_ID:
            return Response({"detail": "Google login is not configured on the server."}, status=503)
        from google.auth.transport import requests as g_requests
        from google.oauth2 import id_token

        try:
            info = id_token.verify_oauth2_token(credential, g_requests.Request(), settings.GOOGLE_CLIENT_ID)
        except ValueError:
            return Response({"detail": "Invalid Google sign-in. Please try again."}, status=400)
        if not info.get("email_verified"):
            return Response({"detail": "Your Google email is not verified."}, status=400)

        email = info["email"].lower()
        user = User.objects.filter(google_sub=info["sub"]).first() or User.objects.filter(email__iexact=email).first()
        if user is None:
            user = User.objects.create_user(
                email=email, password=None,
                first_name=info.get("given_name", ""), last_name=info.get("family_name", ""),
            )
        if not user.is_active:
            return Response({"detail": "This account is disabled."}, status=403)
        user.google_sub = info["sub"]
        user.avatar_url = info.get("picture", "") or user.avatar_url
        user.save(update_fields=["google_sub", "avatar_url"])
        return Response(tokens_for(user))


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, s):
        first = not Address.objects.filter(user=self.request.user).exists()
        s.save(user=self.request.user, is_default=s.validated_data.get("is_default", False) or first)


class AdminUserViewSet(viewsets.ModelViewSet):
    serializer_class = StaffUserSerializer
    permission_classes = [IsAdmin]
    search_fields = ["email", "first_name", "last_name", "phone"]
    filterset_fields = ["role", "is_active"]
    ordering_fields = ["date_joined", "order_count"]

    def get_queryset(self):
        return User.objects.annotate(order_count=Count("orders")).order_by("-date_joined")

    def destroy(self, request, *args, **kwargs):
        # Never hard-delete users who may own orders; deactivate instead.
        u = self.get_object()
        u.is_active = False
        u.save(update_fields=["is_active"])
        return Response(status=204)
