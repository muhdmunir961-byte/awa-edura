# AWA EDURA — UI/UX & Feature Audit

Date: 2026-12-18
Scope: `web/` (Vite + React 19 + Tailwind 4) and `backend/` (Express + Turso).
Method: full read of every source file, production build check, and a checklist pass against
`ui-ux-pro-max` (pro-rules), `ui-designer`, `frontend-design`, `emil-design-eng`,
`accessibility-engineering` and `verification-before-completion`.

Baseline build: `npx vite build` → OK (47 modules, 415.75 kB JS / 48.76 kB CSS). No tests exist.

---

## 1. Findings by severity

### P0 — feature broken or misleading

| # | Where | Finding | Evidence |
|---|-------|---------|----------|
| 1 | `store/eduraStore.jsx` | Backend is never read. `api.getState()` exists but no page or store code calls it. Every reload resets to seed data; nothing survives a refresh. | `api.getState` unused (`grep` = 1 hit, definition only) |
| 2 | `pages/TvDisplayPage.jsx` | TV token gate is dead code: `useState(true)` for `unlocked`, the typed token is never compared to any account. | line ~16 `const [unlocked, setUnlocked] = useState(true)` |
| 3 | `pages/KartuQrPage.jsx` | `?student=` is read from `window.location.search` once in `useState`, so navigating from the student grid does not change the selected card. | `useState(initialId)` from non-reactive read |
| 4 | `components/EduraAiBubble.jsx` + store | No agent choice: `askEduraAi` takes `aiPool.find(m => m.enabled)` — the first enabled entry, ignoring `priority`, ignoring user intent, no fallback loop, no timeout, no AbortController. | `const activeModel = aiPool.find((m) => m.enabled) || aiPool[0]` |
| 5 | store | `saveAssessment` recomputes a student average from a stale `assessments` closure and adds the new score a second time. Averages drift upward on every save. | `const scores = [...all.map(...), Number(entry.score)]` |
| 6 | `pages/ScanPage.jsx` | Scan clock is a 4-button simulator (06.20 / 06.30 / 06.35 / 07.02). The real time never reaches `scanQr`, so late minutes are whatever the operator picked. | `TIME_PRESETS` + `simMins` default `06.35` |
| 7 | `pages/RekapPage.jsx` | CSV exported without a UTF-8 BOM (Excel shows `Ã©`-style mojibake) and the object URL is revoked in the same tick as the click. | `a.click(); URL.revokeObjectURL(url)` |
| 8 | `pages/LoginPage.jsx` | Submit accepts anything: no server auth call, password input is pre-filled with 8 bullets, and `POST /api/auth/login` is never used. | `handleSubmit` only calls `setUser` |
| 9 | store | `approveLeave` updates attendance from a closure but never broadcasts the new attendance, so a second tab / TV keeps the old status. | missing `broadcast("SYNC_ATTENDANCE", …)` |
| 10 | `pages/PengaturanPage.jsx` | Maintenance mode is localStorage-only; `POST /api/system/maintenance` exists on the server and is never called. Two devices disagree on whether school is in maintenance. | `localStorage.getItem("edura_maintenance")` |

### P1 — data honesty (the charts are not real)

| # | Where | Finding |
|---|-------|---------|
| 11 | `AdminDashboardPage` | "Tren Kehadiran Mingguan" is hardcoded `[93, 96, 91, 95]`; only Friday's value is computed. Four of five points are invented. |
| 12 | `AdminDashboardPage` | Per-grade bars use `pct = students ? round(...) : 92` and then `Math.max(25, pct)`. A grade with no students shows 92%; a grade at 4% shows 25%. |
| 13 | `TvDisplayPage` | "IPK Rata² Sekolah: 3.74" is a literal. Teacher "ratings" are `classes[].rating`, a static seed unrelated to assessments. |
| 14 | `AnalyticsCharts` | Pie slices are drawn as `strokeDasharray = len - 2` on one circle: the 2-unit gap is subtracted from every slice, so displayed arcs are not proportional. Values are rounded to whole % in the legend (can sum to 99/101). |
| 15 | `AnalyticsCharts` | Charts are hover-only, `color` is the only differentiator, no `role="img"`/label, no table alternative, no empty state. Trend chart forces `min = 70` so every series looks flat-ish, and there are no y ticks. |
| 16 | `AnalyticsCharts` | Chart colours are raw hex (`#86EFAC`, `#FDE68A`, `#BFDBFE`, `#FBCFE8`) that are not theme-aware and fail contrast on the Porcelain theme. |

### P2 — design system & sizing

| # | Where | Finding |
|---|-------|---------|
| 17 | all pages | 21 distinct font sizes in `px` (`text-[9.5px]` … `text-[34px]`). Nothing is `rem`, so browser/OS text scaling does nothing. 10–11.5px body copy is below the 12px readable floor. |
| 18 | `index.css` | One radius token (`26px`) for every surface tier; cards, tiles, pills and inputs share it → flat hierarchy (the "SaaS card kit" tell). |
| 19 | `index.css` | Shadow/border tokens are hard-coded per-component with `rgba(0,0,0,0.45)` and `border-white/10`, which do not adapt to the Porcelain (light) theme. |
| 20 | all pages | Dark-hex literals (`bg-[#0B0D11]/90`, `bg-black/25`) used inside cards → unreadable or invisible in Porcelain. |
| 21 | `AppShell` | Touch targets below 44px: header pills `py-1.5` (~26px), `w-3.5 h-3.5` theme swatches (~14px), colour swatches in Canvas (`w-5 h-5`, 20px), footer "•••". |
| 22 | `AppShell` | Main content bottom padding (`pb-28`) does not include `env(safe-area-inset-bottom)`; the fixed dock sits on the home indicator on notched phones. |
| 23 | `AppShell` | Dock renders 4 destinations that the current role may not have access to (e.g. `wali_murid` gets Admin, Siswa, TV and lands on "Akses ditolak"). |
| 24 | modals | Add-student modal, Wali correction modal and broadcast modal have no focus trap, no Escape handler and no `role="dialog"` (the add form and correction form lack it entirely). |
| 25 | `AppShell` | Toast has no `role="status"` / `aria-live`, so screen readers never announce a scan result. |
| 26 | `index.css` | `backdrop-filter` on every card (26px blur + 140% saturate) on top of a full-screen fixed watermark → measurable paint cost on mid-range Android; `prefers-reduced-motion` is respected (good) but the page transition still runs on first paint. |
| 27 | all pages | No loading or skeleton state anywhere. On a cold start every list renders empty for the fetch duration and then pops in. |

### P3 — consistency, i18n, copy

| # | Where | Finding |
|---|-------|---------|
| 28 | `i18n/translations.js` | Only 2 dictionaries of ~40 keys. `KelasPage`, `GuruPage`, `PenilaianPage`, `InfoPage`, `InformasiPage`, `ScanPage`, `AdminDashboardPage` charts, `WaliDashboardPage` modals and all toasts are Indonesian-only. The EN switch changes the header and stops there. |
| 29 | `InfoPage` | Target options are hardcoded `["Kelas 6A", "Kelas 6B"]` instead of the class list. |
| 30 | `PenilaianPage` | Subject list (6 items) does not match seeds (`Matematika`, `Bahasa Indonesia`), and averages shown on cards (`lecture scoreAvg`) are not derived from assessments. |
| 31 | `SiswaPage` | `relation` options `["Ibu","Ayah","Wali"]`, but `INITIAL_STUDENTS` also uses "Ayah"/"Ibu" only — inconsistent with the `guardian.relation` type in the backend (`guardian` table is never written). |
| 32 | `IntegrasiPage` | Telegram connect validates a regex locally and never calls Telegram; the WhatsApp form only toasts; the "Daftar Akun TV" list cannot deactivate or delete an account. |
| 33 | copy | The same facts are repeated as eyebrow + title + subtitle in every card ("Komposisi Kehadiran (Pie Chart)", "Kehadiran Per Jenjang (Kelas 1–6)") — labels restate the component instead of naming the data. |
| 34 | `AdminDashboardPage` | "Siswa Sudah Absen & Kabar Wali Murid" is an unbounded list of `attendance.slice(0,5)` including sick students who never scanned. |

---

## 2. What already works (keep)

- Routing, role→route map, 4 colour themes, glass vocabulary, `GlassSelect` custom dropdown (keyboard Escape + outside click), QR SVG generator (real, scannable), camera scanner with graceful fallback, print CSS for the student card, BroadcastChannel cross-tab sync, Turso schema + scan endpoint, audit log entries on every mutation.

## 3. Decisions taken for the polish pass

1. **Data honesty first.** Every number on screen must come from a record. Where a series does not exist (7-day history), seed real daily records and compute from them; if there is still no data, render an explicit empty state instead of a plausible default.
2. **One typed scale.** Replace every `text-[Npx]` with rem/fluid tokens; floor body copy at 12px; headings fluid with `clamp()`.
3. **Three surface tiers + radius scale.** `surface-1` (card) → `surface-2` (tile) → `surface-3` (inset) with radii 22 / 16 / 12 and a pill token, so hierarchy is visible without colour.
4. **Semantic tokens only.** Status colours (`--ok`, `--warn`, `--danger`, `--info`) and their soft backgrounds, defined per theme.
5. **Skeletons everywhere data can be pending**, including hydration, charts and AI replies.
6. **AI is a first-class feature**: choose an agent, test its connection, fetch a URL for context, call the API with timeout/fallback, and show which agent answered plus latency and token usage.
7. **Every control has a label, a focus ring and a 44px hit area.**
