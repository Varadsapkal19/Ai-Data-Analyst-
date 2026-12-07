"""CSV validation, encoding detection, dataset profiling, and multi-file join analysis."""

import io
import re
from pathlib import Path
from typing import Any, Dict, List, Tuple

import chardet
import numpy as np
import pandas as pd
from fastapi import HTTPException, status


def sanitize_table_name(filename: str) -> str:
    """Convert filename into a safe SQL identifier for DuckDB table registration."""
    stem = Path(filename).stem.lower()
    cleaned = re.sub(r"[^a-z0-9_]", "_", stem)
    cleaned = re.sub(r"_+", "_", cleaned).strip("_")
    if not cleaned or cleaned[0].isdigit():
        cleaned = f"t_{cleaned}" if cleaned else "dataset"
    return cleaned[:48]


def detect_encoding_and_parse(raw_bytes: bytes, filename: str) -> Tuple[pd.DataFrame, str]:
    """Validate raw CSV bytes, detect encoding, and parse into a Pandas DataFrame."""
    if not raw_bytes or len(raw_bytes.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File '{filename}' is empty.",
        )

    # Reject obvious binary payloads (null bytes)
    if b"\x00" in raw_bytes[:8192]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File '{filename}' appears to be binary rather than a valid CSV.",
        )

    detected = chardet.detect(raw_bytes[:65536])
    encoding = detected.get("encoding") or "utf-8"

    df = None
    last_err = None
    for enc in [encoding, "utf-8", "utf-8-sig", "latin-1"]:
        try:
            text = raw_bytes.decode(enc)
            df = pd.read_csv(io.StringIO(text))
            encoding = enc
            break
        except Exception as exc:
            last_err = exc

    if df is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse '{filename}' as CSV: {last_err}",
        )

    if df.empty or len(df.columns) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File '{filename}' contains no data rows or columns.",
        )

    if len(df.columns) > 200:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File '{filename}' exceeds the maximum of 200 columns.",
        )

    # Normalize whitespace in column names
    df.columns = [str(c).strip() for c in df.columns]
    return df, encoding


def load_dataframe_from_path(storage_path: str, encoding: str = "utf-8") -> pd.DataFrame:
    """Load a stored CSV file into a DataFrame with date-column inference."""
    df = pd.read_csv(storage_path, encoding=encoding)
    df.columns = [str(c).strip() for c in df.columns]
    return df


def _is_date_series(series: pd.Series) -> bool:
    """Heuristically determine if an object/string series represents dates."""
    if pd.api.types.is_datetime64_any_dtype(series):
        return True
    if series.dtype != object:
        return False
    non_null = series.dropna().astype(str).head(50)
    if non_null.empty:
        return False
    # Avoid treating pure numbers as dates
    if non_null.str.match(r"^-?\d+(\.\d+)?$").all():
        return False
    try:
        parsed = pd.to_datetime(non_null, errors="coerce", format="mixed")
        return parsed.notna().mean() >= 0.8
    except Exception:
        return False


def profile_dataframe(df: pd.DataFrame) -> Dict[str, Any]:
    """Compute comprehensive statistical profile and data quality metrics."""
    row_count = int(len(df))
    col_count = int(len(df.columns))
    duplicate_rows = int(df.duplicated().sum())

    numeric_cols: List[str] = []
    categorical_cols: List[str] = []
    date_cols: List[str] = []
    columns_info: List[Dict[str, Any]] = []
    total_missing = 0

    for col in df.columns:
        series = df[col]
        missing_count = int(series.isna().sum())
        total_missing += missing_count
        missing_pct = round((missing_count / row_count) * 100, 2) if row_count else 0.0
        unique_count = int(series.nunique(dropna=True))

        col_entry: Dict[str, Any] = {
            "name": col,
            "dtype": str(series.dtype),
            "missing_count": missing_count,
            "missing_pct": missing_pct,
            "unique_count": unique_count,
        }

        if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
            col_entry["kind"] = "numeric"
            numeric_cols.append(col)
            clean = series.dropna()
            if not clean.empty:
                col_entry["stats"] = {
                    "min": round(float(clean.min()), 4),
                    "max": round(float(clean.max()), 4),
                    "mean": round(float(clean.mean()), 4),
                    "median": round(float(clean.median()), 4),
                    "std": round(float(clean.std(ddof=1)) if len(clean) > 1 else 0.0, 4),
                    "q1": round(float(clean.quantile(0.25)), 4),
                    "q3": round(float(clean.quantile(0.75)), 4),
                    "sum": round(float(clean.sum()), 4),
                }
        elif _is_date_series(series):
            col_entry["kind"] = "date"
            date_cols.append(col)
            parsed = pd.to_datetime(series, errors="coerce", format="mixed").dropna()
            if not parsed.empty:
                col_entry["date_range"] = {
                    "min": parsed.min().strftime("%Y-%m-%d"),
                    "max": parsed.max().strftime("%Y-%m-%d"),
                }
        else:
            col_entry["kind"] = "categorical"
            categorical_cols.append(col)
            top_vals = series.dropna().astype(str).value_counts().head(8)
            col_entry["top_values"] = [
                {"value": str(k)[:80], "count": int(v)} for k, v in top_vals.items()
            ]

        columns_info.append(col_entry)

    total_cells = max(row_count * col_count, 1)
    completeness_ratio = 1.0 - (total_missing / total_cells)
    uniqueness_ratio = 1.0 - (duplicate_rows / max(row_count, 1))
    quality_score = round(max(0.0, min(100.0, (completeness_ratio * 0.7 + uniqueness_ratio * 0.3) * 100)), 1)

    warnings: List[str] = []
    if duplicate_rows > 0:
        warnings.append(f"{duplicate_rows} duplicate row(s) detected.")
    for c in columns_info:
        if c["missing_pct"] > 10.0:
            warnings.append(f"Column '{c['name']}' has {c['missing_pct']}% missing values.")

    return {
        "row_count": row_count,
        "column_count": col_count,
        "duplicate_rows": duplicate_rows,
        "total_missing_cells": total_missing,
        "quality_score": quality_score,
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "date_columns": date_cols,
        "columns": columns_info,
        "warnings": warnings,
    }


def get_preview_rows(df: pd.DataFrame, limit: int = 25) -> List[Dict[str, Any]]:
    """Return JSON-safe preview rows from a DataFrame."""
    head = df.head(limit).replace({np.nan: None})
    return head.to_dict(orient="records")


def detect_compatible_joins(datasets_meta: List[Tuple[str, str, Dict[str, Any]]]) -> Dict[str, Any]:
    """Identify shared column names across multiple datasets for safe multi-file joins."""
    if len(datasets_meta) < 2:
        return {"compatible": False, "shared_columns": [], "suggestions": []}

    col_sets = []
    for ds_id, ds_name, profile in datasets_meta:
        cols = {c["name"] for c in profile.get("columns", [])}
        col_sets.append((ds_id, ds_name, cols))

    shared = set.intersection(*(c[2] for c in col_sets)) if col_sets else set()
    suggestions = []
    for col in sorted(shared):
        suggestions.append(
            {
                "join_column": col,
                "datasets": [c[1] for c in col_sets],
                "sql_hint": f"JOIN on `{col}` across {', '.join(c[1] for c in col_sets)}",
            }
        )

    return {
        "compatible": len(shared) > 0,
        "shared_columns": sorted(shared),
        "suggestions": suggestions,
        "warning": None
        if shared
        else "No common join columns detected across selected datasets. Cross-dataset queries will analyze them independently unless a matching key exists.",
    }
