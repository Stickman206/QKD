"""Pydantic models for request/response schemas."""

from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


# ===== Enums =====

class Difficulty(str, Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class Position(str, Enum):
    FRONTEND = "frontend"
    BACKEND = "backend"
    FULLSTACK = "fullstack"
    AI = "ai"


class OptimizeLevel(str, Enum):
    STAR = "star"
    PROFESSIONAL = "professional"
    CREATIVE = "creative"


class MessageRole(str, Enum):
    USER = "user"
    ASSISTANT = "assistant"


class Level(str, Enum):
    JUNIOR = "junior"
    MID = "mid"
    SENIOR = "senior"


class QuestionType(str, Enum):
    CONCEPT = "concept"
    CODING = "coding"
    SCENARIO = "scenario"
    PROJECT = "project"


class InterviewType(str, Enum):
    TECHNICAL = "technical"
    PROJECT = "project"
    COMPREHENSIVE = "comprehensive"


class AdminRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    REVIEWER = "reviewer"
    OPS = "ops"


class ReviewStatus(str, Enum):
    DRAFT = "draft"
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


# ===== Auth Schemas =====

class AuthAnonymousRequest(BaseModel):
    device_id: str = Field(min_length=36, max_length=36)


class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    expires_in: int
    user: dict


# ===== Question Schemas =====

class QuestionSummary(BaseModel):
    id: int
    question_code: str
    type: QuestionType
    category: str
    subcategory: Optional[str] = None
    difficulty: Difficulty
    title: str
    tags: list[str] = []
    positions: list[str] = []


class QuestionDetail(QuestionSummary):
    content: str
    reference_answer: str
    review_status: str = "approved"


# ===== RAG Match / Answer Schemas =====

class RagMatchRequest(BaseModel):
    count: int = Field(default=10, ge=1, le=50)
    difficulty: Optional[Difficulty] = None
    categories: Optional[list[str]] = None
    exclude_recent_days: int = 14


class RagMatchResponse(BaseModel):
    questions: list[QuestionSummary]
    match_strategy: str


class RagAnswerRequest(BaseModel):
    question_id: int
    answer_text: str = Field(min_length=1, max_length=8000)
    duration_ms: Optional[int] = None


class RagAnswerResponse(BaseModel):
    score: int
    feedback: str
    reference_answer: str
    attempt_no: int


# ===== Admin Schemas =====

class AdminLoginRequest(BaseModel):
    username: str
    password: str


class AdminLoginResponse(BaseModel):
    access_token: str
    expires_in: int
    role: str
    real_name: str


# ===== Resume Schemas =====

class ResumeUploadResponse(BaseModel):
    id: str
    filename: str
    content: str
    message: str = "上传成功"


class ResumeOptimizeRequest(BaseModel):
    content: str
    target_position: Position = Position.BACKEND
    optimize_level: OptimizeLevel = OptimizeLevel.STAR


class ResumeSuggestion(BaseModel):
    section: str
    original: str
    improved: str
    reason: str


class ResumeOptimizeResponse(BaseModel):
    id: str
    original: str
    optimized: str
    suggestions: list[ResumeSuggestion]


class ResumeExportRequest(BaseModel):
    content: str
    format: str = "pdf"


# ===== Resume Generation Schemas =====

class ResumeGenerationStart(BaseModel):
    target_position: Position = Position.BACKEND


class ResumeGenerationAnswer(BaseModel):
    session_id: str
    answer: str


class GitHubAnalysisRequest(BaseModel):
    session_id: str
    github_url: str


class LocalProjectRequest(BaseModel):
    session_id: str
    project_name: str
    project_description: str
    tech_stack: str
    role: str
    achievements: str


class ResumeGenerationQuestion(BaseModel):
    key: str
    question: str
    type: str  # text, select, textarea
    placeholder: Optional[str] = None
    options: Optional[list[str]] = None


class ResumeGenerationStatus(BaseModel):
    session_id: str
    status: str  # in_progress, completed
    current_step: int
    total_steps: int
    current_question: Optional[ResumeGenerationQuestion] = None
    resume: Optional[dict] = None


# ===== User Profile Schemas =====

class UserProfile(BaseModel):
    id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    education: Optional[str] = None
    target_position: Position = Position.BACKEND
    experience_years: Optional[str] = None
    skills: list[str] = []
    projects: list[dict] = []
    github_url: Optional[str] = None
    highlights: Optional[str] = None
    resume_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)


class UserProfileCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    education: Optional[str] = None
    target_position: Position = Position.BACKEND
    experience_years: Optional[str] = None
    skills: list[str] = []
    github_url: Optional[str] = None
    highlights: Optional[str] = None


class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    education: Optional[str] = None
    target_position: Optional[Position] = None
    experience_years: Optional[str] = None
    skills: Optional[list[str]] = None
    github_url: Optional[str] = None
    highlights: Optional[str] = None


class UserProject(BaseModel):
    name: str
    description: str
    tech_stack: str
    role: str
    achievements: str
    github_url: Optional[str] = None


# ===== RAG Schemas =====

class DocumentUploadResponse(BaseModel):
    id: str
    filename: str
    chunks: int
    message: str = "文档上传成功"


class DocumentInfo(BaseModel):
    id: str
    filename: str
    chunks: int
    upload_time: datetime


class RAGQueryRequest(BaseModel):
    question: str
    top_k: int = Field(default=3, ge=1, le=10)
    use_cache: bool = True


class SourceChunk(BaseModel):
    document: str
    page: Optional[int] = None
    chunk: str
    relevance_score: float


class RAGQueryResponse(BaseModel):
    answer: str
    sources: list[SourceChunk]
    cached: bool = False
    tokens_used: int = 0


# ===== Voice/Interview Schemas =====

class InterviewConfig(BaseModel):
    position: Position = Position.BACKEND
    difficulty: Difficulty = Difficulty.MEDIUM
    interview_type: InterviewType = InterviewType.TECHNICAL
    level: Level = Level.MID
    language: str = "zh"
    use_cache: bool = True
    model_upgrade_trigger: bool = True


class InterviewSession(BaseModel):
    id: str
    position: Position
    difficulty: Difficulty
    started_at: datetime
    ended_at: Optional[datetime] = None
    status: str = "active"


class ConversationMessage(BaseModel):
    id: Optional[int] = None
    session_id: str
    role: MessageRole
    content: str
    audio_url: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)


class InterviewEndResponse(BaseModel):
    session_id: str
    duration_seconds: int
    message_count: int
    message: str = "面试已结束"


# ===== LLM-driven Interview Schemas (v2.2) =====

class InterviewStartRequest(BaseModel):
    """Body for POST /api/voice/interview/start."""
    user_id: str
    config: InterviewConfig
    resume_text_override: Optional[str] = None  # Frontend may pass resume text directly


class InterviewStartResponse(BaseModel):
    """Response with the first LLM-generated question."""
    session_id: str
    first_question: str
    first_question_type: str  # "resume_deepdive" | "skill_check" | "scenario" | "complete"


class InterviewRespondRequest(BaseModel):
    """Body for POST /api/voice/interview/respond."""
    session_id: str
    answer_text: str = Field(min_length=1, max_length=8000)


class InterviewRespondResponse(BaseModel):
    """LLM scoring + next question (or completion)."""
    session_id: str
    score: int
    feedback: str
    next_question: str
    next_question_type: str
    is_final: bool
    total_questions: int
    scores: list[int] = []


class InterviewSessionDetail(BaseModel):
    """Full session summary returned by GET and end endpoints."""
    session_id: str
    position: str
    interview_type: str
    difficulty: str
    questions_asked: int
    scores: list[int] = []
    feedbacks: list[str] = []
    average_score: int = 0
    started_at: Optional[str] = None
    ended_at: Optional[str] = None
    status: str = "active"
    transcript: list[dict] = []  # [{role, content}, ...]


# ===== Report Schemas =====

class DimensionScores(BaseModel):
    technical_depth: int = Field(ge=0, le=100)
    communication: int = Field(ge=0, le=100)
    problem_solving: int = Field(ge=0, le=100)
    code_quality: int = Field(ge=0, le=100)
    system_design: int = Field(ge=0, le=100)


class Recommendation(BaseModel):
    topic: str
    resource: str
    priority: str


class QAPair(BaseModel):
    question: str
    answer: str
    score: int
    feedback: str


class AssessmentReport(BaseModel):
    id: str
    session_id: str
    created_at: datetime
    overall_score: int
    dimensions: DimensionScores
    highlights: list[str]
    weaknesses: list[str]
    recommendations: list[Recommendation]
    qa_pairs: list[QAPair]


# ===== WebSocket Message Schemas =====

class ClientMessageType(str, Enum):
    AUDIO = "audio"
    TEXT = "text"
    CONFIG = "config"
    PING = "ping"


class ServerMessageType(str, Enum):
    TRANSCRIPT = "transcript"
    RESPONSE = "response"
    AUDIO = "audio"
    AUDIO_START = "audio_start"
    AUDIO_END = "audio_end"
    CACHE_HIT = "cache_hit"
    ERROR = "error"
    PONG = "pong"


class TranscriptMessage(BaseModel):
    type: str = "transcript"
    text: str
    is_final: bool


class ResponseMessage(BaseModel):
    type: str = "response"
    text: str
    is_final: bool = False


class AudioMessage(BaseModel):
    type: str = "audio"
    data: bytes


class ErrorMessage(BaseModel):
    type: str = "error"
    message: str
