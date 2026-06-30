"""FastAPI application entry point."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import resume_router, rag_router, voice_router, report_router, user_router, admin_router, interview_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    print(">>> Starting Interview AI Backend...")
    print(f"    Data directory: {settings.DATA_DIR}")

    # Pre-warm ASR model in the background to avoid 20s cold-start on the
    # first interview call. The first inference initializes PyTorch's
    # threadpool, which we want done *before* the user starts talking.
    import asyncio
    import struct as _struct
    from .services.asr_service import asr_service

    async def _warm_asr() -> None:
        # 1s of silence at 16kHz, 16-bit mono PCM. Triggers a full
        # forward pass so subsequent calls skip init.
        silence = _struct.pack("<16000h", *([0] * 16000))
        try:
            await asr_service.transcribe(silence, sample_rate=16000)
            print(f"[OK] ASR pre-warmed ({asr_service.stats['load_time_seconds']:.1f}s load)")
        except Exception as e:
            print(f"[WARN] ASR pre-warm failed (non-fatal): {e}")

    # Fire-and-forget. The HTTP server is already up, so /health works
    # immediately. ASR becomes fast after the warmup completes (~20s).
    asyncio.create_task(_warm_asr())

    yield
    print("<<< Shutting down...")


app = FastAPI(
    title="Interview AI",
    description="RAG + Real-time Voice Interview System",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(resume_router.router, prefix="/api/resume", tags=["Resume"])
app.include_router(rag_router.router, prefix="/api/rag", tags=["RAG"])
app.include_router(voice_router.router, prefix="/api/voice", tags=["Voice"])
app.include_router(report_router.router, prefix="/api/report", tags=["Report"])
app.include_router(user_router.router, prefix="/api/users", tags=["Users"])
app.include_router(admin_router.router, prefix="/api/admin", tags=["Admin"])
app.include_router(interview_router.router, prefix="/api/voice", tags=["Interview (LLM v2.2)"])


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "status": "ok",
        "service": "Interview AI",
        "version": "1.0.0",
    }


@app.get("/health")
async def health():
    """Detailed health check."""
    return {
        "status": "healthy",
        "api_key_configured": bool(settings.DASHSCOPE_API_KEY),
        "data_dir": str(settings.DATA_DIR),
    }


@app.get("/api/models")
async def list_models():
    """Return available LLM models for user selection."""
    return {
        "models": settings.AVAILABLE_MODELS,
        "default": settings.LLM_MODEL_DEFAULT,
    }
