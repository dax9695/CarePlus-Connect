"""Security, bcrypt password hashing, server-side sessions, RBAC, and audit helpers."""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
from datetime import timedelta
from typing import Callable, Optional

import bcrypt
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from database import get_db
from models import AuditLog, Notification, User, UserSession, utc_now

SESSION_COOKIE_NAME = "careplus_session"
SESSION_TTL_HOURS = 12
IS_PRODUCTION = (
    os.environ.get("RENDER", "").lower() == "true"
    or os.environ.get("ENVIRONMENT", "").lower() == "production"
    or os.environ.get("COOKIE_SECURE", "").lower() == "true"
)


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt with per-user random salt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against its bcrypt hash in constant time."""
    if not plain_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            password_hash.encode("utf-8"),
        )
    except ValueError:
        return False


def _hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_session(db: Session, user: User) -> str:
    """Create a revocable opaque session stored hashed in DB and return raw token."""
    raw_token = secrets.token_urlsafe(32)
    expires = utc_now() + timedelta(hours=SESSION_TTL_HOURS)
    db.add(
        UserSession(
            token_hash=_hash_session_token(raw_token),
            user_id=user.id,
            role=user.role,
            expires_at=expires,
            created_at=utc_now(),
        )
    )
    db.commit()
    return raw_token


def set_session_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        samesite="none" if IS_PRODUCTION else "lax",
        secure=IS_PRODUCTION,
        max_age=SESSION_TTL_HOURS * 3600,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        secure=IS_PRODUCTION,
        samesite="none" if IS_PRODUCTION else "lax",
    )


def extract_session_token(request: Request) -> Optional[str]:
    """Read session token from HttpOnly cookie or Authorization Bearer header."""
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        tok = auth_header[7:].strip()
        if tok:
            return tok
    cookie_tok = request.cookies.get(SESSION_COOKIE_NAME)
    return cookie_tok.strip() if cookie_tok else None


def revoke_session(db: Session, raw_token: Optional[str]) -> None:
    if not raw_token:
        return
    token_hash = _hash_session_token(raw_token)
    db.query(UserSession).filter(UserSession.token_hash == token_hash).delete()
    db.commit()


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    """Resolve authenticated user strictly from server-side session storage."""
    raw_token = extract_session_token(request)
    if not raw_token:
        raise HTTPException(status_code=401, detail="Authentication required. Please log in.")

    token_hash = _hash_session_token(raw_token)
    sess = db.query(UserSession).filter(UserSession.token_hash == token_hash).first()
    if not sess or not hmac.compare_digest(sess.token_hash, token_hash):
        raise HTTPException(status_code=401, detail="Session expired or invalid. Please log in again.")

    if sess.expires_at < utc_now():
        db.delete(sess)
        db.commit()
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")

    user = db.query(User).filter(User.id == sess.user_id).first()
    if not user or user.status != "active":
        raise HTTPException(status_code=403, detail="User account is inactive or missing.")
    return user


def require_roles(*allowed_roles: str) -> Callable:
    """FastAPI dependency enforcing strict server-side role authorization."""
    allowed = {r.lower() for r in allowed_roles}

    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role.lower() not in allowed:
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Requires role: {', '.join(sorted(allowed))}.",
            )
        return user

    return _checker


def write_audit_log(
    db: Session,
    user_id: Optional[int],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    details: Optional[str] = None,
) -> None:
    """Append an immutable audit log entry for security & clinical traceability."""
    db.add(
        AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            details=details,
            created_at=utc_now(),
        )
    )
    db.commit()


def create_notification(db: Session, user_id: Optional[int], title: str, message: str) -> None:
    """Push a persisted in-app notification for a specific authenticated user."""
    if not user_id:
        return
    db.add(
        Notification(
            user_id=user_id,
            title=title[:140],
            message=message,
            is_read=False,
            created_at=utc_now(),
        )
    )
    db.commit()
