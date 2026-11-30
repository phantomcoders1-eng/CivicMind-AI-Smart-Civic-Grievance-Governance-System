from datetime import timedelta
from django.db.models import Avg, Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.models import Department, User
from accounts.permissions import IsAdminUserRole, IsOfficerOrAdmin

from .models import (
    AuditLog,
    Complaint,
    ComplaintCategory,
    Feedback,
    InspectionUpdate,
    Notification,
    PriorityConfig,
)
from .serializers import (
    AuditLogSerializer,
    ComplaintCategorySerializer,
    ComplaintCreateSerializer,
    ComplaintDetailSerializer,
    ComplaintListSerializer,
    FeedbackSerializer,
    InspectionUpdateSerializer,
    NotificationSerializer,
    PriorityConfigSerializer,
)


def create_notification(user, title, message, complaint=None, ntype="INFO"):
    if user:
        Notification.objects.create(
            user=user,
            complaint=complaint,
            title=title,
            message=message,
            notification_type=ntype,
        )


def write_audit(actor, action_name, target_type, target_id, details=None):
    AuditLog.objects.create(
        actor=actor,
        action=action_name,
        target_type=target_type,
        target_id=str(target_id),
        details=details or {},
    )


class ComplaintCategoryViewSet(viewsets.ModelViewSet):
    queryset = ComplaintCategory.objects.select_related("default_department").all()
    serializer_class = ComplaintCategorySerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminUserRole()]


class PriorityConfigViewSet(viewsets.ModelViewSet):
    queryset = PriorityConfig.objects.all()
    serializer_class = PriorityConfigSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminUserRole()]


class ComplaintViewSet(viewsets.ModelViewSet):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        user = self.request.user
        qs = Complaint.objects.select_related(
            "citizen",
            "category",
            "ai_predicted_category",
            "department",
            "assigned_officer",
            "duplicate_of",
            "feedback",
        )
        if self.action == "retrieve":
            qs = qs.prefetch_related("inspections__officer")

        if user.is_authenticated:
            if user.role == "CITIZEN":
                qs = qs.filter(citizen=user)
            elif user.role == "OFFICER":
                scope = self.request.query_params.get("scope")
                if scope == "department" and user.department_id:
                    qs = qs.filter(department_id=user.department_id)
                else:
                    qs = qs.filter(assigned_officer=user)

        category = self.request.query_params.get("category")
        priority = self.request.query_params.get("priority")
        status_param = self.request.query_params.get("status")
        department = self.request.query_params.get("department")
        search = self.request.query_params.get("search")

        if category:
            qs = qs.filter(category_id=category)
        if priority:
            qs = qs.filter(priority=priority)
        if status_param:
            qs = qs.filter(status=status_param)
        if department:
            qs = qs.filter(department_id=department)
        if search:
            qs = qs.filter(
                Q(complaint_id__icontains=search)
                | Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(address__icontains=search)
            )
        return qs

    def get_serializer_class(self):
        if self.action == "create":
            return ComplaintCreateSerializer
        if self.action == "retrieve":
            return ComplaintDetailSerializer
        return ComplaintListSerializer

    def get_permissions(self):
        if self.action in ("map", "public_summary"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def create(self, request, *args, **kwargs):
        from ai_engine.pipeline import analyze_complaint

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        ai_result = analyze_complaint(
            title=data["title"],
            description=data["description"],
            latitude=data["latitude"],
            longitude=data["longitude"],
            image_file=data.get("image"),
        )

        pred_cat_name = ai_result["classification"]["predicted_category"]
        ai_category = ComplaintCategory.objects.filter(name__iexact=pred_cat_name).first()
        chosen_category = data.get("category") or ai_category

        routing = ai_result["routing"]
        department = None
        if chosen_category and chosen_category.default_department_id:
            department = chosen_category.default_department
        elif routing.get("department_id"):
            department = Department.objects.filter(id=routing["department_id"]).first()

        officer = None
        if department:
            # Prefer least-loaded officer in chosen category's department
            officer = (
                User.objects.filter(role="OFFICER", department=department, is_active=True)
                .annotate(
                    active_load=Count(
                        "assigned_complaints",
                        filter=~Q(assigned_complaints__status__in=["RESOLVED", "REJECTED"]),
                    )
                )
                .order_by("active_load", "id")
                .first()
            )

        dup_info = ai_result["duplicates"]
        dup_parent = None
        if dup_info.get("is_potential_duplicate") and dup_info.get("best_match_id"):
            dup_parent = Complaint.objects.filter(id=dup_info["best_match_id"]).first()

        initial_status = Complaint.Status.ASSIGNED if officer else Complaint.Status.UNDER_REVIEW
        ai_priority = ai_result["priority"]["predicted_priority"]

        complaint = Complaint.objects.create(
            citizen=request.user,
            title=data["title"],
            description=data["description"],
            category=chosen_category,
            ai_predicted_category=ai_category,
            ai_confidence=ai_result["classification"]["confidence"],
            priority=ai_priority,
            ai_predicted_priority=ai_priority,
            status=initial_status,
            latitude=data["latitude"],
            longitude=data["longitude"],
            address=data["address"],
            landmark=data.get("landmark", ""),
            image=data.get("image"),
            department=department,
            assigned_officer=officer,
            duplicate_of=dup_parent,
            duplicate_score=dup_info.get("best_score", 0.0),
            ai_analysis=ai_result,
        )

        create_notification(
            request.user,
            f"Complaint {complaint.complaint_id} Submitted",
            (
                f"AI classified your complaint as '{chosen_category.name if chosen_category else pred_cat_name}' "
                f"({ai_priority} priority) and routed it to {department.name if department else 'Review Desk'}."
            ),
            complaint=complaint,
            ntype="COMPLAINT_CREATED",
        )
        if officer:
            create_notification(
                officer,
                f"New Assignment: {complaint.complaint_id}",
                f"AI routed '{complaint.title}' ({ai_priority} priority) to you for inspection.",
                complaint=complaint,
                ntype="ASSIGNMENT",
            )

        write_audit(
            request.user,
            "COMPLAINT_SUBMITTED",
            "Complaint",
            complaint.complaint_id,
            {
                "category": chosen_category.name if chosen_category else None,
                "ai_category": pred_cat_name,
                "ai_confidence": complaint.ai_confidence,
                "priority": ai_priority,
                "department": department.name if department else None,
                "assigned_officer": officer.username if officer else None,
            },
        )

        detail = ComplaintDetailSerializer(complaint, context={"request": request}).data
        return Response(detail, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[IsOfficerOrAdmin])
    def officer_decision(self, request, pk=None):
        complaint = self.get_object()
        decision = (request.data.get("decision") or "").lower()
        reason = (request.data.get("reason") or "").strip()

        if decision not in ("accept", "reject"):
            return Response({"detail": "Decision must be 'accept' or 'reject'."}, status=status.HTTP_400_BAD_REQUEST)

        if decision == "reject":
            if not reason:
                return Response(
                    {"detail": "Please provide a reason for rejecting this assignment."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            prev_officer = complaint.assigned_officer
            complaint.assignment_accepted = False
            complaint.rejection_reason = reason
            complaint.assigned_officer = None
            complaint.status = Complaint.Status.UNDER_REVIEW
            complaint.save()

            InspectionUpdate.objects.create(
                complaint=complaint,
                officer=request.user,
                status_after=Complaint.Status.UNDER_REVIEW,
                remarks=f"Assignment rejected by officer: {reason}",
            )
            for admin_user in User.objects.filter(role="ADMIN", is_active=True):
                create_notification(
                    admin_user,
                    f"Assignment Rejected: {complaint.complaint_id}",
                    f"Officer {request.user.username} rejected {complaint.complaint_id}. Reason: {reason}",
                    complaint=complaint,
                    ntype="WARNING",
                )
            write_audit(
                request.user,
                "ASSIGNMENT_REJECTED",
                "Complaint",
                complaint.complaint_id,
                {"reason": reason, "previous_officer": prev_officer.username if prev_officer else None},
            )
        else:
            complaint.assignment_accepted = True
            complaint.rejection_reason = ""
            if complaint.status in (Complaint.Status.SUBMITTED, Complaint.Status.UNDER_REVIEW, Complaint.Status.ASSIGNED):
                complaint.status = Complaint.Status.IN_PROGRESS
            complaint.save()

            InspectionUpdate.objects.create(
                complaint=complaint,
                officer=request.user,
                status_after=complaint.status,
                remarks=reason or "Assignment accepted. Field inspection initiated.",
            )
            create_notification(
                complaint.citizen,
                f"Inspector Assigned: {complaint.complaint_id}",
                f"Officer {request.user.get_full_name() or request.user.username} accepted your complaint and started inspection.",
                complaint=complaint,
                ntype="STATUS_UPDATE",
            )
            write_audit(request.user, "ASSIGNMENT_ACCEPTED", "Complaint", complaint.complaint_id)

        return Response(ComplaintDetailSerializer(complaint, context={"request": request}).data)

    @action(detail=True, methods=["post"], permission_classes=[IsOfficerOrAdmin])
    def update_status(self, request, pk=None):
        complaint = self.get_object()
        new_status = request.data.get("status")
        remarks = (request.data.get("remarks") or "").strip()
        before_image = request.FILES.get("before_image") or (
            complaint.image.name if complaint.image else None
        )
        after_image = request.FILES.get("after_image")

        valid_statuses = {choice[0] for choice in Complaint.Status.choices}
        if new_status not in valid_statuses:
            return Response({"detail": "Invalid status value."}, status=status.HTTP_400_BAD_REQUEST)
        if not remarks:
            return Response({"detail": "Inspection remarks are required."}, status=status.HTTP_400_BAD_REQUEST)

        prev_status = complaint.status
        complaint.status = new_status
        if new_status == Complaint.Status.RESOLVED:
            complaint.resolved_at = timezone.now()
        complaint.save()

        InspectionUpdate.objects.create(
            complaint=complaint,
            officer=request.user,
            status_after=new_status,
            remarks=remarks,
            before_image=before_image,
            after_image=after_image,
        )

        create_notification(
            complaint.citizen,
            f"Status Update: {complaint.complaint_id}",
            f"Your complaint status changed from {prev_status.replace('_', ' ')} to {new_status.replace('_', ' ')}. Remarks: {remarks}",
            complaint=complaint,
            ntype="STATUS_UPDATE",
        )
        write_audit(
            request.user,
            "STATUS_UPDATED",
            "Complaint",
            complaint.complaint_id,
            {"from": prev_status, "to": new_status, "remarks": remarks},
        )
        return Response(ComplaintDetailSerializer(complaint, context={"request": request}).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAdminUserRole])
    def assign(self, request, pk=None):
        complaint = self.get_object()
        department_id = request.data.get("department")
        officer_id = request.data.get("assigned_officer")
        priority = request.data.get("priority")
        category_id = request.data.get("category")
        notes = (request.data.get("notes") or "").strip()

        if department_id:
            complaint.department = Department.objects.filter(id=department_id).first()
        if officer_id:
            officer = User.objects.filter(id=officer_id, role="OFFICER").first()
            complaint.assigned_officer = officer
            complaint.assignment_accepted = None
            if officer and not complaint.department:
                complaint.department = officer.department
        if priority in {c[0] for c in Complaint.Priority.choices}:
            complaint.priority = priority
        if category_id:
            complaint.category = ComplaintCategory.objects.filter(id=category_id).first()

        if complaint.assigned_officer:
            complaint.status = Complaint.Status.ASSIGNED
        elif complaint.department and complaint.status == Complaint.Status.SUBMITTED:
            complaint.status = Complaint.Status.UNDER_REVIEW
        complaint.save()

        if complaint.assigned_officer:
            create_notification(
                complaint.assigned_officer,
                f"Assigned Complaint: {complaint.complaint_id}",
                f"Administrator assigned '{complaint.title}' ({complaint.priority}) to you. {notes}".strip(),
                complaint=complaint,
                ntype="ASSIGNMENT",
            )
        create_notification(
            complaint.citizen,
            f"Department Update: {complaint.complaint_id}",
            f"Your complaint is now assigned to {complaint.department.name if complaint.department else 'review team'}.",
            complaint=complaint,
            ntype="STATUS_UPDATE",
        )
        write_audit(
            request.user,
            "ADMIN_ASSIGNED_COMPLAINT",
            "Complaint",
            complaint.complaint_id,
            {
                "department": complaint.department.name if complaint.department else None,
                "officer": complaint.assigned_officer.username if complaint.assigned_officer else None,
                "priority": complaint.priority,
            },
        )
        return Response(ComplaintDetailSerializer(complaint, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def feedback(self, request, pk=None):
        complaint = self.get_object()
        if complaint.citizen_id != request.user.id:
            return Response({"detail": "Only the submitting citizen can give feedback."}, status=status.HTTP_403_FORBIDDEN)
        if complaint.status != Complaint.Status.RESOLVED:
            return Response({"detail": "Feedback can only be submitted after resolution."}, status=status.HTTP_400_BAD_REQUEST)
        if hasattr(complaint, "feedback"):
            return Response({"detail": "Feedback already submitted for this complaint."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = FeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fb = Feedback.objects.create(
            complaint=complaint,
            citizen=request.user,
            rating=serializer.validated_data["rating"],
            comment=serializer.validated_data.get("comment", ""),
        )
        write_audit(
            request.user,
            "FEEDBACK_SUBMITTED",
            "Complaint",
            complaint.complaint_id,
            {"rating": fb.rating},
        )
        return Response(FeedbackSerializer(fb).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        complaint = self.get_object()
        if complaint.citizen_id != request.user.id and request.user.role != "ADMIN":
            return Response({"detail": "Not permitted."}, status=status.HTTP_403_FORBIDDEN)
        reason = (request.data.get("reason") or "").strip() or "Citizen requested reopening due to incomplete resolution."
        complaint.status = Complaint.Status.REOPENED
        complaint.resolved_at = None
        complaint.save()

        InspectionUpdate.objects.create(
            complaint=complaint,
            officer=request.user,
            status_after=Complaint.Status.REOPENED,
            remarks=f"Complaint reopened: {reason}",
        )
        if complaint.assigned_officer:
            create_notification(
                complaint.assigned_officer,
                f"Reopened: {complaint.complaint_id}",
                f"Complaint was reopened: {reason}",
                complaint=complaint,
                ntype="WARNING",
            )
        write_audit(request.user, "COMPLAINT_REOPENED", "Complaint", complaint.complaint_id, {"reason": reason})
        return Response(ComplaintDetailSerializer(complaint, context={"request": request}).data)

    @action(detail=False, methods=["get"])
    def map(self, request):
        qs = Complaint.objects.select_related("category", "department").all()
        category = request.query_params.get("category")
        priority = request.query_params.get("priority")
        status_param = request.query_params.get("status")

        if category:
            qs = qs.filter(category_id=category)
        if priority:
            qs = qs.filter(priority=priority)
        if status_param:
            qs = qs.filter(status=status_param)

        markers = [
            {
                "id": c.id,
                "complaint_id": c.complaint_id,
                "title": c.title,
                "category_name": c.category.name if c.category else "Uncategorized",
                "priority": c.priority,
                "status": c.status,
                "latitude": c.latitude,
                "longitude": c.longitude,
                "address": c.address,
                "department_name": c.department.name if c.department else None,
                "ai_confidence": c.ai_confidence,
                "created_at": c.created_at,
            }
            for c in qs[:300]
        ]
        return Response(markers)

    @action(detail=False, methods=["get"], permission_classes=[permissions.AllowAny])
    def public_summary(self, request):
        agg = Complaint.objects.aggregate(
            total=Count("id"),
            resolved=Count("id", filter=Q(status=Complaint.Status.RESOLVED)),
            in_progress=Count(
                "id",
                filter=Q(status__in=[Complaint.Status.ASSIGNED, Complaint.Status.IN_PROGRESS]),
            ),
        )
        total = agg["total"] or 0
        resolved = agg["resolved"] or 0
        in_progress = agg["in_progress"] or 0
        departments = Department.objects.filter(is_active=True).count()
        return Response(
            {
                "total_complaints": total,
                "resolved_complaints": resolved,
                "active_in_progress": in_progress,
                "departments_connected": departments,
                "resolution_rate": round((resolved / total) * 100, 1) if total else 0.0,
            }
        )

    @action(detail=False, methods=["get"])
    def analytics(self, request):
        user = request.user
        if user.role == "CITIZEN":
            base_qs = Complaint.objects.filter(citizen=user)
        elif user.role == "OFFICER":
            scope = request.query_params.get("scope")
            if scope == "department" and user.department_id:
                base_qs = Complaint.objects.filter(department_id=user.department_id)
            else:
                base_qs = Complaint.objects.filter(assigned_officer=user)
        else:
            base_qs = Complaint.objects.all()

        kpi_agg = base_qs.aggregate(
            total=Count("id"),
            resolved=Count("id", filter=Q(status=Complaint.Status.RESOLVED)),
            pending=Count(
                "id",
                filter=~Q(status__in=[Complaint.Status.RESOLVED, Complaint.Status.REJECTED]),
            ),
            critical=Count(
                "id",
                filter=Q(priority=Complaint.Priority.CRITICAL) & ~Q(status=Complaint.Status.RESOLVED),
            ),
        )
        total = kpi_agg["total"] or 0
        resolved = kpi_agg["resolved"] or 0
        pending = kpi_agg["pending"] or 0
        critical = kpi_agg["critical"] or 0

        by_status = list(base_qs.values("status").annotate(count=Count("id")).order_by("-count"))
        by_priority = list(base_qs.values("priority").annotate(count=Count("id")).order_by("-count"))
        by_category = list(
            base_qs.values("category__name")
            .annotate(count=Count("id"))
            .order_by("-count")
        )

        # Single annotated query for department performance
        dept_rows = (
            Department.objects.filter(is_active=True)
            .annotate(
                total=Count("complaints"),
                resolved=Count("complaints", filter=Q(complaints__status=Complaint.Status.RESOLVED)),
            )
            .order_by("name")
        )
        dept_perf = [
            {
                "id": d.id,
                "department": d.name,
                "code": d.code,
                "total": d.total,
                "resolved": d.resolved,
                "pending": d.total - d.resolved,
                "resolution_rate": round((d.resolved / d.total) * 100, 1) if d.total else 0.0,
            }
            for d in dept_rows
        ]

        # Last 7 days trend using 2 grouped TruncDate queries instead of 14
        today = timezone.now().date()
        start_day = today - timedelta(days=6)
        submitted_map = {
            row["day"]: row["c"]
            for row in base_qs.filter(created_at__date__gte=start_day)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(c=Count("id"))
        }
        resolved_map = {
            row["day"]: row["c"]
            for row in base_qs.filter(resolved_at__date__gte=start_day)
            .annotate(day=TruncDate("resolved_at"))
            .values("day")
            .annotate(c=Count("id"))
        }
        trend = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            trend.append(
                {
                    "date": day.strftime("%b %d"),
                    "submitted": submitted_map.get(day, 0),
                    "resolved": resolved_map.get(day, 0),
                }
            )

        avg_rating = Feedback.objects.filter(complaint__in=base_qs).aggregate(avg=Avg("rating"))["avg"]

        return Response(
            {
                "kpis": {
                    "total": total,
                    "resolved": resolved,
                    "pending": pending,
                    "critical_open": critical,
                    "resolution_rate": round((resolved / total) * 100, 1) if total else 0.0,
                    "avg_rating": round(float(avg_rating), 2) if avg_rating else None,
                },
                "by_status": by_status,
                "by_priority": by_priority,
                "by_category": [
                    {"category": item["category__name"] or "Uncategorized", "count": item["count"]}
                    for item in by_category
                ],
                "department_performance": dept_perf,
                "trend": trend,
            }
        )


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).select_related("complaint")

    @action(detail=True, methods=["post"])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save()
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=["post"])
    def mark_all_read(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "All notifications marked as read."})


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("actor").all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdminUserRole]

    def get_queryset(self):
        qs = super().get_queryset()
        action_filter = self.request.query_params.get("action")
        if action_filter:
            qs = qs.filter(action__icontains=action_filter)
        return qs
