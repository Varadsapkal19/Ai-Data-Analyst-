"""Controlled DuckDB SQL execution, validation, and visualization builder."""

import re
import time
from typing import Any, Dict, List, Optional, Tuple

import duckdb
import numpy as np
import pandas as pd
from fastapi import HTTPException, status

FORBIDDEN_SQL_KEYWORDS = re.compile(
    r"\b("
    r"INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|"
    r"ATTACH|DETACH|COPY|EXPORT|IMPORT|PRAGMA|CALL|LOAD|INSTALL|"
    r"VACUUM|GRANT|REVOKE|EXECUTE|READ_CSV|READ_CSV_AUTO|READ_PARQUET|"
    r"READ_JSON|GLOB|SYSTEM|SHELL"
    r")\b",
    re.IGNORECASE,
)


def validate_sql_query(sql: str) -> str:
    """Validate that SQL is a single read-only SELECT/WITH statement."""
    cleaned = sql.strip()
    # Strip trailing semicolon if present
    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].strip()

    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SQL query cannot be empty.",
        )

    # Disallow multiple statements
    if ";" in cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Multiple SQL statements are not permitted.",
        )

    # Remove SQL line comments and block comments before checking
    no_comments = re.sub(r"--[^\n]*", " ", cleaned)
    no_comments = re.sub(r"/\*.*?\*/", " ", no_comments, flags=re.DOTALL).strip()

    upper_start = no_comments.lstrip().upper()
    if not (upper_start.startswith("SELECT") or upper_start.startswith("WITH")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only read-only SELECT or WITH queries are permitted.",
        )

    match = FORBIDDEN_SQL_KEYWORDS.search(no_comments)
    if match:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Forbidden SQL keyword detected: '{match.group(1).upper()}'.",
        )

    return cleaned


def _json_safe_records(df: pd.DataFrame, limit: int = 1000) -> List[Dict[str, Any]]:
    """Convert DataFrame rows into JSON-serializable dictionaries."""
    capped = df.head(limit).copy()
    for col in capped.columns:
        if pd.api.types.is_datetime64_any_dtype(capped[col]):
            capped[col] = capped[col].dt.strftime("%Y-%m-%d %H:%M:%S")
    capped = capped.replace({np.nan: None, np.inf: None, -np.inf: None})
    records = capped.to_dict(orient="records")
    # Ensure numpy scalars become native Python types
    safe_records: List[Dict[str, Any]] = []
    for row in records:
        safe_row: Dict[str, Any] = {}
        for k, v in row.items():
            if isinstance(v, (np.integer,)):
                safe_row[str(k)] = int(v)
            elif isinstance(v, (np.floating,)):
                safe_row[str(k)] = round(float(v), 4)
            elif isinstance(v, (np.bool_,)):
                safe_row[str(k)] = bool(v)
            else:
                safe_row[str(k)] = v
        safe_records.append(safe_row)
    return safe_records


def execute_duckdb_sql(
    sql: str,
    tables: Dict[str, pd.DataFrame],
    limit: int = 1000,
) -> Tuple[List[Dict[str, Any]], List[str], float]:
    """Execute validated read-only SQL against registered DataFrames in DuckDB."""
    validated_sql = validate_sql_query(sql)
    start = time.perf_counter()

    con = duckdb.connect(database=":memory:")
    try:
        # Restrict external file access in DuckDB
        con.execute("SET enable_external_access = false;")
        for table_name, df in tables.items():
            con.register(table_name, df)

        result_df = con.execute(validated_sql).fetchdf()
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        records = _json_safe_records(result_df, limit=limit)
        columns = [str(c) for c in result_df.columns]
        return records, columns, elapsed_ms
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"SQL execution error: {exc}",
        ) from exc
    finally:
        con.close()


def build_visualization(
    df: pd.DataFrame,
    chart_type: str,
    x_col: str,
    y_col: Optional[str] = None,
    aggregation: str = "sum",
    limit: int = 50,
) -> Dict[str, Any]:
    """Build deterministic chart data for the Visualization Studio."""
    if x_col not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Column '{x_col}' not found in dataset.",
        )
    if y_col and y_col not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Column '{y_col}' not found in dataset.",
        )

    if chart_type == "histogram":
        series = pd.to_numeric(df[x_col], errors="coerce").dropna()
        if series.empty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Column '{x_col}' must be numeric for a histogram.",
            )
        counts, bin_edges = np.histogram(series, bins=min(15, max(5, len(series.unique()))))
        data = [
            {
                "bin": f"{round(float(bin_edges[i]), 2)} - {round(float(bin_edges[i + 1]), 2)}",
                "count": int(counts[i]),
            }
            for i in range(len(counts))
        ]
        return {
            "type": "histogram",
            "title": f"Distribution of {x_col}",
            "x_key": "bin",
            "y_keys": ["count"],
            "x_label": x_col,
            "y_label": "Frequency",
            "data": data,
        }

    if chart_type == "scatter":
        if not y_col:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Scatter plot requires both X and Y columns.",
            )
        sub = df[[x_col, y_col]].dropna().head(limit * 4)
        sub[x_col] = pd.to_numeric(sub[x_col], errors="coerce")
        sub[y_col] = pd.to_numeric(sub[y_col], errors="coerce")
        sub = sub.dropna()
        return {
            "type": "scatter",
            "title": f"{y_col} vs {x_col}",
            "x_key": x_col,
            "y_keys": [y_col],
            "x_label": x_col,
            "y_label": y_col,
            "data": _json_safe_records(sub, limit=limit * 4),
        }

    # Bar, Line, Pie
    if aggregation == "count" or not y_col:
        grouped = (
            df.groupby(x_col, dropna=False)
            .size()
            .reset_index(name="count")
            .sort_values("count", ascending=False)
            .head(limit)
        )
        y_key = "count"
    else:
        work = df[[x_col, y_col]].copy()
        work[y_col] = pd.to_numeric(work[y_col], errors="coerce")
        work = work.dropna(subset=[y_col])
        if aggregation == "raw":
            grouped = work.head(limit)
        else:
            agg_map = {
                "sum": "sum",
                "mean": "mean",
                "min": "min",
                "max": "max",
            }
            grouped = (
                work.groupby(x_col, dropna=False)[y_col]
                .agg(agg_map.get(aggregation, "sum"))
                .reset_index()
            )
            if chart_type != "line":
                grouped = grouped.sort_values(y_col, ascending=False)
            else:
                grouped = grouped.sort_values(x_col, ascending=True)
            grouped = grouped.head(limit)
        y_key = y_col

    return {
        "type": chart_type,
        "title": f"{y_key} by {x_col}" if y_col else f"Count by {x_col}",
        "x_key": x_col,
        "y_keys": [y_key],
        "x_label": x_col,
        "y_label": y_key,
        "data": _json_safe_records(grouped, limit=limit),
    }
