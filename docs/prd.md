# Product Requirements Document (PRD)

## 1. Product Overview

An enterprise-grade, AI-powered Data Analyst web application that enables users to upload one or more CSV datasets and interact with their data using natural language. The system combines deterministic analytical computation (DuckDB SQL, Pandas, NumPy, Scikit-learn) with an LLM-orchestrated tool-calling agent (Google Gemini API with structured deterministic fallback) to deliver verified numerical answers, interactive visualizations, statistical anomaly detection with plain-language explanations, generated SQL/Pandas code, and multi-turn conversational context.

**Naming & Presentation:** Clean, neutral, professional interface without invented product branding.

---

## 2. Vision and Objectives

- **Primary Objective:** Satisfy all core and bonus engineering requirements of `Software Engineer Intern Assignment 1.pdf` with production-oriented software engineering, security, and testing.
- **Core Principle:** The LLM never invents or estimates numerical results. Every metric, aggregation, trend, and anomaly score is computed deterministically by the backend analytics engine on the user's actual uploaded CSV data, and the LLM interprets intent, selects tools, and explains verified results.

---

## 3. Problem Statement

Business analysts, operations managers, and non-technical stakeholders frequently have tabular data in CSV files but lack the time or SQL/Python expertise to clean, profile, join, visualize, and detect anomalies in those datasets. Conversely, naive LLM chat wrappers hallucinate numbers, leak data across sessions, or execute unsafe generated code. This application solves both problems by pairing a controlled tool-calling AI agent with a sandboxed DuckDB/Pandas/Scikit-learn analytics engine and strict per-user data isolation.

---

## 4. Target Users & Personas

1. **Business & Operations Analyst:** Uploads sales, revenue, or regional CSVs; asks questions like *"Which region generated the highest revenue?"* and *"Show monthly sales trends"*; exports charts and summary reports.
2. **Finance / Risk Reviewer:** Runs IQR and Isolation Forest anomaly detection on transaction or order datasets to surface outliers and understand *why* specific records were flagged.
3. **Technical Lead / Data Engineer:** Inspects generated DuckDB SQL and Pandas code in the Code Viewer, verifies data quality (missing values, duplicates, types), and performs multi-file joins.

---

## 5. User Journeys

1. **Onboarding & Authentication:** User registers with email/password (Argon2id hashed), logs in via split-screen authentication UI, receives HttpOnly session cookies, and lands on the live KPI Dashboard.
2. **Dataset Ingestion & Profiling:** User drags and drops one or multiple CSV files. Backend validates file size, MIME/extension, encoding (UTF-8/Latin-1/chardet), headers, and row structure, then computes a full statistical profile (rows, columns, types, missing values, duplicates, numeric summaries, categorical distributions).
3. **Natural-Language Analytics & Follow-Ups:** User selects one or more datasets in the AI Analytics Workspace and asks a question. The agent retrieves schema context, selects analytical tools, executes validated SQL/Pandas queries, generates an interactive chart specification, and returns a grounded explanation. Follow-up questions (e.g., *"Show its monthly trend"*) resolve references using session conversation history.
4. **Anomaly Detection & Inspection:** User runs anomaly detection on a dataset. The engine runs IQR and Isolation Forest, separates statistical outliers from business-rule flags, and provides per-record explanations and severity levels.
5. **Visualization & Export:** User explores interactive Plotly/Recharts visualizations in the Visualization Studio, views/copies SQL/Pandas code, and exports CSV or formatted reports.

---

## 6. Functional Requirements

| ID | Requirement | Priority | Assignment Mapping |
|---|---|---|---|
| FR-01 | Single and multi-CSV file upload with drag-and-drop | Mandatory | Core: Upload & validate CSVs |
| FR-02 | CSV validation (size, encoding, structure, empty checks) | Mandatory | Core: Validate CSV files |
| FR-03 | Automatic dataset profiling (types, nulls, duplicates, stats) | Mandatory | Core/Bonus: Data quality checks |
| FR-04 | Natural-language Q&A grounded in actual dataset calculations | Mandatory | Core: Answer questions in NL |
| FR-05 | Business insights and executive summaries | Mandatory | Core: Generate business insights |
| FR-06 | Interactive charts (Bar, Line, Pie, Scatter, Histogram) | Mandatory | Core: Create charts |
| FR-07 | SQL (DuckDB) and Pandas code generation & safe execution | Mandatory | Core: Generate SQL/Pandas code |
| FR-08 | Statistical (IQR) and ML (Isolation Forest) anomaly detection | Mandatory | Core: Detect anomalies |
| FR-09 | Plain-language explanation of anomalies & analytical reasoning | Mandatory | Core: Explain anomalies & reasoning |
| FR-10 | Multi-turn session conversation context & follow-up resolution | Mandatory | Core: Maintain conversation context |
| FR-11 | User registration, login, logout, password reset, session isolation | Bonus/Prod | Bonus: Authentication |
| FR-12 | Multi-file dataset selection & compatible-column join analysis | Bonus | Bonus: Multi-file analysis |
| FR-13 | Exportable CSV data, chart downloads, and summary reports | Bonus | Bonus: Export reports |
| FR-14 | Live KPI dashboard computed from real user data | Bonus | Bonus: Dashboard generation |

---

## 7. Non-Functional Requirements

- **Security:** Argon2id password hashing, HttpOnly/SameSite cookies, strict per-user dataset isolation, SQL AST/keyword allowlisting (SELECT-only), no arbitrary `exec`/`eval` of LLM-generated Python, prompt-injection sanitization for CSV cell values, rate limiting.
- **Performance:** CSV profiling < 2s for 100k rows; analytical queries < 3s with DuckDB; query timeout enforcement (10s).
- **Reliability:** Graceful degradation when external LLM API key is absent or rate-limited (structured deterministic intent/SQL router + template explanation fallback clearly labeled).
- **Usability:** Responsive bright-white enterprise UI (`#FFFFFF`, `#FFF5F1`, `#FF8B7B`), WCAG AA contrast, keyboard navigation.

---

## 8. Scope and Exclusions

- **In Scope:** CSV files up to 50 MB per file, tabular analytics, DuckDB SQL, Pandas aggregations, Plotly/Recharts interactive charts, IQR + Isolation Forest anomaly detection, email/password auth, Dockerized deployment.
- **Out of Scope (Exclusions):** Live external database connectors (Snowflake/BigQuery), real-time streaming Kafka ingestion, arbitrary user-submitted Python script execution, unauthenticated public dataset sharing.

---

## 9. Acceptance Criteria & Success Metrics

1. All 10 application pages render with real backend data (zero hardcoded mock metrics).
2. All 6 example assignment questions (*highest revenue region*, *monthly sales trends*, *underperforming products*, *top five customers*, *generate SQL*, *detect anomalies*) return verified calculations from uploaded sample CSVs.
3. Follow-up question (*"Show its monthly trend"*) correctly filters to the entity identified in the prior turn.
4. User B receives `403`/`404` when attempting to access User A's datasets or conversations.
5. Pytest backend suite and Next.js production build pass with zero critical errors.
