<div align="center">

# AI-Powered Data Analyst

**Upload CSV datasets, ask questions in natural language, inspect verified DuckDB SQL & Pandas code, visualize insights, and detect statistical anomalies.**

[![Live App](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://ai-data-analyst-ql65.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15.5.29-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![DuckDB](https://img.shields.io/badge/DuckDB-1.1.3-FFF000?style=for-the-badge&logo=duckdb&logoColor=black)](https://duckdb.org/)
[![Gemini AI](https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

<br />

<img src="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=600&size=20&duration=3000&pause=1000&color=FF8B7B&center=true&vCenter=true&width=720&lines=Upload+Single+or+Multiple+CSV+Files;Ask+Questions+in+Plain+English+with+Context;Inspect+Verified+DuckDB+SQL+%26+Pandas+Code;Detect+IQR+%2B+Isolation+Forest+Anomalies" alt="Core Capabilities" />

</div>

---

## Live Deployment & Instant Demo

| Resource | Link / Value |
|---|---|
| **Live Web Application** | **[https://ai-data-analyst-ql65.vercel.app](https://ai-data-analyst-ql65.vercel.app)** |
| **API Health Check** | **[https://ai-data-analyst-ql65.vercel.app/api/v1/health](https://ai-data-analyst-ql65.vercel.app/api/v1/health)** |
| **Demo Email** | `DigitalBackOffice@gmail.com` *(pre-filled on `/login`)* |
| **Demo Password** | `DigitalBack@11` *(pre-filled on `/login`)* |

> **Quick Walkthrough:** Open the live app, click **Sign in** with the pre-filled demo credentials, upload `data/samples/sales_data.csv` and `data/samples/customers.csv` in **Dataset Upload**, and start querying in the **AI Analytics Workspace**.

---

## Key Capabilities

| Capability | Implementation Highlights |
|---|---|
| **Single & Multi-CSV Ingestion** | Drag-and-drop upload (up to 50 MB), binary/empty rejection, `chardet` encoding auto-detection, automatic profiling, and quality scoring. |
| **Multi-File Join Analysis** | Automatic shared-key detection across selected CSVs (e.g., joining `sales_data.csv` + `customers.csv` on `customer_id`). |
| **Controlled AI Analytics Agent** | Powered by Google Gemini (`gemini-2.5-flash`) with a deterministic NLP-to-SQL fallback. **The LLM never invents numbers**—all calculations execute deterministically in DuckDB/Pandas. |
| **Session Conversation Context** | Remembers active datasets and prior entities so follow-up questions (e.g., *"Which region generated the highest revenue?"* → *"Show its monthly trend"*) resolve accurately. |
| **Interactive Visualizations** | Recharts-powered Bar, Line, Pie, Scatter, and Histogram charts with tooltips, legends, and one-click CSV data export. |
| **Anomaly Detection** | Combines **IQR statistical bounds** (`1.5×IQR` / `3.0×IQR`), **Scikit-learn Isolation Forest** multivariate scoring, and **business-rule alerts** (e.g., negative revenue/price) with plain-language explanations. |
| **SQL & Pandas Code Viewer** | Direct read-only SQL runner (`SELECT`/`WITH` allowlisted) and full audit history of generated SQL and Pandas expressions. |
| **Security & Data Isolation** | Argon2id password hashing, rotating refresh tokens + short-lived JWTs in `HttpOnly` cookies, rate limiting, prompt-injection sanitization, and strict per-user dataset isolation. |

---

## System Architecture

```mermaid
flowchart LR
    Browser["Next.js 15 Frontend (Vercel)"] -->|Same-Origin /api/v1 Proxy + HttpOnly Cookies| API["FastAPI Backend (/api/v1)"]
    API --> Auth["Argon2id + JWT Session Service"]
    API --> Ingest["CSV Validator & Profiler"]
    API --> Agent["AI Analytics Agent (Gemini 2.5 Flash + Deterministic Fallback)"]
    Agent --> Engine["DuckDB Read-Only SQL & Pandas Engine"]
    Agent --> Anomaly["IQR + Isolation Forest Detector"]
    Auth --> DB[("PostgreSQL / SQLite")]
    Ingest --> Files[("Per-User Isolated CSV Storage")]
    Engine --> Files
```

<details>
<summary><strong>Engineering Documentation (9 Specifications in <code>docs/</code>)</strong></summary>

- [`docs/prd.md`](docs/prd.md) — Product Requirements & Acceptance Criteria
- [`docs/agent.md`](docs/agent.md) — AI Agent Architecture, Tool Boundaries & Prompt Injection Defenses
- [`docs/architecture.md`](docs/architecture.md) — System Architecture & Request Lifecycle Sequence Diagram
- [`docs/security.md`](docs/security.md) — Threat Model, Argon2id Auth & SQL Sandboxing
- [`docs/design-system.md`](docs/design-system.md) — UI/UX Color Tokens, Typography & Component Library
- [`docs/code-style.md`](docs/code-style.md) — Python & TypeScript Engineering Standards
- [`docs/testing.md`](docs/testing.md) — QA Strategy & Verification Plan
- [`docs/api.md`](docs/api.md) — REST `/api/v1` Endpoint Reference
- [`docs/database.md`](docs/database.md) — Relational Schema & ER Diagram

</details>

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
│   │   ├── database/      # SQLAlchemy 2.0 engine, session & demo seeder
│   │   ├── datasets/      # CSV parsing, encoding detection & profiler
│   │   ├── models/        # ORM models
│   │   └── schemas/       # Pydantic v2 schemas
│   ├── tests/             # Pytest suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── app/               # Next.js 15 App Router pages (Auth + 9 workspace pages)
│   ├── components/        # Reusable UI primitives, Recharts & layouts
│   ├── services/          # Typed API client
│   ├── types/             # TypeScript interfaces
│   ├── next.config.ts     # Standalone build + Vercel /api/v1 proxy rewrite
│   └── Dockerfile
├── data/samples/          # Sample CSV datasets (sales_data.csv, customers.csv)
├── docs/                  # Complete engineering documentation
├── docker-compose.yml     # Full-stack PostgreSQL + FastAPI + Next.js orchestration
├── render.yaml            # Render backend deployment blueprint
└── .env.example
```

---

## Quick Start (Local Development)

### 1. Environment Setup
```bash
cp .env.example .env
# Optional: set GEMINI_API_KEY=... in .env to enable Gemini 2.5 Flash planning
```

### 2. Start Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Swagger API docs: `http://localhost:8000/docs`

### 3. Start Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:3000`** and sign in with the pre-filled demo credentials (`DigitalBackOffice@gmail.com` / `DigitalBack@11`).

---

## Docker & Cloud Deployment

### Docker Compose (Local Full-Stack)
```bash
docker compose up --build -d
```
- **Frontend:** `http://localhost:3000`
- **Backend Health:** `http://localhost:8000/api/v1/health`

### Production Deployment (Vercel + Render)
- **Frontend (Vercel):** Root Directory set to `frontend`, environment variable `BACKEND_URL` pointing to the hosted FastAPI backend so `/api/v1/*` proxies cleanly on the same origin.
- **Backend (Render):** Deployed via [`render.yaml`](render.yaml) using [`backend/Dockerfile`](backend/Dockerfile).

---

## Testing & Verification

### Automated Backend Suite (`pytest`)
```bash
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
```
Verified **4/4 passing** across:
- Authentication lifecycle, password reset & session revocation
- Single & multi-CSV upload validation, encoding detection & profiling
- Multi-file compatibility & `JOIN` queries
- Natural-language analytics & multi-turn follow-up context (*"Show its monthly trend"*)
- IQR + Isolation Forest anomaly detection with explanations
- SQL injection guardrails (`DROP TABLE` blocked) & cross-user data isolation

### Frontend Production Build (`Next.js 15.5.29`)
```bash
cd frontend
npm run build
```
Verified **17/17 static & App Router pages** compile, lint, and type-check with zero errors.

---

## Sample Datasets & Example Questions

Included in [`data/samples/`](data/samples/):
- [`sales_data.csv`](data/samples/sales_data.csv) — 31 orders across 4 regions and 6 months, including statistical spike and negative-value anomalies.
- [`customers.csv`](data/samples/customers.csv) — 10 customer profiles joinable on `customer_id`.

Try asking in the **AI Analytics Workspace**:
1. *"Which region generated the highest revenue?"*
2. *"Show its monthly trend"* *(follow-up context test)*
3. *"Which products are underperforming?"*
4. *"What are the top five customers?"* *(with both `sales_data.csv` and `customers.csv` selected)*
5. *"Detect anomalies in the dataset."*

---

## Assumptions & Implementation Notes

- **LLM Resiliency:** When `GEMINI_API_KEY` is configured, the agent uses Gemini (`gemini-2.5-flash`) for structured intent/SQL planning. If absent or rate-limited, it transparently falls back to a deterministic NLP-to-SQL planner so all analytical features remain operational without fabricating numbers.
- **SQL & Python Safety:** Generated SQL is validated to allow single `SELECT`/`WITH` statements only against registered in-memory DuckDB DataFrames (`enable_external_access = false`). Arbitrary LLM-generated Python `exec`/`eval` is strictly prohibited.
- **Password Reset Delivery:** In development mode without an SMTP server configured, `/api/v1/auth/forgot-password` returns `dev_reset_token` for local verification; in production (`APP_ENV=production`), the token is never exposed in HTTP responses.
