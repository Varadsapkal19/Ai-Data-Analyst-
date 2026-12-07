"""Visualization Studio, Anomaly Detection, Conversations, and Reports endpoints."""

import json
from pathlib import Path
from typing import List
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.analytics.engine import build_visualization
from app.anomaly.detector import detect_dataset_anomalies
from app.auth.security import get_current_user
from app.core.config import get_settings
from app.database.session import get_db
from app.datasets.profiler import load_dataframe_from_path
from app.models.models import AnomalyRun, Conversation, Dataset, Report, User
from app.schemas.schemas import (
    AnomalyDetectRequest,
    ReportExportRequest,
    VisualizationRequest,
)

viz_router = APIRouter(prefix="/visualizations", tags=["Visualizations"])
anomaly_router = APIRouter(prefix="/anomalies", tags=["Anomalies"])
conv_router = APIRouter(prefix="/conversations", tags=["Conversations"])
report_router = APIRouter(prefix="/reports", tags=["Reports"])


def _get_owned_dataset(dataset_id: str, user: User, db: Session) -> Dataset:
    ds = (
        db.query(Dataset)
        .filter(Dataset.id == dataset_id, Dataset.user_id == user.id)
        .first()
    )
    if not ds:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found."
        )
    return ds


@viz_router.post("/generate")
def generate_chart(
    payload: VisualizationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Generate interactive chart data from a user-owned dataset."""
    ds = _get_owned_dataset(payload.dataset_id, current_user, db)
    df = load_dataframe_from_path(ds.storage_path, ds.encoding)
    return build_visualization(
        df=df,
        chart_type=payload.chart_type,
        x_col=payload.x_col,
        y_col=payload.y_col,
        aggregation=payload.aggregation,
        limit=payload.limit,
    )


@anomaly_router.post("/detect")
def run_anomaly_detection(
    payload: AnomalyDetectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Run IQR / Isolation Forest anomaly detection on a dataset."""
    ds = _get_owned_dataset(payload.dataset_id, current_user, db)
    df = load_dataframe_from_path(ds.storage_path, ds.encoding)
    result = detect_dataset_anomalies(
        df=df,
        method=payload.method,
        columns=payload.columns,
        contamination=payload.contamination,
    )

    run_row = AnomalyRun(
        user_id=current_user.id,
        dataset_id=ds.id,
        method=payload.method,
        total_flagged=result["total_flagged"],
        summary_json=result,
    )
    db.add(run_row)
    db.commit()
    db.refresh(run_row)

    result["run_id"] = run_row.id
    result["created_at"] = run_row.created_at.isoformat()
    return result


@anomaly_router.get("/{dataset_id}/latest")
def get_latest_anomalies(
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Fetch the most recent anomaly detection run for a dataset."""
    _get_owned_dataset(dataset_id, current_user, db)
    run_row = (
        db.query(AnomalyRun)
        .filter(
            AnomalyRun.dataset_id == dataset_id,
            AnomalyRun.user_id == current_user.id,
        )
        .order_by(AnomalyRun.created_at.desc())
        .first()
    )
    if not run_row:
        return {"run_id": None, "total_flagged": 0, "flagged_records": []}
    data = dict(run_row.summary_json)
    data["run_id"] = run_row.id
    data["created_at"] = run_row.created_at.isoformat()
    return data


@conv_router.get("")
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[dict]:
    """List user's analytical conversations."""
    convs = (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .limit(30)
        .all()
    )
    return [
        {
            "id": c.id,
            "title": c.title,
            "active_dataset_ids": c.active_dataset_ids,
            "message_count": len(c.messages),
            "updated_at": c.updated_at.isoformat(),
        }
        for c in convs
    ]


@conv_router.get("/{conversation_id}")
def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Retrieve a conversation and all its messages."""
    conv = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )
    return {
        "id": conv.id,
        "title": conv.title,
        "active_dataset_ids": conv.active_dataset_ids,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "sql_query": m.sql_query,
                "pandas_code": m.pandas_code,
                "chart": m.chart_json,
                "insights": m.insights_json or [],
                "reasoning": m.reasoning,
                "data_preview": m.data_preview_json or [],
                "execution_time_ms": m.execution_time_ms,
                "provider": m.provider,
                "created_at": m.created_at.isoformat(),
            }
            for m in conv.messages
        ],
    }


@conv_router.delete("/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a user conversation."""
    conv = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )
    db.delete(conv)
    db.commit()
    return {"message": "Conversation deleted."}


@report_router.get("")
def list_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[dict]:
    """List exported reports owned by the user."""
    reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id)
        .order_by(Report.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": r.id,
            "title": r.title,
            "format": r.format,
            "dataset_id": r.dataset_id,
            "created_at": r.created_at.isoformat(),
        }
        for r in reports
    ]


@report_router.post("/export", status_code=status.HTTP_201_CREATED)
def export_report(
    payload: ReportExportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Generate and persist a downloadable CSV, JSON, or Markdown business report."""
    settings = get_settings()
    user_reports_dir = Path(settings.REPORTS_DIR) / current_user.id
    user_reports_dir.mkdir(parents=True, exist_ok=True)

    report_id = str(uuid4())
    ext = "md" if payload.format == "markdown" else payload.format
    file_path = user_reports_dir / f"{report_id}.{ext}"

    ds = None
    df = None
    anomalies = None
    if payload.dataset_id:
        ds = _get_owned_dataset(payload.dataset_id, current_user, db)
        df = load_dataframe_from_path(ds.storage_path, ds.encoding)
        if payload.include_anomalies:
            anomalies = detect_dataset_anomalies(df, method="hybrid")

    conv = None
    if payload.conversation_id:
        conv = (
            db.query(Conversation)
            .filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id,
            )
            .first()
        )

    if payload.format == "csv":
        if df is not None:
            df.to_csv(file_path, index=False)
        else:
            file_path.write_text("section,detail\nreport," + payload.title + "\n", encoding="utf-8")
    elif payload.format == "json":
        bundle = {
            "title": payload.title,
            "dataset": ds.profile_json if ds else None,
            "anomalies": anomalies,
            "conversation": [
                {"role": m.role, "content": m.content, "sql": m.sql_query}
                for m in (conv.messages if conv else [])
            ],
        }
        file_path.write_text(json.dumps(bundle, indent=2), encoding="utf-8")
    else:
        lines = [f"# {payload.title}", ""]
        if ds:
            lines.append(f"**Dataset:** {ds.original_filename} ({ds.row_count} rows, {ds.column_count} columns)")
            lines.append(f"**Data Quality Score:** {ds.quality_score}%")
            lines.append("")
        if anomalies:
            lines.append("## Anomaly Detection Summary")
            lines.append(anomalies["summary"])
            for rec in anomalies["flagged_records"][:10]:
                lines.append(f"- **Row {rec['row_index']} ({rec['severity'].upper()}):** {rec['explanation']}")
            lines.append("")
        if conv:
            lines.append("## Analytical Conversation")
            for m in conv.messages:
                lines.append(f"### {m.role.title()}")
                lines.append(m.content)
                if m.sql_query:
                    lines.append(f"```sql\n{m.sql_query}\n```")
                lines.append("")
        file_path.write_text("\n".join(lines), encoding="utf-8")

    rep = Report(
        id=report_id,
        user_id=current_user.id,
        dataset_id=ds.id if ds else None,
        title=payload.title,
        format=payload.format,
        file_path=str(file_path),
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)
    return {
        "id": rep.id,
        "title": rep.title,
        "format": rep.format,
        "created_at": rep.created_at.isoformat(),
    }


@report_router.get("/{report_id}/download")
def download_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Download a previously exported report owned by the current user."""
    rep = (
        db.query(Report)
        .filter(Report.id == report_id, Report.user_id == current_user.id)
        .first()
    )
    if not rep or not Path(rep.file_path).exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Report file not found."
        )
    ext = "md" if rep.format == "markdown" else rep.format
    safe_name = "".join(c if c.isalnum() or c in "-_" else "_" for c in rep.title)
    return FileResponse(path=rep.file_path, filename=f"{safe_name}.{ext}")
