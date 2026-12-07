# Code Style and Engineering Standards

## 1. Repository Structure

```text
├── frontend/          # Next.js App Router (TypeScript + Tailwind CSS)
├── backend/           # FastAPI Python 3.13+ (Pydantic v2, SQLAlchemy 2.0, DuckDB, Pandas)
├── docs/              # Nine architecture, security, design, and testing specifications
├── data/samples/      # Sample CSV datasets for testing and evaluation
├── docker/            # Dockerfiles / nginx or entrypoint helpers if needed
├── docker-compose.yml # Multi-service orchestration (frontend, backend, postgres)
└── README.md          # Complete setup, architecture, and submission guide
```

---

## 2. Python Coding Standards (`backend/`)

- **Type Hints:** Mandatory on all function signatures, class attributes, and return types.
- **Schemas:** Use Pydantic v2 (`BaseModel`, `ConfigDict(from_attributes=True)`) for all API request/response payloads and agent tool contracts.
- **Layer Separation:**
  - `api/`: Thin HTTP route handlers (request parsing, dependency injection, HTTP status codes).
  - `services/` & domain modules (`auth/`, `datasets/`, `analytics/`, `anomaly/`, `agents/`): Pure business logic, testable without HTTP.
  - `models/`: SQLAlchemy ORM models.
- **Error Handling:** Raise explicit domain exceptions or `HTTPException` with structured error codes; never swallow exceptions silently (`except Exception: pass` is prohibited).
- **Logging:** Structured logging via Python `logging` with `request_id`, `user_id` (UUID only, never email/password/tokens), and latency metrics.
- **Formatting & Linting:** `ruff` / PEP 8 (line length 100), double quotes, sorted imports.

---

## 3. TypeScript & React Standards (`frontend/`)

- **Strict TypeScript:** `"strict": true` in `tsconfig.json`; no `any` in application or API types (`types/index.ts`).
- **Component Architecture:**
  - `components/ui/`: Atomic primitives (`Button`, `Input`, `Card`, `Badge`, `Modal`, `Table`, `CodeBlock`).
  - `components/layout/`: `Sidebar`, `TopNav`, `AuthSplitLayout`, `DashboardShell`.
  - `features/`: Domain-specific views/widgets (`analytics/`, `datasets/`, `anomalies/`, `charts/`).
- **API Communication:** Centralized `services/api.ts` client with typed responses and unified error parsing. Never scatter raw `fetch` calls with hardcoded URLs across components.
- **Naming Conventions:**
  - React components: `PascalCase.tsx`
  - Hooks: `useCamelCase.ts`
  - Python modules & functions: `snake_case.py`
  - Constants: `UPPER_SNAKE_CASE`

---

## 4. Configuration & Git Conventions

- **Configuration:** All environment-specific values live in `backend/app/core/config.py` via `pydantic-settings` and `frontend/next.config.*` (`NEXT_PUBLIC_API_URL`).
- **Git:** Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). Never commit `.env`, `*.db`, `storage/uploads/`, or `node_modules/`.
