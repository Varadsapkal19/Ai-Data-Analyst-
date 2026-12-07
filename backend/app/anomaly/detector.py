"""Statistical (IQR) and ML (Isolation Forest) anomaly detection with explanations."""

from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest


def detect_dataset_anomalies(
    df: pd.DataFrame,
    method: str = "hybrid",
    columns: Optional[List[str]] = None,
    contamination: float = 0.05,
) -> Dict[str, Any]:
    """
    Detect statistical anomalies (IQR + Isolation Forest) and business-rule anomalies
    (e.g., negative values in revenue/price/quantity columns), returning clear
    per-record explanations and severity ratings.
    """
    numeric_cols = [
        c
        for c in df.columns
        if pd.api.types.is_numeric_dtype(df[c]) and not pd.api.types.is_bool_dtype(df[c])
    ]
    # Exclude pure ID-like monotonic columns if user didn't specify
    if columns:
        target_cols = [c for c in columns if c in numeric_cols]
    else:
        target_cols = [
            c
            for c in numeric_cols
            if not c.lower().endswith("_id") and c.lower() != "id"
        ]
        if not target_cols:
            target_cols = numeric_cols

    if not target_cols:
        return {
            "method": method,
            "analyzed_columns": [],
            "total_rows": int(len(df)),
            "total_flagged": 0,
            "statistical_count": 0,
            "business_rule_count": 0,
            "flagged_records": [],
            "summary": "No numeric columns were available for anomaly detection.",
        }

    row_flags: Dict[int, Dict[str, Any]] = {}

    def _ensure_entry(idx: int) -> Dict[str, Any]:
        if idx not in row_flags:
            raw_row = df.iloc[idx].replace({np.nan: None}).to_dict()
            clean_row = {
                str(k): (
                    int(v)
                    if isinstance(v, np.integer)
                    else round(float(v), 4)
                    if isinstance(v, np.floating)
                    else v
                )
                for k, v in raw_row.items()
            }
            row_flags[idx] = {
                "row_index": int(idx),
                "record": clean_row,
                "anomaly_score": 0.0,
                "severity": "low",
                "categories": set(),
                "reasons": [],
            }
        return row_flags[idx]

    # 1. Business-rule checks (distinct from statistical outliers)
    positive_expected_hints = ("revenue", "sales", "price", "amount", "quantity", "qty", "cost")
    for col in target_cols:
        col_lower = col.lower()
        if any(h in col_lower for h in positive_expected_hints):
            neg_mask = pd.to_numeric(df[col], errors="coerce") < 0
            for idx in df.index[neg_mask]:
                val = float(df.loc[idx, col])
                entry = _ensure_entry(int(idx))
                entry["categories"].add("business_rule")
                entry["severity"] = "high"
                entry["anomaly_score"] = max(entry["anomaly_score"], 0.95)
                entry["reasons"].append(
                    f"Business Rule Alert: '{col}' has a negative value ({val:,.2f}), which may indicate a refund, data entry error, or reversal."
                )

    # 2. IQR Statistical Detection
    if method in ("iqr", "hybrid"):
        for col in target_cols:
            series = pd.to_numeric(df[col], errors="coerce")
            clean = series.dropna()
            if len(clean) < 4:
                continue
            q1 = float(clean.quantile(0.25))
            q3 = float(clean.quantile(0.75))
            iqr = q3 - q1
            if iqr <= 0:
                continue
            lower_15 = q1 - 1.5 * iqr
            upper_15 = q3 + 1.5 * iqr
            lower_30 = q1 - 3.0 * iqr
            upper_30 = q3 + 3.0 * iqr
            median = float(clean.median())

            outlier_mask = (series < lower_15) | (series > upper_15)
            for idx in df.index[outlier_mask.fillna(False)]:
                val = float(series.loc[idx])
                entry = _ensure_entry(int(idx))
                entry["categories"].add("statistical_iqr")
                is_extreme = val < lower_30 or val > upper_30
                score = 0.9 if is_extreme else 0.65
                entry["anomaly_score"] = max(entry["anomaly_score"], score)
                if is_extreme:
                    entry["severity"] = "high"
                elif entry["severity"] != "high":
                    entry["severity"] = "medium"

                direction = "above" if val > upper_15 else "below"
                bound = upper_15 if val > upper_15 else lower_15
                entry["reasons"].append(
                    f"Statistical Outlier (IQR): '{col}' = {val:,.2f} is {direction} the normal range "
                    f"[{lower_15:,.2f}, {upper_15:,.2f}] (median {median:,.2f}; threshold {bound:,.2f})."
                )

    # 3. Isolation Forest Multivariate Detection
    if method in ("isolation_forest", "hybrid") and len(df) >= 10:
        feat_df = df[target_cols].apply(pd.to_numeric, errors="coerce")
        feat_df = feat_df.fillna(feat_df.median(numeric_only=True)).fillna(0.0)
        iso = IsolationForest(
            contamination=contamination,
            random_state=42,
            n_estimators=100,
        )
        preds = iso.fit_predict(feat_df)
        scores = -iso.decision_function(feat_df)  # Higher = more anomalous

        for pos, pred in enumerate(preds):
            if pred == -1:
                idx = int(df.index[pos])
                entry = _ensure_entry(idx)
                entry["categories"].add("statistical_ml")
                norm_score = round(min(0.99, max(0.5, float(scores[pos]) + 0.5)), 3)
                entry["anomaly_score"] = max(entry["anomaly_score"], norm_score)
                if entry["severity"] == "low":
                    entry["severity"] = "medium"
                entry["reasons"].append(
                    f"Multivariate Outlier (Isolation Forest): Record exhibits an unusual combination across [{', '.join(target_cols)}] (anomaly score {norm_score:.2f})."
                )

    flagged_list = []
    statistical_count = 0
    business_rule_count = 0

    for entry in sorted(
        row_flags.values(), key=lambda x: x["anomaly_score"], reverse=True
    )[:100]:
        cats = sorted(entry["categories"])
        if any(c.startswith("statistical") for c in cats):
            statistical_count += 1
        if "business_rule" in cats:
            business_rule_count += 1

        flagged_list.append(
            {
                "row_index": entry["row_index"],
                "severity": entry["severity"],
                "anomaly_score": round(entry["anomaly_score"], 3),
                "categories": cats,
                "explanation": " ".join(entry["reasons"]),
                "record": entry["record"],
            }
        )

    return {
        "method": method,
        "analyzed_columns": target_cols,
        "total_rows": int(len(df)),
        "total_flagged": len(flagged_list),
        "statistical_count": statistical_count,
        "business_rule_count": business_rule_count,
        "flagged_records": flagged_list,
        "summary": (
            f"Analyzed {len(df)} rows across {len(target_cols)} numeric column(s). "
            f"Flagged {len(flagged_list)} record(s): {statistical_count} statistical outlier(s) "
            f"and {business_rule_count} business-rule alert(s)."
        ),
    }
