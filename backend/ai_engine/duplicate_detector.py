import math
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two GPS coordinates."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class DuplicateDetector:
    """
    Detects duplicate or closely clustered civic complaints using geospatial proximity
    (Haversine distance <= radius_km) combined with NLP cosine similarity.
    """

    def __init__(self, radius_km: float = 0.6, similarity_threshold: float = 0.35):
        self.radius_km = radius_km
        self.similarity_threshold = similarity_threshold
        self._st_model = None
        self._st_checked = False

    def _get_sentence_transformer(self):
        if not self._st_checked:
            self._st_checked = True
            try:
                from sentence_transformers import SentenceTransformer

                self._st_model = SentenceTransformer("all-MiniLM-L6-v2")
            except Exception:
                self._st_model = None
        return self._st_model

    def _compute_text_similarities(self, query_text: str, candidate_texts: list[str]) -> list[float]:
        if not candidate_texts:
            return []

        st_model = self._get_sentence_transformer()
        if st_model is not None:
            embeddings = st_model.encode([query_text] + candidate_texts)
            sims = cosine_similarity([embeddings[0]], embeddings[1:])[0]
            return [float(s) for s in sims]

        vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        matrix = vectorizer.fit_transform([query_text] + candidate_texts)
        sims = cosine_similarity(matrix[0:1], matrix[1:])[0]
        return [float(s) for s in sims]

    def find_duplicates(
        self,
        title: str,
        description: str,
        latitude: float,
        longitude: float,
        existing_complaints,
    ):
        query_text = f"{title or ''} {description or ''}".strip()
        if not query_text or latitude is None or longitude is None:
            return {
                "is_potential_duplicate": False,
                "best_match_id": None,
                "best_match_complaint_id": None,
                "best_score": 0.0,
                "candidates": [],
                "method": "TF-IDF Cosine + Haversine",
            }

        nearby = []
        for c in existing_complaints:
            if c.latitude is None or c.longitude is None:
                continue
            dist_km = haversine_km(float(latitude), float(longitude), float(c.latitude), float(c.longitude))
            if dist_km <= self.radius_km:
                nearby.append((c, dist_km))

        if not nearby:
            return {
                "is_potential_duplicate": False,
                "best_match_id": None,
                "best_match_complaint_id": None,
                "best_score": 0.0,
                "candidates": [],
                "method": "SentenceTransformer + Haversine" if self._st_model else "TF-IDF Cosine + Haversine",
            }

        candidate_texts = [f"{c.title} {c.description}" for c, _ in nearby]
        text_sims = self._compute_text_similarities(query_text, candidate_texts)

        candidates = []
        for (c, dist_km), text_sim in zip(nearby, text_sims):
            geo_score = max(0.0, 1.0 - (dist_km / max(self.radius_km, 0.01)))
            combined = round(0.72 * text_sim + 0.28 * geo_score, 4)
            if text_sim >= 0.20 or combined >= self.similarity_threshold:
                candidates.append(
                    {
                        "id": c.id,
                        "complaint_id": c.complaint_id,
                        "title": c.title,
                        "status": c.status,
                        "distance_meters": int(round(dist_km * 1000)),
                        "text_similarity": round(text_sim, 4),
                        "combined_score": combined,
                    }
                )

        candidates.sort(key=lambda item: item["combined_score"], reverse=True)
        best = candidates[0] if candidates else None
        is_dup = bool(best and best["combined_score"] >= self.similarity_threshold and best["text_similarity"] >= 0.25)

        return {
            "is_potential_duplicate": is_dup,
            "best_match_id": best["id"] if best else None,
            "best_match_complaint_id": best["complaint_id"] if best else None,
            "best_score": best["combined_score"] if best else 0.0,
            "candidates": candidates[:5],
            "method": "SentenceTransformer + Haversine" if self._st_model else "TF-IDF Cosine + Haversine",
        }


duplicate_detector = DuplicateDetector()
