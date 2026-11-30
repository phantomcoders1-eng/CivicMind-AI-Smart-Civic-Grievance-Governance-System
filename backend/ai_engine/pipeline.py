import time

from complaints.models import Complaint

from .classifier import classifier_instance
from .department_router import department_router
from .duplicate_detector import duplicate_detector
from .image_analyzer import image_analyzer
from .priority_predictor import priority_predictor


def analyze_complaint(
    title: str,
    description: str,
    latitude: float = None,
    longitude: float = None,
    image_file=None,
    exclude_complaint_id: int = None,
) -> dict:
    """
    End-to-end AI Intelligence Engine pipeline:
    1. TF-IDF + Logistic Regression classification
    2. Geospatial + NLP duplicate detection
    3. Hybrid priority prediction
    4. Smart department & officer routing
    5. Image visual inspection
    """
    started = time.perf_counter()

    classification = classifier_instance.predict(title, description)
    predicted_category = classification["predicted_category"]

    existing_qs = Complaint.objects.exclude(status="REJECTED")
    if exclude_complaint_id:
        existing_qs = existing_qs.exclude(id=exclude_complaint_id)

    duplicates = duplicate_detector.find_duplicates(
        title=title,
        description=description,
        latitude=latitude,
        longitude=longitude,
        existing_complaints=existing_qs[:500],
    )

    priority = priority_predictor.predict(
        title=title,
        description=description,
        predicted_category=predicted_category,
        nearby_duplicate_count=len(duplicates["candidates"]),
    )

    routing = department_router.recommend(predicted_category)
    visual = image_analyzer.analyze(image_file)

    elapsed_ms = round((time.perf_counter() - started) * 1000, 2)

    return {
        "classification": classification,
        "priority": priority,
        "duplicates": duplicates,
        "routing": routing,
        "image_analysis": visual,
        "processing_time_ms": elapsed_ms,
        "engine_version": "CivicMind-AI v1.0",
    }
