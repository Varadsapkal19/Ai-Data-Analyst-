# AI-Powered Data Analyst Application

A full-stack, production-oriented AI Data Analyst application built with **Next.js (TypeScript + Tailwind CSS)**, **FastAPI (Python 3.13)**, **DuckDB**, **Pandas**, **Scikit-learn**, and **Google Gemini API** (with a deterministic SQL/Pandas fallback planner). Users can upload one or multiple CSV datasets, explore statistical profiles and data quality metrics, ask natural-language analytical questions with multi-turn session context, inspect generated SQL and Pandas code, visualize results interactively, detect statistical and business-rule anomalies, and export reports.

---

## Core Capabilities

- **Single & Multi-CSV Ingestion:** Drag-and-drop upload with file size limits (50 MB), encoding auto-detection (`chardet`), empty/binary rejection, and automatic statistical profiling.
- **Multi-File Analysis:** Automatic detection of shared join keys across selected CSV files (e.g., `sales_data.csv` + `customers.csv` on `customer_id`).
- **Controlled AI Analytics Agent:** Translates natural-language questions into read-only DuckDB `SELECT` SQL and Pandas expressions. **The LLM never invents numbers**—all calculations execute deterministically on the uploaded data.
- **Session Conversation Context:** Remembers active datasets and prior entities so follow-up questions (e.g., *"Which region generated the highest revenue?"* → *"Show its monthly trend"*) resolve accurately.
- **Interactive Visualizations:** Recharts-powered Bar, Line, Pie, Scatter, and Histogram charts with tooltips, legends, and CSV data export.
- **Anomaly Detection:** Combines **IQR statistical bounds** (`1.5 * IQR` / `3.0 * IQR`), **Scikit-learn Isolation Forest** multivariate scoring, and **business-rule checks** (e.g., negative revenue/price), with plain-language explanations for every flagged record.
- **Authentication & Isolation:** Argon2id password hashing, JWT + rotating refresh tokens in `HttpOnly` cookies, password reset flow, active session management, and strict per-user dataset isolation.

---

## Architecture

```mermaid
flowchart LR
    Browser["Next.js Frontend (TypeScript + Recharts)"] -->|REST + HttpOnly Cookies| API["FastAPI Backend (/api/v1)"]
    API --> Auth["Argon2id + JWT Session Service"]
    API --> Ingest["CSV Validator & Profiler"]
    API --> Agent["AI Analytics Agent (Gemini + Deterministic Fallback)"]
    Agent --> Engine["DuckDB Read-Only SQL & Pandas Engine"]
    Agent --> Anomaly["IQR + Isolation Forest Detector"]
    Auth --> DB[("PostgreSQL / SQLite")]
    Ingest --> Files[("Per-User Isolated CSV Storage")]
    Engine --> Files
```

Detailed specifications are available in `docs/`:
- `docs/prd.md` — Product Requirements
- `docs/agent.md` — AI Agent & Tool Boundaries
- `docs/architecture.md` — System Architecture & Data Flow
- `docs/security.md` — Threat Model & Security Controls
- `docs/design-system.md` — UI/UX Tokens & Layout System
- `docs/code-style.md` — Engineering Standards
- `docs/testing.md` — QA & Verification Plan
- `docs/api.md` — REST API Reference
- `docs/database.md` — Relational Schema & ER Diagram

---

## Repository Structure

```text
├── backend/
│   ├── app/
│   │   ├── agents/        # AI planner, Gemini integration & deterministic fallback
│   │   ├── analytics/     # DuckDB SQL validator, executor & chart builder
│   │   ├── anomaly/       # IQR + Isolation Forest + business-rule detector
│   │   ├── api/           # FastAPI v1 routers
│   │   ├── auth/          # Argon2id, JWT & HttpOnly cookie auth
│   │   ├── core/          # Settings, logging, rate limiting
│   │   ├── database/      # SQLAlchemy 2.0 engine & session
│   │   ├── datasets/      # CSV parsing, encoding detection & profiler
│   │   ├── models/        # ORM models
│   │   └── schemas/       # Pydantic v2 schemas
│   ├── tests/             # Pytest suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── app/               # Next.js App Router pages (Auth + 9 workspace pages)
│   ├── components/        # Reusable UI primitives, charts & layouts
│   ├── services/          # Typed API client
│   ├── types/             # TypeScript interfaces
│   └── Dockerfile
├── data/samples/          # Sample CSV datasets (sales_data.csv, customers.csv)
├── docs/                  # Complete engineering documentation
├── docker-compose.yml
└── .env.example
```

---

## Quick Start (Local Development)

### 1. Environment Setup
```bash
cp .env.example .env
# Optional: add GEMINI_API_KEY=... in .env to enable Gemini 2.5 Flash planning
```

### 2. Start Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs available at `http://localhost:8000/docs`.

### 3. Start Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### Demo Login Credentials (Pre-filled & Auto-Seeded)

The backend automatically seeds a demo user account and attaches both sample datasets (`sales_data.csv` and `customers.csv`) on startup. The login page also pre-fills these credentials for instant preview:

- **Email:** `DigitalBackOffice@gmail.com`
- **Password:** `DigitalBack@11`

---

## Docker Deployment

Run the complete stack (PostgreSQL 16 + FastAPI + Next.js) with Docker Compose:

```bash
docker compose up --build -d
```

- Frontend: `http://localhost:3000`
- Backend Health: `http://localhost:8000/api/v1/health`

---

## Testing

Run the automated backend test suite (covering authentication, password reset, CSV validation, multi-file joins, all core analytical questions, conversation follow-up context, anomaly detection, SQL injection guardrails, report exports, and cross-user isolation):

```bash
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
```

Verify the frontend production build:

```bash
cd frontend
npm run build
```

---

## Sample Datasets & Example Questions

Sample CSVs are included in `data/samples/`:
- `sales_data.csv` (31 orders across 4 regions, 6 months, with injected statistical & negative-value anomalies)
- `customers.csv` (10 customer profiles joinable on `customer_id`)

Try asking in the **AI Analytics Workspace**:
1. *"Which region generated the highest revenue?"*
2. *"Show its monthly trend"* (follow-up context test)
3. *"Which products are underperforming?"*
4. *"What are the top five customers?"* (with both `sales_data.csv` and `customers.csv` selected)
5. *"Detect anomalies in the dataset."*

---

## Assumptions & Implementation Notes

- **LLM Resiliency:** When `GEMINI_API_KEY` is provided, the agent uses Gemini (`gemini-2.5-flash`) for structured intent/SQL planning. When absent or offline, it transparently falls back to a deterministic NLP-to-SQL planner so all core analytical capabilities remain functional without fabricating numbers.
- **SQL & Python Safety:** Generated SQL is validated to allow single `SELECT`/`WITH` statements only against registered in-memory DuckDB DataFrames (`enable_external_access = false`). Arbitrary LLM-generated Python `exec`/`eval` is intentionally prohibited.
- **Password Reset Delivery:** In development mode without an external SMTP server configured, `/api/v1/auth/forgot-password` returns `dev_reset_token` in the response and logs it for local verification; in production mode (`APP_ENV=production`), the token is never returned in the HTTP response.
