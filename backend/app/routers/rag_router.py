"""RAG router - handles question bank and answer scoring API endpoints."""

from fastapi import APIRouter, HTTPException, Query

from ..models.schemas import (
    RagMatchRequest,
    RagMatchResponse,
    RagAnswerRequest,
    RagAnswerResponse,
    QuestionDetail,
    Difficulty,
)
from ..services.rag_service import rag_service

router = APIRouter()


@router.post("/match", response_model=RagMatchResponse)
async def match_questions(request: RagMatchRequest):
    """Match questions based on user profile and filters."""
    result = await rag_service.match_questions(
        count=request.count,
        difficulty=request.difficulty.value if request.difficulty else None,
        categories=request.categories,
    )
    return result


@router.get("/categories")
async def get_categories():
    """Get list of categories with subcategory and count."""
    return await rag_service.get_categories()


@router.get("/questions")
async def list_questions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = None,
    difficulty: Difficulty | None = None,
    type: str | None = None,
    position: str | None = Query(default=None, description="Filter by target position (frontend/backend/fullstack/ai)"),
    skills: str | None = Query(default=None, description="Comma-separated skills to rank questions by tag overlap"),
):
    """Get paginated list of questions with optional filters.

    When `position` is provided, questions are filtered to those tagged for that
    position (or general questions with no position tag). When `skills` is
    provided, questions are ranked by tag overlap with the user's skills.
    """
    user_skills = [s.strip() for s in skills.split(",") if s.strip()] if skills else None
    return await rag_service.get_questions(
        page=page,
        page_size=page_size,
        category=category,
        difficulty=difficulty.value if difficulty else None,
        qtype=type,
        position=position,
        user_skills=user_skills,
    )


@router.get("/questions/{question_id}", response_model=QuestionDetail)
async def get_question(question_id: int):
    """Get a single question by ID."""
    question = await rag_service.get_question(question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    return question


@router.post("/answer", response_model=RagAnswerResponse)
async def score_answer(request: RagAnswerRequest):
    """Score an answer for a specific question."""
    try:
        result = await rag_service.score_answer(
            question_id=request.question_id,
            answer_text=request.answer_text,
            duration_ms=request.duration_ms,
        )
        return result
    except ValueError:
        raise HTTPException(status_code=404, detail="Question not found")


@router.get("/recommend")
async def recommend_questions(user_id: str = Query(...)):
    """Get recommended questions for weak areas."""
    questions = await rag_service.get_recommendations(user_id)
    return {"questions": questions, "user_id": user_id}
