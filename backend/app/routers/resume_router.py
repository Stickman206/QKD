"""Resume router - handles resume API endpoints."""

from fastapi import APIRouter, UploadFile, File, HTTPException

from ..models.schemas import (
    ResumeUploadResponse,
    ResumeOptimizeRequest,
    ResumeOptimizeResponse,
    ResumeGenerationStart,
    ResumeGenerationAnswer,
    GitHubAnalysisRequest,
    LocalProjectRequest,
)
from ..services.resume_service import resume_service

router = APIRouter()


@router.post("/upload", response_model=ResumeUploadResponse)
async def upload_resume(file: UploadFile = File(...)):
    """Upload a resume file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    content = await file.read()
    text = content.decode("utf-8", errors="ignore")
    
    result = await resume_service.upload(text, file.filename)
    
    return ResumeUploadResponse(
        id=result["id"],
        filename=result["filename"],
        content=result["content"][:500],
    )


@router.post("/optimize", response_model=ResumeOptimizeResponse)
async def optimize_resume(request: ResumeOptimizeRequest):
    """Optimize resume content using AI."""
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty")
    
    return await resume_service.optimize(request)


@router.get("/{resume_id}")
async def get_resume(resume_id: str):
    """Get resume by ID."""
    resume = await resume_service.get(resume_id)
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume


@router.post("/text")
async def upload_resume_text(content: str, filename: str = "pasted_resume.txt"):
    """Upload resume as text."""
    result = await resume_service.upload(content, filename)
    return ResumeUploadResponse(
        id=result["id"],
        filename=result["filename"],
        content=result["content"][:500],
    )


# ===== Resume Generation Endpoints =====

@router.post("/generate/start")
async def start_generation(request: ResumeGenerationStart):
    """Start a resume generation session with Q&A flow."""
    return await resume_service.start_generation(request.target_position)


@router.get("/generate/status/{session_id}")
async def get_generation_status(session_id: str):
    """Get generation session status."""
    status = await resume_service.get_generation_status(session_id)
    if not status:
        raise HTTPException(status_code=404, detail="Session not found")
    return status


@router.post("/generate/answer")
async def answer_generation_question(request: ResumeGenerationAnswer):
    """Answer a question in the generation flow."""
    result = await resume_service.answer_question(request.session_id, request.answer)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.post("/generate/github")
async def set_github_url(request: GitHubAnalysisRequest):
    """Set GitHub URL for project analysis."""
    result = await resume_service.set_github_url(request.session_id, request.github_url)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.post("/generate/github/add")
async def add_github_project(session_id: str, project_name: str):
    """Add a GitHub project to the session."""
    result = await resume_service.add_project_from_github(session_id, project_name)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.post("/generate/local-project")
async def set_local_project(request: LocalProjectRequest):
    """Set local project information."""
    result = await resume_service.set_local_project(
        request.session_id,
        {
            "name": request.project_name,
            "description": request.project_description,
            "tech_stack": request.tech_stack,
            "role": request.role,
            "achievements": request.achievements,
        }
    )
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result
