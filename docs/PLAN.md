# AWA EDURA — Polish Plan

Companion to `docs/AUDIT.md`. Every item below is implemented in this pass unless marked **next**.

## 0. Design direction (one line)

**"Gate instrument": a calm, technical operations panel for a school morning** — hairline-bordered
glass surfaces at three clearly separated depths, a single accent per theme, tabular numerals for
every count, and one signature moment: the live gate count with a heartbeat dot.

Why this and not the current card kit: the product's whole job is one number that changes every
morning (who has arrived). The interface should read like an instrument that reports facts, not a
marketing page wrapped in frosted cards.

## 1. Token system

### Colour (semantic, per theme; four themes: obsidian / emerald / sapphire / porcelain)

| Token | Role |
|---|---|
| `--bg-page`, `--bg-glow-1/2` | page canvas |
| `--surface-1` | card (blur 18px) |
| `--surface-2` | tile inside a card |
| `--surface-3` | inset / code / input |
| `--border-soft`, `--border-strong` | hairline separators, adaptive per theme |
| `--text-strong`, `--text-main`, `--text-muted` | 3 text levels, all ≥4.5:1 on their surface |
| `--accent`, `--accent-ink`, `--accent-soft` | the one accent + its tint |
| `--ok`, `--warn`, `--danger`, `--info` + `-soft` | status, never raw Tailwind hues |
| `--ring` | focus ring (2px offset) |
| `--shadow-1/2/3` | elevation, low-opacity per theme |

Contrast rule: `--text-muted` is checked against `--surface-1` in all four themes (≥4.5:1).
Porcelain flips the shadow direction and lowers border alpha instead of inverting the dark values.

### Type

Scale in rem with a 1.25 ratio, headings fluid:

```
--fs-100: 0.625rem  (10px, non-essential numerals only)
--fs-200: 0.75rem   (12px, labels — the floor for body copy)
--fs-300: 0.8125rem (13px, dense UI)
--fs-400: 0.875rem  (14px, body)
--fs-500: 1rem      (16px, lead)
--fs-600: clamp(1.0625rem, 0.98rem + 0.42vw, 1.25rem)  (section titles)
--fs-700: clamp(1.375rem, 1.18rem + 0.95vw, 1.75rem)   (page titles)
--fs-800: clamp(1.625rem, 1.3rem + 1.6vw, 2.25rem)     (hero numerals)
```

- `font-variant-numeric: tabular-nums` on every count, time and score (`.num`).
- Letter-spacing: `-0.02em` on ≥20px, `0` on body, `0.02em` on ≤12px labels.
- One family (Inter Variable, already self-hosted), weights 400/500/600/800 only.
- Monospace for codes: QR codes, NIP, tokens.

### Space, radius, motion

- Space steps: 4 / 8 / 12 / 16 / 20 / 24 / 32 (Tailwind's default scale is fine; the rule is "no 5, 7, 9, 11, 13").
- Radius: `--r-sm: 10px` (inset), `--r-md: 16px` (tile), `--r-lg: 22px` (card), `--r-xl: 28px` (sheet), `--r-pill: 999px`.
- Motion: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`.
  Press feedback 120ms, dropdowns 180ms, modals 240ms, sheets 300ms. No `transition: all`.
  `prefers-reduced-motion` kills transforms and keeps opacity.
- Focus: `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }` on every control.

## 2. Layout & sizing compatibility

- Content max-width 1140px, gutters 16 → 24px by breakpoint.
- Tested widths: 360 / 390 / 768 / 1024 / 1440, plus landscape phone.
- Bottom dock height + safe-area inset: `padding-bottom: calc(96px + env(safe-area-inset-bottom))` on main.
- Dock shows only routes the current role can open; the centre action becomes the role's primary action (Scan for staff, Canvas for parents).
- Touch targets ≥44×44 for every interactive element; pills get `min-height: 36px` + expanded hit area, icon-only buttons get `aria-label`.
- No horizontal scroll at 360px: tables get a scroll container with a sticky first column; the longest strings are truncated with `title`.

## 3. Data & store

- `hydrate()` on mount: `GET /api/state/bundle` (single round trip) → maps rows into the store shape; on failure falls back to the last `localStorage` snapshot and sets `offline: true` (visible badge, no blocking).
- `hydrating` flag drives skeletons (no layout shift: skeletons match final heights).
- Mutations: optimistic update + `POST /api/<table>` upsert + audit log entry; failures surface in the toast with a retry.
- Every write broadcasts on `BroadcastChannel` (including leave approvals and assessment→average).
- Attendance records carry a real `date`; 7-day trend is computed from stored history.
- Seed data (demo workspace) only for `owner` / `edura_admin`; school roles start from API rows.

## 4. Charts (precise)

New `AnalyticsCharts.jsx` with three primitives, all data-in / no literals:

1. `DonutChart` — exact SVG arc paths (large-arc flag from the angle), 1.5px visual gap implemented by
   insetting each arc's start/end angle (not by shortening the dash array), legend percentages using
   largest-remainder rounding so they sum to exactly 100, centre shows the hovered slice or the total,
   keyboard-focusable legend rows, `role="img"` + `aria-label`, and a hidden `<table>` alternative.
2. `BarChart` — nice-number y scale computed from data (`niceMax`), gridlines at tick values, bars
   scaled to `value / niceMax` (0 shows a 2px stub, never a 25% floor), value labels, x labels
   truncated with `title`, full-height hover/focus highlight.
3. `TrendChart` — real date series, y scale from the data range with padded nice ticks, area + line +
   point markers, crosshair tooltip on hover/focus, day labels from the record dates (not literals),
   and an explicit "Belum ada data" state when a day has no records.

Empty-state rule: a slice/bar/series with no records renders an empty state, never a default value.
The TV "IPK sekolah" becomes the real mean of `scoreAvg`; teacher ratings come from `assessments`.

## 5. AI (agent + API + URL)

- **Agents**: `aiAgents` replaces `aiPool`. Each entry: `id, name, persona, provider, baseUrl, model,
  token, enabled, priority, temperature, quota, used, latencyMs, status, supportsVision`.
  Four seeded agents: *Edura Tutor* (Socratic, student-safe), *Edura Admin* (school operations),
  *Edura Writer* (announcement drafter), *Edura Research* (fetch a URL and summarise).
- **Choose agent** in two places: the chat bubble header (GlassSelect) and Settings (default agent +
  per-agent editing, enable/disable, priority, add/remove, "Test connection" that performs a real
  `GET /models` or 1-token completion and records real latency).
- **Fetch via API**: `POST /api/ai/chat` on the backend proxies to the chosen agent's
  OpenAI-compatible `/chat/completions` (or Anthropic messages API), so keys can live on the server
  (`AI_AGENTS` / `OPENAI_API_KEY` env) and CORS is a non-issue. The browser falls back to a direct
  call when a token is present client-side and the backend has no agent configured.
- **Fetch via URL**: paste or attach a link → `GET /api/fetch?url=` (SSRF-guarded: http/https only,
  private/loopback ranges blocked, 8s timeout, 400KB cap, HTML→text with `<title>`). The extracted
  text is injected into the prompt as `Sumber: <url>` and shown as a chip on the message.
- Streaming: plain JSON response with `X-Accel`-friendly size; UI shows a typing skeleton then swaps in
  the answer. Errors are surfaced (status + message) with a Retry button, never silently downgraded.
- Local deterministic fallback stays for the offline case and is labelled `Lokal (offline)`.

## 6. Skeletons

`components/Skeleton.jsx`: `Skeleton`, `SkeletonText` (n lines), `SkeletonCard`, `SkeletonStat`,
`SkeletonChart`, `SkeletonList`. Shimmer uses a single `@keyframes` with `--ease-in-out`, disabled
under reduced motion. Every page that renders API-backed lists shows the skeleton while
`hydrating`, sized to the final layout to keep CLS at 0.

## 7. Accessibility & functional fixes

- Dialogs: `role="dialog"`, `aria-modal`, labelled title, focus on open, focus trap, Escape closes,
  scroll lock; scrim contrast checked in both light and dark.
- Toast: `role="status" aria-live="polite"`, positioned above the dock + safe area.
- Fixes: TV token gate, KartuQR `?student=` reactivity, scan real clock (+ optional backdated entry),
  average recomputation from source of truth, leave approval broadcast, CSV BOM + deferred revoke,
  maintenance mode server sync, login via `POST /api/auth/login` with real error surface, i18n for
  page titles/labels, dynamic class lists in Info form, Integrasi TV account deactivate/delete,
  teacher rating from assessments.
- Performance: blur only on floating chrome (header, dock, sheets), cards use a solid translucent
  surface; watermark removed from content pages (kept on login/TV only); fonts preloaded.

## 8. Verification & deploy

- `npx vite build` must stay green; grep for leftover `text-[Npx]`, `Math.max(25`, hardcoded chart hex.
- Manual viewport pass at 360 / 768 / 1440 (Playwright if available, otherwise `web_screenshot` on the
  deployed URL for each key route).
- Deploy `web/dist` to Cloudflare Pages project `awa-edura` (custom domain
  `sdncb09-edura.awatech.my.id`), push backend changes to GitHub and confirm
  `sdncb09-api.awatech.my.id/api/ai/agents` answers.
- Commit in small, named commits; final summary in `docs/POLISH-REPORT.md`.
