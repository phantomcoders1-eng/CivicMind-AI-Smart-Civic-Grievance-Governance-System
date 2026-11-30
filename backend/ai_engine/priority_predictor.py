"""
Hybrid NLP + rule-based priority prediction engine for civic grievances.
"""

CRITICAL_KEYWORDS = {
    "live wire", "electrocution", "sparking", "short circuit", "collapsed", "collapse",
    "fire", "gas leak", "sinkhole", "accident", "injured", "hospital", "school",
    "ambulance", "emergency", "flooding", "raw sewage", "burst", "unconscious",
    "drowning", "exposed cable", "hanging wire",
}

HIGH_KEYWORDS = {
    "deep pothole", "overflowing", "blocked drain", "contaminated", "no water",
    "blackout", "pitch dark", "stray dogs", "manhole", "broken signal", "traffic jam",
    "dead animal", "dengue", "mosquito", "danger", "unsafe", "fallen tree",
    "broken railing", "severe", "urgent",
}

MEDIUM_KEYWORDS = {
    "leakage", "garbage", "streetlight", "flickering", "damaged", "cracked",
    "irregular", "slow", "broken", "pothole", "litter", "stagnant", "odor",
}

CATEGORY_BASE_SCORES = {
    "Public safety": 42,
    "Electricity and streetlights": 36,
    "Drainage and sanitation": 34,
    "Water supply and leakage": 32,
    "Road and potholes": 30,
    "Waste management": 24,
    "Public infrastructure": 24,
    "Other civic issues": 16,
}


class PriorityPredictor:
    """Predicts LOW / MEDIUM / HIGH / CRITICAL priority with explainable reasons."""

    def predict(
        self,
        title: str,
        description: str,
        predicted_category: str,
        nearby_duplicate_count: int = 0,
    ):
        text = f"{title or ''} {description or ''}".lower()
        score = CATEGORY_BASE_SCORES.get(predicted_category, 20)
        reasons = [f"Baseline category risk ({predicted_category}): +{score}"]

        crit_hits = [kw for kw in CRITICAL_KEYWORDS if kw in text]
        high_hits = [kw for kw in HIGH_KEYWORDS if kw in text]
        med_hits = [kw for kw in MEDIUM_KEYWORDS if kw in text]

        if crit_hits:
            boost = min(45, 25 + len(crit_hits) * 10)
            score += boost
            reasons.append(f"Critical hazard signals ({', '.join(crit_hits[:3])}): +{boost}")

        if high_hits:
            boost = min(28, 12 + len(high_hits) * 6)
            score += boost
            reasons.append(f"High-severity indicators ({', '.join(high_hits[:3])}): +{boost}")

        if med_hits and not crit_hits:
            boost = min(14, 6 + len(med_hits) * 3)
            score += boost
            reasons.append(f"Moderate operational keywords ({', '.join(med_hits[:3])}): +{boost}")

        if nearby_duplicate_count > 0:
            cluster_boost = min(20, nearby_duplicate_count * 7)
            score += cluster_boost
            reasons.append(
                f"Cluster density ({nearby_duplicate_count} nearby similar report(s)): +{cluster_boost}"
            )

        score = max(5, min(100, int(score)))

        if score >= 75:
            priority = "CRITICAL"
        elif score >= 52:
            priority = "HIGH"
        elif score >= 30:
            priority = "MEDIUM"
        else:
            priority = "LOW"

        return {
            "predicted_priority": priority,
            "priority_score": score,
            "reasons": reasons,
        }


priority_predictor = PriorityPredictor()
