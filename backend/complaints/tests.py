from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Department, User
from ai_engine.classifier import classifier_instance
from ai_engine.priority_predictor import priority_predictor
from complaints.models import Complaint, ComplaintCategory


class CivicMindAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_civicmind")

    def _auth_token(self, identifier, password):
        resp = self.client.post(
            "/api/auth/login/",
            {"identifier": identifier, "password": password},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        return resp.data["access"], resp.data["refresh"]

    def test_classifier_and_priority_predictor(self):
        pred = classifier_instance.predict(
            "Huge pothole on main road",
            "Deep road crater damaging cars and motorbikes",
        )
        self.assertEqual(pred["predicted_category"], "Road and potholes")
        self.assertGreater(pred["confidence"], 0.25)

        prio = priority_predictor.predict(
            "Live electric wire sparking near school",
            "Emergency electrocution hazard",
            "Electricity and streetlights",
            nearby_duplicate_count=2,
        )
        self.assertEqual(prio["predicted_priority"], "CRITICAL")

    def test_citizen_registration_and_complaint_lifecycle(self):
        reg_resp = self.client.post(
            "/api/auth/register/",
            {
                "username": "newcitizen",
                "email": "newcitizen@example.com",
                "password": "Password@123",
                "confirm_password": "Password@123",
                "first_name": "Neha",
                "last_name": "Patel",
            },
            format="json",
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        citizen_token = reg_resp.data["access"]

        # Citizen cannot access admin audit logs
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {citizen_token}")
        audit_resp = self.client.get("/api/audit-logs/")
        self.assertEqual(audit_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Submit complaint with auto AI classification
        create_resp = self.client.post(
            "/api/complaints/",
            {
                "title": "Burst water pipe flooding residential street",
                "description": "Clean water leaking continuously from main supply valve near park",
                "latitude": 12.9710,
                "longitude": 77.5950,
                "address": "Park View Lane",
                "landmark": "Opposite Water Tank",
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        complaint_pk = create_resp.data["id"]
        self.assertTrue(create_resp.data["complaint_id"].startswith("CM-"))
        self.assertEqual(create_resp.data["ai_predicted_category_name"], "Water supply and leakage")

        # Officer logs in, accepts/updates to resolved
        officer_token, _ = self._auth_token("officer.water", "Officer@123")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {officer_token}")

        accept_resp = self.client.post(
            f"/api/complaints/{complaint_pk}/officer_decision/",
            {"decision": "accept", "reason": "Inspecting pipeline valve."},
            format="json",
        )
        self.assertEqual(accept_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(accept_resp.data["status"], "IN_PROGRESS")

        resolve_resp = self.client.post(
            f"/api/complaints/{complaint_pk}/update_status/",
            {"status": "RESOLVED", "remarks": "Replaced damaged joint and restored supply."},
            format="json",
        )
        self.assertEqual(resolve_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resolve_resp.data["status"], "RESOLVED")

        # Citizen submits feedback after resolution
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {citizen_token}")
        fb_resp = self.client.post(
            f"/api/complaints/{complaint_pk}/feedback/",
            {"rating": 5, "comment": "Very quick response!"},
            format="json",
        )
        self.assertEqual(fb_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(fb_resp.data["rating"], 5)

    def test_admin_analytics_and_ai_retrain(self):
        admin_token, _ = self._auth_token("admin", "Admin@123")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")

        analytics_resp = self.client.get("/api/complaints/analytics/")
        self.assertEqual(analytics_resp.status_code, status.HTTP_200_OK)
        self.assertIn("kpis", analytics_resp.data)
        self.assertGreaterEqual(analytics_resp.data["kpis"]["total"], 8)

        retrain_resp = self.client.post("/api/ai/retrain/", {}, format="json")
        self.assertEqual(retrain_resp.status_code, status.HTTP_200_OK)
        self.assertIn("accuracy", retrain_resp.data)

    def test_ai_preview_and_multipart_upload(self):
        import io
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile

        buf = io.BytesIO()
        Image.new("RGB", (64, 64), color=(120, 120, 130)).save(buf, format="PNG")
        img_file = SimpleUploadedFile("pothole.png", buf.getvalue(), content_type="image/png")

        # AI preview works even without auth header
        self.client.credentials()
        ai_resp = self.client.post(
            "/api/ai/analyze/",
            {
                "title": "Deep pothole near bus stop",
                "description": "Large crater on asphalt road damaging cars",
                "latitude": 12.9716,
                "longitude": 77.5946,
                "image": img_file,
            },
            format="multipart",
        )
        self.assertEqual(ai_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(ai_resp.data["classification"]["predicted_category"], "Road and potholes")
        self.assertTrue(ai_resp.data["image_analysis"]["has_image"])

        # Authenticated multipart complaint submission with image preserves stream
        citizen_token, _ = self._auth_token("citizen1", "Citizen@123")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {citizen_token}")
        img_file2 = SimpleUploadedFile("pothole2.png", buf.getvalue(), content_type="image/png")
        submit_resp = self.client.post(
            "/api/complaints/",
            {
                "title": "Crater pothole outside school",
                "description": "Waterlogged pothole on avenue",
                "latitude": 12.9716,
                "longitude": 77.5946,
                "address": "School Road",
                "image": img_file2,
            },
            format="multipart",
        )
        self.assertEqual(submit_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(submit_resp.data["ai_analysis"]["image_analysis"]["has_image"])
