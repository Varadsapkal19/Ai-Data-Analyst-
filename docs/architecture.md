# System Architecture Document

## 1. High-Level Architecture

The application follows a clean, modular client-server architecture separating the Next.js TypeScript frontend from the FastAPI Python backend, with DuckDB/Pandas/Scikit-learn for deterministic analytics, SQLite/PostgreSQL for relational metadata, and local isolated disk storage for uploaded CSV files.

```mermaid
flowchart LR
    User["User Browser"] -->|HTTPS / REST + HttpOnly Cookies| NextJS["Frontend (Next.js App Router + Tailwind + Plotly/Recharts)"]
    NextJS -->|REST JSON / Multipart CSV| FastAPI["Backend API (FastAPI + Pydantic v2)"]
    
    subgraph Backend Services
        Auth["Auth & Session Service (Argon2id + JWT/Cookie)"]
        Ingest["CSV Ingestion & Profiler (Pandas + chardet)"]
        Agent["AI Analytics Agent (Gemini API + Deterministic Fallback)"]
        Engine["Analytics Engine (DuckDB SQL + Safe Pandas)"]
        Anomaly["Anomaly Engine (IQR + Isolation Forest)"]
    end

    FastAPI --> Auth
    FastAPI --> Ingest
    FastAPI --> Agent
    Agent --> Engine
    Agent --> Anomaly
    
    Auth --> DB[("Relational DB (PostgreSQL / SQLite)")]
    Ingest --> DB
    Ingest --> FileStore[("Isolated Per-User CSV Storage")]
    Engine --> FileStore
    Agent --> LLM["External LLM (Google Gemini API)"]
```

---

## 2. Component Responsibilities

### 2.1 Frontend (`frontend/`)
- **Framework:** Next.js (App Router) with TypeScript and Tailwind CSS.
- **State & API Client:** Typed fetch wrapper (`services/api.ts`) using `credentials: "include"` for HttpOnly cookie authentication (no tokens in `localStorage`).
- **Visualization:** Interactive charts rendered via `recharts` / `plotly.js` with tooltips, legends, axis labels, and PNG/SVG/CSV export.
- **UI Architecture:** Split-screen authentication pages (Reference A) and bright-white enterprise SaaS dashboard with left sidebar, top bar, KPI cards, and clean tables (Reference B).

### 2.2 Backend (`backend/app/`)
- **API Layer (`api/`):** Versioned `/api/v1` REST routers for auth, datasets, analytics, anomalies, visualizations, conversations, reports, and health checks.
- **Core (`core/`):** Configuration (`pydantic-settings`), structured JSON logging, rate limiting, CORS, security headers, and exception handlers.
- **Auth (`auth/`):** Registration, login, logout, password reset token generation/verification, Argon2id hashing, HttpOnly cookie issuance, and `get_current_user` dependency.
- **Datasets (`datasets/`):** Multipart CSV upload, size/MIME/encoding validation, schema inference, profiling, and per-user filesystem isolation (`storage/uploads/{user_id}/{dataset_id}.csv`).
- **Analytics (`analytics/`):** DuckDB read-only query executor with SQL allowlist validation, parameterized Pandas operations, multi-file compatible-column join detector, and chart spec builder.
- **Anomaly (`anomaly/`):** Statistical IQR (`1.5 * IQR` / `3.0 * IQR` severity) and Scikit-learn `IsolationForest` multivariate anomaly detection with per-record feature contribution explanations.
- **Agents (`agents/`):** Context retriever, Gemini tool-calling / structured planner, deterministic fallback planner, and grounded response formatter.

---

## 3. Request Lifecycle: Natural-Language Query

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Next.js Workspace
    participant API as FastAPI /api/v1/analytics/query
    participant Auth as Auth Middleware
    participant Agent as AI Analytics Agent
    participant Duck as DuckDB / Pandas Engine
    participant DB as Database

    U->>FE: Ask "Which region generated the highest revenue?"
    FE->>API: POST /api/v1/analytics/query (Cookie: access_token)
    API->>Auth: Verify JWT cookie & user_id
    Auth-->>API: Authenticated User
    API->>DB: Verify user owns dataset_ids & load conversation history
    API->>Agent: Run query with schema + history
    Agent->>Agent: Interpret intent & generate SELECT SQL
    Agent->>Duck: Validate SQL & execute on user's CSV DataFrame
    Duck-->>Agent: Verified tabular result + execution time
    Agent-->>API: Grounded answer + chart spec + SQL + Pandas + reasoning
    API->>DB: Persist conversation turn & query history
    API-->>FE: 200 OK JSON response
    FE-->>U: Render answer, chart, & expandable SQL/reasoning
```

---

## 4. Database & Storage Architecture

- **Relational Metadata:** SQLAlchemy 2.0 ORM supporting **PostgreSQL** in production (`DATABASE_URL=postgresql+psycopg://...`) and **SQLite** for zero-config local development/testing.
- **CSV File Storage:** Uploaded CSVs are stored on disk under `UPLOAD_DIR/{user_id}/{dataset_uuid}.csv` with randomized UUID filenames (never trusting raw user filenames on disk).

---

## 5. Deployment Architecture & Scalability

- **Containerization:** Separate `Dockerfile` targets / multi-service `docker-compose.yml` running `backend` (Uvicorn/FastAPI), `frontend` (Next.js standalone), and `db` (PostgreSQL 16).
- **Stateless API:** JWT cookies + DB-backed refresh tokens allow horizontal scaling of backend instances if shared object storage (S3/volume) is mounted for `UPLOAD_DIR`.
- **Trade-offs:**
  - *DuckDB over raw SQLite for CSV analytics:* DuckDB executes columnar aggregations and SQL window functions directly on Pandas DataFrames 10–50x faster than row-oriented SQLite without duplicating CSV data into relational tables.
  - *HttpOnly Cookies over `localStorage` JWT:* Eliminates XSS token theft while remaining compatible with Next.js SSR and same-origin/CORS API calls.
