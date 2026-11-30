from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CitizenRegisterView,
    CustomTokenRefreshView,
    DepartmentViewSet,
    LoginView,
    LogoutView,
    ProfileView,
    UserManagementViewSet,
)

router = DefaultRouter()
router.register("departments", DepartmentViewSet, basename="departments")
router.register("users", UserManagementViewSet, basename="users")

urlpatterns = [
    path("auth/register/", CitizenRegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", CustomTokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", ProfileView.as_view(), name="auth-me"),
    path("accounts/", include(router.urls)),
]
