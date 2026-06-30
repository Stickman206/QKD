"""Interview router - LLM-driven interview flow (v2.2).

This router replaces the question-bank-based flow with an LLM-driven
conversation. Endpoints:

  POST /api/voice/interview/start     -> create session, get first question
  POST /api/voice/interview/respond   -> score + next question
  POST /api/voice/interview/end       -> close session
  GET  /api/voice/interview/{id}      -> session status

The actual LLM orchestration lives in `app.services.interview_service`.
The static question bank (rag_service) is only consulted as a fallback
when the LLM call fails.
"""

from fastapi import APIRouter, HTTPException

from ..models.schemas import (
    InterviewStartRequest,
    InterviewStartResponse,
    InterviewRespondRequest,
    InterviewRespondResponse,
    InterviewSessionDetail,
)
from ..services.interview_service import interview_service

router = APIRouter()


@router.post("/interview/start", response_model=InterviewStartResponse)
async def start_interview(request: InterviewStartRequest):
    """Start a new LLM-driven interview session.

    Pulls the candidate's resume from user_service (or uses the override
    if provided), then asks the LLM to generate the first question.
    """
    try:
        result = await interview_service.start_interview(
            user_id=request.user_id,
            config=request.config,
            resume_text_override=request.resume_text_override,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start interview: {e}")
    return InterviewStartResponse(**result)


@router.post("/interview/respond", response_model=InterviewRespondResponse)
async def respond_interview(request: InterviewRespondRequest):
    """Submit an answer. Returns score + next question (or completion).

    The LLM evaluates the candidate's answer against the resume and prior
    conversation, then decides whether to deep-dive, move on, or end.
    """
    try:
        result = await interview_service.process_response(
            session_id=request.session_id,
            answer_text=request.answer_text,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process answer: {e}")
    return InterviewRespondResponse(**result)


@router.post("/interview/end", response_model=InterviewSessionDetail)
async def end_interview(session_id: str):
    """Force-end an interview and return the full session summary."""
    try:
        result = await interview_service.end_interview(session_id=session_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return InterviewSessionDetail(**result)


@router.get("/interview/{session_id}", response_model=InterviewSessionDetail)
async def get_interview_session(session_id: str):
    """Read-only snapshot of an interview session."""
    session = await interview_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail=f"Session {session_id} not found")
    summary = interview_service._session_summary(session)
    return InterviewSessionDetail(**summary)
