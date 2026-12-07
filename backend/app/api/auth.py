"""Authentication and user session management endpoints."""

from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.auth.security import (
    clear_auth_cookies,
    create_access_token,
    generate_opaque_token,
    get_current_user,
    hash_password,
    hash_token,
    set_auth_cookies,
    verify_password,
)
from app.core.config import get_settings
from app.core.logging import logger
from app.core.rate_limit import rate_limit_dependency
from app.database.session import get_db
from app.models.models import PasswordResetToken, User, UserSession
from app.schemas.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    SessionResponse,
    UserResponse,
    UserUpdateRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes from SQLite to UTC-aware."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_dependency("auth_register", max_requests=10, window_seconds=60))],
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> User:
    """Register a new user account and issue initial session cookies."""
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.flush()

    settings = get_settings()
    raw_refresh = generate_opaque_token()
    session_row = UserSession(
        user_id=user.id,
        refresh_token_hash=hash_token(raw_refresh),
        user_agent=(request.headers.get("user-agent") or "Unknown")[:250],
        ip_address=request.client.host if request.client else "Unknown",
        expires_at=datetime.now(timezone.utc)
        + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session_row)
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id)
    set_auth_cookies(response, access_token, raw_refresh, remember_me=True)
    logger.info(f"User registered: user_id={user.id}")
    return user


@router.post(
    "/login",
    response_model=UserResponse,
    dependencies=[Depends(rate_limit_dependency("auth_login", max_requests=15, window_seconds=60))],
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> User:
    """Authenticate user with email and password, issuing HttpOnly cookies."""
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    settings = get_settings()
    raw_refresh = generate_opaque_token()
    session_row = UserSession(
        user_id=user.id,
        refresh_token_hash=hash_token(raw_refresh),
        user_agent=(request.headers.get("user-agent") or "Unknown")[:250],
        ip_address=request.client.host if request.client else "Unknown",
        expires_at=datetime.now(timezone.utc)
        + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session_row)
    db.commit()

    access_token = create_access_token(user.id)
    set_auth_cookies(response, access_token, raw_refresh, remember_me=payload.remember_me)
    logger.info(f"User logged in: user_id={user.id}")
    return user


@router.post("/logout")
def logout(
    response: Response,
    refresh_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(get_db),
) -> dict:
    """Revoke current refresh session and clear authentication cookies."""
    if refresh_token:
        token_digest = hash_token(refresh_token)
        session_row = (
            db.query(UserSession)
            .filter(UserSession.refresh_token_hash == token_digest)
            .first()
        )
        if session_row:
            session_row.revoked = True
            db.commit()
    clear_auth_cookies(response)
    return {"message": "Logged out successfully."}


@router.post("/refresh", response_model=UserResponse)
def refresh_session(
    request: Request,
    response: Response,
    refresh_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Rotate refresh token and issue a fresh access token."""
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing.",
        )
    token_digest = hash_token(refresh_token)
    session_row = (
        db.query(UserSession)
        .filter(
            UserSession.refresh_token_hash == token_digest,
            UserSession.revoked.is_(False),
        )
        .first()
    )
    if not session_row or _ensure_utc(session_row.expires_at) < datetime.now(timezone.utc):
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session expired or revoked.",
        )

    user = (
        db.query(User)
        .filter(User.id == session_row.user_id, User.is_active.is_(True))
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    session_row.revoked = True
    settings = get_settings()
    new_raw_refresh = generate_opaque_token()
    new_session = UserSession(
        user_id=user.id,
        refresh_token_hash=hash_token(new_raw_refresh),
        user_agent=(request.headers.get("user-agent") or "Unknown")[:250],
        ip_address=request.client.host if request.client else "Unknown",
        expires_at=datetime.now(timezone.utc)
        + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(new_session)
    db.commit()

    set_auth_cookies(response, create_access_token(user.id), new_raw_refresh, remember_me=True)
    return user


@router.post(
    "/forgot-password",
    dependencies=[Depends(rate_limit_dependency("auth_forgot", max_requests=5, window_seconds=60))],
)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> dict:
    """Create a single-use password reset token if the email exists."""
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    settings = get_settings()
    dev_token = None
    if user:
        raw_token = generate_opaque_token()
        reset_row = PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
        )
        db.add(reset_row)
        db.commit()
        logger.info(f"Password reset token issued for user_id={user.id}")
        if not settings.is_production:
            dev_token = raw_token

    resp: dict = {
        "message": "If an account exists for that email, a password reset link has been issued."
    }
    if dev_token:
        resp["dev_reset_token"] = dev_token
    return resp


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict:
    """Reset user password using a valid, unexpired reset token."""
    token_digest = hash_token(payload.token)
    reset_row = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.token_hash == token_digest,
            PasswordResetToken.used.is_(False),
        )
        .first()
    )
    if not reset_row or _ensure_utc(reset_row.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    user = db.query(User).filter(User.id == reset_row.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    reset_row.used = True
    # Revoke all existing sessions on password reset
    db.query(UserSession).filter(UserSession.user_id == user.id).update({"revoked": True})
    db.commit()
    logger.info(f"Password reset completed for user_id={user.id}")
    return {"message": "Password updated successfully. Please sign in again."}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    """Return current authenticated user profile."""
    return current_user


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    """Update authenticated user's name or password."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    if payload.new_password is not None:
        if not payload.current_password or not verify_password(
            payload.current_password, current_user.password_hash
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect.",
            )
        current_user.password_hash = hash_password(payload.new_password)

    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/sessions", response_model=List[SessionResponse])
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[UserSession]:
    """List recent sessions for the current user."""
    return (
        db.query(UserSession)
        .filter(UserSession.user_id == current_user.id)
        .order_by(UserSession.created_at.desc())
        .limit(20)
        .all()
    )


@router.delete("/sessions/{session_id}")
def revoke_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Revoke a specific session owned by the current user."""
    session_row = (
        db.query(UserSession)
        .filter(UserSession.id == session_id, UserSession.user_id == current_user.id)
        .first()
    )
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    session_row.revoked = True
    db.commit()
    return {"message": "Session revoked."}
