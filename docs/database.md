# Database Design

## 1. Database Selection

- **Production:** PostgreSQL 16 (`psycopg` v3 driver) for ACID compliance, JSONB support, and concurrent multi-worker safety.
- **Local Development / Testing:** SQLite (`sqlite:///./data/app.db`) for zero-dependency startup and fast isolated Pytest runs.
- **ORM & Migrations:** SQLAlchemy 2.0 declarative models with automatic table initialization and Alembic-compatible schema structure.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : has
    USERS ||--o{ PASSWORD_RESET_TOKENS : requests
    USERS ||--o{ DATASETS : owns
    USERS ||--o{ CONVERSATIONS : owns
    USERS ||--o{ REPORTS : generates
    CONVERSATIONS ||--o{ MESSAGES : contains
    DATASETS ||--o{ ANALYSIS_RUNS : analyzed_in
    DATASETS ||--o{ ANOMALY_RUNS : checked_in

    USERS {
        uuid id PK
        string email UK
        string full_name
        string password_hash
        boolean is_active
        datetime created_at
    }
    USER_SESSIONS {
        uuid id PK
        uuid user_id FK
        string refresh_token_hash
        string user_agent
        datetime expires_at
        boolean revoked
    }
    DATASETS {
        uuid id PK
        uuid user_id FK
        string name
        string original_filename
        string storage_path
        int file_size_bytes
        int row_count
        int column_count
        json profile_json
        float quality_score
        datetime created_at
    }
    CONVERSATIONS {
        uuid id PK
        uuid user_id FK
        string title
        json active_dataset_ids
        json context_entities
        datetime updated_at
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        string role
        text content
        text sql_query
        text pandas_code
        json chart_json
        text reasoning
        datetime created_at
    }
    ANALYSIS_RUNS {
        uuid id PK
        uuid user_id FK
        uuid dataset_id FK
        string question
        text sql_query
        text pandas_code
        string status
        float execution_time_ms
        datetime created_at
    }
    ANOMALY_RUNS {
        uuid id PK
        uuid user_id FK
        uuid dataset_id FK
        string method
        int total_flagged
        json summary_json
        datetime created_at
    }
    REPORTS {
        uuid id PK
        uuid user_id FK
        uuid dataset_id FK
        string title
        string format
        string file_path
        datetime created_at
    }
```

---

## 3. Indexing & Data Isolation Strategy

- **Indexes:** Unique index on `users.email`; composite indexes on `(user_id, created_at)` for `datasets`, `conversations`, `analysis_runs`, `anomaly_runs`, and `reports`; index on `messages.conversation_id`.
- **Data Isolation:** Every user-owned table carries a non-null `user_id` foreign key (`ON DELETE CASCADE`). All repository queries require `user_id == current_user.id`.
- **Retention & Cleanup:** Deleting a dataset cascades to its `analysis_runs` and `anomaly_runs` and deletes the physical CSV file from `UPLOAD_DIR/{user_id}/`.
