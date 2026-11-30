from rest_framework import serializers

from .models import (
    AuditLog,
    Complaint,
    ComplaintCategory,
    Feedback,
    InspectionUpdate,
    Notification,
    PriorityConfig,
)


class ComplaintCategorySerializer(serializers.ModelSerializer):
    default_department_name = serializers.CharField(source="default_department.name", read_only=True)

    class Meta:
        model = ComplaintCategory
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "default_department",
            "default_department_name",
            "default_priority",
            "icon",
            "is_active",
        ]


class PriorityConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = PriorityConfig
        fields = ["id", "level", "label", "weight", "sla_hours", "color", "description"]


class InspectionUpdateSerializer(serializers.ModelSerializer):
    officer_name = serializers.SerializerMethodField()

    class Meta:
        model = InspectionUpdate
        fields = [
            "id",
            "complaint",
            "officer",
            "officer_name",
            "status_after",
            "remarks",
            "before_image",
            "after_image",
            "created_at",
        ]
        read_only_fields = ["id", "officer", "officer_name", "created_at"]

    def get_officer_name(self, obj):
        if not obj.officer:
            return "System"
        name = f"{obj.officer.first_name} {obj.officer.last_name}".strip()
        return name or obj.officer.username


class FeedbackSerializer(serializers.ModelSerializer):
    citizen_name = serializers.SerializerMethodField()

    class Meta:
        model = Feedback
        fields = ["id", "complaint", "citizen", "citizen_name", "rating", "comment", "created_at"]
        read_only_fields = ["id", "complaint", "citizen", "citizen_name", "created_at"]

    def get_citizen_name(self, obj):
        name = f"{obj.citizen.first_name} {obj.citizen.last_name}".strip()
        return name or obj.citizen.username

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class ComplaintListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    ai_predicted_category_name = serializers.CharField(source="ai_predicted_category.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True)
    assigned_officer_name = serializers.SerializerMethodField()
    citizen_name = serializers.SerializerMethodField()
    duplicate_of_code = serializers.CharField(source="duplicate_of.complaint_id", read_only=True)
    has_feedback = serializers.SerializerMethodField()

    class Meta:
        model = Complaint
        fields = [
            "id",
            "complaint_id",
            "title",
            "description",
            "category",
            "category_name",
            "ai_predicted_category",
            "ai_predicted_category_name",
            "ai_confidence",
            "priority",
            "ai_predicted_priority",
            "status",
            "latitude",
            "longitude",
            "address",
            "landmark",
            "image",
            "department",
            "department_name",
            "assigned_officer",
            "assigned_officer_name",
            "assignment_accepted",
            "rejection_reason",
            "duplicate_of",
            "duplicate_of_code",
            "duplicate_score",
            "citizen",
            "citizen_name",
            "has_feedback",
            "created_at",
            "updated_at",
            "resolved_at",
        ]

    def get_assigned_officer_name(self, obj):
        if not obj.assigned_officer:
            return None
        name = f"{obj.assigned_officer.first_name} {obj.assigned_officer.last_name}".strip()
        return name or obj.assigned_officer.username

    def get_citizen_name(self, obj):
        name = f"{obj.citizen.first_name} {obj.citizen.last_name}".strip()
        return name or obj.citizen.username

    def get_has_feedback(self, obj):
        return hasattr(obj, "feedback")


class ComplaintDetailSerializer(ComplaintListSerializer):
    inspections = InspectionUpdateSerializer(many=True, read_only=True)
    feedback = FeedbackSerializer(read_only=True)

    class Meta(ComplaintListSerializer.Meta):
        fields = ComplaintListSerializer.Meta.fields + ["ai_analysis", "inspections", "feedback"]


class ComplaintCreateSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(
        queryset=ComplaintCategory.objects.all(), required=False, allow_null=True
    )

    class Meta:
        model = Complaint
        fields = [
            "title",
            "description",
            "category",
            "latitude",
            "longitude",
            "address",
            "landmark",
            "image",
        ]


class NotificationSerializer(serializers.ModelSerializer):
    complaint_code = serializers.CharField(source="complaint.complaint_id", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "user",
            "complaint",
            "complaint_code",
            "title",
            "message",
            "notification_type",
            "is_read",
            "created_at",
        ]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source="actor.username", read_only=True)
    actor_role = serializers.CharField(source="actor.role", read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "actor", "actor_username", "actor_role", "action", "target_type", "target_id", "details", "created_at"]
