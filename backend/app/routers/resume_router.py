"""Resume router - handles resume API endpoints."""

import io
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse

from ..models.schemas import (
    ResumeUploadResponse,
    ResumeOptimizeRequest,
    ResumeOptimizeResponse,
    ResumeGenerationStart,
    ResumeGenerationAnswer,
)
from ..services.resume_service import resume_service
from ..services.pdf_service import pdf_service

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
    """Start a resume generation session with conversational AI."""
    return await resume_service.start_generation(request.target_position)


@router.get("/generate/status/{session_id}")
async def get_generation_status(session_id: str):
    """Get generation session status."""
    status = await resume_service.get_generation_status(session_id)
    if not status:
        raise HTTPException(status_code=404, detail="Session not found")
    return status


@router.post("/generate/chat")
async def chat_generation(request: ResumeGenerationAnswer):
    """Chat with AI to generate resume."""
    result = await resume_service.chat(request.session_id, request.answer)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.post("/generate/answer")
async def answer_generation_question(request: ResumeGenerationAnswer):
    """Answer a question in the generation flow (legacy)."""
    result = await resume_service.chat(request.session_id, request.answer)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.get("/generate/sessions")
async def list_sessions():
    """List all generation sessions."""
    return await resume_service.list_sessions()


# ===== PDF Export Endpoints =====

@router.get("/export/pdf/{resume_id}")
async def export_resume_pdf(resume_id: str):
    """Export resume as PDF."""
    resume = await resume_service.get(resume_id)
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    try:
        pdf_bytes = await pdf_service.generate_resume_pdf(resume["content"])
        
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=resume_{resume_id}.pdf"
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")


@router.post("/export/pdf")
async def export_resume_pdf_content(content: str):
    """Export resume content as PDF."""
    if not content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty")
    
    try:
        pdf_bytes = await pdf_service.generate_resume_pdf(content)
        
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={
                "Content-Disposition": "attachment; filename=resume.pdf"
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")
