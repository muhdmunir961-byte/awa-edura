# AWA EDURA — Polish Report

Date: 2026-12-18
Scope: `web/` (Vite + React 19 + Tailwind 4), `backend/` (Express + Turso), Cloudflare Pages deploy.
Companion documents: `docs/AUDIT.md` (findings, P0–P3) and `docs/PLAN.md` (direction, tokens, decisions).

---

## 1. What shipped

### Design system (`web/src/index.css`)
- Semantic tokens per theme (`obsidian`, `emerald`, `sapphire`, `porcelain`): `--surface-1/2/3`,
  `--border-soft/strong/inset`, `--text-strong/main/muted/faint`, `--ok/warn/danger/info` (+ soft),
  `--ring`, `--shadow-1/2/3`, chart palette `--chart-1..6`, `--grid-line`.
- Three surface tiers with a radius scale (22 / 16 / 12 / pill) instead of one 26px card.
- Rem type scale: 8 headline utilities (`t-100` … `t-800`, headings fluid via `clamp()`), `num`
  (tabular figures), `mono`, `.badge` + `.badge-ok/warn/danger/info/muted/accent`, `.btn` +
  `.btn-primary/ghost/danger/sm`. **No `px` font sizes remain** in `web/src`.
- Motion tokens (`--ease-out`, `--ease-in-out`, `--dur-*`), reduced-motion honoured, single shimmer
  keyframe for skeletons, focus ring on every control.
- `index.html`: removed `user-scalable=no`, added `viewport-fit=cover`, font preload, theme-color.
- `public/_headers`: `Permissions-Policy: camera=(self)` — the old `camera=()` **blocked the QR
  scanner**; CSP now allows `img-src https:` for remote avatars.

### Skeletons (`components/Skeleton.jsx`)
`Skeleton`, `SkeletonText`, `SkeletonRow`, `SkeletonList`, `SkeletonStat`, `SkeletonCard`,
`SkeletonGrid`, `SkeletonChart` (donut / bar / trend), `SkeletonPage`. Every API-backed list,
chart, card grid and the AI reply now shows a sized skeleton while `hydrating`.

### Charts (`components/AnalyticsCharts.jsx` + `lib/stats.js`)
- `DonutChart`: real SVG arc paths, gap applied as an angle inset (not by shortening the dash
  array), largest-remainder percentages that sum to exactly 100, hover/focus readout, hidden
  table, empty state.
- `BarChart`: nice-number y axis, gridlines, honest `null` bars (no 25% floor, no "92% if empty"),
  per-bar label + caption, focusable.
- `TrendChart`: series computed from stored attendance records per date (Sunday skipped), y scale
  from the data range, gaps where a day has no records, tooltip, table alternative.
- All chart colour comes from theme tokens; the TV "IPK sekolah" is now the real mean of
  `scoreAvg` instead of the literal 3.74.

### Data layer (`lib/api.js`, `store/eduraStore.jsx`)
- `GET /api/state/bundle` on boot, localStorage cache fallback, `offline` + `syncPending` flags,
  an offline write queue that flushes on `online`, per-request timeouts and typed `ApiError`.
- Optimistic writes go through `POST /api/state/:table` (upsert) and `DELETE /api/state/:table/:id`.
- Real 7-day attendance history (records, not literals); `attendance` = today's slice of `history`.
- Every mutation broadcasts (leave approvals included), audit log entry written for each action.

### AI: agents, API and URL
- `aiAgents` (4 seeded personas: Admin, Tutor, Writer, Research) with editable name, tag, persona,
  base URL, model, token, protocol (OpenAI-compatible or Anthropic), temperature, priority,
  vision flag, enable/disable, add/remove, **and a real "Uji koneksi"** that calls the provider and
  records latency.
- Choose the agent in the chat bubble ("Agen" panel) and in Pengaturan ("Jadikan agen chat").
- `POST /api/ai/chat` proxies server-side (keys can stay on the server: `OPENAI_API_KEY`,
  `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `AI_AGENTS` JSON);
  the browser falls back to a direct call when only a client token exists.
- **Fetch via URL**: paste a link in the bubble or on the Canvas page → `GET /api/fetch?url=` →
  SSRF-guarded (http/https only, private ranges blocked after DNS lookup, 4 redirects, 9 s
  timeout, 400 KB cap, HTML→text + title) → injected as a system source for the answer.
- Replies show which agent/model answered, latency and token usage; provider errors are surfaced
  with the real message, and "Ulangi pertanyaan terakhir" retries.
- Local deterministic assistant remains for the no-key / offline case and is labelled as such.

### Backend (`backend/src/index.js`)
New/extended: `/api/state/bundle`, `/api/state/:table` upsert, `DELETE /api/state/:table/:id`,
`/api/auth/roles`, `/api/auth/login` (6 roles, HMAC token), `/api/auth/me`,
`/api/system/status` + `/api/system/maintenance` (owner by token **or** control key),
`/api/system/settings`, `/api/attendance/scan` (cutoff from `meta.entry_cutoff`, pulang mode),
`/api/attendance/history`, `/api/ai/agents`, `/api/ai/test`, `/api/ai/chat`, `/api/fetch`,
`/api/telegram/connect|status|send` (real BotFather `getMe` + `sendMessage`), `/api/ai/log`.
Schema grew: `teachers`, `assessments`, `leave_letters`, `tv_accounts`, `ai_chat`, `ai_usage`,
`classes.pulang_mode`, `classes.pulang_time`.

### Fixed bugs (from the audit)
| Audit # | Fix |
|---|---|
| 1 | Store hydrates from the server (`bundle`) + offline cache + write queue |
| 2 | TV token gate validates against real TV accounts (wrong token shows an error) |
| 3 | `?student=` is reactive (`useRouteSearch`) — the card switches when opened from the student grid |
| 4 | Agent choice, priority fallback, timeout, error surface, usage tracking |
| 5 | Student average recomputed from all saved subject scores, no double count |
| 6 | Scan clock is the real WIB time (manual override only on purpose) |
| 7 | CSV export: UTF-8 BOM + deferred `revokeObjectURL` |
| 8 | Login calls `POST /api/auth/login`; real error surface; no pre-filled password |
| 9 | Leave approval broadcasts attendance + persists |
| 10 | Maintenance mode persists to the server |
| 11–16 | Charts rebuilt from records; no literals; empty states; a11y tables |
| 17–27 | Rem scale, 3 surface tiers, semantic colours, 44px targets, safe-area insets, dialogs, aria-live toast |
| 28–34 | i18n keys for nav + page titles, dynamic class lists, honest counts, deactivate/delete TV accounts |

### New files
`components/Skeleton.jsx`, `components/Icon.jsx`, `components/Dialog.jsx`, `lib/stats.js`,
`lib/router.js`, `scripts/cf-deploy.mjs`, `docs/*`.

---

## 2. Verification evidence

Build: `node node_modules/vite/bin/vite.js build` → OK
(`index-g4sl_hje.js` 495 kB / 142 kB gzip, `index-DUFPcvFa.css` 46.6 kB / 10.4 kB gzip).

Playwright sweep (Chromium, real browser) against the production build served by `vite preview`
with the new backend on `127.0.0.1:3111`:

- 18 routes × viewports **360×640, 390×844, 768×1024, 844×390, 1440×900**:
  **0 console errors, 0 page errors, 0 horizontal overflow** after the last fixes
  (`/` and `/edura-canvas` overflowed at 360px and were fixed).
- Touch targets: only the deliberately `sr-only` file inputs and 16px checkboxes inside 44px labels
  are under 28px.
- Interaction suite (all PASS):
  bubble opens · agent list shows 4 agents · choose agent · attach URL fetches from the server ·
  send message (draft card) · scan class + tap Scan · test agent connection ·
  open QR card from student (`kartu-qr?student=stu-1`) · TV gate rejects a wrong token ·
  TV gate accepts `TV-CB09-8812` · CSV export filename + BOM `efbbbf` · login as wali murid.

Backend endpoint checks (curl against the local Express server with a test double for libSQL):
`/health` 1.1.0 · `/api/ai/agents` catalog · `/api/state/bundle` · student upsert → scan → duplicate
409 · `/api/auth/roles` · unconfigured login 503 · `/api/ai/test` and `/api/ai/chat` return the real
provider error when no key is set · Telegram rejects a malformed token · maintenance 403 without a
key · `/api/fetch` real page (example.com) + rejects `notaurl` and `http://127.0.0.1` ·
`/api/attendance/history` grouping.

Deployed: Cloudflare Pages project `awa-edura`, deployment `ed62948c-7f56-46e1-9521-8953a169bf00`.
`https://sdncb09-edura.awatech.my.id/` serves the new bundle and the corrected headers
(`permissions-policy: camera=(self)`, CSP with `img-src … https:`).

---

## 2b. Follow-up pass (after review)

- **AI is OpenAI-compatible only.** The Anthropic protocol branch is gone from `lib/api.js`,
  `backend/src/index.js` (provider presets, `callProvider`, `/api/ai/test`) and the settings form.
  Every agent speaks `POST {baseUrl}/chat/completions` with `Authorization: Bearer`; the token
  field in Pengaturan says so explicitly.
- **Centre dock button now opens the scanner directly** (`components/ScanSheet.jsx`): a
  mobile-banking style bottom sheet on top of the current page — grabber, class selector,
  "mulai/selesai pulang" toggle, live viewfinder, result card with the student and status, inline
  duplicate/unknown notice, manual code fallback, Escape to close, body scroll lock.
  The full `/scan` page is still one tap away ("Buka halaman scan lengkap").
- **Viewfinder restyled** (`components/CameraQrScanner.jsx`): dark mask around a square frame,
  corner brackets in the accent colour, animated scan line (static under reduced motion), torch
  toggle when the device exposes `torch`, and a 2.6 s debounce so one card in frame is reported once.
- Global toast is suppressed while the sheet is open (feedback lives in the sheet), so nothing
  overlaps the sheet controls.

Verified again with Playwright at 360 / 390 / 1440: sheet opens from the dock button, no overflow,
manual scan records or reports "sudah tercatat", Escape closes, zero console errors, settings show
no protocol/Anthropic controls.

## 2c. Second pass (the "semua" list)

**Security**
- Writes (`POST /api/state/:table`, `DELETE`) require a signed token; delete is admin-only.
  `GET /api/state/bundle` requires a session too (401 without one, the UI keeps its cache and
  shows a "Sesi" chip with a one-tap renew).
- Tokens expire (`TOKEN_TTL_HOURS`, default 12 h). `POST /api/auth/session` issues a **scoped**
  local-session token for roles without env credentials; `DISABLE_LOCAL_SESSIONS=1` turns that off.
- Login + session endpoints are rate-limited per IP (`LOGIN_RATE_LIMIT`, default 12 / 5 min → 429).
- CORS is an allowlist (`ALLOWED_ORIGINS`); the server answers only known origins.
- `scopeRows()` narrows the bundle: `wali` → own class only, `wali_murid` → own child + own
  notifications, staff see everything (`HOMEROOM_CLASS`, `PARENT_STUDENT_ID` set the scope).
- Offline queue stops on 401/403 instead of silently dropping rows.

**Scheduler** (`runScheduler`, every minute, `SCHEDULER=0` disables)
- Task reminders at H-1 19.00 and 06.00 WIB, written to `notifications` with a real status,
  sent to the Telegram channel when a bot token + chat id exist (`/api/system/settings`
  `telegramChatId`, validated), deduplicated with `meta` keys, audit-logged.
- `pulang_mode` resets for every class just after midnight WIB.
- Verified against the real endpoint: task created with `due_at` → next tick produced
  `ntf-rem-<id>-h1` with status "gagal — Bot token atau chat ID channel belum diatur".

**AI streaming**
- `POST /api/ai/chat/stream` (SSE, `X-Accel-Buffering: no`) → `callProviderStream`.
- `chatStream()` in `lib/api.js`, used by the bubble and the canvas: the reply card fills in as
  tokens arrive; a failed stream falls back to the JSON endpoint, then to the local answer.

**Scanner on iPhone** — `lib/qrDecode.js` tries `BarcodeDetector`, otherwise lazily loads
`public/vendor-jsQR.js` (jsQR 1.4.0, MIT, vendored) and decodes the centre crop. Playwright
decoded the app's own card with jsQR while `BarcodeDetector` was absent: `EDURA-9F2K-71A`.

**Media** — `lib/image.js` compresses every upload in a canvas (student photo 320² square,
chat/canvas 960px, announcement 960px, WebP with JPEG fallback) before it reaches state.

**PWA** — `manifest.webmanifest` (icons, shortcuts Scan/Dashboard/Rekap), `sw.js` (navigation
network-first, hashed assets cache-first, API never cached), registration in production only,
`_headers` serves the manifest and keeps `sw.js` uncached.

**Tests** — `npm test` in `web/` runs `node --test tests/` (12 tests, 0 fail): exactPercents sums
to 100, niceScale, attendanceStats, donutSlices, gradeBars (null for a grade without students),
trendSeries (real records, gaps stay null, Sunday skipped), schoolScoreAverage, topStudents,
teacherRatings, WIB time helpers, QR format. Pure logic moved to `lib/chartMath.js`, `lib/time.js`,
`lib/qr.js` so it runs in plain node.

**CRUD** — edit/delete student (dialog prefilled, QR + history untouched), edit/delete teacher,
change class homeroom teacher, delete class (refused while it has active students), delete task,
delete announcement, delete info post.

**Batch print** — "Cetak massal satu kelas": pick a class, prints a 2-column A4 grid of cards
(`@media print` rules), single-card print unchanged.

**Code splitting** — every route except login is `React.lazy` + `<Suspense>` with a
`SkeletonPage` fallback; the entry chunk dropped from 495 kB to 315 kB, pages are 5–18 kB each.

**Polish**
- Count-up animation on the gate number (`lib/useCountUp.js`, reduced-motion aware).
- axe-core (wcag2a + wcag2aa) on `/dashboard/admin`, `/scan`, `/siswa`, `/pengaturan`: 0
  violations (fixed `nested-interactive` on the charts and `scrollable-region-focusable` on the
  audit list).
- TV: `/tv?token=TV-…&kiosk=1` unlocks straight from the URL and hides admin controls.
- Audit log: filter by action, search, CSV export.
- WhatsApp Baileys labelled "simulasi" with an explanatory note; chat ID field added to the
  Telegram panel.
- Scan sheet + camera labels got ID/EN keys.

**Follow-up verification**
- `node --test`: 12/12 pass.
- Playwright route sweep 18 routes × 390/1440: 0 errors, 0 overflow.
- Playwright feature suite (14 checks): student edit, task add→delete, class guard, batch print,
  audit export, SW + manifest, TV URL token, 401→200 write auth, jsQR decode, axe ×4 — all pass.
- Backend curl checks: 401 without token, 401/403 split, scoped parent bundle (1 student, 0
  teachers, 0 audit), chat-id validation 400, SSE stream error passthrough, scheduler tick.


## 2e. Page passes: Rekap, Pengumuman, Kelas, Info, Canvas, Aktiviti

**Rekap (`/rekap`)** — rewritten around its purpose ("laporan kehadiran siap pakai"): range shortcuts
(Hari ini / 7 hari / 30 hari / Bulan ini / custom) with from–to dates, class + sort pickers, five
status totals, **per-class table** with presence bar and **per-student table** (desktop tables,
mobile cards), CSV export and print with school header + signature block. Pure helpers
`recapRows` / `tallyStatuses` / `inDateRange` added to `lib/stats.js` with 4 new unit tests.

**Pengumuman (`/pengumuman`)** — purpose line, "Buat / kelola kelas" shortcut in both forms,
tasks listed as a proper table on ≥768px (Judul · Kelas · Mapel · Batas · Pengingat · Aksi) and as
cards on mobile. Merit appreciation cards appear in the announcement panel (from real `merits`).

**Kelas (`/kelas`)** — prominent "Kelas baru" form (kode + wali), editable **nama kelas**
(`renameClass`), wali picker, delete disabled with reason while active students exist, mode pulang
toggle. Reached from the nav and from Pengumuman.

**Info (`/info`)** — 3-step explainer (kirim surat → wali kelas periksa → absensi berubah), leave
form with siswa (nama · kelas), jenis Izin/Sakit/Cuti, start–end dates + shortcuts, jam keluar /
kembali, **reason templates**, **photo evidence** from camera (`capture`) or album/file with
compression + preview, table on desktop / cards on mobile, filter Semua/Menunggu/Disetujui/Ditolak,
approve or reject with note; approval writes attendance for every day in the range. Backend gained
`leave_letters` columns (start_date, end_date, time_from, time_to, class_id, template, note,
reviewed_by, reviewed_at, evidence) with ALTER migrations.

**Canvas (`/edura-canvas`)** — explains the workflow in 4 steps and where the AI actually runs
(server `/api/ai/chat/stream` → OpenAI-compatible provider; browser token fallback; local fallback),
three study modes (Socratic / jawab langsung / buat latihan soal) that change the prompt, subject
prompt starters, and a "Dijawab: agent · model" badge on every reply.

**Aktiviti (`/aktiviti`)** — new model: `activities`, `activity_slots`, `activity_signups`,
`merits`. Kinds: pulang, kehadiran aktiviti, event berkuota, merit/badge. Live tentative table
(slot state belum/sekarang/selesai from WIB time, refresh 30 s), quota bar with rejection when full,
duplicate guard, appreciation card on merit scan (photo + reason + merit + badge) that also shows
in Pengumuman, merit leaderboard, and "Selesai & notifikasi" closes the activity and notifies every
guardian of participants (recorded in notifications with real status).

**SVG cleanup** — `AnalyticsCharts` gradient id is now per-instance (`useId`) so two charts on one
page no longer share `id="eduraTrendFill"`; the duplicated legacy `site/` folder (old copies of
`sdn-cb-logo.svg` / `awa-logo.svg` with different content) was removed.

**Verification** — `node --test`: 16/16 (4 new recap tests). Playwright page suite 30/30 (rekap,
pengumuman, kelas create→rename→delete, info photo upload + approve, canvas workflow/modes, aktiviti
tentatif/quota/merit card/finish). Route sweep 18 routes × 360/390/768/1440: 0 overflow, 0 console
errors. axe-core: 0 violations on 10 pages (the 4 original plus rekap, pengumuman, kelas, info,
canvas, aktiviti). Live: Pages `9e25e84f`, backend tables exist and accept writes (POST/DELETE
activities 200).


## 2f. Notifications inbox + hardened sessions

**Notifications (`/notifikasi`)** — rebuilt as a real in-app inbox: header counters (belum dibaca /
terkirim / gagal), filter (Semua, Belum dibaca, Terkirim, Gagal), search, day grouping (Hari ini /
tanggal / Sebelumnya), unread dot + left accent, per-item toggle read/unread and "Tandai semua
dibaca". Bell badge in the app shell now counts unread first, falls back to failed. The Telegram bot
status card and channel framing were dropped from the page; `notifications` gained a `read` column
(with ALTER migration) and `markNotificationRead` / `markAllNotificationsRead` persist through the
normal state queue.

**Login screen** — the three footer buttons (Telegram, WhatsApp, Informasi) are removed.

**Sessions & security**
- `POST /api/auth/session`, `POST /api/auth/login` and `GET /api/auth/me` now set an **HttpOnly,
  SameSite=Lax, Secure (in production) cookie** `edura_session` plus a signed `edura_csrf` cookie.
  The response still returns the bearer token for API clients.
- **CSRF**: every unsafe request that carries the session cookie must echo the CSRF cookie in
  `x-edura-csrf`; bearer-token requests are exempt. Verified: cookie write without header → 403,
  with header → 200, anonymous → 401, bearer → 200.
- **Sliding session**: `/api/auth/me` re-issues the cookie once it is past half its TTL (12 h
  default, `TOKEN_TTL_HOURS`).
- **Logout**: `POST /api/auth/logout` clears both cookies; the client calls it on sign-out. After
  logout a cookie-only request gets 401 again.
- **Login lockout**: after 6 failed attempts per IP+role within 15 minutes, login answers 429 with
  `Retry-After` (`LOGIN_MAX_FAIL`).
- **Security headers** on every response: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy:
  camera=(self), microphone=(), geolocation=()`, HSTS in production, `x-powered-by` disabled.
- CORS now sends `Access-Control-Allow-Credentials: true` and allows `x-edura-csrf`.

**Verification** — curl against local and production: cookies set (2), cookie-only bundle 200,
cookie write without CSRF 403 / with CSRF 200, anonymous 401, logout → 401, security headers
present, `read` flag round-trips. Playwright: notification inbox suite 6/6 (no login channel
buttons, counters, mark-all-read clears the bell badge, read toggle, 390 no overflow, 0 console
errors), feature suite 15/15 (incl. the CSRF matrix), page suite 30/30, system suite 20/20, route
sweep 18 routes × 390/1440 clean, axe 0 violations, `node --test` 16/16. Deployed: Pages
`75b98f4a` (bundle `index-Dh27qrEK.js`), Coolify finished, `/health` v1.1.0.


## 2g. Hardening pass + remaining backlog

**Accounts & sessions (production)**
- Six real accounts created in Coolify env: `owner.edura`, `admin.edura`, `kepsek.sdncb09`,
  `wali.kelas6a`, `petugas.gerbang`, `wali.aisyah`. Passwords are stored as scrypt hashes in the
  `scrypt:salt:key` form (colons, not `$` — Coolify/docker interpolates `$name` in env values, which
  silently corrupted the first batch). Generated via `node backend/src/hash.js "password"`.
- `POST /api/auth/session` now refuses password-less sessions for `owner` / `edura_admin` / `admin`
  when `NODE_ENV=production` unless `ALLOW_PRIVILEGED_LOCAL_SESSIONS=1`; non-privileged roles still
  work. `/api/auth/roles` reports `privilegedLocal`.
- Passwords printed once to `~/edura-accounts.txt` (mode 600, outside the repo).

**API hardening**
- Per-table write permissions: `classes`, `students`, `guardians`, `teachers`, `tv_accounts`,
  `info_posts`, `announcements` are admin-only; `assessments`, `tasks`, `activities`, slots,
  merits are admin+wali; `attendance`, `notifications`, `activity_signups`, `audit_log` also allow
  `scan`. Verified: scan token writes `attendance` (200) and is refused `classes` (403).
- Token revocation: every token carries a `jti`; logout adds it to a persisted revocation list
  (`meta.revoked_jti`, 500 newest). Verified: bundle 200 before logout, 401 after, using the same
  bearer token.
- Login rate limit raised to 60/5 min (was 12) while the per-IP+role lockout stays at 6 failures.

**Database**
- Indexes on hot columns (attendance student+date, attendance date, notifications read,
  activity_signups activity, merits student, leave_letters student, audit_log time).
- `audit_log` capped at 1500 newest rows (`AUDIT_MAX_ROWS`), pruned once a day by the scheduler.

**UI / features**
- `/aktiviti`: camera QR scanner inside the scan box (uses `CameraQrScanner` + jsQR), so events and
  merit cards can be scanned without typing a code.
- `/integrasi`: WhatsApp panel now honest — badge "belum tersambung", "Contoh pairing (bukan QR
  asli)", button "Catat sebagai pengumuman", toast says the message was recorded as an
  announcement and not sent.
- `/pengaturan` split into four tabs: Sekolah & sistem · Pengumuman · Agen AI · Audit log.
- Bottom dock clearance raised (128 px + safe area), `scroll-padding-bottom: 120px`, smallest text
  token bumped from 0.625rem to 0.6875rem.
- Root `package.json` with `"test": "node --test web/tests/"` so the app's own verification finds a
  test command (16 tests).

**Verification** — local curl: privileged local session refused in prod mode, scan role write matrix
200/403, logout revokes bearer (200 → 401), scrypt login 200 / wrong password 401, lockout 429 after
6 fails. Production: all six accounts log in (200), privileged local session refused (409
"memakai email & kata sandi"), `/api/auth/roles` shows all roles configured, live browser login as
wali reaches `/dashboard/wali-kelas` with `edura_session` (HttpOnly) + `edura_csrf` cookies.
Playwright suites: features 15/15, system 20/20, pages 30/30, notif 6/6, route sweep clean, axe 0
violations, `node --test` 16/16. Deployed: Pages `214d7545` (bundle `index-stVfUhU7.js`), Coolify
finished (two deploys: hardening + scrypt colon format), `/health` v1.1.0.


## 2h. Akaun dalam DB + bot Telegram untuk data murid

**Akaun login diurus dari dalam app (owner / EDURA admin)**
- Jadual `accounts` (email, hash scrypt, peranan, kelas/siswa, aktif, sumber, dibuat oleh).
  Login memeriksa `accounts` dahulu, kemudian env Coolify (`*_EMAIL`/`*_PASSWORD`) sebagai fallback.
- `GET/POST/DELETE /api/accounts`, `POST /api/accounts/:id/reset`,
  `POST /api/accounts/provision-parents` — semua `requireRole(["owner","edura_admin"])` + CSRF.
- Tab baharu **Pengaturan → Akun login**: cipta akaun untuk semua 6 peranan (sandi kosong = dijana,
  dipaparkan sekali), reset sandi, hapus, dan butang "Buat akun wali massal" (gaya SISTER: setiap
  murid aktif dapat satu akaun `wali.<nama>@wali.edura` + sandi acak; yang sudah ada dilewati).
- `/api/auth/roles` melaporkan peranan "configured" bila ada env ATAU ada akaun DB aktif;
  `/api/auth/session` menolak sesi lokal bila peranan sudah ada akaun DB.

**Bot Telegram — data murid dari grup khas**
- `POST /api/telegram/webhook` (owner) mendaftarkan `setWebhook` + `secret`, simpan kod owner & chat data.
- `POST /api/telegram/webhook/:secret` menerima update; `POST /api/telegram/poll` (dan pusingan
  scheduler setiap minit bila tiada webhook) menarik `getUpdates`.
- Perintah: `/murid` (satu murid satu baris `Nama | Kelas | Nama Wali | Hubungan | No HP | TTL`),
  `/owner KODE` (daftar grup sebagai grup data), `/akun` (ringkasan), `/id` (chat id).
- Setiap murid dicipta bersama: QR acak `EDURA-XXXX-XXX`, guardian, dan **akaun wali murid**
  (`wali.<nama>@wali.edura` + sandi 8 aksara) — kredensial dihantar balik ke grup. Baris tidak sah
  dilaporkan berasingan. Hanya chat owner/grup data diterima.
- Panel **Integrasi → Bot Telegram** kini papar kod owner, chat ID grup data, butang
  "Aktifkan webhook" / "Periksa pesan bot", dan arahan langkah demi langkah.
- Logik tulen dalam `backend/src/accounts.js` (hash/verify, slug, e-mel wali, parse baris) dengan
  6 ujian baharu dalam `web/tests/accounts.test.mjs`.

**Verifikasi manual** — `node --test web/tests/` 22/22; curl tempatan: cipta akaun → login 200,
sandi salah 401, list/reset/delete, provision-parents; mock Telegram: `/id`, tolak chat tak
dikenal, `/owner KODE`, `/murid` cipta 2 murid + 2 akaun wali + balasan berisi kredensial.
Playwright: suite akun baharu 6/6 (tab, cipta, reset, mass parent, 390px, panel Integrasi),
feat/pages/system/notif/ai semua lulus, axe 0 pelanggaran. Produksi: owner login 200, cipta akaun
`scan` → login 200, sandi salah 401, cipta `wali_murid` ber-scope `studentId` → login 200 & ditolak
di `/api/accounts` (403), reset/delete 200. Deploy: Coolify `finished` + `/health` v1.1.0,
Pages `656587d0` (bundle `index-ytoKvlMK.js`).


## 2i. Demo data removed

- `web/src/store/eduraStore.jsx` no longer ships sample classes, students, attendance,
  announcements, tasks, notifications, audit rows, TV accounts, teachers, info posts, leave
  letters, activities, merits or assessments. Every list starts empty and fills only from
  `/api/state/bundle` (or the last local cache). `seedAttendanceForDemo()` is gone.
- Default school identity is neutral ("Sekolah", empty bot username, no holidays). The real name
  is saved to `meta.school_name` through `/api/system/settings` (Pengaturan → Sekolah & sistem)
  and read back by `/api/system/status` + bundle meta, so login, dashboard, TV, cards and Rekap
  all show the school the admin typed.
- Login role cards no longer prefill demo usernames/names; placeholders use `EDURA-XXXX-XXX` /
  `TV-XXXX-0000`; Informasi page shows `school.address` (or "Belum diisi") and an empty state for
  holidays; WhatsApp default text no longer names a school.
- `/demo` route alias removed. Service worker bumped to `edura-v5` so old shells are purged.
- Playwright suites now seed the backend through the API before running (no test assertions
  changed); a11y: scrollable lists got `role="region"` for their `aria-label`.
- Verified: all suites 0 failures (pages 30, features 15, system 20, notif 6, ai 9, akun 6, axe 6),
  route sweep on an empty database shows no demo names and 0 overflow, `node --test` 22/22.
  Deployed: Coolify `finished` + `/health`, Pages `0cf50b05` (bundle `index-PMYAlDRN.js`).


## 2j. Auto pulang ikut jadual + env owner/EDURA digabung

**Jadual waktu operasi** (Pengaturan → Sekolah & sistem)
- Tiga medan: `Batas jam masuk` (cutoff, lalai 06.30), `Auto pulang mulai` (12.30),
  `Hujung pulang` (14.00). Disimpan dalam `meta.pulang_start` / `meta.pulang_end`, dipulangkan
  oleh `/api/system/status` + `/api/system/settings` (validasi format `HH.MM`, 400 jika salah).
- `web/src/lib/schedule.js` (tulen, 10 ujian): `resolveScanMode()` memilih
  `masuk` → `pulang` secara automatik apabila `nowMins >= pulangStart`; butang "Mulai Pulang"
  manual masih memaksa pulang lebih awal.
- **Aktiviti sekolah menang**: aktiviti `kehadiran` / `event` / `pulang` yang aktif hari ini
  dan sedang berjalan (mengikut `classScope`) direkod sebagai kehadiran aktiviti, bukan pulang —
  jadi event lewat petang tidak tersalah catat sebagai pulang.
- `scanQr` dalam store guna `scanModeFor()`; toast & notifikasi ikut mod. `ScanPage`,
  `ScanSheet`, `WaliDashboardPage` dan `KelasPage` papar lencana `Belajar` / `Pulang (auto)` /
  `Pulang (manual)` + jam auto pulang.

**Env akaun digabung**
- `ROLE_ENV_FALLBACK`: `owner` boleh guna `EDURA_ADMIN_*` dan `edura_admin` boleh guna
  `OWNER_*`; `/api/auth/roles`, `/api/auth/session` dan `/api/auth/login` menyemak kedua-dua
  pasangan. Diuji: `owner.edura` login sebagai `owner` dan `edura_admin` (200), `admin.edura`
  login sebagai `edura_admin` dan `owner` (200), sandi salah 401.

**Verifikasi manual** — `node --test` 32/32 (10 ujian jadual baharu); Playwright: suite jadual
6/6 (medan tetapan, simpan 00.00 → lencana auto pulang, scan ditolak dengan jujur bila belum
masuk, jadual 12.30 kekal), semua suite lain 0 gagal (pages 30, features 15, system 20, notif 6,
ai 9, akun 6, axe 6). Deploy: Coolify `finished` + `/health` v1.1.0 (status pulangStart 12.30 /
pulangEnd 14.00), Pages `5cf7a33a` (bundle `index-DRaWk7Sk.js`).


## 2k. Kunci AI disimpan di server dari web (tetap terhubung untuk semua)

- `meta.ai_config` (JSON) menyimpan agen + token provider + fallback, ditulis melalui
  `POST /api/ai/config` (hanya owner / EDURA admin) dan dibaca `GET /api/ai/config` (perlu sesi).
  Token **tidak pernah dihantar balik** ke browser — hanya `hasToken` / `agentIdsWithKey` / `hasKey`.
- `resolveAgent()` keutamaan token: token dari browser (jika ada) → token tersimpan di server →
  kunci fallback dari web. Ini bermakna owner simpan sekali di Pengaturan → Agen AI, kemudian
  semua peran & perangkat guna kunci yang sama melalui backend (`/api/ai/chat`,
  `/api/ai/chat/stream`, `/api/ai/models`, `/api/ai/test`).
- Keempat-empat laluan AI kini `requireRole` (termasuk `wali_murid`) — anonim 401, jadi kunci
  server tidak boleh disalahgunakan.
- Butang **"Simpan konfigurasi AI ke server"** + lencana `kunci aktif: <id>` dalam tab Agen AI;
  store menghidrat `serverAiConfig` semasa refresh dan `agentHasTransport` mengira kunci server
  sebagai pengangkutan sah untuk semua pengguna.
- Ujian: `POST /api/ai/config` 200 (token disimpan, respons tanpa token), simpan semula dengan
  token kosong mengekalkan token lama, peran `scan` 403, anon `/api/ai/chat` 401. Playwright:
  ai 10/10 termasuk "simpan ke server → browser baharu (localStorage kosong) nampak kunci aktif".
  Deploy: Coolify `finished`, Pages `4fb2e6bb` (bundle `index-C0Z3FFUO.js`).


## 2l. Butang "wow" + auto-refresh lembut

**Butang (semua `.btn` di seluruh app, satu listener)**
- `web/src/index.css`: `.btn` kini `position: relative; overflow: hidden`, naik 1.5px bila hover,
  mengecil 0.965 + turun 0.5px bila ditekan (transisi 60–80ms), sapuan cahaya melintang
  (`::after` translateX), bayang glow pada `btn-primary`/`btn-danger`.
- `web/src/lib/buttonRipple.js`: satu `pointerdown`/`mousedown` listener capture menjana
  `<span class="btn-ripple">` di titik sentuhan; animasi `edura-ripple` 520ms; dibuang selepas
  `animationend` (fallback 900ms). Semua dimatikan bawah `prefers-reduced-motion`.

**Auto-refresh lembut (tidak stuck pada build lama)**
- `vite.config.js`: plugin `edura-build-id` menulis `dist/version.json` + `__EDURA_BUILD__`.
- `web/src/lib/autoUpdate.js`: daftar SW, dengar mesej `EDURA_UPDATE_READY` dari SW (activate),
  semak `/version.json` setiap 5 minit + bila tab kembali `visibilitychange`; bila build berbeza
  → tunggu 45s idle (dan tidak reload jika sedang menaip / dialog terbuka) → `location.reload()`.
  Escape hatch `window.__eduraForceUpdate()`.
- `public/sw.js` naik ke `edura-v6`, tidak cache `/version.json`, dan `postMessage` ke semua klien
  selepas `clients.claim()`. `_headers`: `/version.json` `Cache-Control: no-store`.

**Verifikasi manual** — `node --test` 32/32; Playwright suite UX 6/6 (gaya ripple, ripple dijana,
press scale `matrix(0.965…)`, `/version.json` sepadan build, soft update reload, 0 console error);
suite lain 0 gagal (pages 30, features 15, system 20, notif 6, ai 10, akun 6, axe 6, jadual 6,
scanrole 5). Deploy: Pages `1edc6920` (bundle `index-CJjECH9M.js`, `/version.json` → `mxtojphd`).


## 2m. Peran lain dikemaskan (kepsek, wali kelas, wali murid)

**API scoping ketat (server)**
- `GET /api/state/:table` dahulu terbuka tanpa sesi (`SELECT *` penuh) → kini wajib sesi (401 anon)
  dan dipotong ikut peran sama seperti `/api/state/bundle`.
- `DELETE /api/state/:table/:id` kini ikut `canWriteTable` (dahulu admin sahaja tetapi semua jadual).
- `POST /api/attendance/scan` wajib peran (owner/edura_admin/admin/wali/scan) + CSRF; wali hanya
  boleh scan murid kelasnya sendiri (403 jika kelas lain).
- `GET /api/attendance/history` wajib sesi; `wali_murid` hanya nampak baris anaknya.
- `POST /api/state/:table` untuk wali: hanya baris kelasnya (`students`, `guardians`, `attendance`,
  `assessments` siswa, `leave_letters`); kelas lain → 403. `students`/`guardians` kini boleh
  ditulis wali (sebelum ini admin sahaja).
- **Sesi wali/wali_murid tanpa kelas/anak tidak lagi jatuh ke data penuh** (dahulu `scopeRows`
  pulangkan semua baris) — kini senarai kosong.

**UI per peran**
- Kepsek (`admin`) mendapat `/pengaturan` tetapi hanya tab **Sekolah & sistem** + **Audit log**
  (tiada Akun login, Pengumuman, Agen AI, tiada butang maintenance — tanda "Hanya owner").
- Wali kelas: `/siswa` nampak & boleh edit hanya murid kelasnya (server-scoped); butang pulang
  manual & aktiviti kekal.
- Wali murid: nav terhad (`/info`, `/informasi`, `/edura-canvas`, `/notifikasi`, `/kartu-qr`),
  tiada scan/siswa/kelas/pengaturan; label peran pada halaman Informasi & mesej "halaman tidak
  tersedia" kini guna nama peran yang boleh dibaca, bukan id mentah (`wali_murid`).

**Verifikasi manual** — curl: anon `state/students`, `attendance/history`, `attendance/scan` → 401;
wali (HOMEROOM_CLASS=6A) nampak 1 murid, scan kelas sendiri 200 / kelas lain 403, tulis `students`
→ 403 (sebelum ini 403 kerana table admin; kini boleh tetapi hanya kelasnya); `wali_murid` scan 403;
`scan` tulis students 403; `admin` GET /api/accounts 403. Playwright suite peran baharu **6/6**
(tab kepsek, tanda owner-only, wali kelas-scoped + edit, nav wali murid, label peran), suite lain
0 gagal (pages 30, features 15, system 20, notif 6, ai 10, akun 6, axe 6, jadual 6, scanrole 5,
ux 6), `node --test` 32/32. Deploy: Coolify `finished`, Pages `b7ebd31b` (bundle `index-DIQYdxLd.js`).


## 2n. Nilai untuk pembeli (Rp 10 jt) — import CSV + dashboard per peran

- **Import murid CSV/Excel** dari halaman Siswa (owner/EDURA/kepsek): butang "Import CSV" buka
  dialog — muat fail `.csv` atau tampal baris `Nama | Kelas | Nama Wali | Hubungan | No HP | TTL`
  (sama format perintah Telegram `/murid`). Server `POST /api/students/import` (admin sahaja)
  mencipta murid + QR acak + wali + **akaun wali murid** (pilihan), melangkau baris pendua
  (nama + kelas sama) dan melaporkan baris gagal. Diuji: 2 dicipta / 2 dilangkau, import kedua 0
  dicipta, wali 403, anon 401.
- **Dashboard**: petak "Owner · Pop-up live" kini hanya untuk owner/EDURA; peran lain dapat
  pintasan "Lihat · Rekap harian" yang berguna.
- Verifikasi: `node --test` 32/32; Playwright suite import baharu 4/4 + semua suite lain 0 gagal
  (pages 30, features 15, system 20, notif 6, ai 10, akun 6, axe 6, jadual 6, scanrole 5, ux 6,
  roles 6). Deploy: Coolify `finished`, Pages `ec8a6754` (bundle `index-CYICqjtC.js`).


## 2o. Redesign log masuk (buang gaya "templated AI") + nama sekolah

**Kenapa** — kad hero pastel besar (gradient krim/biru) di atas kad login, nama sekolah
"SDN..." jadi "Sekolah" (meta `school_name` kosong), dan teks bercampur ID/EN (EN dipilih tapi
"Masuk sebagai", "Senin–Jumat", "SISTEM AKTIF" masih Indonesia).

**Apa yang berubah**
- `LoginPage` ditulis semula: dua panel — panel identiti (logo, `AWA EDURA`, nama sekolah, salam,
  senarai 4 peran + tugas, `Masuk 06.30`, `Senin–Jumat`) dan panel auth (pemilih tema, `ID/EN`,
  5 kad peran dengan ikon + keterangan + titik amaran jika belum dikonfigurasi, input email/sandi,
  butang penuh dengan ripple). Kad pastel `.luminous-hero` dibuang dari skrin log masuk.
- Semua teks dikunci ke kamus i18n (kunci baharu `loginAs`, `loginHeading`, `loginSub`,
  `roleScanHint`…`roleParentHint`, `weekdays`) — tiada bercampur lagi.
- `--hero-gradient` ditukar daripada pastel ke gradient gelap satu rona untuk 3 tema gelap
  (obsidian/emerald/sapphire) — jejak "AI gradient" hilang juga di dashboard, canvas, TV, Integrasi.
- `school_name` diisi semula di server produksi: **SDN Cengkareng Barat 09 Pagi**
  (`POST /api/system/settings { schoolName }`).
- Susun atur responsif: desktop 2 kolum sejajar atas, mobile panel auth dulu kemudian identiti
  (overflow 0 pada 390/1280).

**Verifikasi manual** — `node --test` 32/32; Playwright semua suite 0 gagal (pages 30, features 15,
system 20, notif 6, ai 10, akun 6, axe 6, jadual 6, scanrole 5, ux 6, roles 6, import 4) +
ujian alur login: klik Wali Murid → isi → masuk ke `/informasi` berjaya. Tangkapan live:
`h1 = SDN Cengkareng Barat 09 Pagi`, Pages `4c5589a4` (bundle `index-DEodhJTt.js`). Commit `e4e952d`.

## 3. Open items (need a decision or a secret)

1. ~~**Backend redeploy.**~~ Done 2026-12-18: Coolify app `awa-edura-api`
   (`cjmaysjtxjsdsgwxwmozj2o8`) deployed, `/health` → `{"ok":true,"database":"turso","version":"1.1.0"}`,
   `/api/state/bundle` → 401 without token, 200 with a session, live dashboard makes 5 API calls with
   0 console errors and shows no "Lokal"/"Sesi" badge. Coolify still does not auto-deploy on push:
   run `node scripts/coolify-deploy.mjs` from `web/` with `~/.coolify.env` loaded.
2. **AI keys.** Set `OPENAI_API_KEY` (or Groq / OpenRouter / Anthropic / Gemini) on the server, or
   paste a token per agent in Pengaturan. Without a key the assistant answers from the local
   fallback and the connection test reports the provider's real message.
3. **Login accounts.** `OWNER_EMAIL/PASSWORD`, `EDURA_ADMIN_*`, `SCHOOL_ADMIN_*`, `HOMEROOM_*`,
   `SCANNER_*`, `PARENT_*` are all empty, so `/api/auth/login` answers 503 and the UI falls back to a
   local role session (the role grid marks unconfigured roles with a dot from `/api/auth/roles`).
4. **Telegram token.** `POST /api/telegram/connect` verifies the token with Telegram `getMe`; the
   bot token is stored in `meta` on the server. Until then the status card stays "belum tersambung".
5. **npm on this device** fails to install packages (cache rename `ENOENT`), which is why
   `web/scripts/cf-deploy.mjs` deploys Pages through the REST API instead of wrangler.

---

## 4. Peran Tutor, galeri login, foto guru, panel scan, dashboard hub, drawer menu, AI tanpa bocor provider

- **Peran Tutor**: ditambahkan ke `backend/src/accounts.js` (`ROLES`) + `TUTOR_EMAIL/PASSWORD`, izin tulis terbatas
  (penilaian, aktiviti, tugas, pengumuman, absensi/scan, audit), scoping baca penuh untuk pendampingan.
  Kartu login Tutor (ID/EN `roleTutor`/`roleTutorHint`), `ROLE_ROUTES.tutor`, `AI_ROLE_ACCESS.tutor`, label peran di
  AppShell/Informasi/Pengaturan/TV.
- **Galeri sekolah**: tabel `school_gallery` + `GET /api/gallery` (publik, hanya foto aktif), tab
  **Galeri sekolah** di Pengaturan (unggah/kompresi, judul, caption, kategori, urutan, aktif, hapus),
  dan galeri di bawah panel login dengan lightbox (Esc, ←/→, fokus terkunci).
- **Foto guru**: kolom `teachers.photo_url` (migrasi ringan), unggah/hapus foto di halaman Guru,
  `TeacherPortrait` (fallback inisial) di daftar guru & penilaian guru.
- **Panel hasil scan** (`ScanResultActions`): satu panel aksi setelah scan di ScanPage & ScanSheet —
  status masuk/pulang + satu tombol utama ("Catat pulang sekarang" / koreksi masuk), daftar Event/Aktiviti,
  Apresiasi/Merit, "Lagi apa sekarang", dan Info Darurat ke wali. `scanQr` menerima `opts.mode` untuk paksa pulang/masuk.
- **Dashboard hub** (`DashboardHub`) di dashboard Admin, Wali Kelas, Informasi (wali murid), dan halaman Scan
  (petugas): ringkasan hari ini, notifikasi terbaru, pengumuman/info, tugas & kegiatan, dan **Panduan singkat** per peran.
- **Navigasi**: top bar diringkas (notifikasi + tombol Menu); drawer mengelompokkan menu (Utama, Data sekolah,
  Kegiatan & info, Laporan & pengaturan) + tema/bahasa + keluar; dock bawah tetap role-aware.
- **AI tanpa bocor provider**: `/api/ai/agents` & `/api/ai/config` menyembunyikan model/base URL/token dari non-owner;
  `via` tidak lagi memuat nama model; paragraf endpoint/provider di Canvas dihapus; `RichText` merender markdown +
  bersihkan LaTeX (`\frac{1}{2}` → 1/2); agen mendeteksi perubahan halaman tanpa reset chat, bisa `@@NAV:/path`
  (fallback intent), draft "Terbitkan" memperbarui status + toast + tautan; riwayat foto ikut terkirim dan memilih agen vision.
- **Verifikasi**: `node --test web/tests/` 39/39; build Vite OK; Playwright (mock API, preview lokal) 26/26:
  login (Tutor, galeri, lightbox Esc/panah, tanpa bocoran provider, tanpa error console, overflow 0 di 390/1440),
  dashboard hub + panduan, drawer buka/navigasi ke Canvas, Canvas tanpa endpoint/provider, scan page, tab galeri,
  unggah foto guru, overflow 0 di `/`, `/edura-canvas`, `/pengaturan`, `/scan`, `/guru` (390px).
- **Deploy**: commit `51e3454` → push; Coolify `awa-edura-api` finished (`/api/gallery` OK, `tutor` di roles,
  `/api/ai/agents` tanpa persona/baseUrl untuk publik); Cloudflare Pages `4acf9531…` live
  (`version.json` build `mxubhnyx`), cek live: kartu Tutor tampil, galeri tampil (kosong → pesan "belum diisi"), 0 pageerror.
