# BACKEND/app KNOWLEDGE BASE

**Stack:** FastAPI 0.108+ · Pydantic 2.5+ · Python 3.x
**File count:** 21 Python files across 5 subdirs
**Pattern:** Classic 3-layer (routers → services → models) + core (auth) + utils

## OVERVIEW
Async FastAPI service. All routers mounted under `/api/*` from `app/main.py`. Business logic in module-level singleton services (not classes). Pydantic schemas centralized in `models/schemas.py`. JWT auth via `core/auth.py`.

## STRUCTURE
```
backend/app/
├── main.py                  # FastAPI app, lifespan, CORS, router mounts
├── config.py                # Pydantic Settings — reads .env, creates data dirs
├── core/
│   └── auth.py              # JWT encode/decode, password hashing (bcrypt)
├── models/
│   └── schemas.py           # ALL Pydantic models (single file — do not split)
├── routers/                 # API surface, one per domain
│   ├── resume_router.py     # /api/resume/*
│   ├── rag_router.py        # /api/rag/*
│   ├── voice_router.py      # /api/voice/*  (incl. WebSocket /ws/interview)
│   ├── report_router.py     # /api/report/*
│   ├── user_router.py       # /api/users/*
│   └── admin_router.py      # /api/admin/*
├── services/                # Business logic — module-level singletons
│   ├── llm_service.py       # DashScope qwen-plus/max/long wrappers
│   ├── pdf_service.py       # fpdf2-based export
│   ├── rag_service.py       # In-memory 31-question bank + match/score
│   ├── report_service.py    # Multi-dim scoring report generation
│   ├── resume_service.py    # Resume parsing, STAR optimization
│   ├── user_service.py      # User profile, history
│   └── voice_service.py     # Interview session lifecycle + WebSocket
└── utils/
    └── __init__.py          # Empty (reserved)
```

## WHERE TO LOOK
| Need | File |
|------|------|
| Add new API endpoint | `routers/<domain>_router.py` (create if missing) |
| Add business logic | `services/<domain>_service.py` — module-level functions, no class |
| Add request/response schema | `models/schemas.py` ONLY |
| Wire new router into app | `main.py` line 8 (import) + lines 37-42 (include) |
| Settings/env | `config.py` (Pydantic Settings, auto-reads `.env`) |
| Auth/permissions | `core/auth.py` — JWT helpers |

## CONVENTIONS
- **Routers**: `router = APIRouter()` (one per file). Imports service via `from ..services.<name>_service import <name>_service`.
- **Services**: Module-level singletons named `<name>_service`. Functions are `async def`. No class wrappers.
- **Schemas**: All in `models/schemas.py`. Use `BaseModel`, `Field`, enums (`Difficulty`, `QuestionType`). Type hints REQUIRED.
- **CORS**: Origins in `settings.CORS_ORIGINS` (default: `localhost:3000`, `localhost:5173`). Update `config.py` for new origins.
- **Data dirs**: `data/`, `data/chroma/`, `data/cache/`, `data/uploads/`, `data/questions/` auto-created at import time (config.py bottom).
- **Auth flow**: Bearer JWT in `Authorization` header. Tokens signed with `settings.JWT_SECRET` (HS256), 24h expiry.
- **Cache**: Semantic cache threshold `0.92` (`config.py`), max size 10000 entries.

## ANTI-PATTERNS
- **DO NOT create `routers/x_service.py`** — services go in `services/`, routers in `routers/`.
- **DO NOT split `schemas.py` per domain** — single file is intentional.
- **DO NOT use sync `def`** in service functions — they touch external APIs (DashScope, Chroma), use `async def`.
- **DO NOT instantiate service classes** — services are modules. Import the singleton.
- **DO NOT hardcode API keys** — read from `settings.DASHSCOPE_API_KEY`.
- **DO NOT mount routers without `/api/` prefix** in `main.py` — all routes must be namespaced.

## UNIQUE STYLES
- RAG currently uses an **in-memory question bank** (`_QUESTION_BANK` in `rag_service.py`, 31 entries). ChromaDB dir is created but question-vector flow may not be wired — check `rag_service.py` before assuming vector retrieval.
- LLM model tiering: `qwen-plus` (default) / `qwen-max` (deep reasoning) / `qwen-long` (long context). Pick per task.
- TTS uses `edge-tts` (free, Microsoft Edge voices). Not DashScope TTS.
- ASR uses `sensevoice` (DashScope).
- Reports include multi-dim scores visualized as radar (frontend side consumes via `AssessmentReport` schema).
- Resume export supports both Markdown (via `markdown2`) and PDF (via `fpdf2`).

## COMMANDS
```bash
# From backend/ dir
uvicorn app.main:app --reload --port 8000   # Dev server
# Test imports
python -c "from app.main import app"
# Health check
curl http://localhost:8000/health
# OpenAPI docs
open http://localhost:8000/docs
```

## NOTES
- WebSocket at `/api/voice/ws/interview?session=<id>` — `voice_service` is the only consumer.
- `core/auth.py` has both user JWT and admin JWT (different secrets). Don't mix.
- Empty `utils/__init__.py` exists but unused. Add helpers here, NOT in services.
- `start.bat` / `start.sh` activate venv then run uvicorn — use them instead of raw commands if venv not active.