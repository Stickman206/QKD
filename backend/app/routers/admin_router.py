"""Admin router - handles admin API endpoints."""

import jwt
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, Query

from ..config import settings
from ..models.schemas import (
    AdminLoginRequest,
    AdminLoginResponse,
    ReviewStatus,
)
from ..services.user_service import user_service
from ..services.rag_service import rag_service
from ..services.voice_service import voice_service

router = APIRouter()

# Hardcoded admin user
_ADMIN_USER = {
    "username": "admin",
    "password": "admin123",
    "role": "super_admin",
    "real_name": "系统管理员",
}


@router.post("/auth/login", response_model=AdminLoginResponse)
async def admin_login(request: AdminLoginRequest):
    """Admin login with username and password."""
    if request.username != _ADMIN_USER["username"] or request.password != _ADMIN_USER["password"]:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    expires_delta = timedelta(hours=settings.ADMIN_JWT_EXPIRE_HOURS)
    expire = datetime.now(timezone.utc) + expires_delta
    payload = {
        "sub": "admin",
        "role": _ADMIN_USER["role"],
        "exp": expire,
        "iat": datetime.now(timezone.utc),
        "type": "admin_access",
    }
    token = jwt.encode(payload, settings.ADMIN_JWT_SECRET, algorithm=settings.JWT_ALGORITHM)

    return AdminLoginResponse(
        access_token=token,
        expires_in=int(expires_delta.total_seconds()),
        role=_ADMIN_USER["role"],
        real_name=_ADMIN_USER["real_name"],
    )


@router.get("/users/list")
async def list_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """Get paginated user list."""
    profiles = await user_service.get_all_profiles()
    total = len(profiles)
    start = (page - 1) * page_size
    end = start + page_size
    page_items = profiles[start:end]

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "users": [p.model_dump() for p in page_items],
    }


@router.get("/questions/list")
async def list_admin_questions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """Get paginated question list for admin."""
    result = await rag_service.get_questions(page=page, page_size=page_size)
    return result


@router.put("/questions/{question_id}/review")
async def update_question_review(question_id: int, status: ReviewStatus):
    """Update review status of a question."""
    success = rag_service.update_review_status(question_id, status.value)
    if not success:
        raise HTTPException(status_code=404, detail="Question not found")
    return {"message": "Review status updated", "question_id": question_id, "status": status.value}


@router.get("/stats/dashboard")
async def stats_dashboard():
    """Return basic dashboard statistics."""
    profiles = await user_service.get_all_profiles()
    return {
        "user_count": len(profiles),
        "question_count": rag_service.question_count,
        "session_count": len(voice_service._sessions),
    }


@router.put("/system/quota")
async def update_quota(
    daily_limit: int = Query(default=100, ge=1),
    monthly_limit: int = Query(default=3000, ge=1),
):
    """Placeholder endpoint for system quota configuration."""
    return {
        "message": "Quota updated (placeholder)",
        "daily_limit": daily_limit,
        "monthly_limit": monthly_limit,
    }
