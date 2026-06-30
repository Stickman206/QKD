# FRONTEND/src/components KNOWLEDGE BASE

**Pattern:** shadcn/ui (Radix primitives + cva variants) + project-specific
**File count:** 15 files across 4 subdirs
**Helper:** `cn()` from `@/lib/utils` (clsx + tailwind-merge)

## OVERVIEW
Three component layers: `ui/` (Radix + cva primitives), `layout/` (global chrome), `common/` (project-specific shared). Plus `charts/` for ECharts wrappers. All components are client or server — check `"use client"` directive.

## STRUCTURE
```
frontend/src/components/
├── ui/                          # Radix + cva primitives (shadcn-style)
│   ├── button.tsx               # cva variants: default/destructive/outline/secondary/ghost/link × size
│   ├── card.tsx                 # Card composition primitives
│   ├── badge.tsx                # Badge variants
│   ├── input.tsx                # Styled <input>
│   ├── label.tsx                # Radix Label wrapper
│   ├── progress.tsx             # Radix Progress wrapper
│   ├── scroll-area.tsx          # Radix ScrollArea wrapper
│   ├── tabs.tsx                 # Radix Tabs composition
│   └── textarea.tsx             # Styled <textarea>
├── layout/                      # Global app chrome (used in app/layout.tsx)
│   ├── Sidebar.tsx              # Main nav (links to all features)
│   └── Header.tsx               # Top bar
├── common/                      # Project-specific shared widgets
│   ├── EmptyState.tsx           # Empty data placeholder
│   ├── LoadingSpinner.tsx       # Loading indicator
│   └── ScoreBadge.tsx           # Numeric score badge (e.g. "85/100")
└── charts/
    └── RadarChart.tsx           # ECharts radar wrapper for assessment reports
```

## WHERE TO LOOK
| Need | Location |
|------|----------|
| New Radix-based primitive | `ui/` — copy pattern from `button.tsx` (cva + Slot) |
| Modify sidebar/header | `layout/` — these mount globally from `app/layout.tsx` |
| Project-wide widget (e.g. error banner) | `common/` |
| New chart type | `charts/` — wrap ECharts in a typed React component |
| Class name merging | `cn()` from `@/lib/utils` |

## CONVENTIONS
- **UI primitives** (`ui/`): shadcn pattern — Radix primitive + `cva` for variants + `cn()` for class merging. Default-export the component. Use `React.forwardRef` (copy `button.tsx`).
- **Variants via cva**: Define a `<Name>Variants` constant, export both the function and the type. Components take `VariantProps<typeof variants>`.
- **`Slot` pattern**: When a primitive can render as `<button>` OR `<a>` (e.g. `button.tsx`), use `@radix-ui/react-slot`'s `Slot` so `asChild` works.
- **No business logic** in `ui/` — pure presentation.
- **Layout components** (`layout/`) are global — don't add per-page logic. They mount in `app/layout.tsx`.
- **Common components** (`common/`) take props, render data, no API calls.
- **Charts** (`charts/`) wrap ECharts. Use a ref + `useEffect` pattern (see `RadarChart.tsx`). Destroy instance on unmount.

## ANTI-PATTERNS
- **DO NOT add new primitives without checking `@radix-ui/*` first** — many primitives (Select, Dialog) are not yet wrapped. Wrap, don't reinvent.
- **DO NOT put business logic in `ui/`** — keep pure. Move to `common/` if it grows.
- **DO NOT bypass `cn()`** — never use template strings for className (`"foo " + isActive && "bar"`). Use `cn("foo", isActive && "bar")`.
- **DO NOT forget `"use client"`** — Radix components need it. All `ui/`, `layout/`, and `common/` components likely need it. Verify.
- **DO NOT export from a component file's parent barrel** — components are imported directly (`@/components/ui/button`).

## UNIQUE STYLES
- Project uses **`dark:` variants by default** (root layout has `className="dark"`). Don't write light-mode styles.
- Standard gradient panel border: `border-white/5` with `bg-gradient-to-br from-cyan-400/20 to-violet-500/20`.
- Glass panel: `glass-card` + `glass-card-hover` (defined in `styles/globals.css`).
- Status colors lean on Tailwind semantic names: `text-cyan-400` for primary highlights, `text-violet-500` for secondary, `text-muted-foreground` for de-emphasized.

## COMMANDS
```bash
# No specific commands — components consumed by pages
# Add a new Radix primitive:
npm install @radix-ui/react-<name>
# Then create src/components/ui/<name>.tsx following button.tsx pattern
```

## NOTES
- `button.tsx` is the canonical reference — read it before adding new primitives.
- `card.tsx` provides Card composition primitives (CardHeader, CardTitle, etc.) — used everywhere.
- `ScoreBadge.tsx` is the only scoring UI primitive — assessment reports rely on it.
- `RadarChart.tsx` is the only chart — assessment report page depends on it. If ECharts API surface changes, update here first.
- No Storybook. No visual regression tests. Changes verified by manual run.