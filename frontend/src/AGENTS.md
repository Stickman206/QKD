# FRONTEND/src KNOWLEDGE BASE

**Stack:** Next.js 14 (App Router) · TypeScript 5.3 · Tailwind 3.4 · React 18
**UI:** Radix UI primitives + shadcn/ui pattern (cva) · Zustand · ECharts · react-markdown
**File count:** 27 TS/TSX files across 6 subdirs
**Port:** 3000 (dev) · API expects `http://localhost:8000`

## OVERVIEW
Next.js 14 App Router frontend. Path alias `@/*` → `src/*`. Single root layout (dark theme, Inter + JetBrains Mono, Sidebar+Header chrome). Pages are colocated in `src/app/<route>/page.tsx`. UI primitives use shadcn/ui pattern with Radix + cva.

## STRUCTURE
```
frontend/src/
├── app/                          # App Router pages (see app/AGENTS.md)
│   ├── layout.tsx                # Root layout: fonts, dark theme, sidebar+header
│   ├── page.tsx                  # Landing page (181 lines)
│   ├── resume/page.tsx           # Resume builder — 898 lines (large)
│   ├── qa/page.tsx               # RAG Q&A — 885 lines (large)
│   ├── interview/page.tsx        # Voice interview UI — 641 lines (large)
│   └── report/page.tsx           # Evaluation report viewer
├── components/
│   ├── ui/                       # shadcn-style primitives (see components/AGENTS.md)
│   ├── layout/                   # Sidebar.tsx, Header.tsx — global chrome
│   ├── common/                   # EmptyState, LoadingSpinner, ScoreBadge
│   └── charts/                   # RadarChart.tsx — ECharts wrapper
├── lib/
│   ├── api.ts                    # All backend calls + JWT token mgmt (427 lines)
│   ├── constants.ts              # Static enums/values
│   └── utils.ts                  # cn() helper for className merging
├── hooks/
│   └── useAuth.ts                # Auth state hook
├── types/
│   └── index.ts                  # ALL shared TypeScript types (mirror backend schemas)
└── styles/
    ├── globals.css               # Tailwind + custom utilities (glass-card, gradient-text)
    └── index.ts                  # Barrel export
```

## WHERE TO LOOK
| Task | Location |
|------|----------|
| Add new page | `src/app/<route>/page.tsx` (creates the route automatically) |
| Modify global chrome | `src/components/layout/` |
| Add backend call | `src/lib/api.ts` — add typed function, never fetch directly in components |
| Add reusable UI element | `src/components/ui/` (Radix + cva) |
| Add visualization | `src/components/charts/` (ECharts) |
| Cross-cutting logic | `src/hooks/` (e.g. `useAuth`) |
| Define a TS type | `src/types/index.ts` — mirror Pydantic schema |

## CONVENTIONS
- **Path alias**: `@/*` → `src/*`. All imports use `@/`. Never use `../../../`.
- **Page convention**: `src/app/<route>/page.tsx` exports default component. Page-level state lives here; extract to `lib/` or `hooks/` if shared.
- **API access**: Always go through `src/lib/api.ts`. Never `fetch()` directly in components. Functions are typed against `src/types/index.ts`.
- **Token mgmt**: `localStorage` keys `interview_access_token` / `interview_refresh_token` / `interview_device_id`. `lib/api.ts` handles get/set/clear. Device-id auto-created via `crypto.randomUUID()`.
- **Env vars**: `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`), `NEXT_PUBLIC_WS_URL` (default `ws://localhost:8000`). Defined in `lib/api.ts` line 28-29.
- **Class merging**: `cn()` from `lib/utils.ts` (uses `clsx` + `tailwind-merge`). Use everywhere instead of template strings.
- **Dark theme**: Default. `<html className="dark">` in `layout.tsx`. Tailwind `dark:` variants everywhere.
- **Fonts**: Inter (sans, CSS var `--font-inter`) + JetBrains Mono (mono, `--font-mono`). Loaded via `next/font/google` in `layout.tsx`.
- **State**: Zustand for complex state (`zustand` v4.4 in package.json). React state for page-local.

## ANTI-PATTERNS
- **DO NOT use `fetch()` directly in components** — always via `lib/api.ts`.
- **DO NOT define types in components** — put them in `src/types/index.ts` (mirror backend schemas).
- **DO NOT bypass `useAuth`** — token logic is centralized in `hooks/useAuth.ts` and `lib/api.ts`.
- **DO NOT inline styles** — use Tailwind utilities. Custom utilities live in `styles/globals.css` only.
- **DO NOT add pages as `.tsx` siblings of `page.tsx`** — only `page.tsx` exports become routes. Helper components go in a `_components/` subdir.
- **DO NOT use raw `localStorage`** outside `lib/api.ts` — token keys are managed there.
- **Large pages** (`resume` 898, `qa` 885, `interview` 641) are unrefactored monoliths. Don't add features without considering extraction.

## UNIQUE STYLES
- Custom Tailwind utilities (in `styles/globals.css`):
  - `glass-card`, `glass-card-hover` — frosted glass panels
  - `gradient-text` — cyan→violet text gradient
  - `bg-grid`, `bg-radial-fade` — hero background patterns
- `bg-gradient-to-br from-cyan-400/20 to-violet-500/20` — standard gradient panel border (used in `page.tsx` repeatedly).
- Lucide icons throughout (`lucide-react`). Common: `Sparkles`, `Brain`, `Zap`, `TrendingUp`, `FileText`, `Mic`.
- Animations: `animate-fade-in`, `animate-slide-up` (defined in globals.css).
- zh-CN is the primary UI language. Avoid hardcoded English strings in user-facing copy.
- `RadarChart.tsx` is the only ECharts wrapper — other charts should follow the same pattern.

## COMMANDS
```bash
cd frontend
npm install            # First time
npm run dev            # Dev server with HMR — http://localhost:3000
npm run build          # Production build
npm run start          # Serve production build
npm run lint           # next lint (default config, no custom rules)
```

## NOTES
- The 3 large pages (`resume`, `qa`, `interview`) are pre-refactor monoliths — refactoring candidate but not yet started.
- `next lint` exists but no `.eslintrc` is custom-configured — uses Next.js defaults.
- No test framework installed. No Jest, no Vitest, no Playwright.
- Tailwind config defaults — no `tailwind.config.js` overrides (or follows framework defaults if present).
- `tsconfig.json` must define the `@/*` path alias. Verify before adding files.