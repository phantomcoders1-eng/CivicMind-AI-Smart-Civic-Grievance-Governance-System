from django.contrib import admin

from .models import (
    AuditLog,
    Complaint,
    ComplaintCategory,
    Feedback,
    InspectionUpdate,
    Notification,
    PriorityConfig,
)

admin.site.register(ComplaintCategory)
admin.site.register(PriorityConfig)
admin.site.register(Complaint)
admin.site.register(InspectionUpdate)
admin.site.register(Feedback)
admin.site.register(Notification)
admin.site.register(AuditLog)
