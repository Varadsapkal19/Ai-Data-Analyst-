"""FastAPI application entrypoint."""

from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.analytics import router as analytics_router
from app.api.auth import router as auth_router
from app.api.datasets import router as datasets_router
from app.api.features import (
    anomaly_router,
    conv_router,
    report_router,
    viz_router,
)
from app.core.config import get_settings
from app.core.logging import logger
from app.database.seed import seed_demo_account
from app.database.session import SessionLocal, init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize storage directories and database schema on startup."""
    settings = get_settings()
    settings.ensure_directories()
    init_db()
    with SessionLocal() as db:
        seed_demo_account(db)
    logger.info(f"Application started in {settings.APP_ENV} mode.")
    yield


settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if not settings.is_production else None,
    redoc_url="/redoc" if not settings.is_production else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach baseline HTTP security headers and request correlation ID."""
    request_id = str(uuid4())[:8]
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Request-ID"] = request_id
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    """Prevent internal stack traces from leaking to clients."""
    logger.error(f"Unhandled error: {type(exc).__name__}: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal error occurred."},
    )


@app.get(f"{settings.API_V1_PREFIX}/health", tags=["System"])
def health_check() -> dict:
    """Return service health and active AI provider mode."""
    return {
        "status": "ok",
        "database": "connected",
        "ai_provider": "gemini" if settings.GEMINI_API_KEY else "deterministic-fallback",
    }


app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
app.include_router(datasets_router, prefix=settings.API_V1_PREFIX)
app.include_router(analytics_router, prefix=settings.API_V1_PREFIX)
app.include_router(viz_router, prefix=settings.API_V1_PREFIX)
app.include_router(anomaly_router, prefix=settings.API_V1_PREFIX)
app.include_router(conv_router, prefix=settings.API_V1_PREFIX)
app.include_router(report_router, prefix=settings.API_V1_PREFIX)
