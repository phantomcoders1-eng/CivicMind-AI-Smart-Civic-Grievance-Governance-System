import os
import sys
from pathlib import Path

# Add backend root to sys.path so Vercel's api/index.py resolves civicmind apps cleanly
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from civicmind.wsgi import application

# When running on Vercel without a remote MySQL DB configured, ensure ephemeral /tmp SQLite is migrated & seeded
if os.getenv("VERCEL") or os.getenv("VERCEL_ENV") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
    if os.getenv("DB_ENGINE", "sqlite").lower() != "mysql":
        from django.core.management import call_command

        try:
            from accounts.models import User
            from complaints.models import Complaint

            if not User.objects.filter(username="citizen1").exists() or not Complaint.objects.exists():
                call_command("seed_civicmind", verbosity=0)
        except Exception:
            call_command("migrate", interactive=False, verbosity=0)
            call_command("seed_civicmind", verbosity=0)

app = application
