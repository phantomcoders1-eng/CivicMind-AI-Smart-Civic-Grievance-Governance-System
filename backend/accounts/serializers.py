from django.contrib.auth import authenticate
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Department, User


class DepartmentSerializer(serializers.ModelSerializer):
    officer_count = serializers.SerializerMethodField()
    active_complaint_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            "id",
            "name",
            "code",
            "description",
            "contact_email",
            "contact_phone",
            "sla_hours",
            "is_active",
            "created_at",
            "officer_count",
            "active_complaint_count",
        ]

    def get_officer_count(self, obj):
        return obj.officers.filter(role="OFFICER", is_active=True).count()

    def get_active_complaint_count(self, obj):
        return obj.complaints.exclude(status__in=["RESOLVED", "REJECTED"]).count()


class UserSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "phone",
            "address",
            "badge_id",
            "department",
            "department_name",
            "is_active",
            "is_verified",
            "date_joined",
        ]
        read_only_fields = ["id", "date_joined", "department_name", "full_name"]

    def get_full_name(self, obj):
        name = f"{obj.first_name} {obj.last_name}".strip()
        return name or obj.username


class CitizenRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, min_length=6, required=False)

    class Meta:
        model = User
        fields = [
            "username",
            "email",
            "password",
            "confirm_password",
            "first_name",
            "last_name",
            "phone",
            "address",
        ]

    def validate(self, attrs):
        confirm = attrs.pop("confirm_password", None)
        if confirm is not None and attrs["password"] != confirm:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data, role=User.Role.CITIZEN)
        user.set_password(password)
        user.save()
        return user


class AdminCreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6, required=False)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
            "role",
            "phone",
            "address",
            "badge_id",
            "department",
            "is_active",
        ]

    def create(self, validated_data):
        password = validated_data.pop("password", "CivicMind@123")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)
    expected_role = serializers.ChoiceField(
        choices=["CITIZEN", "OFFICER", "ADMIN"], required=False, allow_blank=True
    )

    def validate(self, attrs):
        identifier = attrs.get("identifier", "").strip()
        password = attrs.get("password", "")
        expected_role = attrs.get("expected_role") or None

        candidate = None
        if "@" in identifier:
            candidate = User.objects.filter(email__iexact=identifier).first()
        if candidate is None:
            candidate = User.objects.filter(username__iexact=identifier).first()

        if candidate is None or not candidate.check_password(password):
            raise serializers.ValidationError("Invalid credentials. Please check your username/email and password.")
        if not candidate.is_active:
            raise serializers.ValidationError("This account has been deactivated. Contact an administrator.")
        if expected_role and candidate.role != expected_role:
            raise serializers.ValidationError(
                f"Access denied: this account is registered as {candidate.get_role_display()}, not {expected_role.title()}."
            )

        refresh = RefreshToken.for_user(candidate)
        return {
            "user": candidate,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }
