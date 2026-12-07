# Security Specification

## 1. Threat Modelling

| Threat | Impact | Mitigation |
|---|---|---|
| Unauthorized cross-user dataset access (IDOR) | High | Every dataset, conversation, and report query filters by `user_id == current_user.id`; UUIDs used for resource IDs. |
| SQL Injection via natural language or API | Critical | DuckDB queries run against isolated in-memory DataFrames; AST/keyword validator enforces `SELECT`/`WITH` only and blocks DDL, DML, `PRAGMA`, `COPY`, `ATTACH`, file reads (`read_csv` from arbitrary paths). |
| Arbitrary Python code execution | Critical | LLM never executes raw Python. Pandas code shown to users is generated as display/audit code or mapped from strict parameterized operations; **no `eval()` / `exec()`**. |
| Prompt injection via malicious CSV content | High | CSV column names and sample cell values are sanitized, length-capped, and delimited as untrusted data in LLM prompts. |
| XSS / Token theft | High | Access and refresh tokens stored exclusively in `HttpOnly`, `SameSite=Lax`, `Secure` (in prod) cookies—never `localStorage`. |
| Brute-force login / DoS | Medium | Per-IP / per-endpoint rate limiting on `/auth/login`, `/auth/register`, `/auth/forgot-password`, and `/analytics/query`; 50 MB CSV upload cap; 10s query timeout. |
| Malicious file upload (polyglots, path traversal) | High | Extension + content validation, UTF-8/encoding check, CSV parser validation, UUID filename on disk inside `UPLOAD_DIR/{user_id}/`. |

---

## 2. Authentication & Session Security

- **Password Hashing:** `Argon2id` via `argon2-cffi` / `pwdlib` with memory-hard parameters. Plaintext passwords are never logged or stored.
- **Password Policy:** Minimum 8 characters, at least 1 uppercase, 1 lowercase, and 1 digit.
- **Tokens:**
  - `access_token`: Short-lived JWT (15 minutes, HS256 with `SECRET_KEY`), delivered in `HttpOnly` cookie.
  - `refresh_token`: Opaque cryptographically random token (7 days), SHA-256 hashed in `user_sessions` table, supporting rotation and server-side revocation on logout.
- **Password Reset:** Generates a single-use, time-limited (15 min) hashed reset token stored in DB. In environments without an SMTP server configured, the reset token/link is logged securely in server dev logs (never returned in production API responses) and documented clearly.

---

## 3. Authorization & Data Isolation

- All routes under `/api/v1/datasets`, `/api/v1/analytics`, `/api/v1/anomalies`, `/api/v1/conversations`, `/api/v1/reports`, and `/api/v1/users/me` require the `get_current_user` FastAPI dependency.
- Ownership check: Attempting to read, query, or delete another user's `dataset_id` or `conversation_id` returns `404 Not Found` (preventing resource enumeration).

---

## 4. CSV Upload & Execution Sandboxing

- **File Size Limit:** Configurable `MAX_UPLOAD_SIZE_MB` (default `50 MB`), enforced by reading stream chunks and aborting if exceeded.
- **Validation:** Rejects empty files, binary/non-text files, files with 0 data rows or > 200 columns, and malformed CSVs.
- **Formula Injection Defense (CSV Export):** When exporting CSVs, cells starting with `=`, `+`, `-`, `@` are neutralized if needed, and raw HTML is never rendered unsanitized.

---

## 5. API Security, CORS, Rate Limiting & Secrets

- **CORS:** Explicit allowlist from `CORS_ORIGINS` (e.g., `http://localhost:3000` in dev, production origin in prod) with `allow_credentials=True`.
- **Rate Limiting:** Sliding-window in-memory / Redis-compatible rate limiter (e.g., 10 req/min on auth endpoints, 30 req/min on AI analytics).
- **Secret Management:** All secrets (`SECRET_KEY`, `GEMINI_API_KEY`, `DATABASE_URL`) loaded from environment variables / `.env` (gitignored). `.env.example` contains only placeholder keys.
- **Error Handling:** Production exception handler returns generic `"Internal server error"` with a correlation `request_id`—never raw Python tracebacks.
