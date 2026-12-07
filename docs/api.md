# API Documentation

**Base URL:** `/api/v1`  
**Auth Mechanism:** HttpOnly Cookies (`access_token`, `refresh_token`)  
**Interactive Docs:** `/docs` (Swagger UI) & `/redoc` (enabled in dev/configurable in prod)

---

## 1. Health & System

- `GET /api/v1/health` — Returns `{ "status": "ok", "database": "connected", "ai_provider": "gemini|deterministic-fallback" }`.

---

## 2. Authentication (`/api/v1/auth`)

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/auth/register` | Register new user (`email`, `full_name`, `password`) | No |
| `POST` | `/auth/login` | Authenticate user, set `HttpOnly` cookies | No |
| `POST` | `/auth/logout` | Revoke refresh session & clear cookies | Yes |
| `POST` | `/auth/refresh` | Rotate refresh token & issue new access token | Cookie |
| `POST` | `/auth/forgot-password` | Request password reset token | No |
| `POST` | `/auth/reset-password` | Reset password with valid token | No |
| `GET` | `/auth/me` | Get current authenticated user profile | Yes |
| `PATCH` | `/auth/me` | Update profile name or password | Yes |
| `GET` | `/auth/sessions` | List active user sessions | Yes |
| `DELETE` | `/auth/sessions/{session_id}` | Revoke a specific session | Yes |

---

## 3. Datasets (`/api/v1/datasets`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/datasets/upload` | Upload one or multiple CSV files (`multipart/form-data`) |
| `GET` | `/datasets` | List all datasets owned by current user |
| `GET` | `/datasets/{id}` | Get dataset metadata, full statistical profile, and preview rows |
| `GET` | `/datasets/{id}/quality` | Detailed data quality report (missingness, duplicates, warnings) |
| `POST` | `/datasets/check-compatibility` | Detect compatible join keys across multiple `dataset_ids` |
| `DELETE` | `/datasets/{id}` | Delete dataset metadata and isolated CSV file |

---

## 4. AI Analytics & Workspace (`/api/v1/analytics`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/analytics/query` | Ask natural-language question (`question`, `dataset_ids`, `conversation_id`) |
| `GET` | `/analytics/dashboard` | Compute live KPIs (total datasets, records, analyses, quality avg, recent activity) |
| `POST` | `/analytics/sql` | Execute validated read-only SQL against user's selected datasets |
| `GET` | `/analytics/history` | List past query executions and generated SQL/Pandas snippets |

**`POST /analytics/query` Response Schema:**
```json
{
  "conversation_id": "uuid",
  "message_id": "uuid",
  "answer": "North generated the highest revenue at $142,500.00.",
  "insights": ["North accounts for 38.4% of total revenue."],
  "reasoning": "Grouped sales_data by region and summed revenue...",
  "sql_query": "SELECT region, SUM(revenue) AS total_revenue FROM sales_data GROUP BY region ORDER BY total_revenue DESC;",
  "pandas_code": "df.groupby('region')['revenue'].sum().sort_values(ascending=False)",
  "chart": {
    "type": "bar",
    "title": "Revenue by Region",
    "x_key": "region",
    "y_keys": ["total_revenue"],
    "data": [{"region": "North", "total_revenue": 142500.0}]
  },
  "data_preview": [...],
  "execution_time_ms": 14.2,
  "provider": "gemini"
}
```

---

## 5. Visualizations (`/api/v1/visualizations`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/visualizations/generate` | Generate chart data (`dataset_id`, `chart_type`, `x_col`, `y_col`, `agg`, `filter`) |

---

## 6. Anomaly Detection (`/api/v1/anomalies`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/anomalies/detect` | Run IQR and/or Isolation Forest on `dataset_id` |
| `GET` | `/anomalies/{dataset_id}/latest` | Retrieve most recent anomaly detection run |

---

## 7. Conversations & Reports (`/api/v1/conversations`, `/api/v1/reports`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/conversations` | List user's conversations |
| `GET` | `/conversations/{id}` | Get conversation messages and associated datasets |
| `DELETE` | `/conversations/{id}` | Delete conversation |
| `GET` | `/reports` | List generated analysis reports |
| `POST` | `/reports/export` | Export dataset/analysis summary as CSV or Markdown/HTML/PDF-ready report |
| `GET` | `/reports/{id}/download` | Download exported report file |
