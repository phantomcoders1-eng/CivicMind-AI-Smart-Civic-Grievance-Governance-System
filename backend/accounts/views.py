from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from complaints.models import AuditLog

from .models import Department, User
from .permissions import IsAdminUserRole
from .serializers import (
    AdminCreateUserSerializer,
    CitizenRegisterSerializer,
    DepartmentSerializer,
    LoginSerializer,
    UserSerializer,
)


def log_audit(actor, action_name, target_type, target_id, details=None):
    AuditLog.objects.create(
        actor=actor,
        action=action_name,
        target_type=target_type,
        target_id=str(target_id),
        details=details or {},
    )


class CitizenRegisterView(generics.CreateAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = CitizenRegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        log_audit(user, "USER_REGISTERED", "User", user.id, {"role": user.role, "username": user.username})
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        log_audit(user, "USER_LOGIN", "User", user.id, {"role": user.role})
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": serializer.validated_data["access"],
                "refresh": serializer.validated_data["refresh"],
            }
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        log_audit(request.user, "USER_LOGOUT", "User", request.user.id)
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class ProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminUserRole()]

    def perform_create(self, serializer):
        dept = serializer.save()
        log_audit(self.request.user, "DEPARTMENT_CREATED", "Department", dept.id, {"name": dept.name})

    def perform_update(self, serializer):
        dept = serializer.save()
        log_audit(self.request.user, "DEPARTMENT_UPDATED", "Department", dept.id, {"name": dept.name})


class UserManagementViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related("department").all()
    permission_classes = [IsAdminUserRole]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return AdminCreateUserSerializer
        return UserSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        role = self.request.query_params.get("role")
        department = self.request.query_params.get("department")
        if role:
            qs = qs.filter(role=role)
        if department:
            qs = qs.filter(department_id=department)
        return qs

    def perform_create(self, serializer):
        user = serializer.save()
        log_audit(
            self.request.user,
            "ADMIN_CREATED_USER",
            "User",
            user.id,
            {"username": user.username, "role": user.role},
        )

    def perform_update(self, serializer):
        user = serializer.save()
        log_audit(
            self.request.user,
            "ADMIN_UPDATED_USER",
            "User",
            user.id,
            {"username": user.username, "role": user.role, "is_active": user.is_active},
        )

    @action(detail=False, methods=["get"], permission_classes=[permissions.IsAuthenticated])
    def officers(self, request):
        """List active officers for admin assignment or department overview."""
        qs = User.objects.filter(role=User.Role.OFFICER, is_active=True).select_related("department")
        department_id = request.query_params.get("department")
        if department_id:
            qs = qs.filter(department_id=department_id)
        return Response(UserSerializer(qs, many=True).data)


class CustomTokenRefreshView(TokenRefreshView):
    permission_classes = [permissions.AllowAny]
