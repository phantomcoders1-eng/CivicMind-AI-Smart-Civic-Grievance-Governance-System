from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AuditLogViewSet,
    ComplaintCategoryViewSet,
    ComplaintViewSet,
    NotificationViewSet,
    PriorityConfigViewSet,
)

router = DefaultRouter()
router.register("categories", ComplaintCategoryViewSet, basename="categories")
router.register("priorities", PriorityConfigViewSet, basename="priorities")
router.register("complaints", ComplaintViewSet, basename="complaints")
router.register("notifications", NotificationViewSet, basename="notifications")
router.register("audit-logs", AuditLogViewSet, basename="audit-logs")

urlpatterns = [
    path("", include(router.urls)),
]
