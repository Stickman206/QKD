"""Configuration management."""

import os
from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings."""

    # API Keys
    # v2.2: switched primary LLM to OpenRouter (Qwen quota exhausted).
    # The user provided the key via chat on 2026-06-29; rotate via
    # https://openrouter.ai/keys if the key leaks further.
    DASHSCOPE_API_KEY: str = ""  # Retained for legacy embedding() only.
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"

    # Model Configuration
    # v2.2: primary models now resolve through OpenRouter.
    LLM_MODEL_DEFAULT: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    LLM_MODEL_DEEP: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    LLM_MODEL_LONG: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    ASR_MODEL: str = "sensevoice"  # Currently unused; local sherpa-onnx is used instead
    TTS_MODEL: str = "edge-tts"
    TTS_VOICE: str = "zh-CN-XiaoxiaoNeural"
    TTS_RATE: str = "+0%"
    TTS_PITCH: str = "+0Hz"
    EMBEDDING_MODEL: str = "text-embedding-v3"  # Still DashScope

    # Available models for user selection
    AVAILABLE_MODELS: list[dict] = [
        {"id": "nvidia/nemotron-3-ultra-550b-a55b:free", "name": "Nemotron Ultra", "provider": "OpenRouter", "description": "NVIDIA 550B 参数，免费", "free": True},
        {"id": "qwen/qwen-2.5-72b-instruct:free", "name": "Qwen 2.5 72B", "provider": "OpenRouter", "description": "通义千问 72B，免费", "free": True},
        {"id": "google/gemini-2.0-flash-exp:free", "name": "Gemini 2.0 Flash", "provider": "OpenRouter", "description": "Google Flash 模型，免费", "free": True},
        {"id": "meta-llama/llama-3.1-405b-instruct:free", "name": "Llama 3.1 405B", "provider": "OpenRouter", "description": "Meta 405B 参数，免费", "free": True},
        {"id": "deepseek/deepseek-chat-v3-0324:free", "name": "DeepSeek V3", "provider": "OpenRouter", "description": "DeepSeek V3 聊天，免费", "free": True},
        {"id": "qwen-plus", "name": "Qwen Plus", "provider": "DashScope", "description": "通义千问 Plus（需 API Key）", "free": False},
        {"id": "qwen-max", "name": "Qwen Max", "provider": "DashScope", "description": "通义千问 Max（需 API Key）", "free": False},
    ]

    # Paths
    BASE_DIR: Path = Path(__file__).parent.parent
    DATA_DIR: Path = BASE_DIR / "data"
    CHROMA_DIR: Path = DATA_DIR / "chroma"
    CACHE_DIR: Path = DATA_DIR / "cache"
    UPLOAD_DIR: Path = DATA_DIR / "uploads"
    QUESTIONS_DIR: Path = DATA_DIR / "questions"

    # Database & Auth
    DATABASE_URL: str = ""
    JWT_SECRET: str = "interview-ai-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = 24
    GITHUB_TOKEN: str = ""
    ADMIN_JWT_SECRET: str = "interview-admin-secret-change-in-production"
    ADMIN_JWT_EXPIRE_HOURS: int = 12

    # Cache Configuration
    CACHE_THRESHOLD: float = 0.92
    CACHE_MAX_SIZE: int = 10000
    
    # Server Configuration
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = True
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:5173"]
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

# Ensure directories exist
settings.DATA_DIR.mkdir(parents=True, exist_ok=True)
settings.CHROMA_DIR.mkdir(parents=True, exist_ok=True)
settings.CACHE_DIR.mkdir(parents=True, exist_ok=True)
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.QUESTIONS_DIR.mkdir(parents=True, exist_ok=True)
