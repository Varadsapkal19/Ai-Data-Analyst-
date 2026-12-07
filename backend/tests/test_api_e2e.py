"""Comprehensive backend tests covering auth, CSVs, analytics, AI agent, anomalies, and security."""

from pathlib import Path

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "data" / "samples"


def _register_and_login(client, email: str, password: str = "StrongPass1"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Test Analyst", "password": password},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_health_endpoint(client):
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"


def test_auth_lifecycle_and_password_reset(client):
    # Weak password rejected
    bad = client.post(
        "/api/v1/auth/register",
        json={"email": "weak@example.com", "full_name": "Weak", "password": "short"},
    )
    assert bad.status_code == 422

    # Register valid user
    user = _register_and_login(client, "alice@example.com", "AlicePass123")
    assert user["email"] == "alice@example.com"

    # Protected /me works with HttpOnly cookie
    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    # Logout clears session
    out = client.post("/api/v1/auth/logout")
    assert out.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401

    # Forgot & Reset password
    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "alice@example.com"})
    assert forgot.status_code == 200
    token = forgot.json().get("dev_reset_token")
    assert token

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewAlicePass1"},
    )
    assert reset.status_code == 200

    # Login with new password
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "NewAlicePass1"},
    )
    assert login.status_code == 200


def test_csv_upload_validation_and_profiling(client):
    _register_and_login(client, "uploader@example.com")

    # Invalid empty CSV
    empty_resp = client.post(
        "/api/v1/datasets/upload",
        files=[("files", ("empty.csv", b"", "text/csv"))],
    )
    assert empty_resp.status_code == 400

    # Invalid extension
    txt_resp = client.post(
        "/api/v1/datasets/upload",
        files=[("files", ("notes.txt", b"hello", "text/plain"))],
    )
    assert txt_resp.status_code == 400

    # Upload both sample CSVs simultaneously
    sales_bytes = (SAMPLES_DIR / "sales_data.csv").read_bytes()
    cust_bytes = (SAMPLES_DIR / "customers.csv").read_bytes()

    up = client.post(
        "/api/v1/datasets/upload",
        files=[
            ("files", ("sales_data.csv", sales_bytes, "text/csv")),
            ("files", ("customers.csv", cust_bytes, "text/csv")),
        ],
    )
    assert up.status_code == 201, up.text
    datasets = up.json()
    assert len(datasets) == 2

    sales_ds = next(d for d in datasets if "sales_data" in d["name"])
    cust_ds = next(d for d in datasets if "customers" in d["name"])
    assert sales_ds["row_count"] == 31
    assert sales_ds["column_count"] == 10

    # Multi-file compatibility check
    compat = client.post(
        "/api/v1/datasets/check-compatibility",
        json={"dataset_ids": [sales_ds["id"], cust_ds["id"]]},
    )
    assert compat.status_code == 200
    assert compat.json()["compatible"] is True
    assert "customer_id" in compat.json()["shared_columns"]


def test_analytics_queries_context_anomalies_and_security(client):
    _register_and_login(client, "analyst@example.com")

    sales_bytes = (SAMPLES_DIR / "sales_data.csv").read_bytes()
    cust_bytes = (SAMPLES_DIR / "customers.csv").read_bytes()
    up = client.post(
        "/api/v1/datasets/upload",
        files=[
            ("files", ("sales_data.csv", sales_bytes, "text/csv")),
            ("files", ("customers.csv", cust_bytes, "text/csv")),
        ],
    )
    datasets = up.json()
    sales_id = next(d for d in datasets if "sales_data" in d["name"])["id"]
    cust_id = next(d for d in datasets if "customers" in d["name"])["id"]

    # 1. Highest revenue region
    q1 = client.post(
        "/api/v1/analytics/query",
        json={"question": "Which region generated the highest revenue?", "dataset_ids": [sales_id]},
    )
    assert q1.status_code == 200, q1.text
    r1 = q1.json()
    assert "North" in r1["answer"]
    assert r1["sql_query"] is not None
    assert r1["chart"]["type"] == "bar"
    conv_id = r1["conversation_id"]

    # 2. Follow-up question referencing previous answer ("Show its monthly trend")
    q2 = client.post(
        "/api/v1/analytics/query",
        json={
            "question": "Show its monthly trend",
            "dataset_ids": [sales_id],
            "conversation_id": conv_id,
        },
    )
    assert q2.status_code == 200, q2.text
    r2 = q2.json()
    assert "North" in r2["sql_query"] or "North" in r2["reasoning"]
    assert r2["chart"]["type"] == "line"
    assert len(r2["chart"]["data"]) == 6

    # 3. Underperforming products
    q3 = client.post(
        "/api/v1/analytics/query",
        json={"question": "Which products are underperforming?", "dataset_ids": [sales_id]},
    )
    assert q3.status_code == 200
    assert "Basic Cable" in q3.json()["answer"] or "Legacy Adapter" in q3.json()["answer"]

    # 4. Top 5 customers with multi-file join
    q4 = client.post(
        "/api/v1/analytics/query",
        json={
            "question": "What are the top five customers?",
            "dataset_ids": [sales_id, cust_id],
        },
    )
    assert q4.status_code == 200
    assert "JOIN" in q4.json()["sql_query"].upper()

    # 5. Anomaly Detection endpoint (IQR + Isolation Forest)
    anom = client.post(
        "/api/v1/anomalies/detect",
        json={"dataset_id": sales_id, "method": "hybrid"},
    )
    assert anom.status_code == 200
    anom_data = anom.json()
    assert anom_data["total_flagged"] >= 2
    assert anom_data["statistical_count"] >= 1
    assert anom_data["business_rule_count"] >= 1
    assert all(len(rec["explanation"]) > 15 for rec in anom_data["flagged_records"])

    # 6. SQL Injection Guardrail
    bad_sql = client.post(
        "/api/v1/analytics/sql",
        json={"dataset_ids": [sales_id], "sql_query": "DROP TABLE sales_data;"},
    )
    assert bad_sql.status_code == 400

    # 7. Visualization Studio
    viz = client.post(
        "/api/v1/visualizations/generate",
        json={
            "dataset_id": sales_id,
            "chart_type": "pie",
            "x_col": "region",
            "y_col": "revenue",
            "aggregation": "sum",
        },
    )
    assert viz.status_code == 200
    assert len(viz.json()["data"]) == 4

    # 8. Report export & download
    rep = client.post(
        "/api/v1/reports/export",
        json={
            "dataset_id": sales_id,
            "title": "Q1-Q2 Sales Audit",
            "format": "markdown",
            "conversation_id": conv_id,
        },
    )
    assert rep.status_code == 201
    rep_id = rep.json()["id"]
    dl = client.get(f"/api/v1/reports/{rep_id}/download")
    assert dl.status_code == 200
    assert "Q1-Q2 Sales Audit" in dl.text

    # 9. Cross-user data isolation: Register second user and try to access sales_id
    _register_and_login(client, "intruder@example.com")
    assert client.get(f"/api/v1/datasets/{sales_id}").status_code == 404
    assert (
        client.post(
            "/api/v1/analytics/query",
            json={"question": "Show revenue", "dataset_ids": [sales_id]},
        ).status_code
        == 404
    )
