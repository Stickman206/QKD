"""User router - handles user profile API endpoints."""

from fastapi import APIRouter, HTTPException

from ..models.schemas import (
    UserProfile,
    UserProfileCreate,
    UserProfileUpdate,
    UserProject,
)
from ..services.user_service import user_service

router = APIRouter()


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
