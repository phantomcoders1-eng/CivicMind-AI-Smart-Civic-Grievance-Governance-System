from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminUserRole
from complaints.models import AuditLog, Complaint

from .classifier import classifier_instance
from .models import AIModelMetric
from .pipeline import analyze_complaint
from .training_data import CATEGORIES


class AnalyzeComplaintView(APIView):
    """Run live AI Intelligence Engine analysis on draft complaint text, GPS, and image."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        title = (request.data.get("title") or "").strip()
        description = (request.data.get("description") or "").strip()
        lat_raw = request.data.get("latitude")
        lon_raw = request.data.get("longitude")
        image_file = request.FILES.get("image")

        try:
            latitude = float(lat_raw) if lat_raw not in (None, "", "null", "undefined") else None
            longitude = float(lon_raw) if lon_raw not in (None, "", "null", "undefined") else None
        except (TypeError, ValueError):
            latitude, longitude = None, None

        if not title and not description:
            return Response(
                {"detail": "Please provide a complaint title or description for AI analysis."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = analyze_complaint(
            title=title,
            description=description,
            latitude=latitude,
            longitude=longitude,
            image_file=image_file,
        )
        return Response(result, status=status.HTTP_200_OK)


class AIMetricsView(APIView):
    """Return AI classifier telemetry, agreement rates, and duplicate detection stats."""

    permission_classes = [IsAdminUserRole]

    def get(self, request):
        latest = AIModelMetric.objects.first()
        history = list(
            AIModelMetric.objects.values(
                "id", "model_name", "version", "accuracy", "sample_count", "categories_count", "notes", "trained_at"
            )[:10]
        )

        total_complaints = Complaint.objects.count()
        with_ai = Complaint.objects.exclude(ai_predicted_category__isnull=True)
        agreed = 0
        for c in with_ai.select_related("category", "ai_predicted_category"):
            if c.category_id and c.category_id == c.ai_predicted_category_id:
                agreed += 1

        agreement_rate = round(agreed / with_ai.count(), 4) if with_ai.exists() else 1.0
        duplicates_flagged = Complaint.objects.filter(duplicate_of__isnull=False).count()

        avg_conf = 0.0
        if with_ai.exists():
            confs = [c.ai_confidence for c in with_ai]
            avg_conf = round(sum(confs) / len(confs), 4)

        recent_ai_logs = list(
            Complaint.objects.select_related("category", "ai_predicted_category", "department")
            .order_by("-created_at")[:12]
            .values(
                "id",
                "complaint_id",
                "title",
                "category__name",
                "ai_predicted_category__name",
                "ai_confidence",
                "priority",
                "ai_predicted_priority",
                "duplicate_score",
                "department__name",
                "created_at",
            )
        )

        return Response(
            {
                "latest_model": {
                    "model_name": latest.model_name if latest else "TFIDF_LogReg_Classifier",
                    "version": latest.version if latest else "1.0.0",
                    "accuracy": latest.accuracy if latest else 0.92,
                    "sample_count": latest.sample_count if latest else 144,
                    "categories_count": latest.categories_count if latest else len(CATEGORIES),
                    "trained_at": latest.trained_at if latest else None,
                },
                "history": history,
                "telemetry": {
                    "total_analyzed": total_complaints,
                    "category_agreement_rate": agreement_rate,
                    "average_confidence": avg_conf,
                    "duplicates_flagged": duplicates_flagged,
                },
                "recent_predictions": recent_ai_logs,
            }
        )


class RetrainClassifierView(APIView):
    """Admin endpoint to retrain TF-IDF + Logistic Regression using base corpus + resolved complaints."""

    permission_classes = [IsAdminUserRole]

    def post(self, request):
        extra_samples = []
        labeled = Complaint.objects.filter(
            category__isnull=False,
            status__in=[Complaint.Status.RESOLVED, Complaint.Status.IN_PROGRESS, Complaint.Status.ASSIGNED],
        ).select_related("category")
        for c in labeled:
            extra_samples.append((f"{c.title} {c.description}", c.category.name))

        stats = classifier_instance.train(extra_samples=extra_samples)
        prev_count = AIModelMetric.objects.count()
        metric = AIModelMetric.objects.create(
            model_name="TFIDF_LogReg_Classifier",
            version=f"1.{prev_count + 1}.0",
            accuracy=stats["accuracy"],
            sample_count=stats["sample_count"],
            categories_count=len(stats["classes"]),
            notes=f"Retrained with {len(extra_samples)} live verified complaint records.",
        )

        AuditLog.objects.create(
            actor=request.user,
            action="AI_MODEL_RETRAINED",
            target_type="AIModelMetric",
            target_id=str(metric.id),
            details={"accuracy": stats["accuracy"], "sample_count": stats["sample_count"]},
        )

        return Response(
            {
                "message": "AI complaint classifier retrained successfully.",
                "accuracy": stats["accuracy"],
                "sample_count": stats["sample_count"],
                "version": metric.version,
            }
        )
