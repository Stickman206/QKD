"""User router - handles user profile and authentication API endpoints."""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from ..core.auth import (
    find_or_create_anonymous_user,
    create_access_token,
    create_refresh_token,
    store_refresh_token,
    validate_refresh_token,
    revoke_token,
    get_current_user,
)
from ..models.schemas import (
    UserProfile,
    UserProfileCreate,
    UserProfileUpdate,
    UserProject,
    AuthAnonymousRequest,
    AuthTokenResponse,
)
from ..services.user_service import user_service

router = APIRouter()


# ===== Auth Endpoints =====

class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


@router.post("/auth/anonymous", response_model=AuthTokenResponse)
async def anonymous_auth(request: AuthAnonymousRequest):
    """Anonymous authentication: find or create user by device_id."""
    user = find_or_create_anonymous_user(request.device_id)
    access_token, expires_in = create_access_token(user["id"], request.device_id)
    refresh_token = create_refresh_token()
    store_refresh_token(refresh_token, user["id"], request.device_id)

    return AuthTokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=expires_in,
        user=user,
    )


@router.post("/auth/refresh", response_model=AuthTokenResponse)
async def refresh_auth(request: RefreshRequest):
    """Refresh access token using a refresh token."""
    token_data = validate_refresh_token(request.refresh_token)
    if not token_data:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    user = find_or_create_anonymous_user(token_data["device_id"])
    access_token, expires_in = create_access_token(
        token_data["user_id"], token_data["device_id"]
    )
    new_refresh_token = create_refresh_token()

    # Revoke old token and store new one
    revoke_token(request.refresh_token)
    store_refresh_token(new_refresh_token, token_data["user_id"], token_data["device_id"])

    return AuthTokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        expires_in=expires_in,
        user=user,
    )


@router.post("/auth/logout")
async def logout(request: LogoutRequest):
    """Logout by revoking the refresh token."""
    success = revoke_token(request.refresh_token)
    if not success:
        raise HTTPException(status_code=404, detail="Token not found")
    return {"message": "Logged out successfully"}


@router.get("/me")
async def get_current_profile(current_user: dict = Depends(get_current_user)):
    """Get current authenticated user profile."""
    return current_user


# ===== Profile Endpoints (existing) =====


@router.post("/profiles", response_model=UserProfile)
async def create_profile(data: UserProfileCreate):
    """Create a new user profile."""
    return await user_service.create_profile(data)


@router.get("/profiles", response_model=list[UserProfile])
async def list_profiles():
    """List all user profiles."""
    return await user_service.get_all_profiles()


@router.get("/profiles/{profile_id}", response_model=UserProfile)
async def get_profile(profile_id: str):
    """Get user profile by ID."""
    profile = await user_service.get_profile(profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@router.put("/profiles/{profile_id}", response_model=UserProfile)
async def update_profile(profile_id: str, data: UserProfileUpdate):
    """Update user profile."""
    profile = await user_service.update_profile(profile_id, data)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@router.post("/profiles/{profile_id}/projects")
async def add_project(profile_id: str, project: UserProject):
    """Add a project to user profile."""
    result = await user_service.add_project(profile_id, project)
    return result


@router.get("/profiles/{profile_id}/projects")
async def get_projects(profile_id: str):
    """Get all projects for a user."""
    return await user_service.get_projects(profile_id)


@router.get("/profiles/{profile_id}/summary")
async def get_user_summary(profile_id: str):
    """Get user profile summary for RAG."""
    summary = await user_service.generate_user_summary(profile_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Profile not found")
    return {"summary": summary}


@router.get("/search")
async def search_user(name: str):
    """Search user by name."""
    profile = await user_service.find_profile_by_name(name)
    if not profile:
        raise HTTPException(status_code=404, detail="User not found")
    return profile
