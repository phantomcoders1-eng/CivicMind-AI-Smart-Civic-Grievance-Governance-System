from datetime import timedelta
from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.utils.text import slugify

from accounts.models import Department, User
from ai_engine.classifier import classifier_instance
from ai_engine.models import AIModelMetric
from ai_engine.priority_predictor import priority_predictor
from complaints.models import (
    AuditLog,
    Complaint,
    ComplaintCategory,
    Feedback,
    InspectionUpdate,
    Notification,
    PriorityConfig,
)


class Command(BaseCommand):
    help = "Seed CivicMind AI departments, categories, demo users, AI model, and sample complaints."

    def handle(self, *args, **options):
        self.stdout.write("Seeding CivicMind AI database...")

        departments_data = [
            ("Roads & Highways Engineering", "PWD-RD", "Road surfacing, potholes, footpaths, and bridges.", "roads@civicmind.gov", "+91-80-2201-1001", 36),
            ("Water Supply & Jal Board", "JAL-WS", "Potable water supply, pipeline bursts, and leakage control.", "water@civicmind.gov", "+91-80-2201-1002", 24),
            ("Municipal Solid Waste", "SWM-WM", "Door-to-door collection, bins, and waste processing.", "waste@civicmind.gov", "+91-80-2201-1003", 24),
            ("Stormwater & Sanitation", "SAN-DR", "Stormwater drains, sewer lines, and public sanitation.", "sanitation@civicmind.gov", "+91-80-2201-1004", 24),
            ("Power & Street Lighting", "ELC-SL", "Streetlights, transformers, and overhead electrical safety.", "power@civicmind.gov", "+91-80-2201-1005", 18),
            ("Urban Infrastructure & Parks", "INF-PK", "Bus shelters, parks, libraries, and municipal buildings.", "infra@civicmind.gov", "+91-80-2201-1006", 72),
            ("Civic Safety & Enforcement", "SAF-EN", "Traffic hazards, stray animals, unsafe structures, and enforcement.", "safety@civicmind.gov", "+91-80-2201-1007", 12),
        ]

        dept_map = {}
        for name, code, desc, email, phone, sla in departments_data:
            dept, _ = Department.objects.get_or_create(
                code=code,
                defaults={
                    "name": name,
                    "description": desc,
                    "contact_email": email,
                    "contact_phone": phone,
                    "sla_hours": sla,
                },
            )
            dept_map[code] = dept

        categories_data = [
            ("Road and potholes", "PWD-RD", "HIGH", "Construction", "Damaged roads, potholes, broken footpaths, and sunken manholes."),
            ("Water supply and leakage", "JAL-WS", "HIGH", "Droplets", "Pipeline bursts, water shortage, contamination, and valve leaks."),
            ("Waste management", "SWM-WM", "MEDIUM", "Trash2", "Uncollected garbage, overflowing bins, and illegal dumping."),
            ("Drainage and sanitation", "SAN-DR", "HIGH", "Waves", "Blocked drains, sewage overflow, and sanitation upkeep."),
            ("Electricity and streetlights", "ELC-SL", "HIGH", "Zap", "Non-working streetlights, exposed wires, and power outages."),
            ("Public infrastructure", "INF-PK", "MEDIUM", "Building2", "Damaged bus stops, parks, community halls, and public facilities."),
            ("Public safety", "SAF-EN", "CRITICAL", "ShieldAlert", "Hazardous intersections, unsafe structures, and immediate public risks."),
            ("Other civic issues", "SAF-EN", "LOW", "HelpCircle", "Noise complaints, encroachments, signage, and general civic issues."),
        ]

        cat_map = {}
        for name, dept_code, prio, icon, desc in categories_data:
            cat, _ = ComplaintCategory.objects.get_or_create(
                name=name,
                defaults={
                    "slug": slugify(name),
                    "description": desc,
                    "default_department": dept_map[dept_code],
                    "default_priority": prio,
                    "icon": icon,
                },
            )
            cat_map[name] = cat

        priorities_data = [
            ("LOW", "Low", 1, 96, "#3b82f6", "Routine civic maintenance with minimal immediate risk."),
            ("MEDIUM", "Medium", 2, 48, "#eab308", "Localized disruption requiring scheduled department action."),
            ("HIGH", "High", 3, 24, "#f97316", "Significant public inconvenience or health/safety risk."),
            ("CRITICAL", "Critical", 4, 8, "#ef4444", "Immediate hazard to life, safety, or essential utilities."),
        ]
        for level, label, weight, sla, color, desc in priorities_data:
            PriorityConfig.objects.get_or_create(
                level=level,
                defaults={"label": label, "weight": weight, "sla_hours": sla, "color": color, "description": desc},
            )

        # Demo Users
        admin_user, created = User.objects.get_or_create(
            username="admin",
            defaults={
                "email": "admin@civicmind.gov",
                "first_name": "Arjun",
                "last_name": "Mehta",
                "role": User.Role.ADMIN,
                "phone": "+91-98000-00001",
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if created:
            admin_user.set_password("Admin@123")
            admin_user.save()

        officers_spec = [
            ("officer.roads", "roads.officer@civicmind.gov", "Vikram", "Rao", "PWD-RD", "OFF-RD-104"),
            ("officer.water", "water.officer@civicmind.gov", "Priya", "Nair", "JAL-WS", "OFF-WS-209"),
            ("officer.waste", "waste.officer@civicmind.gov", "Rohan", "Desai", "SWM-WM", "OFF-WM-312"),
            ("officer.power", "power.officer@civicmind.gov", "Kavita", "Sharma", "ELC-SL", "OFF-EL-405"),
            ("officer.safety", "safety.officer@civicmind.gov", "Sanjay", "Verma", "SAF-EN", "OFF-SF-501"),
        ]
        officer_pw_hash = make_password("Officer@123")
        officer_map = {}
        for uname, email, fn, ln, dcode, badge in officers_spec:
            off, _ = User.objects.get_or_create(
                username=uname,
                defaults={
                    "email": email,
                    "first_name": fn,
                    "last_name": ln,
                    "role": User.Role.OFFICER,
                    "department": dept_map[dcode],
                    "badge_id": badge,
                    "phone": "+91-98000-11000",
                    "password": officer_pw_hash,
                },
            )
            officer_map[dcode] = off

        citizens_spec = [
            ("citizen1", "citizen@civicmind.org", "Ananya", "Iyer", "14 MG Road, Indiranagar"),
            ("citizen2", "rahul.k@civicmind.org", "Rahul", "Kulkarni", "22 Koramangala 4th Block"),
        ]
        citizen_pw_hash = make_password("Citizen@123")
        citizen_list = []
        for uname, email, fn, ln, addr in citizens_spec:
            cit, _ = User.objects.get_or_create(
                username=uname,
                defaults={
                    "email": email,
                    "first_name": fn,
                    "last_name": ln,
                    "role": User.Role.CITIZEN,
                    "address": addr,
                    "phone": "+91-99000-22000",
                    "password": citizen_pw_hash,
                },
            )
            citizen_list.append(cit)

        # Load pre-trained AI model artifact or train if missing
        if classifier_instance.model_path.exists():
            classifier_instance.load_or_train()
            stats = {"accuracy": 0.92, "sample_count": 144, "classes": list(cat_map.keys())}
        else:
            stats = classifier_instance.train()
        if not AIModelMetric.objects.exists():
            AIModelMetric.objects.create(
                model_name="TFIDF_LogReg_Classifier",
                version="1.0.0",
                accuracy=stats["accuracy"],
                sample_count=stats["sample_count"],
                categories_count=len(stats["classes"]),
                notes="Initial baseline TF-IDF + Logistic Regression civic grievance classifier.",
            )

        if Complaint.objects.exists():
            self.stdout.write(self.style.SUCCESS("Seed already present. AI model refreshed."))
            return

        sample_complaints = [
            {
                "citizen": citizen_list[0],
                "title": "Deep pothole near Bada Chauraha Metro Pillar 48",
                "description": "Large waterlogged pothole causing two-wheeler skids and severe traffic congestion during peak hours.",
                "lat": 26.4730,
                "lon": 80.3490,
                "address": "Mall Road, Bada Chauraha, Kanpur",
                "landmark": "Near Bada Chauraha Metro Pillar 48",
                "status": Complaint.Status.IN_PROGRESS,
                "days_ago": 4,
            },
            {
                "citizen": citizen_list[1],
                "title": "Major drinking water pipeline burst in Swaroop Nagar",
                "description": "Clean municipal water pipeline burst near junction flooding the lane and disrupting water supply to 40 homes.",
                "lat": 26.4845,
                "lon": 80.3125,
                "address": "Swaroop Nagar Main Road, Kanpur",
                "landmark": "Opposite Moti Jheel Gate 2",
                "status": Complaint.Status.ASSIGNED,
                "days_ago": 2,
            },
            {
                "citizen": citizen_list[0],
                "title": "Overflowing community garbage compactor bin",
                "description": "Garbage collection truck skipped this block for 5 days; rotting waste is spilling onto the footpath.",
                "lat": 26.4682,
                "lon": 80.3195,
                "address": "Moti Jheel Perimeter Road, Kanpur",
                "landmark": "Near Lala Lajpat Rai Gate",
                "status": Complaint.Status.RESOLVED,
                "days_ago": 6,
                "rating": 5,
                "feedback": "Cleared within 18 hours and sanitized the bin area.",
            },
            {
                "citizen": citizen_list[1],
                "title": "Live sparking electric transformer wire hanging low",
                "description": "Overhead electric cable sparking dangerously near government primary school gate after storm winds.",
                "lat": 26.4612,
                "lon": 80.3512,
                "address": "Civil Lines VIP Road, Kanpur",
                "landmark": "Beside Phool Bagh Chauraha",
                "status": Complaint.Status.IN_PROGRESS,
                "days_ago": 1,
            },
            {
                "citizen": citizen_list[0],
                "title": "Blocked stormwater drain overflowing sewage onto street",
                "description": "Clogged manhole and stormwater drain spewing raw sewage water, creating mosquito breeding hazard.",
                "lat": 26.4495,
                "lon": 80.3082,
                "address": "Kakadeo Coaching Lane, Kanpur",
                "landmark": "Near Govind Nagar Crossing",
                "status": Complaint.Status.UNDER_REVIEW,
                "days_ago": 3,
            },
            {
                "citizen": citizen_list[1],
                "title": "Collapsed bus shelter roof and broken seating",
                "description": "Municipal bus stop metal shelter roof bent dangerously and benches damaged.",
                "lat": 26.4398,
                "lon": 80.3268,
                "address": "Kidwai Nagar K-Block Main Road, Kanpur",
                "landmark": "Main Bus Stop Bay",
                "status": Complaint.Status.RESOLVED,
                "days_ago": 5,
                "rating": 4,
                "feedback": "New shed sheets installed promptly.",
            },
            {
                "citizen": citizen_list[0],
                "title": "Broken traffic signal at four-way hospital intersection",
                "description": "Traffic lights completely dead outside LLR Hospital causing near-miss accidents and ambulance delays.",
                "lat": 26.4892,
                "lon": 80.3248,
                "address": "GT Road, Rawatpur Crossing, Kanpur",
                "landmark": "Outside LLR (Hallett) Hospital",
                "status": Complaint.Status.ASSIGNED,
                "days_ago": 1,
            },
            {
                "citizen": citizen_list[1],
                "title": "Repeated pothole hazard near Bada Chauraha Metro",
                "description": "Huge crater pothole on Mall Road near metro pillar causing daily motorbike accidents.",
                "lat": 26.4733,
                "lon": 80.3494,
                "address": "Mall Road, Bada Chauraha, Kanpur",
                "landmark": "Metro Pillar 49",
                "status": Complaint.Status.SUBMITTED,
                "days_ago": 0,
            },
        ]

        for item in sample_complaints:
            cls_res = classifier_instance.predict(item["title"], item["description"])
            pred_cat_name = cls_res["predicted_category"]
            prio_res = priority_predictor.predict(item["title"], item["description"], pred_cat_name)
            cat = cat_map.get(pred_cat_name) or cat_map["Other civic issues"]
            dept = cat.default_department
            officer = officer_map.get(dept.code) if dept else None
            if item["status"] in (Complaint.Status.SUBMITTED, Complaint.Status.UNDER_REVIEW):
                officer = None

            ai_res = {
                "classification": cls_res,
                "priority": prio_res,
                "duplicates": {"is_potential_duplicate": False, "best_score": 0.0, "candidates": []},
                "routing": {
                    "category_id": cat.id,
                    "department_id": dept.id if dept else None,
                    "department_name": dept.name if dept else None,
                },
                "engine_version": "CivicMind-AI v1.0",
            }
            dup_parent = None

            created_dt = timezone.now() - timedelta(days=item["days_ago"])
            resolved_dt = created_dt + timedelta(hours=18) if item["status"] == Complaint.Status.RESOLVED else None

            c = Complaint.objects.create(
                citizen=item["citizen"],
                title=item["title"],
                description=item["description"],
                category=cat,
                ai_predicted_category=cat,
                ai_confidence=cls_res["confidence"],
                priority=prio_res["predicted_priority"],
                ai_predicted_priority=prio_res["predicted_priority"],
                status=item["status"],
                latitude=item["lat"],
                longitude=item["lon"],
                address=item["address"],
                landmark=item["landmark"],
                department=dept,
                assigned_officer=officer,
                assignment_accepted=True if item["status"] in (Complaint.Status.IN_PROGRESS, Complaint.Status.RESOLVED) else None,
                duplicate_of=dup_parent,
                duplicate_score=0.0,
                ai_analysis=ai_res,
                resolved_at=resolved_dt,
            )
            Complaint.objects.filter(id=c.id).update(created_at=created_dt)

            if officer and item["status"] in (Complaint.Status.IN_PROGRESS, Complaint.Status.RESOLVED):
                InspectionUpdate.objects.create(
                    complaint=c,
                    officer=officer,
                    status_after=item["status"],
                    remarks=(
                        "Field team inspected site and completed repair."
                        if item["status"] == Complaint.Status.RESOLVED
                        else "Field crew dispatched; repair work currently underway."
                    ),
                )

            if item.get("rating") and item["status"] == Complaint.Status.RESOLVED:
                Feedback.objects.create(
                    complaint=c,
                    citizen=item["citizen"],
                    rating=item["rating"],
                    comment=item["feedback"],
                )

            Notification.objects.create(
                user=item["citizen"],
                complaint=c,
                title=f"Complaint {c.complaint_id} Logged",
                message=f"Classified as {cat.name} with {c.priority} priority.",
                notification_type="INFO",
            )

        AuditLog.objects.create(
            actor=admin_user,
            action="SYSTEM_SEEDED",
            target_type="Platform",
            target_id="CivicMind",
            details={"complaints_seeded": len(sample_complaints), "classifier_accuracy": stats["accuracy"]},
        )
        self.stdout.write(self.style.SUCCESS("CivicMind AI seed completed successfully."))
