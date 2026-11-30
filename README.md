# CivicMind AI – Smart Civic Grievance & Governance System

**Tagline:** *"From Citizen Complaints to Intelligent Governance."*

CivicMind AI is a full-stack smart civic grievance management and governance platform that connects **Citizens**, **Government Field Officers**, and **City Administrators** with an embedded **AI Intelligence Engine** for automated complaint classification, urgency scoring, duplicate clustering, visual evidence telemetry, and least-loaded officer routing.

---

## Key Features

### 1. Role-Based Portals
- **Citizen Portal (`/citizen/dashboard`, `/citizen/submit`)**
  - **Live Photo Capture**: Uses the device camera (`getUserMedia` + offscreen canvas) with front/rear camera switching (`environment` / `user`), live preview, retake, and remove controls—no static gallery uploads for grievance evidence.
  - **Automatic GPS Location Detection**: Prompts for browser geolocation immediately upon login/registration and pre-fills complaint coordinates with an interactive Leaflet map pin picker (Kanpur default fallback `26.4499, 80.3319`).
  - **Live AI Triage Preview**: Preview predicted category, confidence score, priority level, urgency reasons, nearby duplicate matches, department routing, and image telemetry before submitting.
  - **Feedback & Reopen Flow**: Citizens can rate resolved grievances (`1–5` stars) or reopen unresolved issues.

- **Government Officer Workspace (`/officer/dashboard`, `/complaints/:id`)**
  - **Auto-Detected Field Location & Proximity**: Automatically detects the officer's live GPS location on login/dashboard load and computes Haversine distance (`m` / `km`) to assigned complaints, plus **Sort by Nearest** in the complaints list.
  - **Officer Action Console**: Accept or reject assignments (with mandatory rejection reason), update resolution status (`IN_PROGRESS`, `RESOLVED`, `UNDER_REVIEW`, `REJECTED`), and log inspection remarks.
  - **Before & After Photo Workflow**: Automatically links the citizen's original complaint photograph as the **Before Photo** and captures the **After Photo** live via camera upon site resolution.

- **Administrator Governance Console (`/admin/dashboard`, `/admin/manage`, `/admin/ai-monitor`, `/admin/audit-logs`)**
  - **Auto-Detected Control Location & Citywide Analytics**: 7-day submission vs. resolution trends, category breakdowns, department SLA resolution rates, and citizen satisfaction ratings.
  - **Manual Routing & Overrides**: Reassign departments, officers, priority levels, and categories.
  - **AI Engine Monitor**: View model metrics and trigger live classifier retraining (`POST /api/ai/retrain/`).
  - **Audit Logs & User/Department Management**: Full traceability across status updates, assignments, logins, and platform rules.

- **Live Civic Hotspot Map (`/map`)**
  - Public and authenticated interactive OpenStreetMap/Leaflet map with priority-coded markers (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), category/priority/status filters, and auto-centering on detected user GPS.

---

## Architecture & Tech Stack

- **Frontend (`frontend/`)**:
  - React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM 7
  - Axios (JWT access/refresh interceptor + cold-start retry), Lucide React, Recharts, Leaflet & React Leaflet
- **Backend (`backend/`)**:
  - Python, Django 6, Django REST Framework, `djangorestframework-simplejwt` (access/refresh + token blacklist), `django-cors-headers`, WhiteNoise
  - SQLite (`db.sqlite3`) by default for local development, with MySQL 8.0 (`PyMySQL`) support via environment variables
- **AI Intelligence Engine (`backend/ai_engine/`)**:
  - `classifier.py`: TF-IDF (`ngram_range=(1, 2)`) + Logistic Regression classifier across 8 civic categories, persisted via `joblib`.
  - `priority_predictor.py`: Hybrid NLP hazard signal + category baseline + nearby duplicate cluster density scorer (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
  - `duplicate_detector.py`: Haversine geospatial proximity + TF-IDF cosine similarity.
  - `department_router.py`: Category-to-department mapping + least-loaded active officer assignment.
  - `image_analyzer.py`: Pillow + NumPy visual telemetry (resolution, exposure, texture complexity, scene cues).

---

## Project Structure

```text
CivicMind-AI-Smart-Civic-Grievance-Governance-System/
├── backend/
│   ├── accounts/          # Custom User model (CITIZEN, OFFICER, ADMIN), Departments, JWT Auth
│   ├── ai_engine/         # ML classifier, priority predictor, duplicate detector, image analyzer
│   ├── api/               # Vercel serverless entrypoint (index.py)
│   ├── civicmind/         # Django settings, root URLs, WSGI/ASGI
│   ├── complaints/        # Complaints, Categories, Priorities, Inspections, Feedback, AuditLog, seed_civicmind
│   ├── media/             # Uploaded/captured complaint & inspection images
│   ├── manage.py
│   ├── mysql_setup.sql    # MySQL 8.0 database setup script
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/           # Axios client with JWT refresh & cold-start handling
│   │   ├── components/    # CivicMap, Layout, LivePhotoCapture, LocationBanner, ProtectedRoute, StatusBadge
│   │   ├── context/       # AuthContext (JWT session + auto geolocation)
│   │   ├── pages/         # Landing, Auth, Citizen/Officer/Admin Dashboards, Submit, Map, Detail, Logs
│   │   └── utils/         # Haversine distance & formatting helpers (geo.js)
│   ├── package.json
│   └── vite.config.js     # Proxies /api and /media to http://127.0.0.1:8000
└── README.md
```

---

## Civic Categories & Department Routing

| Category | Default Department | Code | Default Priority | SLA |
| --- | --- | --- | --- | --- |
| Road and potholes | Roads & Highways Engineering | `PWD-RD` | `HIGH` | 36h |
| Water supply and leakage | Water Supply & Jal Board | `JAL-WS` | `HIGH` | 24h |
| Waste management | Municipal Solid Waste | `SWM-WM` | `MEDIUM` | 24h |
| Drainage and sanitation | Stormwater & Sanitation | `SAN-DR` | `HIGH` | 24h |
| Electricity and streetlights | Power & Street Lighting | `ELC-SL` | `HIGH` | 18h |
| Public infrastructure | Urban Infrastructure & Parks | `INF-PK` | `MEDIUM` | 72h |
| Public safety | Civic Safety & Enforcement | `SAF-EN` | `CRITICAL` | 12h |
| Other civic issues | Civic Safety & Enforcement | `SAF-EN` | `LOW` | 12h |

---

## Key API Endpoints

| Area | Endpoint | Purpose |
| --- | --- | --- |
| **Auth** | `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/refresh/`, `POST /api/auth/logout/`, `GET /api/auth/me/` | Registration, JWT login/refresh/logout, profile |
| **Accounts** | `/api/accounts/departments/`, `/api/accounts/users/` | Department & user management |
| **Complaints** | `GET, POST /api/complaints/`, `GET /api/complaints/<id>/` | List, create (with AI pipeline), and inspect complaints |
| **Workflow** | `POST /api/complaints/<id>/officer_decision/`, `update_status/`, `assign/`, `feedback/`, `reopen/` | Officer accept/reject & status updates, admin routing, citizen feedback/reopen |
| **Map & Stats** | `GET /api/complaints/map/`, `public_summary/`, `analytics/` | Geospatial markers, public summary, role-scoped analytics |
| **AI Engine** | `POST /api/ai/analyze/`, `GET /api/ai/metrics/`, `POST /api/ai/retrain/` | Live AI triage preview, model metrics, classifier retraining |
| **Metadata** | `/api/categories/`, `/api/priorities/`, `/api/notifications/`, `/api/audit-logs/` | Categories, priority configs, notifications (`mark_read`, `mark_all_read`), audit trail |

---

## Quick Start (Local Development)

### 1. Backend (Django + AI Engine)
```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_civicmind
python manage.py runserver 8000
```
Backend runs at `http://127.0.0.1:8000` (health check at `/`).

#### Switching to MySQL 8.0
1. Run `backend/mysql_setup.sql` in MySQL 8.0 to create `civicmind_db`.
2. Copy `backend/.env.example` to `backend/.env` and set `DB_ENGINE=mysql` with your `DB_USER` and `DB_PASSWORD`.
3. Re-run `python manage.py migrate` and `python manage.py seed_civicmind`.

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` and `/media` to `http://127.0.0.1:8000`.

> **Note:** Browser camera capture (`getUserMedia`) and geolocation (`navigator.geolocation`) work natively on `http://localhost:5173` and HTTPS deployments.

### Running Tests & Checks
```bash
# Backend tests
cd backend
python manage.py test complaints

# Frontend lint & production build
cd frontend
npm run lint
npm run build
```

---

## Deploying to Vercel

CivicMind AI includes Vercel configurations for deploying **Frontend** and **Backend** as separate Vercel projects:

### Frontend (`frontend/`)
1. Root Directory: `frontend` (configured via `frontend/vercel.json` for Vite + React Router SPA rewrites and `/api` proxy).
2. Environment Variable: `frontend/.env.production` sets `VITE_API_URL` (overrideable in Vercel Project Settings).
3. Deploy via CLI: `cd frontend && npx vercel --prod`.

### Backend (`backend/`)
1. Root Directory: `backend` (configured via `backend/vercel.json` + `backend/api/index.py` + `whitenoise` in `backend/requirements.txt`).
2. Environment Variables: set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`, `DB_ENGINE=mysql`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` (a remote MySQL database is required on Vercel for persistent storage).
3. Run migrations & seed against your remote DB: `python manage.py migrate && python manage.py seed_civicmind`.

---

## Demo Credentials

| Role | Username | Password | Department / Scope |
| --- | --- | --- | --- |
| Citizen | `citizen1` | `Citizen@123` | Ananya Iyer |
| Citizen | `citizen2` | `Citizen@123` | Rahul Kulkarni |
| Government Officer | `officer.roads` | `Officer@123` | Roads & Highways Engineering |
| Government Officer | `officer.water` | `Officer@123` | Water Supply & Jal Board |
| Government Officer | `officer.waste` | `Officer@123` | Municipal Solid Waste |
| Government Officer | `officer.power` | `Officer@123` | Power & Street Lighting |
| Government Officer | `officer.safety` | `Officer@123` | Civic Safety & Enforcement |
| Administrator | `admin` | `Admin@123` | Citywide Governance |
