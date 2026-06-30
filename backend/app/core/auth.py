"""JWT-based authentication module."""

import jwt
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Request, HTTPException, status

from ..config import settings


# In-memory anonymous user store: device_id -> user dict
_anonymous_users: dict[str, dict] = {}

# In-memory token store: refresh_token -> {user_id, device_id, expires_at, revoked}
_token_store: dict[str, dict] = {}


def find_or_create_anonymous_user(device_id: str) -> dict:
    """Find or create an anonymous user by device_id."""
    if device_id in _anonymous_users:
        return _anonymous_users[device_id]

    user_id = f"anon_{secrets.token_hex(8)}"
    user = {
        "id": user_id,
        "device_id": device_id,
        "name": "匿名用户",
        "is_anonymous": True,
        "target_position": None,
        "skills": [],
        "projects": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _anonymous_users[device_id] = user
    return user


def create_access_token(user_id: str, device_id: str) -> tuple[str, int]:
    """Create a JWT access token. Returns (token, expires_in_seconds)."""
    expires_delta = timedelta(hours=settings.JWT_EXPIRE_HOURS)
    expire = datetime.now(timezone.utc) + expires_delta
    payload = {
        "sub": user_id,
        "device_id": device_id,
        "exp": expire,
        "iat": datetime.now(timezone.utc),
        "type": "access",
    }
    token = jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def create_refresh_token() -> str:
    """Create a random refresh token (32-byte base64url string)."""
    return secrets.token_urlsafe(32)


def decode_access_token(token: str) -> dict:
    """Decode and verify a JWT access token. Returns payload dict or raises."""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def store_refresh_token(refresh_token: str, user_id: str, device_id: str) -> None:
    """Store a refresh token in the in-memory token store."""
    expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.JWT_EXPIRE_HOURS)
    _token_store[refresh_token] = {
        "user_id": user_id,
        "device_id": device_id,
        "expires_at": expires_at,
        "revoked": False,
    }


def validate_refresh_token(refresh_token: str) -> Optional[dict]:
    """Validate a refresh token. Returns token data dict or None."""
    token_data = _token_store.get(refresh_token)
    if not token_data:
        return None
    if token_data["revoked"]:
        return None
    if datetime.now(timezone.utc) > token_data["expires_at"]:
        return None
    return token_data


def revoke_token(refresh_token: str) -> bool:
    """Revoke a refresh token. Returns True if found and revoked."""
    token_data = _token_store.get(refresh_token)
    if not token_data:
        return False
    token_data["revoked"] = True
    return True


def revoke_all_user_tokens(user_id: str) -> int:
    """Revoke all refresh tokens for a user. Returns count of revoked tokens."""
    count = 0
    for token_data in _token_store.values():
        if token_data["user_id"] == user_id and not token_data["revoked"]:
            token_data["revoked"] = True
            count += 1
    return count


def _get_user_from_payload(payload: dict) -> Optional[dict]:
    """Look up a user from the JWT payload."""
    user_id = payload.get("sub")
    device_id = payload.get("device_id")

    # Try anonymous user store first
    if device_id and device_id in _anonymous_users:
        return _anonymous_users[device_id]

    # Try user_service (imported lazily to avoid circular imports)
    if user_id:
        try:
            from ..services.user_service import user_service
            import asyncio

            profile = user_service._profiles.get(user_id)
            if profile:
                return profile
        except Exception:
            pass

    return None


def get_current_user(request: Request) -> dict:
    """FastAPI dependency: read Authorization header, decode JWT, return user dict."""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = auth_header.split(" ", 1)[1]
    payload = decode_access_token(token)
    user = _get_user_from_payload(payload)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def get_optional_user(request: Request) -> Optional[dict]:
    """FastAPI dependency: same as get_current_user but returns None instead of raising."""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None

    token = auth_header.split(" ", 1)[1]
    try:
        payload = decode_access_token(token)
    except HTTPException:
        return None

    return _get_user_from_payload(payload)
