from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Address, User


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    branch_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "phone", "role", "avatar_url", "branch_id", "is_active", "date_joined"]
        read_only_fields = ["id", "email", "role", "date_joined", "is_active"]

    def get_branch_id(self, obj):
        b = obj.managed_branches.first() if obj.role == "branch_manager" else None
        return b.id if b else None


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    return {"refresh": str(refresh), "access": str(refresh.access_token), "user": UserSerializer(user).data}


class RegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True)

    def validate_email(self, v):
        if User.objects.filter(email__iexact=v).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return v.lower()

    def validate_password(self, v):
        validate_password(v)
        return v

    def create(self, data):
        return User.objects.create_user(**data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(email=data["email"].lower(), password=data["password"])
        if not user:
            raise serializers.ValidationError("Wrong email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is disabled.")
        data["user"] = user
        return data


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        exclude = ["user"]


class StaffUserSerializer(serializers.ModelSerializer):
    """Admin-side user management (customers, managers, riders)."""
    password = serializers.CharField(write_only=True, required=False)
    full_name = serializers.CharField(read_only=True)
    order_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "phone", "role", "is_active", "date_joined", "password", "order_count"]
        read_only_fields = ["id", "date_joined"]

    def create(self, data):
        import secrets
        pwd = data.pop("password", None) or secrets.token_urlsafe(12)
        return User.objects.create_user(password=pwd, **data)

    def update(self, inst, data):
        pwd = data.pop("password", None)
        inst = super().update(inst, data)
        if pwd:
            inst.set_password(pwd)
            inst.save()
        return inst
