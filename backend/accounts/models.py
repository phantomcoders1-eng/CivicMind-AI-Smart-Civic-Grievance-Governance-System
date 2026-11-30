from django.contrib.auth.models import AbstractUser
from django.db import models


class Department(models.Model):
    """Government department responsible for resolving civic grievances."""

    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=24, unique=True)
    description = models.TextField(blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=32, blank=True)
    sla_hours = models.PositiveIntegerField(default=48)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class User(AbstractUser):
    """Custom user supporting Citizen, Government Officer, and Administrator roles."""

    class Role(models.TextChoices):
        CITIZEN = "CITIZEN", "Citizen"
        OFFICER = "OFFICER", "Government Officer"
        ADMIN = "ADMIN", "Administrator"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CITIZEN)
    phone = models.CharField(max_length=24, blank=True)
    address = models.TextField(blank=True)
    badge_id = models.CharField(max_length=40, blank=True)
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="officers",
    )
    is_verified = models.BooleanField(default=True)

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self):
        return f"{self.username} [{self.role}]"
