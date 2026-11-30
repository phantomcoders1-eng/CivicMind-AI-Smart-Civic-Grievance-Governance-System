import numpy as np
from PIL import Image


class ImageAnalyzer:
    """
    Extracts visual telemetry and civic scene cues from uploaded complaint photographs.
    Uses Pillow + NumPy for fast, deterministic image inspection (with optional TF hook).
    """

    def analyze(self, image_file) -> dict:
        if not image_file:
            return {
                "has_image": False,
                "quality_status": "No image provided",
                "visual_tags": [],
            }

        pos = image_file.tell() if hasattr(image_file, "tell") else 0
        try:
            img = Image.open(image_file).convert("RGB")
            width, height = img.size

            resized = img.resize((128, 128))
            arr = np.asarray(resized, dtype=np.float32) / 255.0

            brightness = float(arr.mean())
            # Approximate edge/texture density via horizontal & vertical gradient magnitude
            gx = np.abs(arr[:, 1:, :] - arr[:, :-1, :]).mean()
            gy = np.abs(arr[1:, :, :] - arr[:-1, :, :]).mean()
            texture_score = float((gx + gy) / 2.0)

            r_mean, g_mean, b_mean = [float(arr[:, :, i].mean()) for i in range(3)]
            saturation = float(arr.max(axis=2).mean() - arr.min(axis=2).mean())

            tags = []
            if brightness < 0.25:
                tags.append("Low-light / Nighttime scene")
            elif brightness > 0.78:
                tags.append("High-exposure outdoor scene")
            else:
                tags.append("Clear daylight exposure")

            if texture_score > 0.085:
                tags.append("High surface clutter / structural irregularity")
            elif texture_score < 0.025:
                tags.append("Low-detail / blurry capture")

            if b_mean > r_mean * 1.12 and b_mean > g_mean * 1.05:
                tags.append("Water / wet reflection cue")
            if saturation < 0.14 and 0.22 <= brightness <= 0.55:
                tags.append("Asphalt / concrete road surface cue")

            quality_status = "Clear & Verifiable" if texture_score >= 0.03 else "Low Clarity"

            return {
                "has_image": True,
                "resolution": f"{width}x{height}",
                "brightness": round(brightness, 3),
                "texture_complexity": round(texture_score, 4),
                "quality_status": quality_status,
                "visual_tags": tags,
                "cv_engine": "Pillow + NumPy Visual Telemetry",
            }
        except Exception as exc:
            return {
                "has_image": True,
                "quality_status": "Unable to decode image",
                "visual_tags": [],
                "error": str(exc),
            }
        finally:
            if hasattr(image_file, "seek"):
                try:
                    image_file.seek(pos)
                except Exception:
                    pass


image_analyzer = ImageAnalyzer()
