"""Authentication endpoints: signup, login, demo guest access, Google OAuth, and password recovery."""

from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import re
import secrets
import smtplib
import uuid

import httpx
from fastapi import APIRouter, Depends, Header

from app.api.deps import (
    _row_to_user_public,
    get_current_user,
    get_jwt_secret,
    get_repository,
)
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import (
    create_access_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.database import WarRoomRepository
from app.schemas.auth import (
    AuthProvidersStatus,
    AuthResponse,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    LoginRequest,
    MessageResponse,
    ResetPasswordRequest,
    SignupRequest,
    UserPublic,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _issue_auth_response(user_row: dict, ttl_seconds: int = 86400) -> AuthResponse:
    user = _row_to_user_public(user_row)
    token = create_access_token(
        {
            "sub": user.user_id,
            "email": user.email,
            "username": user.username,
            "account_type": user.account_type,
            "is_demo": user.is_demo,
        },
        secret=get_jwt_secret(),
        ttl_seconds=ttl_seconds,
    )
    return AuthResponse(
        access_token=token,
        expires_in=ttl_seconds,
        user=user,
    )


@router.get("/providers", response_model=AuthProvidersStatus)
async def get_auth_providers() -> AuthProvidersStatus:
    """Return configured external auth/recovery capabilities without exposing secrets."""
    settings = get_settings()
    google_id = (settings.google_client_id or "").strip() or None
    smtp_ok = bool(
        (settings.smtp_host or "").strip()
        and (settings.smtp_user or "").strip()
        and settings.smtp_password
        and settings.smtp_password.get_secret_value().strip()
    )
    return AuthProvidersStatus(
        google_enabled=google_id is not None,
        google_client_id=google_id,
        smtp_configured=smtp_ok,
    )


@router.post("/signup", response_model=AuthResponse, status_code=201)
async def signup(
    payload: SignupRequest,
    repo: WarRoomRepository = Depends(get_repository),
) -> AuthResponse:
    """Register a new ClashForge AI commander account."""
    email = payload.email.strip().lower()
    username = payload.username.strip()
    full_name = payload.full_name.strip()

    if not _EMAIL_RE.match(email):
        raise AppError(422, "INVALID_EMAIL", "Please enter a valid email address.")
    if len(full_name) < 2:
        raise AppError(422, "INVALID_NAME", "Full name must be at least 2 characters.")
    if repo.get_user_by_email(email):
        raise AppError(409, "EMAIL_EXISTS", "An account with this email already exists.")
    if repo.get_user_by_username(username):
        raise AppError(409, "USERNAME_EXISTS", "This username is already taken.")

    user_row = repo.create_user(
        user_id=f"usr_{uuid.uuid4().hex[:12]}",
        full_name=full_name,
        username=username,
        email=email,
        password_hash=hash_password(payload.password),
        account_type="registered",
        is_demo=False,
        now_iso=_now_iso(),
    )
    return _issue_auth_response(user_row)


@router.post("/login", response_model=AuthResponse)
async def login(
    payload: LoginRequest,
    repo: WarRoomRepository = Depends(get_repository),
) -> AuthResponse:
    """Authenticate an existing commander using email and password."""
    email = payload.email.strip().lower()
    user_row = repo.get_user_by_email(email)
    if not user_row or user_row["is_demo"]:
        raise AppError(401, "INVALID_CREDENTIALS", "Invalid email address or password.")
    if not user_row["password_hash"]:
        raise AppError(
            401,
            "OAUTH_ACCOUNT",
            "This account uses Google Sign-In. Please continue with Google.",
        )
    if not verify_password(payload.password, user_row["password_hash"]):
        raise AppError(401, "INVALID_CREDENTIALS", "Invalid email address or password.")

    ttl = 14 * 86400 if payload.remember_me else 86400
    return _issue_auth_response(user_row, ttl_seconds=ttl)


@router.post("/demo", response_model=AuthResponse)
async def demo_login(repo: WarRoomRepository = Depends(get_repository)) -> AuthResponse:
    """Issue a scoped read-only guest session for the Demo Kingdom."""
    demo_row = repo.get_or_create_demo_user(_now_iso())
    return _issue_auth_response(demo_row, ttl_seconds=4 * 3600)


@router.post("/google", response_model=AuthResponse)
async def google_login(
    payload: GoogleAuthRequest,
    repo: WarRoomRepository = Depends(get_repository),
) -> AuthResponse:
    """Verify a Google Identity Services ID token against Google's tokeninfo endpoint."""
    settings = get_settings()
    client_id = (settings.google_client_id or "").strip()
    if not client_id:
        raise AppError(
            503,
            "GOOGLE_OAUTH_NOT_CONFIGURED",
            "Google Sign-In is not configured. Set GOOGLE_CLIENT_ID in .env to enable official Google OAuth.",
        )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": payload.credential},
            )
    except httpx.HTTPError as exc:
        raise AppError(502, "GOOGLE_AUTH_UNREACHABLE", f"Could not reach Google OAuth: {exc}") from exc

    if resp.status_code != 200:
        raise AppError(401, "GOOGLE_TOKEN_INVALID", "Google authentication token could not be verified.")

    info = resp.json()
    if info.get("aud") != client_id:
        raise AppError(401, "GOOGLE_AUDIENCE_MISMATCH", "Google token audience does not match this app.")
    if str(info.get("email_verified", "")).lower() != "true":
        raise AppError(401, "GOOGLE_EMAIL_UNVERIFIED", "Your Google account email is not verified.")

    sub = str(info.get("sub") or "")
    email = str(info.get("email") or "").strip().lower()
    full_name = str(info.get("name") or email.split("@")[0]).strip()[:80]
    if not sub or not email:
        raise AppError(401, "GOOGLE_PAYLOAD_INCOMPLETE", "Google profile did not include required fields.")

    user_row = repo.get_user_by_google_sub(sub) or repo.get_user_by_email(email)
    if not user_row:
        base_username = re.sub(r"[^a-zA-Z0-9_.-]", "", email.split("@")[0])[:20] or "chief"
        username = base_username
        while repo.get_user_by_username(username):
            username = f"{base_username}_{secrets.token_hex(2)}"
        user_row = repo.create_user(
            user_id=f"usr_{uuid.uuid4().hex[:12]}",
            full_name=full_name,
            username=username,
            email=email,
            password_hash=None,
            account_type="google",
            is_demo=False,
            google_sub=sub,
            now_iso=_now_iso(),
        )
    return _issue_auth_response(user_row, ttl_seconds=7 * 86400)


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(
    payload: ForgotPasswordRequest,
    repo: WarRoomRepository = Depends(get_repository),
) -> MessageResponse:
    """Send a single-use password reset link if SMTP delivery is configured."""
    settings = get_settings()
    smtp_host = (settings.smtp_host or "").strip()
    smtp_user = (settings.smtp_user or "").strip()
    smtp_pass = settings.smtp_password.get_secret_value().strip() if settings.smtp_password else ""
    if not smtp_host or not smtp_user or not smtp_pass:
        raise AppError(
            503,
            "SMTP_NOT_CONFIGURED",
            "Email recovery is not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM to .env.",
        )

    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise AppError(422, "INVALID_EMAIL", "Please enter a valid email address.")

    user_row = repo.get_user_by_email(email)
    if user_row and not user_row["is_demo"]:
        raw_token = secrets.token_urlsafe(32)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()
        repo.save_password_reset_token(
            token_hash=hash_token(raw_token),
            user_id=user_row["user_id"],
            expires_at=expires_at,
            now_iso=_now_iso(),
        )
        reset_url = f"{settings.frontend_base_url.rstrip('/')}/forgot-password?token={raw_token}"
        msg = EmailMessage()
        msg["Subject"] = "ClashForge AI · Password Reset"
        msg["From"] = (settings.smtp_from or smtp_user).strip()
        msg["To"] = email
        msg.set_content(
            f"Hello {user_row['full_name']},\n\n"
            f"Use this single-use link (valid for 30 minutes) to reset your ClashForge AI password:\n"
            f"{reset_url}\n\n"
            "If you did not request this, you can safely ignore this email."
        )
        try:
            with smtplib.SMTP(smtp_host, settings.smtp_port, timeout=12) as server:
                server.starttls()
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
        except Exception as exc:
            raise AppError(502, "SMTP_SEND_FAILED", f"Could not send recovery email: {exc}") from exc

    return MessageResponse(
        message="If an account matches that email, a password reset link has been sent."
    )


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(
    payload: ResetPasswordRequest,
    repo: WarRoomRepository = Depends(get_repository),
) -> MessageResponse:
    """Validate a single-use reset token and update the user's password."""
    token_row = repo.consume_password_reset_token(hash_token(payload.token.strip()))
    if not token_row:
        raise AppError(400, "INVALID_RESET_TOKEN", "This reset link is invalid or has already been used.")
    expires_at = datetime.fromisoformat(token_row["expires_at"])
    if expires_at < datetime.now(timezone.utc):
        raise AppError(400, "RESET_TOKEN_EXPIRED", "This reset link has expired. Request a new one.")

    repo.update_user_password(
        user_id=token_row["user_id"],
        password_hash=hash_password(payload.new_password),
        now_iso=_now_iso(),
    )
    return MessageResponse(message="Password updated successfully. You can now sign in.")


@router.get("/me", response_model=UserPublic)
async def me(user: UserPublic = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated commander profile."""
    return user


@router.post("/logout", response_model=MessageResponse)
async def logout(
    authorization: str | None = Header(default=None),
    repo: WarRoomRepository = Depends(get_repository),
) -> MessageResponse:
    """Revoke the active Bearer token."""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        if token:
            repo.revoke_token(hash_token(token), _now_iso())
    return MessageResponse(message="Signed out successfully.")
