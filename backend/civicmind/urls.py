from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import HttpResponse, JsonResponse
from django.urls import include, path


def health_check(request):
    accept = request.headers.get("Accept", "")
    if "text/html" in accept and "application/json" not in accept:
        html = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CivicMind AI Backend Status</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .card { max-width: 560px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 28px; box-shadow: 0 20px 40px rgba(0,0,0,.35); }
    .badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(16,185,129,.15); color: #34d399; border: 1px solid rgba(16,185,129,.35); padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; }
    h1 { margin: 14px 0 6px; font-size: 22px; }
    p { color: #cbd5e1; font-size: 14px; line-height: 1.5; margin: 0 0 18px; }
    .links { display: grid; gap: 10px; }
    a { display: flex; justify-content: space-between; background: #0f172a; border: 1px solid #334155; color: #e2e8f0; text-decoration: none; padding: 10px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; }
    a:hover { border-color: #6366f1; color: #fff; }
    code { color: #a5b4fc; font-weight: 500; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge"><span class="dot"></span> API Server Online</span>
    <h1>CivicMind AI Backend</h1>
    <p>From Citizen Complaints to Intelligent Governance. The Django REST &amp; AI Intelligence Engine is active and ready for requests.</p>
    <div class="links">
      <a href="/api/complaints/public_summary/"><span>Public Governance Summary</span><code>/api/complaints/public_summary/</code></a>
      <a href="/api/categories/"><span>Complaint Categories</span><code>/api/categories/</code></a>
      <a href="/api/complaints/map/"><span>Geospatial Markers</span><code>/api/complaints/map/</code></a>
      <a href="/admin/"><span>Django Admin</span><code>/admin/</code></a>
    </div>
  </div>
</body>
</html>"""
        return HttpResponse(html)

    return JsonResponse(
        {
            "service": "CivicMind AI – Smart Civic Grievance & Governance Backend",
            "status": "online",
            "api_base": "/api/",
            "endpoints": {
                "public_summary": "/api/complaints/public_summary/",
                "categories": "/api/categories/",
                "auth_login": "/api/auth/login/",
                "auth_register": "/api/auth/register/",
            },
        }
    )


urlpatterns = [
    path("", health_check, name="health-check"),
    path("admin/", admin.site.urls),
    path("api/", include("accounts.urls")),
    path("api/", include("complaints.urls")),
    path("api/", include("ai_engine.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
