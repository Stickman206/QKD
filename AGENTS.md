# PROJECT KNOWLEDGE BASE

**Generated:** 2026-06-29
**Commit:** 0ea1392
**Branch:** master
**Scale:** 125 files, ~7.3k LOC code, max depth 6

## OVERVIEW
Interview AI — RAG + 实时语音面试系统. Monorepo: Python FastAPI backend (`backend/`) + Next.js 14 App Router frontend (`frontend/`). AI provider: Alibaba DashScope (qwen-plus/max/long, sensevoice ASR, edge-tts). Lang: zh-CN primary.

## STRUCTURE
```
D:\MP/
├── backend/                # Python FastAPI (see backend/app/AGENTS.md)
│   ├── app/                # All backend code lives here
│   ├── requirements.txt
│   ├── .env                # DASHSCOPE_API_KEY lives here (gitignored)
│   └── start.bat / .sh     # Launchers
├── frontend/               # Next.js 14 + TS (see frontend/src/AGENTS.md)
│   ├── package.json
│   └── src/                # App Router pages + components
├── README.md               # Quick-start in Chinese
└── .omo/                   # OhMyOpenCode scratch (not source)
```

## WHERE TO LOOK
| Task | Location |
|------|----------|
| Backend API surface | `backend/app/routers/` |
| Backend business logic | `backend/app/services/` |
| Pydantic schemas | `backend/app/models/schemas.py` |
| Auth (JWT) | `backend/app/core/auth.py` |
| Settings / env | `backend/app/config.py` |
| Frontend pages | `frontend/src/app/<feature>/page.tsx` |
| UI primitives | `frontend/src/components/ui/` (shadcn-style) |
| API client + token mgmt | `frontend/src/lib/api.ts` |
| Shared TS types | `frontend/src/types/index.ts` |

## CODE MAP (high-traffic only)
| Entry | Role |
|-------|------|
| `backend/app/main.py` | FastAPI app, lifespan, CORS, mounts 6 routers under `/api/*` |
| `backend/app/config.py` | Pydantic Settings — reads `.env`, creates `data/`, `data/chroma/`, `data/cache/`, `data/uploads/`, `data/questions/` |
| `backend/app/services/llm_service.py` | Wraps DashScope qwen models (default/deep/long tiering) |
| `backend/app/services/rag_service.py` | In-memory 31-question bank + matching/scoring |
| `backend/app/services/voice_service.py` | WebSocket interview session lifecycle |
| `frontend/src/app/layout.tsx` | Root layout — Inter + JetBrains Mono fonts, dark theme, Sidebar + Header chrome |
| `frontend/src/lib/api.ts` | Fetch wrapper, JWT token mgmt, device-id, all backend calls |
| `frontend/src/app/page.tsx` | Landing page (181 lines) — links to 4 features |

## CONVENTIONS
- **Backend routers** are mounted at `/api/<name>` and live in `app/routers/<name>_router.py`. Each exposes a single `router = APIRouter()`.
- **Service layer** uses module-level singletons (`llm_service`, `voice_service`) — NOT classes. Import the instance.
- **Schemas** are centralized in `app/models/schemas.py` (single file, no per-domain files).
- **Frontend path alias**: `@/*` → `src/*` (configured in tsconfig). All imports use `@/`.
- **Frontend token keys**: `interview_access_token`, `interview_refresh_token`, `interview_device_id` — localStorage.
- **No tests**. `backend/tests/` exists but is empty. Frontend has no test setup.
- **No CI/CD config** (no `.github/workflows`, no Dockerfile).
- **No linter config** for backend (no ruff/black/mypy). Frontend has `next lint` only.

## ANTI-PATTERNS (THIS PROJECT)
- **NEVER create new schemas outside `models/schemas.py`** — even when adding new feature area.
- **NEVER bypass `services/` from routers** — routers MUST go through service module-level functions.
- **NEVER commit `.env`** — it contains `DASHSCOPE_API_KEY`. Use `.env.example` if adding new keys.
- **Frontend pages >600 lines** (`resume/page.tsx` 898, `qa/page.tsx` 885, `interview/page.tsx` 641) — these are not yet refactored. Don't make them worse; if touching them, consider extracting.
- **JWT secrets have hardcoded defaults** in `config.py` (`interview-ai-secret-key-change-in-production`). Production deployments MUST override via env.
- **No type annotations on Pydantic schemas verified**. New schemas: be strict.

## UNIQUE STYLES
- Backend singletons named `<name>_service` (snake_case module), not class instances.
- Frontend uses `class-variance-authority` (cva) for UI primitives — copy the pattern in `components/ui/button.tsx`.
- Dark theme by default in `layout.tsx` (`<html className="dark">`).
- Custom Tailwind utilities: `glass-card`, `glass-card-hover`, `gradient-text`, `bg-grid`, `bg-radial-fade` (defined in `src/styles/globals.css`).
- Tokens managed client-side via raw `localStorage` (no httpOnly cookies). Device-id auto-generated via `crypto.randomUUID()`.
- Chinese-first UI copy throughout (zh-CN).

## COMMANDS
```bash
# Backend (Windows)
cd backend
python -m venv venv && venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Backend (Linux/Mac)
cd backend && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Or use launchers
backend/start.bat   # Windows
backend/start.sh    # Linux/Mac

# Frontend
cd frontend
npm install
npm run dev         # http://localhost:3000

# API docs (after backend up)
# http://localhost:8000/docs
```

## NOTES
- DashScope API key REQUIRED — system fails silently without it.
- ChromaDB dir created at runtime (`data/chroma/`) — first startup must succeed or it won't initialize.
- WebSocket endpoint at `/api/voice/ws/interview?session=<id>` for real-time voice.
- README is in Chinese; comments in code mix zh-CN and English (lean zh-CN in user-facing, English in code internals).