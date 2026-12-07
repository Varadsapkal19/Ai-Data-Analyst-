"""Dataset upload, profiling, quality check, and management endpoints."""

from pathlib import Path
from typing import List
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth.security import get_current_user
from app.core.config import get_settings
from app.core.logging import logger
from app.database.session import get_db
from app.datasets.profiler import (
    detect_compatible_joins,
    detect_encoding_and_parse,
    get_preview_rows,
    load_dataframe_from_path,
    profile_dataframe,
)
from app.models.models import Dataset, User
from app.schemas.schemas import CompatibilityRequest, DatasetDetail, DatasetSummary

router = APIRouter(prefix="/datasets", tags=["Datasets"])


@router.post(
    "/upload",
    response_model=List[DatasetSummary],
    status_code=status.HTTP_201_CREATED,
)
async def upload_datasets(
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dataset]:
    """Upload, validate, store, and profile one or multiple CSV files."""
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one CSV file must be provided.",
        )

    settings = get_settings()
    user_dir = Path(settings.UPLOAD_DIR) / current_user.id
    user_dir.mkdir(parents=True, exist_ok=True)

    created_datasets: List[Dataset] = []

    for upload in files:
        original_name = Path(upload.filename or "dataset.csv").name
        if not original_name.lower().endswith(".csv"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type for '{original_name}'. Only .csv files are allowed.",
            )

        raw_bytes = await upload.read()
        if len(raw_bytes) > settings.max_upload_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File '{original_name}' exceeds {settings.MAX_UPLOAD_SIZE_MB} MB limit.",
            )

        df, encoding = detect_encoding_and_parse(raw_bytes, original_name)
        profile = profile_dataframe(df)

        dataset_id = str(uuid4())
        storage_path = user_dir / f"{dataset_id}.csv"
        storage_path.write_bytes(raw_bytes)

        ds = Dataset(
            id=dataset_id,
            user_id=current_user.id,
            name=Path(original_name).stem[:160],
            original_filename=original_name,
            storage_path=str(storage_path),
            file_size_bytes=len(raw_bytes),
            encoding=encoding,
            row_count=profile["row_count"],
            column_count=profile["column_count"],
            quality_score=profile["quality_score"],
            profile_json=profile,
        )
        db.add(ds)
        created_datasets.append(ds)

    db.commit()
    for ds in created_datasets:
        db.refresh(ds)
    logger.info(
        f"Uploaded {len(created_datasets)} dataset(s) for user_id={current_user.id}"
    )
    return created_datasets


@router.get("", response_model=List[DatasetSummary])
def list_datasets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dataset]:
    """List all datasets owned by the current user."""
    return (
        db.query(Dataset)
        .filter(Dataset.user_id == current_user.id)
        .order_by(Dataset.created_at.desc())
        .all()
    )


@router.get("/{dataset_id}", response_model=DatasetDetail)
def get_dataset_detail(
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DatasetDetail:
    """Get dataset metadata, statistical profile, and data preview."""
    ds = (
        db.query(Dataset)
        .filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id)
        .first()
    )
    if not ds:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found."
        )

    df = load_dataframe_from_path(ds.storage_path, ds.encoding)
    preview = get_preview_rows(df, limit=30)

    return DatasetDetail(
        id=ds.id,
        name=ds.name,
        original_filename=ds.original_filename,
        file_size_bytes=ds.file_size_bytes,
        encoding=ds.encoding,
        row_count=ds.row_count,
        column_count=ds.column_count,
        quality_score=ds.quality_score,
        created_at=ds.created_at,
        profile_json=ds.profile_json,
        preview_rows=preview,
    )


@router.get("/{dataset_id}/quality")
def get_dataset_quality(
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return data quality metrics and warnings for a dataset."""
    ds = (
        db.query(Dataset)
        .filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id)
        .first()
    )
    if not ds:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found."
        )
    profile = ds.profile_json or {}
    return {
        "dataset_id": ds.id,
        "name": ds.name,
        "quality_score": ds.quality_score,
        "row_count": ds.row_count,
        "duplicate_rows": profile.get("duplicate_rows", 0),
        "total_missing_cells": profile.get("total_missing_cells", 0),
        "warnings": profile.get("warnings", []),
        "columns": profile.get("columns", []),
    }


@router.post("/check-compatibility")
def check_multi_file_compatibility(
    payload: CompatibilityRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Identify compatible join columns across selected user datasets."""
    datasets = (
        db.query(Dataset)
        .filter(
            Dataset.id.in_(payload.dataset_ids),
            Dataset.user_id == current_user.id,
        )
        .all()
    )
    if len(datasets) != len(set(payload.dataset_ids)):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more datasets were not found.",
        )
    meta = [(d.id, d.name, d.profile_json or {}) for d in datasets]
    return detect_compatible_joins(meta)


@router.delete("/{dataset_id}")
def delete_dataset(
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a dataset record and its isolated CSV file."""
    ds = (
        db.query(Dataset)
        .filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id)
        .first()
    )
    if not ds:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found."
        )

    path = Path(ds.storage_path)
    if path.exists():
        path.unlink(missing_ok=True)

    db.delete(ds)
    db.commit()
    return {"message": "Dataset deleted."}
