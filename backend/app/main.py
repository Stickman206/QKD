"""FastAPI application entry point."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import resume_router, rag_router, voice_router, report_router, user_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    print("🚀 Starting Interview AI Backend...")
    print(f"📊 Data directory: {settings.DATA_DIR}")
    yield
    print("👋 Shutting down...")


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
