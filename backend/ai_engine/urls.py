from django.urls import path

from .views import AIMetricsView, AnalyzeComplaintView, RetrainClassifierView

urlpatterns = [
    path("ai/analyze/", AnalyzeComplaintView.as_view(), name="ai-analyze"),
    path("ai/metrics/", AIMetricsView.as_view(), name="ai-metrics"),
    path("ai/retrain/", RetrainClassifierView.as_view(), name="ai-retrain"),
]
