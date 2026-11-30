from django.db import models


class AIModelMetric(models.Model):
    model_name = models.CharField(max_length=80, default="TFIDF_LogReg_Classifier")
    version = models.CharField(max_length=32, default="1.0.0")
    accuracy = models.FloatField(default=0.0)
    sample_count = models.PositiveIntegerField(default=0)
    categories_count = models.PositiveIntegerField(default=8)
    notes = models.TextField(blank=True)
    trained_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-trained_at"]

    def __str__(self):
        return f"{self.model_name} v{self.version} ({self.accuracy:.2%})"
