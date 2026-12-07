"""Analytics query, live dashboard KPIs, SQL execution, and history endpoints."""

from typing import Dict, List

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.agents.analyst import run_analytics_agent
from app.analytics.engine import execute_duckdb_sql
from app.auth.security import get_current_user
from app.core.rate_limit import rate_limit_dependency
from app.database.session import get_db
from app.datasets.profiler import load_dataframe_from_path, sanitize_table_name
from app.models.models import (
    AnalysisRun,
    AnomalyRun,
    Conversation,
    Dataset,
    Message,
    Report,
    User,
)
from app.schemas.schemas import (
    AnalyticsQueryRequest,
    AnalyticsQueryResponse,
    ChartSpec,
    SqlExecuteRequest,
)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _load_user_datasets(
    dataset_ids: List[str], user: User, db: Session
) -> tuple[List[Dataset], Dict[str, pd.DataFrame]]:
    """Fetch user-owned datasets and load their DataFrames."""
    datasets = (
        db.query(Dataset)
        .filter(Dataset.id.in_(dataset_ids), Dataset.user_id == user.id)
        .all()
    )
    if len(datasets) != len(set(dataset_ids)):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more selected datasets were not found.",
        )
    # Preserve order requested by caller
    ds_map = {d.id: d for d in datasets}
    ordered = [ds_map[did] for did in dataset_ids if did in ds_map]
    dfs = {d.id: load_dataframe_from_path(d.storage_path, d.encoding) for d in ordered}
    return ordered, dfs


@router.get("/dashboard")
def get_dashboard_metrics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Compute live KPIs and recent activity from actual user data."""
    datasets = (
        db.query(Dataset)
        .filter(Dataset.user_id == current_user.id)
        .order_by(Dataset.created_at.desc())
        .all()
    )
    total_datasets = len(datasets)
    total_records = sum(d.row_count for d in datasets)
    avg_quality = (
        round(sum(d.quality_score for d in datasets) / total_datasets, 1)
        if total_datasets > 0
        else 0.0
    )

    total_analyses = (
        db.query(AnalysisRun).filter(AnalysisRun.user_id == current_user.id).count()
    )
    total_anomalies = (
        db.query(AnomalyRun).filter(AnomalyRun.user_id == current_user.id).all()
    )
    flagged_anomalies = sum(a.total_flagged for a in total_anomalies)

    recent_runs = (
        db.query(AnalysisRun)
        .filter(AnalysisRun.user_id == current_user.id)
        .order_by(AnalysisRun.created_at.desc())
        .limit(8)
        .all()
    )
    recent_reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id)
        .order_by(Report.created_at.desc())
        .limit(5)
        .all()
    )

    return {
        "kpis": {
            "total_datasets": total_datasets,
            "total_records": total_records,
            "total_analyses": total_analyses,
            "avg_quality_score": avg_quality,
            "flagged_anomalies": flagged_anomalies,
        },
        "recent_datasets": [
            {
                "id": d.id,
                "name": d.name,
                "row_count": d.row_count,
                "column_count": d.column_count,
                "quality_score": d.quality_score,
                "created_at": d.created_at.isoformat(),
            }
            for d in datasets[:5]
        ],
        "recent_activity": [
            {
                "id": r.id,
                "question": r.question,
                "status": r.status,
                "execution_time_ms": r.execution_time_ms,
                "created_at": r.created_at.isoformat(),
            }
            for r in recent_runs
        ],
        "recent_reports": [
            {
                "id": rep.id,
                "title": rep.title,
                "format": rep.format,
                "created_at": rep.created_at.isoformat(),
            }
            for rep in recent_reports
        ],
    }


@router.post(
    "/query",
    response_model=AnalyticsQueryResponse,
    dependencies=[Depends(rate_limit_dependency("analytics_query", max_requests=40, window_seconds=60))],
)
def query_analytics(
    payload: AnalyticsQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsQueryResponse:
    """Answer a natural-language question using verified calculations and session context."""
    datasets, dfs = _load_user_datasets(payload.dataset_ids, current_user, db)

    # Load or create conversation
    if payload.conversation_id:
        conv = (
            db.query(Conversation)
            .filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id,
            )
            .first()
        )
        if not conv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )
    else:
        conv = Conversation(
            user_id=current_user.id,
            title=payload.question[:80],
            active_dataset_ids=payload.dataset_ids,
            context_entities={},
        )
        db.add(conv)
        db.flush()

    history = [
        {"role": m.role, "content": m.content}
        for m in conv.messages[-10:]
    ]

    result = run_analytics_agent(
        question=payload.question,
        datasets=datasets,
        dataframes=dfs,
        history=history,
        context_entities=conv.context_entities or {},
    )

    # Persist user and assistant messages
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=payload.question,
    )
    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=result["answer"],
        sql_query=result.get("sql_query"),
        pandas_code=result.get("pandas_code"),
        chart_json=result.get("chart"),
        insights_json=result.get("insights"),
        reasoning=result.get("reasoning"),
        data_preview_json=result.get("data_preview"),
        execution_time_ms=result.get("execution_time_ms"),
        provider=result.get("provider"),
    )
    db.add(user_msg)
    db.add(assistant_msg)

    conv.active_dataset_ids = payload.dataset_ids
    conv.context_entities = result.get("updated_entities", {})

    run_log = AnalysisRun(
        user_id=current_user.id,
        dataset_id=datasets[0].id,
        question=payload.question,
        sql_query=result.get("sql_query"),
        pandas_code=result.get("pandas_code"),
        status="success",
        row_count=len(result.get("data_preview") or []),
        execution_time_ms=result.get("execution_time_ms") or 0.0,
    )
    db.add(run_log)
    db.commit()
    db.refresh(assistant_msg)

    chart_spec = ChartSpec(**result["chart"]) if result.get("chart") else None

    return AnalyticsQueryResponse(
        conversation_id=conv.id,
        message_id=assistant_msg.id,
        answer=result["answer"],
        insights=result.get("insights", []),
        reasoning=result["reasoning"],
        sql_query=result.get("sql_query"),
        pandas_code=result.get("pandas_code"),
        chart=chart_spec,
        data_preview=result.get("data_preview", []),
        execution_time_ms=result["execution_time_ms"],
        provider=result["provider"],
    )


@router.post("/sql")
def execute_sql_endpoint(
    payload: SqlExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Execute a validated read-only SQL query against selected user datasets."""
    datasets, dfs = _load_user_datasets(payload.dataset_ids, current_user, db)
    tables: Dict[str, pd.DataFrame] = {}
    for ds in datasets:
        tname = sanitize_table_name(ds.name)
        if tname in tables:
            tname = f"{tname}_{len(tables) + 1}"
        tables[tname] = dfs[ds.id]

    records, columns, elapsed_ms = execute_duckdb_sql(payload.sql_query, tables)

    run_log = AnalysisRun(
        user_id=current_user.id,
        dataset_id=datasets[0].id,
        question="[Direct SQL Execution]",
        sql_query=payload.sql_query,
        status="success",
        row_count=len(records),
        execution_time_ms=elapsed_ms,
    )
    db.add(run_log)
    db.commit()

    return {
        "columns": columns,
        "rows": records,
        "row_count": len(records),
        "execution_time_ms": elapsed_ms,
        "table_aliases": list(tables.keys()),
    }


@router.get("/history")
def get_analysis_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[dict]:
    """Return recent SQL/Pandas analytical runs for the Code Viewer."""
    runs = (
        db.query(AnalysisRun)
        .filter(AnalysisRun.user_id == current_user.id)
        .order_by(AnalysisRun.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": r.id,
            "dataset_id": r.dataset_id,
            "question": r.question,
            "sql_query": r.sql_query,
            "pandas_code": r.pandas_code,
            "status": r.status,
            "row_count": r.row_count,
            "execution_time_ms": r.execution_time_ms,
            "created_at": r.created_at.isoformat(),
        }
        for r in runs
    ]
