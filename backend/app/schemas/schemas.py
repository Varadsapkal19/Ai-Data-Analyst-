"""Pydantic v2 request and response schemas."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# --- Auth Schemas ---
class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter.")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain at least one lowercase letter.")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)
    remember_me: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        return RegisterRequest.validate_password_strength(v)


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    current_password: Optional[str] = None
    new_password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    full_name: str
    is_active: bool
    created_at: datetime


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_agent: str
    ip_address: str
    expires_at: datetime
    revoked: bool
    created_at: datetime


# --- Dataset Schemas ---
class DatasetSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    original_filename: str
    file_size_bytes: int
    encoding: str
    row_count: int
    column_count: int
    quality_score: float
    created_at: datetime


class DatasetDetail(DatasetSummary):
    profile_json: Dict[str, Any]
    preview_rows: List[Dict[str, Any]] = []


class CompatibilityRequest(BaseModel):
    dataset_ids: List[str] = Field(min_length=2)


# --- Analytics & Agent Schemas ---
class AnalyticsQueryRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    dataset_ids: List[str] = Field(min_length=1)
    conversation_id: Optional[str] = None


class SqlExecuteRequest(BaseModel):
    dataset_ids: List[str] = Field(min_length=1)
    sql_query: str = Field(min_length=6, max_length=5000)


class ChartSpec(BaseModel):
    type: Literal["bar", "line", "pie", "scatter", "histogram", "table"]
    title: str
    x_key: Optional[str] = None
    y_keys: List[str] = []
    x_label: Optional[str] = None
    y_label: Optional[str] = None
    data: List[Dict[str, Any]] = []


class AnalyticsQueryResponse(BaseModel):
    conversation_id: str
    message_id: str
    answer: str
    insights: List[str] = []
    reasoning: str
    sql_query: Optional[str] = None
    pandas_code: Optional[str] = None
    chart: Optional[ChartSpec] = None
    data_preview: List[Dict[str, Any]] = []
    execution_time_ms: float
    provider: str


# --- Visualization Studio ---
class VisualizationRequest(BaseModel):
    dataset_id: str
    chart_type: Literal["bar", "line", "pie", "scatter", "histogram"]
    x_col: str
    y_col: Optional[str] = None
    aggregation: Literal["sum", "mean", "count", "min", "max", "raw"] = "sum"
    limit: int = Field(default=50, ge=1, le=500)


# --- Anomaly Detection ---
class AnomalyDetectRequest(BaseModel):
    dataset_id: str
    method: Literal["hybrid", "iqr", "isolation_forest"] = "hybrid"
    columns: Optional[List[str]] = None
    contamination: float = Field(default=0.05, ge=0.01, le=0.25)


# --- Reports ---
class ReportExportRequest(BaseModel):
    dataset_id: Optional[str] = None
    title: str = Field(min_length=2, max_length=200)
    format: Literal["csv", "json", "markdown"] = "markdown"
    include_anomalies: bool = True
    conversation_id: Optional[str] = None
