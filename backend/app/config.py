"""Configuration management."""

import os
from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings."""
    
    # API Keys (留空，后续填入)
    DASHSCOPE_API_KEY: str = ""
    
    # Model Configuration
    LLM_MODEL_DEFAULT: str = "qwen3.5-plus"
    LLM_MODEL_DEEP: str = "qwen3.6-plus"
    LLM_MODEL_LONG: str = "qwen-long"
    ASR_MODEL: str = "sensevoice"
    TTS_MODEL: str = "edge-tts"
    EMBEDDING_MODEL: str = "text-embedding-v3"
    
    # Paths
    BASE_DIR: Path = Path(__file__).parent.parent
    DATA_DIR: Path = BASE_DIR / "data"
    CHROMA_DIR: Path = DATA_DIR / "chroma"
    CACHE_DIR: Path = DATA_DIR / "cache"
    UPLOAD_DIR: Path = DATA_DIR / "uploads"
    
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
