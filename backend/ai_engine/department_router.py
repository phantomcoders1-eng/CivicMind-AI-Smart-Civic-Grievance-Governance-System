from django.db.models import Count, Q

from accounts.models import Department, User
from complaints.models import ComplaintCategory


class DepartmentRouter:
    """Recommends the best government department and least-loaded active officer."""

    def recommend(self, predicted_category_name: str):
        category = ComplaintCategory.objects.filter(name__iexact=predicted_category_name).select_related(
            "default_department"
        ).first()

        department = category.default_department if category else None
        if department is None:
            department = Department.objects.filter(is_active=True).first()

        recommended_officer = None
        officer_workload = 0

        if department is not None:
            officers = (
                User.objects.filter(role=User.Role.OFFICER, department=department, is_active=True)
                .annotate(
                    active_load=Count(
                        "assigned_complaints",
                        filter=~Q(assigned_complaints__status__in=["RESOLVED", "REJECTED"]),
                    )
                )
                .order_by("active_load", "id")
            )
            if officers.exists():
                recommended_officer = officers.first()
                officer_workload = recommended_officer.active_load

        return {
            "category_id": category.id if category else None,
            "department_id": department.id if department else None,
            "department_name": department.name if department else "General Civic Desk",
            "department_code": department.code if department else "GEN",
            "recommended_officer_id": recommended_officer.id if recommended_officer else None,
            "recommended_officer_name": (
                f"{recommended_officer.first_name} {recommended_officer.last_name}".strip()
                or recommended_officer.username
                if recommended_officer
                else None
            ),
            "officer_active_workload": officer_workload,
        }


department_router = DepartmentRouter()
