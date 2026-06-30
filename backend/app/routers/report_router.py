"""Report router - handles assessment report API endpoints."""

from fastapi import APIRouter, HTTPException

from ..models.schemas import AssessmentReport
from ..services.report_service import report_service
from ..services.voice_service import voice_service

router = APIRouter()


@router.get("/recent", response_model=list[AssessmentReport])
async def get_recent_reports(limit: int = 10):
    """Get recent assessment reports."""
    return await report_service.get_recent_reports(limit=limit)


@router.post("/generate/{session_id}", response_model=AssessmentReport)
async def generate_report(session_id: str):
    """Generate assessment report for a session."""
    session = await voice_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Get conversation history
    messages = await voice_service.get_history(session_id, limit=100)
    
    # Generate report
    report = await report_service.generate(session_id, messages)
    return report


@router.get("/{report_id}", response_model=AssessmentReport)
async def get_report(report_id: str):
    """Get report by ID."""
    report = await report_service.get(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.get("/sessions/{session_id}", response_model=AssessmentReport)
async def get_report_by_session(session_id: str):
    """Get report by session ID."""
    report = await report_service.get_by_session(session_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found for this session")
    return report
