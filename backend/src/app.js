import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import zlib from "node:zlib";
const requireDep = createRequire(import.meta.url);
const express = requireDep("express");
const cors = requireDep("cors");
const { createClient } = requireDep("@libsql/client");
import { ROLES, escapeTg, generatePassword, hashPassword, normalizeClassId, parentEmail, parseRoster, parseStudentLine, randomQr, verifyPassword } from "./accounts.js";
import { buildEventText, nextAttempt, resolveRecipients } from "./notify.js";

const app = express();

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  "https://sdncb09-edura.awatech.my.id,https://awa-edura.pages.dev,http://localhost:5173,http://127.0.0.1:4173"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true); // server-to-server / curl
      if (ALLOWED_ORIGINS.includes("*") || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "x-edura-control-key", "x-edura-csrf"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "6mb" }));
// Gzip JSON/HTML responses larger than 1 KB (bundle state ~580 KB → ~90 KB).
app.use((req, res, next) => {
  if (!String(req.headers["accept-encoding"] || "").includes("gzip")) return next();
  const json = res.json.bind(res);
  res.json = (body) => {
    try {
      const text = JSON.stringify(body);
      if (text.length < 1024) return json(body);
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Vary", "Accept-Encoding");
      return res.end(zlib.gzipSync(text, { level: 5 }));
    } catch {
      return json(body);
    }
  };
  next();
});

/* --- security headers + cookie parser (no extra dependency) --- */
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  const raw = req.headers.cookie || "";
  req.cookies = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    req.cookies[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  next();
});

if (process.env.NODE_ENV === "production" && !process.env.AUTH_SECRET && !process.env.TURSO_AUTH_TOKEN) {
  console.warn("[edura] AUTH_SECRET is not set — set it in production so sessions are not signed with the default key");
}

function openDatabase() {
  const url = process.env.TURSO_DATABASE_URL || "file:local.db";
  const token = process.env.TURSO_AUTH_TOKEN || undefined;

  const tryClient = (target) => {
    try {
      return createClient({ url: target, authToken: token });
    } catch (err) {
      console.warn(`[edura] database ${target} unavailable: ${err.message || err}`);
      return null;
    }
  };

  if (!url.startsWith("file:")) {
    return createClient({ url, authToken: token });
  }
  const filePath = url.slice(5);
  if (filePath === ":memory:") return createClient({ url, authToken: token });

  const dir = path.dirname(path.resolve(filePath));
  const blocked = /^\/(proc|sys|dev)\/?/.test(dir) && !filePath.startsWith("/dev/shm/");
  if (!blocked) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    } catch {
      /* best effort — the fallback below handles an unusable directory */
    }
  }
  if (!blocked) {
    const direct = tryClient(url);
    if (direct) return direct;
  }

  // Fallback 1: a fresh writable file under /tmp (or next to the backend).
  const fallbackCandidates = [
    path.join("/tmp", `edura-fallback-${process.pid}.db`),
    path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ".data", `edura-fallback-${process.pid}.db`),
  ];
  for (const fallback of fallbackCandidates) {
    try {
      fs.mkdirSync(path.dirname(fallback), { recursive: true });
      fs.rmSync(fallback, { force: true });
      const local = tryClient(`file:${fallback}`);
      if (local) {
        console.warn(`[edura] local database at ${filePath} unavailable; using ${fallback}`);
        return local;
      }
    } catch {
      /* try next candidate */
    }
  }

  // Fallback 2: in-memory database so the API still boots and serves /health.
  console.warn(`[edura] no writable database path for ${filePath}; using in-memory database`);
  return createClient({ url: "file::memory:", authToken: token });
}

const db = openDatabase();

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS classes (id TEXT PRIMARY KEY, name TEXT, grade INTEGER, wali TEXT, rating REAL DEFAULT 0, pulang_mode INTEGER DEFAULT 0, pulang_time TEXT);
CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, name TEXT, class_id TEXT, dob TEXT, status TEXT DEFAULT 'aktif', photo_url TEXT, input_by TEXT, qr_code TEXT UNIQUE, qr_active INTEGER DEFAULT 1, qr_issued_at TEXT, score_avg REAL DEFAULT 90);
CREATE TABLE IF NOT EXISTS guardians (id TEXT PRIMARY KEY, student_id TEXT, name TEXT, relation TEXT, phone TEXT, telegram_linked INTEGER DEFAULT 0, tg_handle TEXT, tg_chat_id TEXT);
CREATE TABLE IF NOT EXISTS attendance (id TEXT PRIMARY KEY, student_id TEXT, date TEXT, time_in TEXT, time_out TEXT, status TEXT, late_minutes INTEGER DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS info_posts (id TEXT PRIMARY KEY, title TEXT, category TEXT, date TEXT, time TEXT, target TEXT, channel TEXT, body TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY, title TEXT, target TEXT, schedule TEXT, body TEXT, photo_url TEXT, sent_count INTEGER DEFAULT 0, total_count INTEGER DEFAULT 0, status TEXT DEFAULT 'terkirim');
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, class_id TEXT, subject TEXT, title TEXT, due_date TEXT, reminder_enabled INTEGER DEFAULT 1, due_at TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, to_label TEXT, channel TEXT, message TEXT, time TEXT, status TEXT, error TEXT, read INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, time TEXT, actor TEXT, action TEXT, detail TEXT);
CREATE TABLE IF NOT EXISTS teachers (id TEXT PRIMARY KEY, name TEXT, nip TEXT, role TEXT, subject TEXT, class_id TEXT, phone TEXT, status TEXT DEFAULT 'aktif', photo_url TEXT);
CREATE TABLE IF NOT EXISTS school_gallery (id TEXT PRIMARY KEY, title TEXT, caption TEXT, category TEXT, photo_url TEXT, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1, created_at TEXT);
CREATE TABLE IF NOT EXISTS task_submissions (id TEXT PRIMARY KEY, task_id TEXT, student_id TEXT, class_id TEXT, note TEXT, photo_url TEXT, file_name TEXT, status TEXT DEFAULT 'dikumpul', score REAL, feedback TEXT, submitted_at TEXT, reviewed_by TEXT, reviewed_at TEXT);
CREATE TABLE IF NOT EXISTS assessments (id TEXT PRIMARY KEY, type TEXT, student_id TEXT, teacher_id TEXT, subject TEXT, score REAL, note TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS leave_letters (id TEXT PRIMARY KEY, student_id TEXT, type TEXT, date TEXT, reason TEXT, attachment TEXT, status TEXT DEFAULT 'menunggu', start_date TEXT, end_date TEXT, time_from TEXT, time_to TEXT, class_id TEXT, template TEXT, note TEXT, reviewed_by TEXT, reviewed_at TEXT, evidence TEXT);
CREATE TABLE IF NOT EXISTS tv_accounts (id TEXT PRIMARY KEY, label TEXT, username TEXT, token TEXT, created_via TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS ai_chat (id TEXT PRIMARY KEY, agent_id TEXT, role TEXT, content TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, agent_id TEXT, model TEXT, tokens INTEGER, latency_ms INTEGER, created_at TEXT);
CREATE TABLE IF NOT EXISTS activities (id TEXT PRIMARY KEY, kind TEXT, title TEXT, date TEXT, start_time TEXT, end_time TEXT, place TEXT, quota INTEGER DEFAULT 0, class_scope TEXT, pic TEXT, status TEXT DEFAULT 'draf', auto_notify INTEGER DEFAULT 1, created_at TEXT);
CREATE TABLE IF NOT EXISTS activity_slots (id TEXT PRIMARY KEY, activity_id TEXT, start_time TEXT, end_time TEXT, title TEXT, pic TEXT, place TEXT, sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS activity_signups (id TEXT PRIMARY KEY, activity_id TEXT, student_id TEXT, status TEXT DEFAULT 'hadir', merit INTEGER DEFAULT 0, reason TEXT, badge TEXT, scanned_at TEXT, scanned_by TEXT, note TEXT);
CREATE TABLE IF NOT EXISTS merits (id TEXT PRIMARY KEY, student_id TEXT, activity_id TEXT, points INTEGER DEFAULT 0, reason TEXT, badge TEXT, created_at TEXT, created_by TEXT);
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT, password_hash TEXT, role TEXT, name TEXT, class_id TEXT, student_id TEXT, active INTEGER DEFAULT 1, created_at TEXT, created_by TEXT, source TEXT DEFAULT 'app');
CREATE TABLE IF NOT EXISTS telegram_links (chat_id TEXT PRIMARY KEY, email TEXT, role TEXT, name TEXT, class_id TEXT, student_id TEXT, username TEXT, linked_at TEXT);
CREATE TABLE IF NOT EXISTS telegram_outbox (id TEXT PRIMARY KEY, chat_id TEXT, kind TEXT, text TEXT, status TEXT DEFAULT 'pending', attempts INTEGER DEFAULT 0, error TEXT, created_at TEXT, sent_at TEXT, next_at INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS backups (id TEXT PRIMARY KEY, created_at TEXT, size INTEGER DEFAULT 0, data TEXT);
CREATE TABLE IF NOT EXISTS push_subscriptions (id TEXT PRIMARY KEY, endpoint TEXT UNIQUE, p256dh TEXT, auth TEXT, email TEXT, role TEXT, name TEXT, class_id TEXT, student_id TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS support_tickets (id TEXT PRIMARY KEY, created_at TEXT, from_email TEXT, role TEXT, name TEXT, school TEXT, subject TEXT, message TEXT, status TEXT DEFAULT 'terbuka', email_status TEXT, telegram_status TEXT);
CREATE TABLE IF NOT EXISTS rate_buckets (key TEXT PRIMARY KEY, count INTEGER, reset_at INTEGER);
`;

const STATE_TABLES = [
  "classes",
  "students",
  "guardians",
  "attendance",
  "info_posts",
  "announcements",
  "tasks",
  "notifications",
  "audit_log",
  "teachers",
  "assessments",
  "leave_letters",
  "tv_accounts",
  "activities",
  "activity_slots",
  "activity_signups",
  "merits",
  "school_gallery",
  "task_submissions",
];

async function ensureSchema() {
  for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) {
    await db.execute(stmt);
  }
  // lightweight migrations for columns added after first deploy
  const EXTRA = [
    ["leave_letters", "start_date", "TEXT"],
    ["leave_letters", "end_date", "TEXT"],
    ["leave_letters", "time_from", "TEXT"],
    ["leave_letters", "time_to", "TEXT"],
    ["leave_letters", "class_id", "TEXT"],
    ["leave_letters", "template", "TEXT"],
    ["leave_letters", "note", "TEXT"],
    ["leave_letters", "reviewed_by", "TEXT"],
    ["leave_letters", "reviewed_at", "TEXT"],
    ["leave_letters", "evidence", "TEXT"],
    ["notifications", "read", "INTEGER DEFAULT 0"],
    ["teachers", "photo_url", "TEXT"],
    ["students", "qr_issued_at", "TEXT"],
  ];
  for (const [table, col, type] of EXTRA) {
    try {
      await db.execute(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
    } catch {
      /* already exists */
    }
  }
  // Generic safety net: any column declared in SCHEMA but missing in an older
  // live database is added automatically (prevents "no column named ...").
  try {
    for (const stmt of SCHEMA.split(";").map((x) => x.trim()).filter(Boolean)) {
      const m = stmt.match(/^CREATE TABLE IF NOT EXISTS\s+(\w+)\s*\(([\s\S]+)\)$/i);
      if (!m) continue;
      const table = m[1];
      const defs = [];
      for (const part of m[2].split(",")) {
        const colMatch = part.trim().match(/^(\w+)\s+(.+)$/);
        if (!colMatch) continue;
        const col = colMatch[1];
        const rest = colMatch[2].trim();
        if (/PRIMARY\s+KEY/i.test(rest) && /^\w+\s+TEXT\s+PRIMARY/i.test(part.trim())) continue;
        if (/UNIQUE/i.test(rest) && !/DEFAULT/i.test(rest)) continue;
        defs.push([col, rest]);
      }
      if (!defs.length) continue;
      const info = await db.execute(`PRAGMA table_info(${table})`).catch(() => null);
      if (!info) continue;
      const existing = new Set((info.rows || []).map((r) => String(r.name)));
      if (!existing.size) continue;
      for (const [col, rest] of defs) {
        if (existing.has(col)) continue;
        try {
          await db.execute(`ALTER TABLE ${table} ADD COLUMN ${col} ${rest}`);
        } catch {
          /* best effort */
        }
      }
    }
  } catch {
    /* never block boot on migration */
  }
  // hot-path indexes (idempotent)
  const INDEXES = [
    "CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance (student_id, date)",
    "CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance (date)",
    "CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications (read)",
    "CREATE INDEX IF NOT EXISTS idx_signups_activity ON activity_signups (activity_id)",
    "CREATE INDEX IF NOT EXISTS idx_merits_student ON merits (student_id)",
    "CREATE INDEX IF NOT EXISTS idx_leave_student ON leave_letters (student_id)",
    "CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_log (time)",
    "CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts (email)",
  ];
  for (const stmt of INDEXES) {
    try {
      await db.execute(stmt);
    } catch {
      /* ignore */
    }
  }
  await loadRevoked();
  // Encrypt legacy plaintext secrets in `meta` (bot token, webhook, AI keys).
  try {
    const rows = await db.execute("SELECT key, value FROM meta WHERE key IN ('telegram_token','telegram_webhook_secret','telegram_link_codes','ai_config','webpush_vapid','resend_api_key')");
    for (const row of rows.rows || []) {
      const v = String(row.value || "");
      if (v && !v.startsWith("enc:v1:")) await metaSet(row.key, v);
    }
  } catch {
    /* best effort */
  }
}

/** Keeps audit_log bounded: keeps the newest `max` rows (default 1500). */
async function pruneAudit(max = Number(process.env.AUDIT_MAX_ROWS || 1500)) {
  try {
    await db.execute({
      sql: "DELETE FROM audit_log WHERE rowid NOT IN (SELECT rowid FROM audit_log ORDER BY rowid DESC LIMIT ?)",
      args: [max],
    });
  } catch {
    /* best effort */
  }
}

/* ------------------------------------------------------------------ helpers */

function secretMatches(value, expected) {
  if (!value || !expected) return false;
  const a = Buffer.from(String(value));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Password check that accepts a scrypt hash ("scrypt:salt:key" — colon form
 *  is preferred because Coolify/docker interpolates `$` in env values) and the
 *  legacy plaintext env value, so existing env vars keep working. */
function passwordMatches(input, stored) {
  return verifyPassword(input, stored);
}

/** CLI helper: `node src/index.js --hash "password"` prints a scrypt hash. */


/* Revoked session ids (jti) — in-memory + persisted list in meta (last 500). */
const revokedJti = new Set();
async function revokeToken(token) {
  if (!token?.jti) return;
  revokedJti.add(token.jti);
  try {
    const raw = await metaGet("revoked_jti");
    const list = raw ? JSON.parse(raw) : [];
    list.push({ jti: token.jti, exp: token.exp || Date.now() + TOKEN_TTL_MS });
    const trimmed = list.filter((x) => x.exp > Date.now()).slice(-500);
    await metaSet("revoked_jti", JSON.stringify(trimmed));
  } catch {
    /* best effort */
  }
}
async function loadRevoked() {
  try {
    const raw = await metaGet("revoked_jti");
    if (!raw) return;
    for (const x of JSON.parse(raw)) {
      if (x.exp > Date.now()) revokedJti.add(x.jti);
    }
  } catch {
    /* ignore */
  }
}

function sign(payload) {
  return crypto
    .createHmac("sha256", process.env.AUTH_SECRET || "configure-auth-secret")
    .update(payload)
    .digest("base64url");
}

const TOKEN_TTL_MS = Number(process.env.TOKEN_TTL_HOURS || 12) * 3600000;

function makeToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      ...user,
      jti: crypto.randomBytes(9).toString("base64url"),
      issuedAt: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
    })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readToken(req) {
  const bearer = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (bearer) {
    const fromBearer = verifyTokenString(bearer);
    if (fromBearer) return fromBearer;
  }
  return readTokenFromCookie(req);
}

const COOKIE_NAME = "edura_session";
const CSRF_COOKIE = "edura_csrf";
const COOKIE_TTL_MS = TOKEN_TTL_MS;
const isProd = process.env.NODE_ENV === "production";

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    try {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      /* ignore malformed cookie */
    }
  }
  return out;
}

function setSessionCookie(res, token) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(COOKIE_TTL_MS / 1000)}`,
  ];
  if (isProd) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(res) {
  res.append("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isProd ? "; Secure" : ""}`);
}

function readTokenFromCookie(req) {
  const cookies = req.cookies || parseCookies(req);
  const raw = cookies[COOKIE_NAME] || "";
  if (!raw.includes(".")) return null;
  return verifyTokenString(raw);
}

function verifyTokenString(raw) {
  if (!raw || !raw.includes(".")) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.exp && Date.now() > data.exp) return null;
    if (data.jti && revokedJti.has(data.jti)) return null;
    return data;
  } catch {
    return null;
  }
}

/** Signed, time-limited CSRF token bound to the session cookie. */
function issueCsrf(res) {
  const nonce = crypto.randomBytes(16).toString("base64url");
  const value = `${nonce}.${sign(nonce)}`;
  const parts = [`${CSRF_COOKIE}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax", `Max-Age=${Math.floor(COOKIE_TTL_MS / 1000)}`];
  if (isProd) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
  return value;
}

function csrfMatches(req) {
  const cookies = req.cookies || parseCookies(req);
  const cookieVal = cookies[CSRF_COOKIE] || "";
  const headerVal = req.get("x-edura-csrf") || "";
  if (!cookieVal || !headerVal) return false;
  const [nonce, sig] = cookieVal.split(".");
  if (!nonce || !sig) return false;
  if (!secretMatches(sig, sign(nonce))) return false;
  return secretMatches(headerVal, cookieVal);
}

const WRITE_ROLES = ["owner", "edura_admin", "admin", "wali", "tutor", "scan"];
const ADMIN_ROLES = ["owner", "edura_admin", "admin"];
/** Which roles may write which state tables (least privilege). */
const TABLE_WRITE = {
  classes: ADMIN_ROLES,
  students: ["owner", "edura_admin", "admin", "wali"],
  guardians: ["owner", "edura_admin", "admin", "wali"],
  teachers: ADMIN_ROLES,
  tv_accounts: ADMIN_ROLES,
  info_posts: ADMIN_ROLES,
  announcements: ADMIN_ROLES,
  assessments: ["owner", "edura_admin", "admin", "wali", "tutor"],
  tasks: ["owner", "edura_admin", "admin", "wali", "tutor"],
  activities: ["owner", "edura_admin", "admin", "wali", "tutor"],
  activity_slots: ["owner", "edura_admin", "admin", "wali", "tutor"],
  activity_signups: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"],
  merits: ["owner", "edura_admin", "admin", "wali", "tutor"],
  leave_letters: ["owner", "edura_admin", "admin", "wali", "tutor", "wali_murid", "scan"],
  attendance: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"],
  notifications: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"],
  audit_log: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"],
  school_gallery: ADMIN_ROLES,
  task_submissions: ["owner", "edura_admin", "admin", "wali", "tutor", "wali_murid"],
};
function canWriteTable(role, table) {
  if (role === "owner" || role === "edura_admin") return true;
  const roles = TABLE_WRITE[table];
  return Array.isArray(roles) ? roles.includes(role) : WRITE_ROLES.includes(role);
}
/** Resolves the caller: a valid signed token, or the owner control key. */
function caller(req) {
  const token = readToken(req);
  if (token) return { ...token, via: "token" };
  if (secretMatches(controlKey(req), process.env.OWNER_CONTROL_KEY)) return { role: "owner", local: false, via: "control-key" };
  return null;
}

/** Enforces CSRF for cookie-authenticated writes: a request that carries a
 *  session cookie must also carry the matching x-edura-csrf header. Bearer
 *  tokens (API clients) are exempt because the browser never attaches them. */
function requireCsrf(req, res, next) {
  // Auth endpoints establish fresh cookies (and login is unauthenticated by design),
  // so a stale session cookie from an older deploy must never block signing in.
  if (/^\/api\/auth\/(login|session|logout|refresh)(\/|$)/.test(req.path)) return next();
  const bearer = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (bearer && verifyTokenString(bearer)) return next();
  const cookies = req.cookies || parseCookies(req);
  if (!cookies[COOKIE_NAME]) return next(); // no cookie session → nothing to protect
  // An expired/invalid session cookie carries no authority: clear it and move on.
  if (!verifyTokenString(cookies[COOKIE_NAME])) {
    clearSessionCookie(res);
    res.append("Set-Cookie", `${CSRF_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${isProd ? "; Secure" : ""}`);
    return next();
  }
  if (!csrfMatches(req)) return res.status(403).json({ error: "CSRF token tidak valid. Muat ulang halaman." });
  next();
}

function requireRole(roles) {
  return (req, res, next) => {
    const who = caller(req);
    if (!who) return res.status(401).json({ error: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali." });
    if (!roles.includes(who.role)) return res.status(403).json({ error: `Peran ${who.role} tidak boleh melakukan aksi ini` });
    const bearer = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const viaBearer = bearer && verifyTokenString(bearer);
    if (!viaBearer && !csrfMatches(req)) {
      return res.status(403).json({ error: "CSRF token tidak valid. Muat ulang halaman." });
    }
    req.caller = who;
    next();
  };
}

/* Rate limiter & login throttle — DB-backed so multiple backend replicas
   share the same counters. Falls back to in-memory if the DB is unavailable. */
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAIL = Number(process.env.LOGIN_MAX_FAIL || 6);
const loginFails = new Map();
const rlBuckets = new Map();

async function rateBump(key, windowMs) {
  const now = Date.now();
  const freshReset = now + windowMs;
  try {
    await db.execute({
      sql: `INSERT INTO rate_buckets (key, count, reset_at) VALUES (?, 1, ?)
            ON CONFLICT(key) DO UPDATE SET
              count = CASE WHEN rate_buckets.reset_at <= ? THEN 1 ELSE rate_buckets.count + 1 END,
              reset_at = CASE WHEN rate_buckets.reset_at <= ? THEN ? ELSE rate_buckets.reset_at END`,
      args: [key, freshReset, now, now, freshReset],
    });
    const rs = await db.execute({ sql: "SELECT count, reset_at FROM rate_buckets WHERE key = ?", args: [key] });
    const row = rs.rows[0] || {};
    return { count: Number(row.count || 1), reset: Number(row.reset_at || freshReset), source: "db" };
  } catch {
    const rec = rlBuckets.get(key) || { count: 0, reset: now + windowMs };
    if (now > rec.reset) {
      rec.count = 0;
      rec.reset = now + windowMs;
    }
    rec.count += 1;
    rlBuckets.set(key, rec);
    return { count: rec.count, reset: rec.reset, source: "memory" };
  }
}

async function ratePeek(key) {
  try {
    const rs = await db.execute({ sql: "SELECT count, reset_at FROM rate_buckets WHERE key = ?", args: [key] });
    if (!rs.rows[0]) return null;
    return { count: Number(rs.rows[0].count || 0), reset: Number(rs.rows[0].reset_at || 0), source: "db" };
  } catch {
    const rec = rlBuckets.get(key);
    return rec ? { count: rec.count, reset: rec.reset, source: "memory" } : null;
  }
}

async function rateClear(key) {
  rlBuckets.delete(key);
  try {
    await db.execute({ sql: "DELETE FROM rate_buckets WHERE key = ?", args: [key] });
  } catch { /* best effort */ }
}

async function loginGuard(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  const key = `${ip}|${req.body?.role || ""}`;
  const now = Date.now();
  const rec = await ratePeek(`lf:${key}`);
  if (rec && now < rec.reset && rec.count >= LOGIN_MAX_FAIL) {
    res.setHeader("Retry-After", Math.ceil((rec.reset - now) / 1000));
    return res.status(429).json({ error: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit." });
  }
  req.loginKey = key;
  next();
}
async function noteLoginFail(req) {
  const key = req.loginKey;
  if (!key) return;
  await rateBump(`lf:${key}`, LOGIN_WINDOW_MS);
}
async function clearLoginFail(req) {
  if (req.loginKey) await rateClear(`lf:${req.loginKey}`);
}
/** Best-effort audit trail for sign-in attempts (never blocks auth). */
async function auditLogin(actor, ok, role) {
  try {
    await db.execute({
      sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
      args: [
        `aud-login-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`,
        wibParts().hhmm,
        String(actor || "?").slice(0, 80),
        ok ? "Masuk" : "Gagal Masuk",
        `Peran ${role}`,
      ],
    });
  } catch {
    /* audit is best effort */
  }
}

const RL_WINDOW_MS = 5 * 60 * 1000;
const RL_MAX = Number(process.env.LOGIN_RATE_LIMIT || 60);
async function rateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  const now = Date.now();
  const bucket = await rateBump(`rl:${ip}`, RL_WINDOW_MS);
  if (bucket.count > RL_MAX) {
    res.setHeader("Retry-After", Math.ceil((bucket.reset - now) / 1000));
    return res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." });
  }
  next();
}

function controlKey(req) {
  return req.get("x-edura-control-key") || (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
}

function isOwner(req) {
  const token = readToken(req);
  if (token?.role === "owner" || token?.role === "edura_admin") return true;
  return secretMatches(controlKey(req), process.env.OWNER_CONTROL_KEY);
}

/* ------------------------------------------------------------------ meta */

/* Secrets stored in `meta` (bot token, webhook secret, AI keys) are encrypted
   at rest with AES-256-GCM. The key comes from META_SECRET (or is derived from
   the Turso auth token / owner password); values written before encryption
   existed stay readable because plaintext rows are returned unchanged. */
const SECRET_META = /^(telegram_token|telegram_webhook_secret|telegram_link_codes|ai_config|webpush_vapid|resend_api_key)$/;
const META_ENC_PREFIX = "enc:v1:";
let metaKeyCache = null;
function metaCryptoKey() {
  if (metaKeyCache) return metaKeyCache;
  const material =
    process.env.META_SECRET ||
    process.env.TURSO_AUTH_TOKEN ||
    process.env.OWNER_PASSWORD ||
    process.env.OWNER_CONTROL_KEY ||
    "edura-local-development-key";
  metaKeyCache = crypto.createHash("sha256").update(String(material)).digest();
  return metaKeyCache;
}
function metaEncrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", metaCryptoKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return META_ENC_PREFIX + Buffer.concat([iv, tag, enc]).toString("base64url");
}
function metaDecrypt(stored) {
  if (typeof stored !== "string" || !stored.startsWith(META_ENC_PREFIX)) return stored;
  try {
    const raw = Buffer.from(stored.slice(META_ENC_PREFIX.length), "base64url");
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", metaCryptoKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

async function metaGet(key) {
  const rs = await db.execute({ sql: "SELECT value FROM meta WHERE key = ?", args: [key] });
  const value = rs.rows[0]?.value ?? null;
  if (value === null) return null;
  if (SECRET_META.test(String(key))) return metaDecrypt(value);
  return value;
}

async function metaSet(key, value) {
  const store = SECRET_META.test(String(key)) && value !== null && value !== undefined ? metaEncrypt(value) : value;
  await db.execute({
    sql: "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [key, store],
  });
}

/* ------------------------------------------------------------------ AI agents */

const AGENT_CATALOG = [
  {
    id: "edura-tutor",
    name: "Edura Tutor",
    persona:
      "Kamu Edura Tutor untuk siswa sekolah dasar di Indonesia. Bimbing siswa memahami soal langkah demi langkah dengan pertanyaan pancingan. Jangan langsung memberi jawaban akhir. Gunakan bahasa Indonesia yang hangat dan sederhana, kalimat pendek, dan satu langkah per paragraf.",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    supportsVision: true,
    temperature: 0.4,
  },
  {
    id: "edura-admin",
    name: "Edura Admin",
    persona:
      "Kamu Edura Admin, asisten operasional sekolah. Jawab dengan ringkas dan berbasis data yang diberikan di konteks. Jangan mengarang angka: jika data tidak ada, katakan data belum tersedia dan sebutkan menu tempat melihatnya. Sebutkan peran pengguna dan apakah ia punya hak tulis.",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    supportsVision: true,
    temperature: 0.2,
  },
  {
    id: "edura-writer",
    name: "Edura Writer",
    persona:
      "Kamu Edura Writer. Ubah instruksi singkat menjadi draft pengumuman sekolah yang siap kirim ke wali murid lewat Telegram: judul jelas, satu kalimat pembuka, poin-poin bila perlu, ajakan tindakan dengan tanggal dan jam. Bahasa Indonesia baku, ramah, tanpa emoji.",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    supportsVision: false,
    temperature: 0.5,
  },
  {
    id: "edura-research",
    name: "Edura Research",
    persona:
      "Kamu Edura Research. Saat pengguna memberi URL, rangkum isinya dalam 5 poin dan sebutkan satu hal yang perlu diverifikasi. Selalu tulis url sumber yang dipakai. Jangan menambahkan fakta yang tidak ada di sumber.",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    supportsVision: false,
    temperature: 0.2,
  },
];

const PROVIDER_PRESETS = [
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  { id: "gemini", label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.0-flash" },
  { id: "ollama", label: "Ollama / self-hosted", baseUrl: "http://localhost:11434/v1", model: "llama3.1" },
];

/** AI is configured in the web app only: no provider keys are read from env.
 *  The browser sends the agent's baseUrl/model/token on every request. */
function serverAgents() {
  const catalog = AGENT_CATALOG.map((a) => ({
    ...a,
    configured: true,
  }));
  return { catalog, providers: PROVIDER_PRESETS, configured: [], hasServerKey: false, custom: [] };
}

/** AI config saved from the web (Pengaturan → Agen AI) by owner / EDURA admin.
 *  Stored in meta as JSON: { agents: [...], defaultAgentId, fallback: {baseUrl, apiKey} }.
 *  Tokens stay server-side and are never send back to the browser. */
async function aiConfigGet() {
  const raw = await metaGet("ai_config");
  if (!raw) return { agents: [], defaultAgentId: "", fallback: { baseUrl: "", apiKey: "" } };
  try {
    const parsed = JSON.parse(raw);
    return {
      agents: Array.isArray(parsed.agents) ? parsed.agents : [],
      defaultAgentId: parsed.defaultAgentId || "",
      fallback: parsed.fallback || { baseUrl: "", apiKey: "" },
    };
  } catch {
    return { agents: [], defaultAgentId: "", fallback: { baseUrl: "", apiKey: "" } };
  }
}

/** Public view of the AI config: agents without tokens, token presence boolean. */
async function aiConfigPublic() {
  const cfg = await aiConfigGet();
  return {
    agents: cfg.agents.map((a) => ({ ...a, token: "", hasToken: Boolean(a.token) })),
    defaultAgentId: cfg.defaultAgentId || "",
    hasKey: cfg.agents.some((a) => a.token) || Boolean(cfg.fallback.apiKey),
    agentIdsWithKey: cfg.agents.filter((a) => a.token).map((a) => a.id),
  };
}

async function aiConfigSave(patch) {
  const cur = await aiConfigGet();
  const next = { ...cur, ...(patch || {}) };
  await metaSet("ai_config", JSON.stringify(next));
  return next;
}

/** Resolves the agent config for a request. Priority for the token:
 *  token sent by the browser (if any) → token saved on the server by the owner
 *  (meta.ai_config) → fallback key saved in the web. baseUrl/model come from
 *  the request, then the saved agent, then the catalog default. */
async function resolveAgent(req, agentId) {
  const { catalog } = serverAgents();
  const preset = PROVIDER_PRESETS[0];
  const who = caller(req);
  const canOverride = Boolean(who && ADMIN_ROLES.includes(who.role));
  const body = canOverride ? req.body?.agent || {} : {};
  const base = catalog.find((a) => a.id === agentId) || catalog[0];
  const cfg = await aiConfigGet();
  const saved = cfg.agents.find((a) => a.id === (agentId || cfg.defaultAgentId)) || cfg.agents.find((a) => a.id === agentId) || null;
  const merged = { ...base, ...(saved || {}), ...body };
  const baseUrl = (merged.baseUrl || preset.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = merged.model || preset.model || "gpt-4o-mini";
  const token = body.token || saved?.token || cfg.fallback?.apiKey || "";
  return {
    id: base.id,
    name: merged.name || base.name,
    persona: merged.persona || base.persona,
    baseUrl,
    model,
    supportsVision: merged.supportsVision ?? base.supportsVision ?? false,
    temperature: Number.isFinite(merged.temperature) ? merged.temperature : base.temperature ?? 0.3,
    token,
    serverConfigured: Boolean(token),
  };
}

async function callProvider(agent, messages, { maxTokens = 900, timeoutMs = 25000 } = {}) {
  const run = async (body) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${agent.baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          ...(agent.token ? { authorization: `Bearer ${agent.token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data?.error?.message || `Provider error ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const raw = data.choices?.[0]?.message?.content;
      const text = Array.isArray(raw) ? raw.map((p) => p?.text || "").join("").trim() : typeof raw === "string" ? raw.trim() : "";
      return { text, usage: data.usage || null, raw: null };
    } finally {
      clearTimeout(timer);
    }
  };
  const base = { model: agent.model, temperature: agent.temperature, messages };
  try {
    return await run({ ...base, max_tokens: maxTokens });
  } catch (err) {
    // reasoning models (o-series, gpt-5) reject max_tokens — retry once with max_completion_tokens
    if (/max_tokens/i.test(String(err.message || ""))) return await run({ ...base, max_completion_tokens: maxTokens });
    throw err;
  }
}

/** List the models a provider exposes (OpenAI-compatible GET /models). */
async function listProviderModels(agent, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${agent.baseUrl}/models`, {
      signal: controller.signal,
      headers: { accept: "application/json", ...(agent.token ? { authorization: `Bearer ${agent.token}` } : {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, detail: data?.error?.message || `Provider menjawab HTTP ${res.status}`, models: [] };
    }
    const rows = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
    const models = rows
      .map((m) => (typeof m === "string" ? { id: m } : { id: m.id || m.name || "", ownedBy: m.owned_by || m.ownedBy || "", contextLength: m.context_length || m.contextLength || null }))
      .filter((m) => m.id);
    return { ok: true, status: res.status, detail: `${models.length} model tersedia`, models };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      detail: err.name === "AbortError" ? "Timeout 12 detik" : String(err.message || err),
      models: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ URL fetch */

function isPrivateAddress(ip) {
  if (!net.isIP(ip)) return true;
  if (ip.startsWith("10.") || ip.startsWith("127.") || ip.startsWith("169.254.") || ip.startsWith("192.168.") || ip.startsWith("0.")) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (ip === "::1" || ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd")) return true;
  return false;
}

function htmlToText(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const entities = { "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">", "&mdash;": "—", "&ndash;": "–", "&hellip;": "…" };
  body = body.replace(/&[a-z#0-9]+;/gi, (m) => entities[m.toLowerCase()] ?? m);
  body = body.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  return { title: title.replace(/\s+/g, " "), text: body };
}

async function fetchUrlContent(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("URL tidak valid");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("Hanya http/https yang didukung");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Alamat lokal tidak diizinkan");
  if (net.isIP(host) && isPrivateAddress(host)) throw new Error("Alamat privat tidak diizinkan");
  if (!net.isIP(host)) {
    try {
      const found = await dns.lookup(host, { all: true });
      if (found.some((f) => isPrivateAddress(f.address))) throw new Error("Alamat privat tidak diizinkan");
    } catch (err) {
      if (/privat/i.test(err.message)) throw err;
      // DNS lookup failure → let fetch surface the real error
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    let current = url;
    let res;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(current, {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; EduraBot/1.0; +https://sdncb09-edura.awatech.my.id)",
          accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        },
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get("location");
        if (!loc) break;
        const next = new URL(loc, current);
        if (!/^https?:$/.test(next.protocol)) throw new Error("Alamat lokal tidak diizinkan");
        const nhost = next.hostname.toLowerCase();
        if (nhost === "localhost" || nhost.endsWith(".local") || nhost.endsWith(".internal")) throw new Error("Alamat lokal tidak diizinkan");
        if (net.isIP(nhost) && isPrivateAddress(nhost)) throw new Error("Alamat privat tidak diizinkan");
        if (!net.isIP(nhost)) {
          try {
            const found = await dns.lookup(nhost, { all: true });
            if (found.some((f) => isPrivateAddress(f.address))) throw new Error("Alamat privat tidak diizinkan");
          } catch (err) {
            if (/privat/i.test(err.message)) throw err;
          }
        }
        current = next;
        continue;
      }
      break;
    }
    if (!res || !res.ok) throw new Error(`Situs menjawab ${res?.status || "tanpa respons"}`);
    const type = res.headers.get("content-type") || "";
    if (!/text\/|application\/(xhtml|json|xml)/i.test(type)) throw new Error(`Tipe konten tidak didukung: ${type || "unknown"}`);

    const reader = res.body?.getReader();
    let received = 0;
    const chunks = [];
    const limit = 400_000;
    if (reader) {
      while (received < limit) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.length;
        chunks.push(Buffer.from(value));
      }
      reader.cancel().catch(() => {});
    } else {
      chunks.push(Buffer.from(await res.text()));
    }
    const raw = Buffer.concat(chunks).toString("utf8").slice(0, limit);
    const parsed = /json/i.test(type)
      ? { title: current.hostname, text: raw.slice(0, 20_000) }
      : htmlToText(raw);
    return {
      url: current.toString(),
      title: parsed.title || current.hostname,
      text: parsed.text.slice(0, 20_000),
      length: parsed.text.length,
      truncated: received >= limit,
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ scoping */

function wibParts(ms = Date.now()) {
  const w = new Date(ms + 7 * 3600000);
  return {
    date: w.toISOString().slice(0, 10),
    hh: w.getUTCHours(),
    mm: w.getUTCMinutes(),
    hhmm: `${String(w.getUTCHours()).padStart(2, "0")}.${String(w.getUTCMinutes()).padStart(2, "0")}`,
  };
}

/** Narrows the state bundle to what the caller is allowed to see.
 *  owner / edura_admin / admin / unscoped sessions get everything. */
function scopeRows(rows, who) {
  if (!who || ADMIN_ROLES.includes(who.role)) return rows;
  const out = { ...rows };
  const studentIds = (list) => new Set(list.map((r) => r.id));

  if (who.role === "scan" || who.role === "tutor") {
    // Field staff need rosters and tasks, never credentials, tokens or audit.
    out.tv_accounts = [];
    out.audit_log = [];
    out.accounts = [];
    out.meta = {};
    if (who.role === "scan") out.assessments = [];
    return out;
  }

  if (who.role === "wali" && who.classId) {
    const students = rows.students.filter((s) => s.class_id === who.classId);
    const ids = studentIds(students);
    out.classes = rows.classes.filter((c) => c.id === who.classId);
    out.students = students;
    out.guardians = rows.guardians.filter((g) => ids.has(g.student_id));
    out.attendance = rows.attendance.filter((a) => ids.has(a.student_id));
    out.tasks = rows.tasks.filter((t) => t.class_id === who.classId);
    out.task_submissions = (rows.task_submissions || []).filter((s) => ids.has(s.student_id));
    out.assessments = rows.assessments.filter((a) => ids.has(a.student_id) || a.type === "guru");
    out.leave_letters = rows.leave_letters.filter((l) => ids.has(l.student_id));
    out.activities = (rows.activities || []).filter((a) => !a.class_scope || a.class_scope === "Semua" || a.class_scope === "semua" || a.class_scope === who.classId);
    out.activity_signups = (rows.activity_signups || []).filter((x) => ids.has(x.student_id));
    out.merits = (rows.merits || []).filter((m) => ids.has(m.student_id));
    out.notifications = (rows.notifications || []).filter((n) => students.some((s) => String(n.to_label || "").includes(s.name)));
    out.school_gallery = rows.school_gallery || [];
    out.tv_accounts = [];
    out.audit_log = rows.audit_log.slice(0, 20);
    return out;
  }

  if (who.role === "wali_murid" && who.studentId) {
    const students = rows.students.filter((s) => s.id === who.studentId);
    const ids = studentIds(students);
    const classId = students[0]?.class_id;
    const first = (students[0]?.name || "").split(" ")[0];
    out.classes = rows.classes.filter((c) => c.id === classId);
    out.students = students;
    out.guardians = rows.guardians.filter((g) => ids.has(g.student_id));
    out.attendance = rows.attendance.filter((a) => ids.has(a.student_id));
    out.tasks = rows.tasks.filter((t) => t.class_id === classId);
    out.task_submissions = (rows.task_submissions || []).filter((s) => ids.has(s.student_id));
    out.assessments = rows.assessments.filter((a) => ids.has(a.student_id));
    out.leave_letters = rows.leave_letters.filter((l) => ids.has(l.student_id));
    out.notifications = rows.notifications.filter((n) => students.some((s) => String(n.to_label || "").includes(s.name)));
    out.audit_log = [];
    out.tv_accounts = [];
    out.teachers = [];
    out.merits = (rows.merits || []).filter((m) => ids.has(m.student_id));
    out.activities = (rows.activities || []).filter((a) => !a.class_scope || a.class_scope === "Semua" || a.class_scope === "semua" || a.class_scope === classId);
    out.activity_signups = (rows.activity_signups || []).filter((x) => ids.has(x.student_id));
    out.school_gallery = rows.school_gallery || [];
    return out;
  }

  // A wali / wali_murid session without a class or child link must see NOTHING
  // (never fall through to the full school data).
  if (who.role === "wali" || who.role === "wali_murid") {
    out.classes = [];
    out.students = [];
    out.guardians = [];
    out.attendance = [];
    out.tasks = [];
    out.task_submissions = [];
    out.assessments = [];
    out.leave_letters = [];
    out.notifications = [];
    out.audit_log = [];
    out.tv_accounts = [];
    out.teachers = [];
    out.info_posts = [];
    out.announcements = [];
    out.activities = [];
    out.activity_slots = [];
    out.activity_signups = [];
    out.merits = [];
    out.school_gallery = rows.school_gallery || [];
    return out;
  }
  return rows;
}

/* ------------------------------------------------------------------ routes */

// CSRF: any unsafe request that carries a session cookie must echo the CSRF cookie in a header.
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  return requireCsrf(req, res, next);
});

app.get("/", (_req, res) => res.json({ service: "awa-edura-api", ok: true, version: "1.1.0" }));

app.get("/health", async (_req, res) => {
  try {
    const t0 = Date.now();
    await db.execute("SELECT 1");
    const dbMs = Date.now() - t0;
    const backupLastAt = (await metaGet("backup_last_at")) || "";
    const pendingOutbox = (await db.execute("SELECT COUNT(*) AS n FROM telegram_outbox WHERE status = 'pending'")).rows[0]?.n || 0;
    res.json({
      ok: true,
      database: "turso",
      version: "1.1.0",
      dbMs,
      uptimeSec: Math.round(process.uptime()),
      backupLastAt,
      pendingOutbox: Number(pendingOutbox || 0),
      time: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

async function readSystemNotice() {
  const raw = await metaGet("system_notice");
  if (!raw) return null;
  try {
    const notice = JSON.parse(raw);
    if (!notice?.title || !notice?.message) return null;
    return notice;
  } catch {
    return null;
  }
}

/** Public gallery for the login screen (no session needed): active photos only. */
app.get("/api/gallery", async (_req, res) => {
  try {
    let rows = [];
    try {
      const rs = await db.execute("SELECT id, title, caption, category, photo_url, sort, created_at, active FROM school_gallery WHERE active = 1 ORDER BY sort ASC, created_at DESC LIMIT 24");
      rows = rs.rows;
    } catch {
      rows = [];
    }
    res.json({
      ok: true,
      items: rows.map((r) => ({
        id: r.id,
        title: r.title || "",
        caption: r.caption || "",
        category: r.category || "Kegiatan",
        photoUrl: r.photo_url || "",
        sort: Number(r.sort) || 0,
        createdAt: r.created_at || "",
      })),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err), items: [] });
  }
});

app.get("/api/system/status", async (_req, res) => {
  try {
    const maintenance = (await metaGet("maintenance")) === "1";
    const cutoff = await metaGet("entry_cutoff");
    const notice = await readSystemNotice();
    const schoolName = (await metaGet("school_name")) || "";
    res.json({
      maintenance,
      notice,
      api: "online",
      database: "turso",
      entryCutoff: cutoff || "06.30",
      schoolName,
      pulangStart: (await metaGet("pulang_start")) || "12.30",
      pulangEnd: (await metaGet("pulang_end")) || "14.00",
      supportEmail: (await metaGet("support_email")) || "",
      supportPhone: (await metaGet("support_phone")) || "",
      supportHours: (await metaGet("support_hours")) || "",
      schoolCsEmail: (await metaGet("school_cs_email")) || "",
      schoolCsPhone: (await metaGet("school_cs_phone")) || "",
      schoolCsHours: (await metaGet("school_cs_hours")) || "",
      schoolCsName: (await metaGet("school_cs_name")) || "",
      privacyUpdatedAt: (await metaGet("privacy_updated_at")) || "",
      ticketEmail: (await metaGet("ticket_email")) || "",
      ticketTelegramChat: (await metaGet("ticket_telegram_chat")) || "",
      resendFrom: (await metaGet("resend_from")) || "",
      hasResendKey: Boolean(await metaGet("resend_api_key")),
      pushConfigured: true,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/** Owner / EDURA admin broadcast: stored in meta so login, dashboard and TV
 *  all read the same notice. Passing active:false clears it. */
app.post("/api/system/notice", async (req, res) => {
  const token = readToken(req);
  const allowed = token && ["owner", "edura_admin"].includes(token.role);
  if (!allowed && !isOwner(req)) return res.status(403).json({ error: "Hanya owner / EDURA admin" });
  const { severity = "info", title = "", message = "", active = true, audience = "app" } = req.body || {};
  if (!active) {
    await metaSet("system_notice", "");
    return res.json({ ok: true, notice: null });
  }
  const cleanTitle = String(title).trim();
  const cleanMsg = String(message).trim();
  if (cleanTitle.length < 4 || cleanMsg.length < 8) {
    return res.status(400).json({ error: "Judul minimal 4 karakter dan isi minimal 8 karakter" });
  }
  if (!["info", "warning", "danger"].includes(severity)) {
    return res.status(400).json({ error: "Tingkat harus info, warning atau danger" });
  }
  const cleanAudience = ["app", "login", "all"].includes(audience) ? audience : "app";
  const notice = {
    id: `sys-${Date.now()}`,
    severity,
    title: cleanTitle.slice(0, 120),
    message: cleanMsg.slice(0, 600),
    audience: cleanAudience,
    author: token?.email ? `${token.email} (${token.role})` : "Owner EDURA",
    at: new Date().toISOString(),
    time: new Date(Date.now() + 7 * 3600000).toISOString().slice(11, 16).replace(":", "."),
  };
  await metaSet("system_notice", JSON.stringify(notice));
  res.json({ ok: true, notice });
});

app.post("/api/system/maintenance", async (req, res) => {
  if (!isOwner(req)) return res.status(403).json({ error: "Owner control required" });
  const enabled = Boolean(req.body?.enabled);
  await metaSet("maintenance", enabled ? "1" : "0");
  res.json({ ok: true, maintenance: enabled });
});

app.post("/api/system/settings", async (req, res) => {
  const token = readToken(req);
  if (!token || !["owner", "edura_admin", "admin"].includes(token.role)) {
    return res.status(403).json({ error: "Butuh peran admin" });
  }
  const { entryCutoff, telegramChatId, schoolName, pulangStart, pulangEnd, supportEmail, supportPhone, supportHours, resendApiKey, resendFrom, ticketEmail, ticketTelegramChat, schoolCsEmail, schoolCsPhone, schoolCsHours, schoolCsName } = req.body || {};
  const hhmmOk = (v) => /^([01]?\d|2[0-3])[.:][0-5]\d$/.test(String(v || "").trim());
  const wantsOwnerFields = [supportEmail, supportPhone, supportHours, resendApiKey, resendFrom, ticketEmail, ticketTelegramChat].some((v) => v !== undefined);
  if (token.role !== "owner" && token.role !== "edura_admin" && wantsOwnerFields) {
    return res.status(403).json({ error: "Kontak CS & pengaturan tiket hanya bisa diubah owner / EDURA admin" });
  }
  if (resendApiKey !== undefined && String(resendApiKey).trim()) await metaSet("resend_api_key", String(resendApiKey).trim().slice(0, 200));
  if (resendFrom !== undefined) {
    const clean = String(resendFrom).trim().slice(0, 160);
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) && !/^.+<[^\s@]+@[^\s@]+\.[^\s@]+>$/.test(clean)) return res.status(400).json({ error: "Format alamat pengirim Resend tidak sah" });
    await metaSet("resend_from", clean);
  }
  if (ticketEmail !== undefined) {
    const clean = String(ticketEmail).trim().toLowerCase().slice(0, 160);
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return res.status(400).json({ error: "Format email tujuan tiket tidak sah" });
    await metaSet("ticket_email", clean);
  }
  if (ticketTelegramChat !== undefined) {
    let clean = String(ticketTelegramChat).trim();
    const link = clean.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})\/?$/i);
    if (link) clean = `@${link[1]}`;
    else if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(clean)) clean = `@${clean}`;
    if (clean && !/^@[A-Za-z0-9_]{4,}$/.test(clean) && !/^-?\d{5,20}$/.test(clean)) {
      return res.status(400).json({ error: "Chat ID Telegram tiket tidak sah (contoh -1001234567890 atau @channel)" });
    }
    await metaSet("ticket_telegram_chat", clean);
  }
  if (supportEmail !== undefined) {
    const clean = String(supportEmail).trim().toLowerCase().slice(0, 120);
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return res.status(400).json({ error: "Format email customer service tidak sah" });
    await metaSet("support_email", clean);
  }
  if (supportPhone !== undefined) await metaSet("support_phone", String(supportPhone).trim().slice(0, 40));
  if (supportHours !== undefined) await metaSet("support_hours", String(supportHours).trim().slice(0, 80));
  // School-level customer service (handled by the school admin, not AWA).
  if (schoolCsEmail !== undefined) {
    const clean = String(schoolCsEmail).trim().toLowerCase().slice(0, 120);
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return res.status(400).json({ error: "Format email CS sekolah tidak sah" });
    await metaSet("school_cs_email", clean);
  }
  if (schoolCsPhone !== undefined) await metaSet("school_cs_phone", String(schoolCsPhone).trim().slice(0, 40));
  if (schoolCsHours !== undefined) await metaSet("school_cs_hours", String(schoolCsHours).trim().slice(0, 80));
  if (schoolCsName !== undefined) await metaSet("school_cs_name", String(schoolCsName).trim().slice(0, 80));
  if (supportEmail !== undefined || supportPhone !== undefined || supportHours !== undefined || schoolName !== undefined) {
    await metaSet("privacy_updated_at", new Date().toISOString().slice(0, 10));
  }
  if (entryCutoff) await metaSet("entry_cutoff", String(entryCutoff).slice(0, 5));
  if (schoolName !== undefined) await metaSet("school_name", String(schoolName).trim().slice(0, 80));
  if (pulangStart !== undefined) {
    if (!hhmmOk(pulangStart)) return res.status(400).json({ error: "Jam pulang tidak sah (format 12.30)" });
    await metaSet("pulang_start", String(pulangStart).trim());
  }
  if (pulangEnd !== undefined) {
    if (!hhmmOk(pulangEnd)) return res.status(400).json({ error: "Jam hujung pulang tidak sah (format 14.00)" });
    await metaSet("pulang_end", String(pulangEnd).trim());
  }
  if (telegramChatId !== undefined) {
    let clean = String(telegramChatId).trim();
    // t.me/username → @username ; bare username → @username
    const link = clean.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})\/?$/i);
    if (link) clean = `@${link[1]}`;
    else if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(clean)) clean = `@${clean}`;
    if (clean) {
      const isChannel = /^@[A-Za-z0-9_]{4,}$/.test(clean);
      const isGroup = /^-\d{5,20}$/.test(clean);
      const isPrivate = /^\d{5,15}$/.test(clean);
      if (!isChannel && !isGroup && !isPrivate) {
        return res.status(400).json({ error: "Format salah: pakai @username untuk channel, atau angka negatif grup/chatroom (mis. -1001234567890 atau -5312180288)." });
      }
    }
    await metaSet("telegram_chat_id", clean);
  }
  res.json({
    ok: true,
    entryCutoff: (await metaGet("entry_cutoff")) || "06.30",
    schoolName: (await metaGet("school_name")) || "",
    pulangStart: (await metaGet("pulang_start")) || "12.30",
    pulangEnd: (await metaGet("pulang_end")) || "14.00",
    telegramChatId: (await metaGet("telegram_chat_id")) || "",
    supportEmail: (await metaGet("support_email")) || "",
    supportPhone: (await metaGet("support_phone")) || "",
    supportHours: (await metaGet("support_hours")) || "",
    schoolCsEmail: (await metaGet("school_cs_email")) || "",
    schoolCsPhone: (await metaGet("school_cs_phone")) || "",
    schoolCsHours: (await metaGet("school_cs_hours")) || "",
    schoolCsName: (await metaGet("school_cs_name")) || "",
    resendFrom: (await metaGet("resend_from")) || "",
    ticketEmail: (await metaGet("ticket_email")) || "",
    ticketTelegramChat: (await metaGet("ticket_telegram_chat")) || "",
    hasResendKey: Boolean(await metaGet("resend_api_key")),
  });
});

/* ---- auth ---- */

/** Env accounts. OWNER_* and EDURA_ADMIN_* are interchangeable: one account
 *  can log in as either role (the owner row is tried first). */
/* Only the platform owner lives in env. Every other role (admin sekolah,
   wali kelas, tutor, petugas gerbang, wali murid) is a database account
   created in-app via Pengaturan → Akun login. */
const ROLE_ENV = {
  owner: ["OWNER_EMAIL", "OWNER_PASSWORD"],
  edura_admin: ["OWNER_EMAIL", "OWNER_PASSWORD"],
};
const ROLE_ENV_FALLBACK = {};
function envPairs(role) {
  if (!["owner", "edura_admin"].includes(role)) return [];
  return (ROLE_ENV[role] ? [ROLE_ENV[role]] : []).concat(ROLE_ENV_FALLBACK[role] || []);
}
function roleEnvConfigured(role) {
  return envPairs(role).some(([e, p]) => Boolean(process.env[e] && process.env[p]));
}

const TG_API = (process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");
const PUBLIC_API_URL = (process.env.PUBLIC_API_URL || "https://sdncb09-api.awatech.my.id").replace(/\/+$/, "");

/* ---- accounts (DB-managed logins) ---- */

async function accountByEmail(email, role) {
  const clean = String(email || "").trim();
  if (!clean) return null;
  const rs = role
    ? await db.execute({ sql: "SELECT * FROM accounts WHERE lower(email) = lower(?) AND role = ? AND active = 1 LIMIT 1", args: [clean, role] })
    : await db.execute({ sql: "SELECT * FROM accounts WHERE lower(email) = lower(?) AND active = 1 LIMIT 1", args: [clean] });
  return rs.rows[0] || null;
}

async function accountRolesCount() {
  const out = {};
  try {
    const rs = await db.execute("SELECT role, COUNT(*) AS n FROM accounts WHERE active = 1 GROUP BY role");
    for (const r of rs.rows) out[r.role] = Number(r.n) || 0;
  } catch {
    /* table may not exist yet */
  }
  return out;
}

async function createAccountRow({ id, email, name, role, password, classId, studentId, createdBy, source }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const row = {
    id: id || `acc-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
    email: cleanEmail,
    password_hash: hashPassword(password),
    role,
    name: String(name || "").slice(0, 80),
    class_id: classId || null,
    student_id: studentId || null,
    active: 1,
    created_at: new Date().toISOString(),
    created_by: createdBy || "system",
    source: source || "app",
  };
  await db.execute({
    sql: "INSERT INTO accounts (id, email, password_hash, role, name, class_id, student_id, active, created_at, created_by, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    args: [row.id, row.email, row.password_hash, row.role, row.name, row.class_id, row.student_id, row.active, row.created_at, row.created_by, row.source],
  });
  return row;
}

function envClass(role) {
  return role === "wali" ? process.env.HOMEROOM_CLASS || null : null;
}
function envStudent(role) {
  return role === "wali_murid" ? process.env.PARENT_STUDENT_ID || null : null;
}

app.get("/api/auth/roles", async (_req, res) => {
  const counts = await accountRolesCount();
  const roles = {};
  // Every known role is reported: owner from env, the rest from DB accounts.
  for (const role of ROLES) {
    roles[role] = roleEnvConfigured(role) || (counts[role] || 0) > 0;
  }
  res.json({
    roles,
    accounts: counts,
    localSessions: process.env.DISABLE_LOCAL_SESSIONS !== "1",
    privilegedLocal: process.env.ALLOW_PRIVILEGED_LOCAL_SESSIONS === "1",
    homeroomClass: process.env.HOMEROOM_CLASS || null,
  });
});

app.post("/api/auth/session", rateLimit, async (req, res) => {
  const role = String(req.body?.role || "");
  if (!ROLES.includes(role)) return res.status(400).json({ error: "Peran tidak dikenal" });
  if (!["owner", "edura_admin"].includes(role) && (await metaGet("maintenance")) === "1") {
    return res.status(423).json({ error: "Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", maintenance: true });
  }
  if (roleEnvConfigured(role)) {
    return res.status(409).json({ error: "Peran ini memakai email & kata sandi", configured: true });
  }
  try {
    const has = await db.execute({ sql: "SELECT 1 FROM accounts WHERE role = ? AND active = 1 LIMIT 1", args: [role] });
    if (has.rows.length) return res.status(409).json({ error: "Peran ini memakai email & kata sandi", configured: true });
  } catch {
    /* ignore */
  }
  if (process.env.DISABLE_LOCAL_SESSIONS === "1") {
    return res.status(403).json({ error: "Sesi lokal dimatikan di server" });
  }
  // In production, privileged roles never get password-less sessions unless
  // explicitly allowed — they must sign in with an account.
  const privileged = ["owner", "edura_admin", "admin"];
  const allowPrivileged = process.env.NODE_ENV === "production" ? process.env.ALLOW_PRIVILEGED_LOCAL_SESSIONS === "1" : true;
  if (privileged.includes(role) && !allowPrivileged) {
    return res.status(403).json({
      error: `Peran ${role} wajib memakai email & kata sandi (akun belum diatur di server)`,
      needsAccount: true,
    });
  }
  const scope = { classId: envClass(role), studentId: envStudent(role) };
  const token = makeToken({ email: "local-session", role, local: true, ...scope });
  setSessionCookie(res, token);
  const csrf = issueCsrf(res);
  res.json({ token, csrf, role, scope });
});

app.post("/api/auth/login", rateLimit, loginGuard, async (req, res) => {
  const { email, password, role = "admin", username } = req.body || {};
  const identifier = String(email || username || "").trim();
  if (!ROLES.includes(role)) return res.status(400).json({ error: "Peran tidak dikenal" });
  if (!["owner", "edura_admin"].includes(role) && (await metaGet("maintenance")) === "1") {
    return res.status(423).json({ error: "Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", maintenance: true });
  }
  const pairs = envPairs(role).map(([e, p]) => [process.env[e], process.env[p]]).filter(([e, p]) => e && p);

  // 1) DB-managed account (created in-app or by the Telegram bot)
  let acct = null;
  try {
    acct = await accountByEmail(identifier, role);
  } catch {
    acct = null;
  }
  if (acct) {
    if (!passwordMatches(password, acct.password_hash)) {
      await noteLoginFail(req);
      auditLogin(identifier, false, role);
      return res.status(401).json({ error: "Email atau password salah" });
    }
    await clearLoginFail(req);
    auditLogin(acct.email, true, role);
    let classId = acct.class_id || envClass(role);
    const studentId = acct.student_id || envStudent(role);
    if (role === "wali_murid" && studentId && !classId) {
      try {
        const st = await db.execute({ sql: "SELECT class_id FROM students WHERE id = ?", args: [studentId] });
        classId = st.rows[0]?.class_id || null;
      } catch {
        /* ignore */
      }
    }
    const scope = { classId, studentId };
    const token = makeToken({ email: acct.email, role, accountId: acct.id, ...scope });
    setSessionCookie(res, token);
    const csrf = issueCsrf(res);
    return res.json({ token, csrf, role, email: acct.email, name: acct.name || "", scope });
  }

  // 2) env-configured account (legacy). OWNER_* and EDURA_ADMIN_* are merged:
  //    either pair can sign in to the EDURA role.
  if (!pairs.length) {
    return res.status(503).json({ error: "Peran ini belum dikonfigurasi di server", role, unconfigured: true });
  }
  const hit = pairs.find(
    ([e, p]) =>
      String(identifier).toLowerCase() === String(e).trim().toLowerCase() && passwordMatches(password, p)
  );
  if (!hit) {
    await noteLoginFail(req);
    auditLogin(identifier, false, role);
    return res.status(401).json({ error: "Email atau password salah" });
  }
  await clearLoginFail(req);
  auditLogin(hit[0], true, role);
  const scope = { classId: envClass(role), studentId: envStudent(role) };
  const token = makeToken({ email: hit[0], role, ...scope });
  setSessionCookie(res, token);
  const csrf = issueCsrf(res);
  res.json({ token, csrf, role, email: hit[0], scope });
});

/** Bulk import: one line per student ("Nama | Kelas | Nama Wali | Hubungan | No HP | TTL",
 *  same format as the Telegram /murid command). Creates student + guardian + QR and
 *  optionally a wali murid login. Skips rows that already exist (same name + class). */
app.post("/api/students/import", requireRole(["owner", "edura_admin", "admin"]), async (req, res) => {
  const who = req.caller || caller(req);
  const text = String(req.body?.text || "");
  const createAccounts = req.body?.createAccounts !== false;
  if (!text.trim()) return res.status(400).json({ error: "Teks senarai murid kosong" });
  const entries = parseRoster(text);
  if (!entries.length) return res.status(400).json({ error: "Tiada baris murid sah" });
  const existing = (await db.execute("SELECT id, name, class_id FROM students")).rows;
  const taken = new Set(existing.map((r) => `${String(r.name || "").toLowerCase()}|${r.class_id}`));
  const created = [];
  const skipped = [];
  for (const e of entries) {
    if (e.error) { skipped.push({ line: e.name || "(kosong)", reason: e.error }); continue; }
    const key = `${e.name.toLowerCase()}|${e.classId}`;
    if (taken.has(key)) { skipped.push({ line: e.name, reason: "Sudah terdaftar di kelas ini" }); continue; }
    try {
      const out = await provisionStudent(e, { actor: `Import CSV · ${who?.email || who?.role || "admin"}`, source: "import", createAccounts });
      if (out.ok) {
        taken.add(key);
        created.push({ name: out.name, classId: out.classId, qrCode: out.qrCode, email: out.email || "", password: out.password || "" });
      } else skipped.push({ line: e.name, reason: out.error || "gagal" });
    } catch (err) {
      skipped.push({ line: e.name, reason: String(err.message || err) });
    }
  }
  res.json({ ok: true, created, skipped, total: entries.length });
});

/* ---- account management (owner / EDURA admin) ---- */

const ACCOUNT_ADMIN = ["owner", "edura_admin"];

app.get("/api/accounts", requireRole(ACCOUNT_ADMIN), async (_req, res) => {
  try {
    const rs = await db.execute("SELECT id, email, role, name, class_id, student_id, active, created_at, created_by, source FROM accounts ORDER BY role, email");
    res.json({
      accounts: rs.rows.map((r) => ({
        id: r.id, email: r.email, role: r.role, name: r.name || "", classId: r.class_id || "", studentId: r.student_id || "",
        active: Boolean(Number(r.active)), createdAt: r.created_at || "", createdBy: r.created_by || "", source: r.source || "app",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post("/api/accounts", requireRole(ACCOUNT_ADMIN), async (req, res) => {
  const who = req.caller || caller(req);
  const { id, name, role, email, password, classId, studentId } = req.body || {};
  if (!ROLES.includes(role)) return res.status(400).json({ error: "Peran tidak dikenal" });
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (cleanEmail.length < 3 || /\s/.test(cleanEmail)) return res.status(400).json({ error: "Email / username minimal 3 karakter tanpa spasi" });
  try {
    if (id) {
      const rs = await db.execute({ sql: "SELECT * FROM accounts WHERE id = ?", args: [id] });
      if (!rs.rows[0]) return res.status(404).json({ error: "Akun tidak ditemukan" });
      const patch = { name: String(name || "").slice(0, 80), role, class_id: classId || null, student_id: studentId || null, email: cleanEmail };
      if (password) patch.password_hash = hashPassword(String(password));
      await db.execute({
        sql: "UPDATE accounts SET email = ?, name = ?, role = ?, class_id = ?, student_id = ?, password_hash = ? WHERE id = ?",
        args: [patch.email, patch.name, patch.role, patch.class_id, patch.student_id, patch.password_hash || rs.rows[0].password_hash, id],
      });
      return res.json({ ok: true, id, password: password ? String(password) : undefined });
    }
    const taken = await db.execute({ sql: "SELECT id FROM accounts WHERE lower(email) = lower(?) LIMIT 1", args: [cleanEmail] });
    if (taken.rows.length) return res.status(409).json({ error: "Email sudah dipakai akun lain" });
    const plain = password ? String(password) : generatePassword();
    if (plain.length < 6) return res.status(400).json({ error: "Kata sandi minimal 6 karakter" });
    const row = await createAccountRow({
      email: cleanEmail, name, role, password: plain, classId, studentId, createdBy: who?.email || who?.role || "owner", source: "app",
    });
    res.json({ ok: true, id: row.id, account: { id: row.id, email: row.email, role: row.role, name: row.name, classId: row.class_id || "", studentId: row.student_id || "", active: true }, password: plain });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.post("/api/accounts/:id/reset", requireRole(ACCOUNT_ADMIN), async (req, res) => {
  const plain = generatePassword();
  try {
    const rs = await db.execute({ sql: "SELECT id FROM accounts WHERE id = ?", args: [req.params.id] });
    if (!rs.rows[0]) return res.status(404).json({ error: "Akun tidak ditemukan" });
    await db.execute({ sql: "UPDATE accounts SET password_hash = ? WHERE id = ?", args: [hashPassword(plain), req.params.id] });
    res.json({ ok: true, id: req.params.id, password: plain });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.delete("/api/accounts/:id", requireRole(ACCOUNT_ADMIN), async (req, res) => {
  try {
    await db.execute({ sql: "DELETE FROM accounts WHERE id = ?", args: [req.params.id] });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/** Creates a parent login for every active student that has none, like SISTER. */
app.post("/api/accounts/provision-parents", requireRole(ACCOUNT_ADMIN), async (req, res) => {
  const who = req.caller || caller(req);
  try {
    const students = (await db.execute("SELECT id, name, class_id, status FROM students ORDER BY class_id, name")).rows;
    const guardians = (await db.execute("SELECT student_id, name FROM guardians")).rows;
    const accounts = (await db.execute("SELECT email, student_id FROM accounts WHERE role = 'wali_murid'")).rows;
    const takenEmails = new Set();
    const all = (await db.execute("SELECT email FROM accounts")).rows;
    for (const a of all) takenEmails.add(String(a.email || "").split("@")[0].toLowerCase());
    const haveStudent = new Set(accounts.map((a) => a.student_id));
    const created = [];
    let skipped = 0;
    for (const st of students) {
      if (String(st.status || "aktif") !== "aktif") { skipped += 1; continue; }
      if (haveStudent.has(st.id)) { skipped += 1; continue; }
      const g = guardians.find((x) => x.student_id === st.id);
      const email = parentEmail(st.name, takenEmails);
      takenEmails.add(email.split("@")[0].toLowerCase());
      const plain = generatePassword();
      await createAccountRow({
        email,
        name: g?.name || `Wali ${st.name.split(/\s+/)[0]}`,
        role: "wali_murid",
        password: plain,
        classId: st.class_id || null,
        studentId: st.id,
        createdBy: who?.email || who?.role || "owner",
        source: "auto-parent",
      });
      haveStudent.add(st.id);
      created.push({ student: st.name, classId: st.class_id || "", email, password: plain });
    }
    res.json({ ok: true, created, skipped });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get("/api/auth/me", (req, res) => {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: "Sesi tidak valid" });
  // sliding session: refresh the cookie once it is past half its life
  const halfLife = TOKEN_TTL_MS / 2;
  if (req.cookies?.[COOKIE_NAME] && token.exp && token.exp - Date.now() < halfLife) {
    const fresh = makeToken({ email: token.email, role: token.role, local: Boolean(token.local), classId: token.classId || null, studentId: token.studentId || null });
    setSessionCookie(res, fresh);
    issueCsrf(res);
  }
  res.json({ email: token.email, role: token.role, issuedAt: token.issuedAt, exp: token.exp, local: Boolean(token.local), scope: { classId: token.classId || null, studentId: token.studentId || null } });
});

app.post("/api/auth/logout", async (req, res) => {
  const token = readToken(req);
  if (token) await revokeToken(token);
  clearSessionCookie(res);
  res.append("Set-Cookie", `${CSRF_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${isProd ? "; Secure" : ""}`);
  res.json({ ok: true });
});

/* ---- state ---- */

/** Student data export for privacy/access requests (JSON). Allowed for
 *  school admins, the student's homeroom teacher, and the linked guardian. */
app.get("/api/students/:id/export", async (req, res) => {
  const who = caller(req);
  if (!who) return res.status(401).json({ ok: false, error: "Sesi tidak valid" });
  const id = String(req.params.id || "");
  try {
    const student = (await db.execute({ sql: "SELECT * FROM students WHERE id = ?", args: [id] })).rows[0];
    if (!student) return res.status(404).json({ ok: false, error: "Siswa tidak ditemukan" });
    const isAdmin = ADMIN_ROLES.includes(who.role) || who.role === "owner" || who.role === "edura_admin";
    const isWaliClass = who.role === "wali" && who.classId && who.classId === student.class_id;
    const isGuardian = who.role === "wali_murid" && who.studentId && who.studentId === id;
    if (!isAdmin && !isWaliClass && !isGuardian) return res.status(403).json({ ok: false, error: "Tidak berhak mengekspor data siswa ini" });
    const one = async (sql) => (await db.execute({ sql, args: [id] })).rows || [];
    const cls = (await db.execute({ sql: "SELECT id, name, wali FROM classes WHERE id = ?", args: [student.class_id || ""] })).rows[0] || null;
    const payload = {
      app: "awa-edura",
      exportedAt: new Date().toISOString(),
      exportedBy: { role: who.role },
      student,
      class: cls,
      guardian: (await one("SELECT * FROM guardians WHERE student_id = ?"))[0] || null,
      attendance: await one("SELECT * FROM attendance WHERE student_id = ? ORDER BY date"),
      assessments: await one("SELECT * FROM assessments WHERE student_id = ? ORDER BY created_at"),
      merits: await one("SELECT * FROM merits WHERE student_id = ? ORDER BY created_at"),
      task_submissions: await one("SELECT * FROM task_submissions WHERE student_id = ? ORDER BY submitted_at"),
      leave_letters: await one("SELECT * FROM leave_letters WHERE student_id = ? ORDER BY date"),
    };
    try {
      await db.execute({
        sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
        args: [`aud-export-${Date.now().toString(36)}`, wibParts().hhmm, who.email || who.role, "Ekspor Data Siswa", `${student.name} (${student.class_id || "-"})`],
      });
    } catch { /* best effort */ }
    res.json({ ok: true, ...payload });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.get("/api/state/bundle", async (req, res) => {
  try {
    const who = caller(req);
    if (!who) return res.status(401).json({ ok: false, error: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali." });
    const rows = {};
    await Promise.all(
      STATE_TABLES.map(async (t) => {
        const rs = await db.execute(`SELECT * FROM ${t}`);
        rows[t] = rs.rows;
      })
    );
    const meta = await db.execute("SELECT key, value FROM meta");
    const PUBLIC_META = new Set(["maintenance", "entry_cutoff", "school_name", "pulang_start", "pulang_end", "system_notice", "telegram_channel", "telegram_bot", "backup_last_at", "support_email", "support_phone", "support_hours", "school_cs_email", "school_cs_phone", "school_cs_hours", "school_cs_name", "privacy_updated_at"]);
    const privMeta = ADMIN_ROLES.includes(who.role);
    const INTERNAL_META = new Set(["scheduler_lease", "telegram_offset", "backup_last_date", "last_pulang_reset", "revoked_jti", "telegram_webhook_require_header", "backup_offsite_ok", "backup_offsite_error", "backup_last_offsite_at"]);
    rows.meta = Object.fromEntries(
      meta.rows
        .filter((r) => !INTERNAL_META.has(String(r.key)))
        .filter((r) => PUBLIC_META.has(r.key) || (privMeta && !SECRET_META.test(String(r.key)) && !/token|secret|password|api_?key|owner_code|webhook/i.test(String(r.key))))
        .map((r) => [r.key, r.value])
    );
    const scoped = scopeRows(rows, who);
    // Bound heavy tables so the state bundle does not grow without limit as
    // years of attendance/notifications accumulate. Older attendance can still
    // be fetched per range via /api/state/:table?from=&to=&limit=&offset=.
    const days = Math.min(3650, Math.max(1, Number(req.query.days) || Number(process.env.BUNDLE_DAYS || 400)));
    const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
    if (Array.isArray(scoped.attendance)) scoped.attendance = scoped.attendance.filter((a) => String(a.date || "") >= cutoff);
    if (Array.isArray(scoped.notifications)) {
      scoped.notifications = scoped.notifications.slice().sort((a, b) => String(a.time || "").localeCompare(String(b.time || ""))).slice(-800);
    }
    if (Array.isArray(scoped.audit_log) && ADMIN_ROLES.includes(who.role)) scoped.audit_log = scoped.audit_log.slice(-500);
    const payload = {
      ok: true,
      rows: scoped,
      at: new Date().toISOString(),
      windowDays: days,
      scope: who ? { role: who.role, classId: who.classId || null, studentId: who.studentId || null } : null,
    };
    // ETag is derived from the data only (not the `at` timestamp), with object
    // keys sorted so concurrent table loading cannot change the hash.
    const stable = (value) => {
      if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
      if (value && typeof value === "object") {
        return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(",")}}`;
      }
      return JSON.stringify(value);
    };
    const etag = `"${crypto.createHash("sha1").update(stable({ rows: scoped, windowDays: days, scope: payload.scope })).digest("hex")}"`;
    res.setHeader("ETag", etag);
    if (String(req.headers["if-none-match"] || "").trim() === etag) {
      res.status(304).end();
      return;
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get("/api/state/:table", async (req, res) => {
  const t = req.params.table;
  if (!STATE_TABLES.includes(t)) return res.status(400).json({ error: "invalid table" });
  const who = caller(req);
  if (!who) return res.status(401).json({ error: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali." });
  try {
    // Unscoped roles (admin/owner/edura_admin) get the requested table only —
    // loading every table for a single one cost 19 queries per request.
    if (ADMIN_ROLES.includes(who.role)) {
      const limit = Math.min(5000, Math.max(1, Number(req.query.limit) || 5000));
      const offset = Math.max(0, Number(req.query.offset) || 0);
      if (t === "attendance" && (req.query.from || req.query.to || req.query.limit || req.query.offset)) {
        const clauses = [];
        const args = [];
        if (req.query.from) { clauses.push("date >= ?"); args.push(String(req.query.from)); }
        if (req.query.to) { clauses.push("date <= ?"); args.push(String(req.query.to)); }
        const where = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
        const total = (await db.execute({ sql: `SELECT COUNT(*) AS n FROM attendance${where}`, args })).rows[0]?.n || 0;
        const rs = await db.execute({ sql: `SELECT * FROM attendance${where} ORDER BY date DESC, time_in DESC LIMIT ? OFFSET ?`, args: [...args, limit, offset] });
        return res.json({ rows: rs.rows || [], total: Number(total), limit, offset });
      }
      const rs = await db.execute(`SELECT * FROM ${t} LIMIT ? OFFSET ?`, [limit, offset]);
      return res.json({ rows: rs.rows || [] });
    }
    // Scoped roles need the parent tables (classes/students) to filter safely.
    const rows = {};
    await Promise.all(
      STATE_TABLES.map(async (name) => {
        const rs = await db.execute(`SELECT * FROM ${name}`);
        rows[name] = rs.rows;
      })
    );
    const scoped = scopeRows(rows, who);
    res.json({ rows: scoped[t] || [] });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/* ---- owner data reset: chosen groups, with explicit confirmation ---- */

const CLEAR_GROUPS = {
  students: { label: "Siswa, wali & absensi", tables: ["guardians", "students", "attendance", "task_submissions", "merits", "leave_letters"] },
  classes: { label: "Kelas", tables: ["classes"] },
  tasks: { label: "Tugas", tables: ["tasks"] },
  assessments: { label: "Penilaian", tables: ["assessments"] },
  activities: { label: "Kegiatan & pendaftaran", tables: ["activities", "activity_slots", "activity_signups"] },
  announcements: { label: "Pengumuman, info & notifikasi", tables: ["announcements", "info_posts", "notifications"] },
  teachers: { label: "Guru", tables: ["teachers"] },
  gallery: { label: "Galeri sekolah", tables: ["school_gallery"] },
  tv: { label: "Akun TV", tables: ["tv_accounts"] },
  telegram: { label: "Tautan & antrean Telegram", tables: ["telegram_links", "telegram_outbox"] },
  audit: { label: "Audit log", tables: ["audit_log"] },
  ai: { label: "Riwayat AI", tables: ["ai_chat", "ai_usage"] },
  accounts: { label: "Akun login staf & wali murid", tables: [] },
};

/* ---- database backups (owner only) ---- */

const BACKUP_KEEP = 7;
const BACKUP_SECRET_KEY = /token|secret|password|api_?key|owner_code|webhook/i;
const BACKUP_TABLES = [...STATE_TABLES, "accounts"];

async function createBackupRow(note = "") {
  const tables = {};
  for (const t of BACKUP_TABLES) {
    try {
      const rs = await db.execute(`SELECT * FROM ${t}`);
      tables[t] = rs.rows || [];
    } catch {
      tables[t] = [];
    }
  }
  const metaRs = await db.execute("SELECT key, value FROM meta");
  const meta = {};
  for (const row of metaRs.rows || []) {
    if (BACKUP_SECRET_KEY.test(String(row.key))) continue;
    meta[row.key] = row.value;
  }
  const payload = { app: "awa-edura", version: 1, createdAt: new Date().toISOString(), note, tables, meta };
  const data = JSON.stringify(payload);
  const id = `bkp-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${crypto.randomBytes(2).toString("hex")}`;
  await db.execute({
    sql: "INSERT INTO backups (id, created_at, size, data) VALUES (?, ?, ?, ?)",
    args: [id, payload.createdAt, data.length, data],
  });
  try {
    const old = await db.execute({
      sql: "SELECT id FROM backups ORDER BY created_at DESC LIMIT -1 OFFSET ?",
      args: [BACKUP_KEEP],
    });
    for (const row of old.rows || []) {
      await db.execute({ sql: "DELETE FROM backups WHERE id = ?", args: [row.id] });
    }
  } catch { /* retention best effort */ }
  await metaSet("backup_last_at", payload.createdAt);
  // Optional off-site copy: set BACKUP_WEBHOOK_URL to receive each snapshot
  // (metadata always; full payload when BACKUP_WEBHOOK_INCLUDE_DATA=1).
  const webhook = process.env.BACKUP_WEBHOOK_URL;
  let offsite = { configured: Boolean(webhook), ok: false };
  if (webhook) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const includeData = process.env.BACKUP_WEBHOOK_INCLUDE_DATA === "1";
      const body = {
        event: "backup",
        app: "awa-edura",
        id,
        createdAt: payload.createdAt,
        note,
        size: data.length,
        tables: Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])),
        ...(includeData ? { data: payload } : {}),
      };
      const r = await fetch(webhook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
      clearTimeout(timer);
      offsite.ok = r.ok;
      offsite.status = r.status;
      await metaSet("backup_last_offsite_at", payload.createdAt);
      await metaSet("backup_offsite_ok", r.ok ? "1" : "0");
    } catch (err) {
      offsite.error = String(err.message || err).slice(0, 200);
      try {
        await metaSet("backup_offsite_ok", "0");
        await metaSet("backup_offsite_error", offsite.error);
      } catch {}
    }
  }
  return { id, createdAt: payload.createdAt, size: data.length, offsite, tables: Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])) };
}

app.get("/api/system/backups", requireRole(["owner", "edura_admin"]), async (_req, res) => {
  try {
    const rs = await db.execute("SELECT id, created_at, size FROM backups ORDER BY created_at DESC LIMIT 20");
    const rows = rs.rows || [];
    res.json({
      ok: true,
      lastAt: (await metaGet("backup_last_at")) || "",
      schedule: "harian (otomatis)",
      keep: BACKUP_KEEP,
      offsite: {
        configured: Boolean(process.env.BACKUP_WEBHOOK_URL),
        lastAt: (await metaGet("backup_last_offsite_at")) || "",
        ok: (await metaGet("backup_offsite_ok")) !== "0",
        error: (await metaGet("backup_offsite_error")) || "",
      },
      items: (rows || []).map((r) => ({ id: r.id, createdAt: r.created_at, size: Number(r.size || 0) })),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/system/backups", requireRole(["owner", "edura_admin"]), async (req, res) => {
  try {
    const backup = await createBackupRow(String(req.body?.note || "").slice(0, 120));
    res.json({ ok: true, backup });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.get("/api/system/backups/:id", requireRole(["owner", "edura_admin"]), async (req, res) => {
  try {
    const rs = await db.execute({ sql: "SELECT * FROM backups WHERE id = ?", args: [req.params.id] });
    if (!rs.rows[0]) return res.status(404).json({ ok: false, error: "Backup tidak ditemukan" });
    res.json({ ok: true, id: rs.rows[0].id, createdAt: rs.rows[0].created_at, data: JSON.parse(rs.rows[0].data) });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/system/backups/:id/restore", requireRole(["owner", "edura_admin"]), async (req, res) => {
  if (String(req.body?.confirm || "").trim().toUpperCase() !== "PULIHKAN") {
    return res.status(400).json({ ok: false, error: 'Ketik "PULIHKAN" untuk memulihkan backup.' });
  }
  try {
    const rs = await db.execute({ sql: "SELECT * FROM backups WHERE id = ?", args: [req.params.id] });
    if (!rs.rows[0]) return res.status(404).json({ ok: false, error: "Backup tidak ditemukan" });
    const payload = JSON.parse(rs.rows[0].data);
    const restored = {};
    for (const [t, rows] of Object.entries(payload.tables || {})) {
      if (!BACKUP_TABLES.includes(t) || !Array.isArray(rows)) continue;
      await db.execute(`DELETE FROM ${t}`);
      const colsRs = await db.execute(`PRAGMA table_info(${t})`);
      const cols = new Set((colsRs.rows || []).map((c) => String(c.name)));
      // Batch inserts (200 rows per statement) so restoring 700+ students and
      // their guardians finishes in a few round trips instead of thousands.
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200).map((row) => Object.fromEntries(Object.entries(row)));
        const keySets = chunk.map((row) => Object.keys(row).filter((k) => cols.has(k)));
        const firstKeys = keySets[0] || [];
        const same = firstKeys.length > 0 && keySets.every((k) => k.join(",") === firstKeys.join(","));
        if (same) {
          const flat = [];
          for (const row of chunk) for (const k of firstKeys) flat.push(row[k]);
          try {
            await db.execute({
              sql: `INSERT INTO ${t} (${firstKeys.join(", ")}) VALUES ${chunk.map(() => `(${firstKeys.map(() => "?").join(", ")})`).join(", ")}`,
              args: flat,
            });
            continue;
          } catch { /* fall back to row-by-row */ }
        }
        for (let r = 0; r < chunk.length; r++) {
          const keys = keySets[r];
          if (!keys.length) continue;
          try {
            await db.execute({
              sql: `INSERT INTO ${t} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`,
              args: keys.map((k) => chunk[r][k]),
            });
          } catch { /* skip conflicted row (old schema column etc.) */ }
        }
      }
      restored[t] = rows.length;
    }
    for (const [k, v] of Object.entries(payload.meta || {})) {
      if (BACKUP_SECRET_KEY.test(k)) continue;
      await metaSet(k, v);
    }
    await db.execute({
      sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
      args: [`aud-restore-${Date.now().toString(36)}`, wibParts().hhmm, req.caller?.email || "owner", "Pulihkan Backup", `Dari ${payload.createdAt || "-"}`],
    });
    res.json({ ok: true, restored });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/system/clear-data", requireRole(["owner", "edura_admin"]), async (req, res) => {
  const who = req.caller || caller(req);
  const requested = Array.isArray(req.body?.groups) ? req.body.groups.filter((g) => CLEAR_GROUPS[g]) : [];
  const confirm = String(req.body?.confirm || "").trim().toUpperCase();
  if (!requested.length) return res.status(400).json({ ok: false, error: "Pilih minimal satu data yang ingin dibersihkan." });
  if (confirm !== "HAPUS") return res.status(400).json({ ok: false, error: 'Ketik "HAPUS" untuk mengonfirmasi.' });
  const deleted = {};
  try {
    const tables = new Set();
    for (const g of requested) {
      for (const t of CLEAR_GROUPS[g].tables) tables.add(t);
      if (g === "students") tables.add("assessments");
    }
    for (const t of tables) {
      const rs = await db.execute(`DELETE FROM ${t}`);
      deleted[t] = Number(rs.rowsAffected ?? 0);
    }
    if (requested.includes("accounts")) {
      const rs = await db.execute("DELETE FROM accounts WHERE role NOT IN ('owner','edura_admin')");
      deleted.accounts = Number(rs.rowsAffected ?? 0);
    }
    await db.execute({
      sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
      args: [`aud-clear-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`, wibParts().hhmm, who?.email || who?.role || "owner", "Bersihkan Data", `Grup: ${requested.join(", ")}`],
    });
    res.json({ ok: true, groups: requested, deleted });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/state/:table", requireRole(WRITE_ROLES.concat(["wali_murid"])), async (req, res) => {
  const t = req.params.table;
  if (!STATE_TABLES.includes(t)) return res.status(400).json({ error: "invalid table" });
  const who = req.caller || caller(req);
  if (!canWriteTable(who?.role, t)) {
    return res.status(403).json({ error: `Peran ${who?.role} tidak boleh mengubah ${t}` });
  }
  const body = req.body || {};
  if (!body.id) return res.status(400).json({ error: "id wajib diisi" });
  if (who?.role === "wali_murid") {
    // Parents may only submit for their own child.
    if (t !== "task_submissions") return res.status(403).json({ error: "Peran wali murid hanya boleh mengumpulkan tugas" });
    if (!who.studentId || String(body.student_id) !== String(who.studentId)) {
      return res.status(403).json({ error: "Hanya untuk anak yang ditautkan" });
    }
  }
  // Wali kelas may only touch rows that belong to their own class.
  if (who?.role === "wali" && who.classId) {
    const classOfStudent = async (studentId) => {
      const r = await db.execute({ sql: "SELECT class_id FROM students WHERE id = ?", args: [studentId] });
      return r.rows[0]?.class_id || null;
    };
    let rowClass = null;
    if (t === "students") rowClass = body.class_id;
    else if (t === "guardians") rowClass = await classOfStudent(body.student_id);
    else if (t === "attendance") rowClass = await classOfStudent(body.student_id);
    else if (t === "assessments" && body.type === "siswa") rowClass = await classOfStudent(body.student_id);
    else if (t === "leave_letters") rowClass = await classOfStudent(body.student_id);
    if (rowClass && String(rowClass) !== String(who.classId)) {
      return res.status(403).json({ error: `Peran wali hanya boleh mengubah data kelas ${who.classId}` });
    }
  }
  try {
    // Guard against oversized inline images bloating the state bundle.
    for (const [k, v] of Object.entries(body)) {
      if (typeof v === "string" && v.startsWith("data:image/") && v.length > 1_500_000) {
        return res.status(413).json({ error: `Gambar ${k} terlalu besar setelah kompresi (maks ~1 MB). Coba foto lain.` });
      }
    }
    const keys = Object.keys(body).filter((k) => /^[a-z_][a-z0-9_]*$/i.test(k));
    let oldRow = null;
    if (["attendance", "task_submissions", "leave_letters", "announcements", "info_posts", "assessments", "tasks", "activities"].includes(t)) {
      try {
        const prev = await db.execute({ sql: `SELECT * FROM ${t} WHERE id = ?`, args: [body.id] });
        oldRow = prev.rows[0] || null;
      } catch { /* table/row may be new */ }
    }
    const cols = keys.join(", ");
    const marks = keys.map(() => "?").join(", ");
    const updates = keys.filter((k) => k !== "id").map((k) => `${k} = excluded.${k}`).join(", ");
    await db.execute({
      sql: `INSERT INTO ${t} (${cols}) VALUES (${marks}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
      args: keys.map((k) => body[k]),
    });
    res.json({ ok: true, id: body.id });
    // Push personal Telegram events for meaningful state changes (best effort).
    queueStateTelegramEvent(t, body, oldRow).catch(() => {});
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

/** Builds and queues a personal Telegram event from a state-table change. */
async function queueStateTelegramEvent(t, body, oldRow) {
  const kindOfStudent = async (studentId) => {
    if (!studentId) return null;
    const r = await db.execute({ sql: "SELECT id, name, class_id FROM students WHERE id = ?", args: [studentId] });
    return r.rows[0] || null;
  };
  if (t === "attendance") {
    const st = await kindOfStudent(body.student_id);
    if (!st) return;
    const statusLabel = { hadir: "Hadir", terlambat: "Terlambat", izin: "Izin", sakit: "Sakit", alpa: "Alpa" }[body.status] || body.status || "Tercatat";
    if (!oldRow) {
      const late = Number(body.late_minutes || 0);
      await queueTelegramEvent({
        kind: "attendance",
        role: "student",
        studentId: st.id,
        classId: st.class_id,
        title: `Kehadiran ${st.name}`,
        message: `${st.name} ${statusLabel} pukul ${body.time_in || "-"}${late > 0 ? ` (terlambat ${late} menit)` : ""}.`,
      });
    } else if (body.time_out && !oldRow.time_out) {
      await queueTelegramEvent({
        kind: "attendance",
        role: "student",
        studentId: st.id,
        classId: st.class_id,
        title: `Pulang ${st.name}`,
        message: `${st.name} pulang pukul ${body.time_out}.`,
      });
    } else if (oldRow.status && body.status && oldRow.status !== body.status) {
      await queueTelegramEvent({
        kind: "attendance",
        role: "student",
        studentId: st.id,
        classId: st.class_id,
        title: `Koreksi kehadiran ${st.name}`,
        message: `Status berubah: ${oldRow.status} → ${statusLabel}.`,
      });
    }
    return;
  }
  if (t === "announcements" && !oldRow) {
    const target = String(body.target || "");
    let role = "broadcast";
    let classId = "";
    let roles = null;
    const cls = target.match(/([1-6]\s*[ABC])\b/i);
    if (/semua\s*wali\s*murid/i.test(target)) role = "wali_murid";
    else if (/semua\s*guru|semua\s*staf/i.test(target)) role = "staff";
    else if (/wali\s*kelas\s*&\s*tutor|wali\s*kelas\s*dan\s*tutor/i.test(target)) { role = ""; roles = ["wali", "tutor"]; }
    else if (/admin\s*&\s*owner|admin\s*dan\s*owner/i.test(target)) { role = ""; roles = ["owner", "edura_admin", "admin"]; }
    else if (/petugas\s*gerbang/i.test(target)) role = "scan";
    else if (cls) { role = "class"; classId = cls[1].replace(/\s+/g, "").toUpperCase(); }
    else role = "broadcast";
    await queueTelegramEvent({
      kind: "announcement",
      role,
      roles,
      classId,
      title: String(body.title || "Pengumuman"),
      message: `${target ? `Untuk: ${target}\n` : ""}${String(body.body || "").slice(0, 900)}`,
    });
    return;
  }
  if (t === "info_posts" && !oldRow) {
    await queueTelegramEvent({
      kind: "info",
      role: "broadcast",
      title: String(body.title || "Info sekolah"),
      message: String(body.body || "").slice(0, 900),
    });
    return;
  }
  if (t === "assessments" && !oldRow && body.type === "siswa") {
    const st = await kindOfStudent(body.student_id);
    if (!st) return;
    await queueTelegramEvent({
      kind: "assessment",
      role: "student",
      studentId: st.id,
      classId: st.class_id,
      title: `Nilai baru ${st.name}`,
      message: `${body.subject || "Mata pelajaran"}: ${body.score ?? "-"}${body.note ? ` — ${body.note}` : ""}`,
    });
    return;
  }
  if (t === "task_submissions" && oldRow) {
    const statusChanged = oldRow.status !== body.status;
    const scoreChanged = String(oldRow.score ?? "") !== String(body.score ?? "");
    if ((statusChanged || scoreChanged) && ["dinilai", "perlu_perbaikan"].includes(body.status)) {
      const st = await kindOfStudent(body.student_id);
      if (!st) return;
      const msg = body.status === "perlu_perbaikan"
        ? `Tugas perlu diperbaiki${body.feedback ? `: ${body.feedback}` : "."}`
        : `Nilai tugas: ${body.score ?? "-"}${body.feedback ? ` — ${body.feedback}` : ""}`;
      await queueTelegramEvent({
        kind: "task_submission",
        role: "student",
        studentId: st.id,
        classId: st.class_id,
        title: `Tugas ${st.name}`,
        message: msg,
      });
    }
    return;
  }
  if (t === "leave_letters" && oldRow && oldRow.status !== body.status && ["disetujui", "ditolak"].includes(body.status)) {
    const st = await kindOfStudent(body.student_id);
    if (!st) return;
    await queueTelegramEvent({
      kind: "leave",
      role: "student",
      studentId: st.id,
      classId: st.class_id,
      title: `Surat izin ${st.name}`,
      message: `Permohonan ${body.type || "izin"} ${body.status === "disetujui" ? "disetujui" : "ditolak"} untuk ${body.date || body.start_date || "-"}.`,
    });
    return;
  }
  if (t === "tasks" && !oldRow) {
    await queueTelegramEvent({
      kind: "task",
      role: "class",
      classId: body.class_id || "",
      title: `Tugas baru kelas ${body.class_id || "-"}`,
      message: `${body.subject || "-"}: ${body.title || "-"}${body.due_date ? ` · batas ${body.due_date}` : ""}`,
    });
    return;
  }
  if (t === "activities" && !oldRow) {
    const scope = String(body.class_scope || "").trim();
    if (scope && scope !== "Semua" && scope !== "semua") {
      await queueTelegramEvent({ kind: "info", role: "class", classId: scope, title: `Kegiatan: ${body.title || "-"}`, message: `${body.date || "-"} ${body.start_time || ""} · ${body.place || "-"}` });
    } else {
      await queueTelegramEvent({ kind: "info", role: "broadcast", title: `Kegiatan: ${body.title || "-"}`, message: `${body.date || "-"} ${body.start_time || ""} · ${body.place || "-"}` });
    }
  }
}

app.delete("/api/state/:table/:id", requireRole(ADMIN_ROLES), async (req, res) => {
  const { table, id } = req.params;
  if (!STATE_TABLES.includes(table)) return res.status(400).json({ error: "invalid table" });
  const who = req.caller || caller(req);
  if (!canWriteTable(who?.role, table)) {
    return res.status(403).json({ error: `Peran ${who?.role} tidak boleh memadam ${table}` });
  }
  try {
    await db.execute({ sql: `DELETE FROM ${table} WHERE id = ?`, args: [id] });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/* ---- attendance ---- */

function todayISO() {
  const d = new Date();
  const tz = 7 * 60 * 60 * 1000; // WIB
  return new Date(d.getTime() + tz).toISOString().slice(0, 10);
}

function minutesFromCutoff(cutoff) {
  const [h, m] = String(cutoff || "06.30").split(/[.:]/).map(Number);
  return (h || 6) * 60 + (m || 30);
}

app.post("/api/attendance/scan", requireRole(["owner", "edura_admin", "admin", "wali", "tutor", "scan"]), async (req, res) => {
  const { qrCode, timeMins, mode } = req.body || {};
  if (!qrCode) return res.status(400).json({ error: "qrCode required" });
  const who = req.caller || caller(req);
  if (who?.role === "wali" && who.classId) {
    const owner = await db.execute({ sql: "SELECT class_id FROM students WHERE qr_code = ? AND qr_active = 1", args: [qrCode] });
    if (!owner.rows.length) return res.status(404).json({ error: "Kartu tidak aktif atau tidak dikenali" });
    if (String(owner.rows[0].class_id) !== String(who.classId)) {
      return res.status(403).json({ error: `Peran wali hanya boleh scan murid kelas ${who.classId}` });
    }
  }
  try {
    const stu = await db.execute({ sql: "SELECT * FROM students WHERE qr_code = ? AND qr_active = 1", args: [qrCode] });
    if (!stu.rows.length) return res.status(404).json({ error: "Kartu tidak aktif atau tidak dikenali" });
    const s = stu.rows[0];
    const date = todayISO();
    const minutes = Number.isFinite(Number(timeMins)) ? Number(timeMins) : null;
    const timeStr = minutes !== null
      ? `${String(Math.floor(minutes / 60)).padStart(2, "0")}.${String(minutes % 60).padStart(2, "0")}`
      : new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".");
    const existing = await db.execute({ sql: "SELECT * FROM attendance WHERE student_id = ? AND date = ?", args: [s.id, date] });

    if (mode === "pulang") {
      if (!existing.rows.length) return res.status(409).json({ error: "Belum tercatat masuk hari ini" });
      if (existing.rows[0].time_out) return res.status(409).json({ error: "Sudah tercatat pulang" });
      await db.execute({ sql: "UPDATE attendance SET time_out = ? WHERE id = ?", args: [timeStr, existing.rows[0].id] });
      return res.json({ ok: true, student: s, mode: "pulang", timeStr });
    }

    if (existing.rows.length) return res.status(409).json({ error: "Sudah tercatat hari ini" });
    const cutoff = minutesFromCutoff(await metaGet("entry_cutoff"));
    const late = minutes !== null ? Math.max(0, minutes - cutoff) : 0;
    const status = late > 0 ? "terlambat" : "hadir";
    const id = `att-${s.id}-${date}`;
    await db.execute({
      sql: "INSERT INTO attendance (id, student_id, date, time_in, status, late_minutes, note) VALUES (?, ?, ?, ?, ?, ?, '')",
      args: [id, s.id, date, timeStr, status, late],
    });
    res.json({ ok: true, id, student: s, status, lateMinutes: late, timeStr });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get("/api/attendance/history", async (req, res) => {
  const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
  const who = caller(req);
  if (!who) return res.status(401).json({ error: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali." });
  try {
    const rs = await db.execute({
      sql: "SELECT date, status, COUNT(*) AS total FROM attendance GROUP BY date, status ORDER BY date DESC LIMIT ?",
      args: [days * 6],
    });
    let rows = rs.rows;
    if (who.role === "wali_murid") {
      // parent sees only their own child's rows
      const own = await db.execute({ sql: "SELECT date, status FROM attendance WHERE student_id = ? ORDER BY date DESC LIMIT ?", args: [who.studentId || "", days * 6] });
      rows = own.rows.map((r) => ({ date: r.date, status: r.status, total: 1 }));
    }
    res.json({ rows });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/* ---- AI ---- */

app.get("/api/ai/agents", (req, res) => {
  const s = serverAgents();
  const who = caller(req);
  const privileged = Boolean(who && ["owner", "edura_admin"].includes(who.role));
  // Provider details (base URL, model, persona) are private: only owner/EDURA see them.
  const catalog = privileged
    ? s.catalog
    : s.catalog.map((a) => ({ id: a.id, name: a.name, tag: a.tag || "", supportsVision: Boolean(a.supportsVision), enabled: true }));
  res.json({
    ok: true,
    catalog,
    providers: privileged ? s.providers : [],
    configured: s.configured,
    hasServerKey: s.hasServerKey,
    custom: [],
  });
});

/** AI config saved from the web (owner / EDURA admin only). */
app.get("/api/ai/config", async (req, res) => {
  const who = caller(req);
  if (!who) return res.status(401).json({ error: "Sesi tidak valid" });
  const pub = await aiConfigPublic();
  if (["owner", "edura_admin"].includes(who.role)) {
    return res.json({ ok: true, ...pub });
  }
  // Everyone else only learns whether a key exists — never the provider, model or base URL.
  res.json({
    ok: true,
    agents: pub.agents.map((a) => ({ id: a.id, name: a.name, supportsVision: Boolean(a.supportsVision), hasToken: Boolean(a.hasToken) })),
    defaultAgentId: pub.defaultAgentId || "",
    hasKey: pub.hasKey,
    agentIdsWithKey: pub.agentIdsWithKey,
  });
});

app.post("/api/ai/config", requireRole(ACCOUNT_ADMIN), async (req, res) => {
  const { agents, defaultAgentId, fallback } = req.body || {};
  const patch = {};
  if (Array.isArray(agents)) {
    patch.agents = agents.map((a) => ({
      id: String(a.id || "").slice(0, 60),
      name: String(a.name || "").slice(0, 80),
      tag: String(a.tag || "").slice(0, 60),
      persona: String(a.persona || "").slice(0, 4000),
      provider: "OpenAI-compatible",
      baseUrl: String(a.baseUrl || "").slice(0, 300),
      model: String(a.model || "").slice(0, 120),
      token: a.token === undefined ? undefined : String(a.token || "").slice(0, 500),
      enabled: Boolean(a.enabled),
      priority: Number(a.priority) || 1,
      temperature: Number.isFinite(Number(a.temperature)) ? Number(a.temperature) : 0.3,
      supportsVision: Boolean(a.supportsVision),
      quota: Number(a.quota) || 0,
    }));
    // keep existing server token when the browser sends none (token field blank)
    const cur = await aiConfigGet();
    patch.agents = patch.agents.map((a) => {
      if (a.token === undefined || a.token === "") {
        const prev = cur.agents.find((x) => x.id === a.id);
        return { ...a, token: prev?.token || "" };
      }
      return a;
    });
  }
  if (defaultAgentId !== undefined) patch.defaultAgentId = String(defaultAgentId || "").slice(0, 60);
  if (fallback && typeof fallback === "object") {
    const cur = await aiConfigGet();
    patch.fallback = {
      baseUrl: String(fallback.baseUrl || "").slice(0, 300),
      apiKey: fallback.apiKey ? String(fallback.apiKey).slice(0, 500) : cur.fallback?.apiKey || "",
    };
  }
  await aiConfigSave(patch);
  res.json({ ok: true, ...(await aiConfigPublic()) });
});

app.post("/api/ai/models", requireRole(WRITE_ROLES.concat(["wali_murid"])), async (req, res) => {
  const agent = await resolveAgent(req, req.body?.agentId);
  const started = Date.now();
  const list = await listProviderModels(agent);
  res.json({
    ok: list.ok,
    detail: list.detail,
    status: list.status,
    models: list.models,
    count: list.models.length,
    latencyMs: Date.now() - started,
    agent: { id: agent.id, name: agent.name, model: agent.model, baseUrl: agent.baseUrl },
  });
});

app.post("/api/ai/test", requireRole(WRITE_ROLES.concat(["wali_murid"])), async (req, res) => {
  const agent = await resolveAgent(req, req.body?.agentId);
  const started = Date.now();
  const list = await listProviderModels(agent, 12000);
  const listed = list.ok ? list.models.some((m) => m.id === agent.model) : null;
  try {
    const probe = await callProvider(agent, [{ role: "user", content: "ping" }], { maxTokens: 5, timeoutMs: 15000 });
    const ok = Boolean(probe.text || probe.usage);
    let detail = ok ? `Model ${agent.model} menjawab` : "Respons kosong";
    if (ok && listed === false) detail += " · nama model tidak ada di daftar provider";
    if (!ok && list.ok) detail = `Respons kosong · ${list.detail}`;
    res.json({
      ok,
      agent: { id: agent.id, name: agent.name, model: agent.model, baseUrl: agent.baseUrl },
      latencyMs: Date.now() - started,
      detail,
      models: list.models.map((m) => m.id).slice(0, 60),
      modelListed: listed,
      listDetail: list.detail,
    });
  } catch (err) {
    const detail = err.name === "AbortError" ? "Timeout 15 detik" : String(err.message || err);
    res.status(200).json({
      ok: false,
      agent: { id: agent.id, name: agent.name, model: agent.model, baseUrl: agent.baseUrl },
      latencyMs: Date.now() - started,
      detail,
      models: list.models.map((m) => m.id).slice(0, 60),
      modelListed: listed,
      listDetail: list.detail,
    });
  }
});

async function callProviderStream(agent, messages, { maxTokens = 900, timeoutMs = 30000, onDelta }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${agent.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream",
        ...(agent.token ? { authorization: `Bearer ${agent.token}` } : {}),
      },
      body: JSON.stringify({ model: agent.model, temperature: agent.temperature, max_tokens: maxTokens, messages, stream: true }),
    });
    if (!res.ok || !res.body) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error?.message || `Provider error ${res.status}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) {
            text += delta;
            onDelta(delta);
          }
          if (json.usage) text = text; // usage arrives on the final non-delta chunk for some providers
        } catch {}
      }
    }
    return { text };
  } finally {
    clearTimeout(timer);
  }
}

app.post("/api/ai/chat/stream", requireRole(WRITE_ROLES.concat(["wali_murid"])), async (req, res) => {
  const started = Date.now();
  const agent = await resolveAgent(req, req.body?.agentId);
  const messages = Array.isArray(req.body?.messages) ? [...req.body.messages] : [];
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const send = (obj) => {
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  try {
    if (!messages.length) {
      send({ error: "messages wajib diisi" });
      res.end();
      return;
    }
    const url = req.body?.url;
    if (url) {
      try {
        const fetched = await fetchUrlContent(url);
        messages.unshift({
          role: "system",
          content: `Sumber web yang diambil pengguna (${fetched.url}) — judul: "${fetched.title}". Gunakan HANYA isi berikut sebagai fakta tentang tautan ini:\n\n${fetched.text}`,
        });
        send({ meta: { sources: [{ url: fetched.url, title: fetched.title, length: fetched.length, excerpt: String(fetched.text || "").slice(0, 220) }] } });
      } catch (err) {
        send({ error: `Gagal mengambil tautan: ${String(err.message || err)}` });
        res.end();
        return;
      }
    }
    if (agent.persona) messages.unshift({ role: "system", content: agent.persona });

    const result = await callProviderStream(agent, messages, {
      maxTokens: Number(req.body?.maxTokens) || 900,
      timeoutMs: Number(req.body?.timeoutMs) || 30000,
      onDelta: (delta) => send({ delta }),
    });
    const latencyMs = Date.now() - started;
    db.execute({
      sql: "INSERT INTO ai_usage (id, agent_id, model, tokens, latency_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      args: [`use-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, agent.id, agent.model, Math.round((result.text || "").length / 3.5), latencyMs, new Date().toISOString()],
    }).catch(() => {});
    send({ done: true, text: result.text, latencyMs, agent: { id: agent.id, name: agent.name, model: agent.model } });
  } catch (err) {
    send({ error: err.name === "AbortError" ? "Provider timeout" : String(err.message || err), latencyMs: Date.now() - started });
  } finally {
    res.end();
  }
});

app.post("/api/ai/chat", requireRole(WRITE_ROLES.concat(["wali_murid"])), async (req, res) => {
  const started = Date.now();
  try {
    const agent = await resolveAgent(req, req.body?.agentId);
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    if (!messages.length) return res.status(400).json({ error: "messages wajib diisi" });

    const sources = [];
    const url = req.body?.url;
    if (url) {
      try {
        const fetched = await fetchUrlContent(url);
        sources.push({ url: fetched.url, title: fetched.title, length: fetched.length, excerpt: String(fetched.text || "").slice(0, 220) });
        messages.unshift({
          role: "system",
          content: `Sumber web yang diambil pengguna (${fetched.url}) — judul: "${fetched.title}". Gunakan HANYA isi berikut sebagai fakta tentang tautan ini:\n\n${fetched.text}`,
        });
      } catch (err) {
        sources.push({ url, error: String(err.message || err) });
      }
    }
    if (agent.persona) messages.unshift({ role: "system", content: agent.persona });

    const result = await callProvider(agent, messages, {
      maxTokens: Number(req.body?.maxTokens) || 900,
      timeoutMs: Number(req.body?.timeoutMs) || 25000,
    });
    const latencyMs = Date.now() - started;
    const usage = result.usage || {};

    db.execute({
      sql: "INSERT INTO ai_usage (id, agent_id, model, tokens, latency_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      args: [
        `use-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        agent.id,
        agent.model,
        Number(usage.total_tokens || usage.output_tokens || 0) || Math.round((result.text || "").length / 3.5),
        latencyMs,
        new Date().toISOString(),
      ],
    }).catch(() => {});

    res.json({
      ok: true,
      text: result.text,
      agent: { id: agent.id, name: agent.name, model: agent.model, baseUrl: agent.baseUrl },
      usage,
      latencyMs,
      sources,
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err.name === "AbortError" ? "Provider timeout" : String(err.message || err),
      latencyMs: Date.now() - started,
    });
  }
});

app.get("/api/fetch", rateLimit, async (req, res) => {
  if (!caller(req)) return res.status(401).json({ ok: false, error: "Sesi tidak valid" });
  const url = String(req.query.url || "");
  if (!url) return res.status(400).json({ error: "url wajib diisi" });
  try {
    const page = await fetchUrlContent(url);
    res.json({ ok: true, ...page });
  } catch (err) {
    res.status(400).json({ ok: false, error: String(err.message || err) });
  }
});

/* ---- telegram (real) ---- */

async function tgToken() {
  return await metaGet("telegram_token");
}

async function tgSendMessage(chatId, text, extra = {}) {
  const token = await tgToken();
  if (!token) return { ok: false, error: "Bot Telegram belum tersambung" };
  const chunks = [];
  let rest = String(text || "");
  while (rest.length > 3800) {
    const cut = rest.lastIndexOf("\n", 3800) > 0 ? rest.lastIndexOf("\n", 3800) : 3800;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) chunks.push(rest);
  let last = { ok: true };
  for (const chunk of chunks) {
    const r = await fetch(`${TG_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: chunk, parse_mode: "HTML", disable_web_page_preview: true, ...extra }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) return { ok: false, error: data.description || `Telegram ${r.status}` };
    last = { ok: true, messageId: data.result?.message_id };
  }
  return last;
}

async function ensureOwnerCode() {
  let code = await metaGet("telegram_owner_code");
  if (!code) {
    code = crypto.randomBytes(4).toString("hex").toUpperCase();
    await metaSet("telegram_owner_code", code);
  }
  return code;
}

async function tgOwnerChatIds() {
  try {
    const raw = await metaGet("telegram_owner_chats");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function addOwnerChat(chatId) {
  const list = await tgOwnerChatIds();
  const id = String(chatId);
  if (!list.includes(id)) {
    list.push(id);
    await metaSet("telegram_owner_chats", JSON.stringify(list.slice(-20)));
  }
}

async function isTgOwnerChat(chatId) {
  const id = String(chatId);
  if ((await tgOwnerChatIds()).includes(id)) return true;
  const dataChat = await metaGet("telegram_data_chat_id");
  return Boolean(dataChat && String(dataChat) === id);
}

/** Creates one student + guardian + parent login. Used by the bot and the app. */
async function provisionStudent(entry, { actor = "Bot Telegram", source = "telegram", createAccounts = true } = {}) {
  const classId = normalizeClassId(entry.classId);
  if (!classId) return { ok: false, error: `Kelas tidak valid: ${entry.classId || "-"}` };
  // make sure the class exists
  try {
    const cls = await db.execute({ sql: "SELECT id FROM classes WHERE id = ?", args: [classId] });
    if (!cls.rows.length) {
      await db.execute({ sql: "INSERT INTO classes (id, name, grade, wali, rating, pulang_mode) VALUES (?, ?, ?, ?, 0, 0)", args: [classId, `Kelas ${classId}`, parseInt(classId, 10) || 1, "Belum ditentukan"] });
    }
  } catch {
    /* ignore */
  }
  const studentId = `stu-${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`;
  const qr = randomQr();
  const nowIso = new Date().toISOString();
  await db.execute({
    sql: "INSERT INTO students (id, name, class_id, dob, status, photo_url, input_by, qr_code, qr_active, qr_issued_at, score_avg) VALUES (?, ?, ?, ?, 'aktif', '', ?, ?, 1, ?, 0)",
    args: [studentId, entry.name, classId, entry.dob || "", actor, qr, nowIso.slice(0, 10)],
  });
  await db.execute({
    sql: "INSERT INTO guardians (id, student_id, name, relation, phone, telegram_linked, tg_handle, tg_chat_id) VALUES (?, ?, ?, ?, ?, 0, '', '')",
    args: [`gd-${studentId}`, studentId, entry.guardianName || "-", entry.relation || "Wali", entry.phone || ""],
  });
  // parent login, like SISTER
  let acct = null;
  let password = "";
  if (createAccounts) {
    const existing = (await db.execute("SELECT email FROM accounts")).rows.map((r) => String(r.email || "").split("@")[0].toLowerCase());
    const email = parentEmail(entry.name, new Set(existing));
    password = generatePassword();
    acct = await createAccountRow({
      email,
      name: entry.guardianName || `Wali ${entry.name.split(/\s+/)[0]}`,
      role: "wali_murid",
      password,
      classId,
      studentId,
      createdBy: actor,
      source,
    });
  }
  await db.execute({
    sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
    args: [`aud-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`, wibParts().hhmm, actor, "Tambah Siswa", `${entry.name} (${classId}) + QR ${qr}${acct ? ` · akun wali ${acct.email}` : ""}`],
  });
  return { ok: true, studentId, name: entry.name, classId, qrCode: qr, email: acct?.email || "", password: acct ? password : "", guardian: entry.guardianName || "-" };
}

/** Handles one Telegram update (message). Returns the reply text sent to the chat. */
async function linkTelegramAccount(chatId, code, fromUsername) {
  const codes = await tgLinkCodes();
  const entry = codes[String(code || "").toUpperCase()];
  if (!entry) return null;
  await db.execute({
    sql: `INSERT INTO telegram_links (chat_id, email, role, name, class_id, student_id, username, linked_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(chat_id) DO UPDATE SET email = excluded.email, role = excluded.role, name = excluded.name,
            class_id = excluded.class_id, student_id = excluded.student_id, username = excluded.username, linked_at = excluded.linked_at`,
    args: [String(chatId), entry.email || "", entry.role || "", entry.name || "", entry.classId || "", entry.studentId || "", fromUsername || "", new Date().toISOString()],
  });
  delete codes[String(code).toUpperCase()];
  await tgLinkSaveCodes(codes);
  return entry;
}

async function tgBotProfileText(link) {
  const roleLabel = { owner: "Owner", edura_admin: "EDURA Admin", admin: "Admin sekolah", wali: "Wali kelas", tutor: "Tutor", scan: "Petugas scan", wali_murid: "Wali murid" }[link.role] || link.role;
  const lines = [
    `✅ <b>Akun Telegram berhasil dikaitkan!</b>`,
    `👤 ${escapeTg(link.name || link.email)}`,
    `🏷 Peran: <b>${escapeTg(roleLabel)}</b>`,
    `📧 ${escapeTg(link.email || "-")}`,
  ];
  if (link.student_id) {
    try {
      const r = await db.execute({ sql: "SELECT name, class_id FROM students WHERE id = ?", args: [link.student_id] });
      const st = r.rows[0];
      if (st) lines.push(`🎓 Anak: <b>${escapeTg(st.name)}</b> (${escapeTg(st.class_id)})`);
    } catch { /* ignore */ }
  }
  lines.push("", "<b>Perintah bot</b>");
  lines.push("/absen — absensi hari ini");
  lines.push("/tugas — tugas aktif");
  if (["wali_murid", "wali", "admin", "owner", "edura_admin"].includes(link.role)) lines.push("/nilai — nilai terbaru");
  lines.push("/rekap — rekap kehadiran hari ini");
  lines.push("/cuti — surat izin / sakit terbaru");
  lines.push("/info — info sekolah terbaru");
  lines.push("/tanya … — tanya Edura AI");
  if (["owner", "edura_admin", "admin"].includes(link.role)) lines.push("/broadcast pesan — kirim pengumuman");
  lines.push("/menu — buka menu perintah");
  lines.push("/cs — kontak customer service AWA");
  lines.push("/privasi — ringkasan privasi data");
  lines.push("/lepas — lepas tautan akun");
  lines.push("/id — lihat chat ID");
  return lines.join("\n");
}

async function tgAskEdura(text, link) {
  try {
    const agent = await resolveAgent({ body: {} }, "");
    if (!agent.token) return "Edura AI belum dikonfigurasi. Minta owner mengisi kunci AI di <b>Pengaturan → Agen AI</b>.";
    const roleLabel = { owner: "Owner", edura_admin: "EDURA Admin", admin: "Admin sekolah", wali: "Wali kelas", tutor: "Tutor", scan: "Petugas scan", wali_murid: "Wali murid" }[link.role] || link.role;
    const sys = `${agent.persona || "Kamu adalah Edura, asisten sekolah ramah."}\nKamu sedang membalas lewat bot Telegram untuk akun ${link.name || link.email} dengan peran ${roleLabel}. Jawab singkat, jelas, dalam Bahasa Indonesia, tanpa JSON/LaTeX, tanpa menyebut model/provider.`;
    const result = await callProvider(agent, [
      { role: "system", content: sys },
      { role: "user", content: String(text || "").slice(0, 2000) },
    ], { maxTokens: 600, timeoutMs: 25000 });
    return result.text || "Edura tidak memberikan jawaban.";
  } catch (err) {
    return `Maaf, Edura AI sedang tidak bisa dihubungi: ${escapeTg(String(err.message || err))}`;
  }
}

async function tgHandleLinkedMessage(link, chatId, cmd, rest, chatTitle) {
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  if (cmd === "lepas" || cmd === "unlink") {
    await db.execute({ sql: "DELETE FROM telegram_links WHERE chat_id = ?", args: [String(chatId)] });
    await tgSendMessage(chatId, "✅ Akun sudah dilepas dari bot ini. Untuk kaitkan lagi buka <b>Pengaturan → Integrasi → Kaitkan akun Telegram</b>.");
    return { ok: true, reply: "unlinked" };
  }
  if (cmd === "absen") {
    let students = [];
    if (link.role === "wali_murid" && link.student_id) {
      const r = await db.execute({ sql: "SELECT id, name, class_id FROM students WHERE id = ?", args: [link.student_id] });
      students = r.rows;
    } else if (link.role === "wali" && link.class_id) {
      const r = await db.execute({ sql: "SELECT id, name, class_id FROM students WHERE class_id = ? AND status = 'aktif'", args: [link.class_id] });
      students = r.rows;
    } else {
      const r = await db.execute("SELECT id, name, class_id FROM students WHERE status = 'aktif'");
      students = r.rows;
    }
    if (!students.length) {
      await tgSendMessage(chatId, "Belum ada data siswa untuk akun ini.");
      return { ok: true, reply: "absen-empty" };
    }
    const ids = students.map((s) => s.id);
    const placeholders = ids.map(() => "?").join(",");
    const r = await db.execute({ sql: `SELECT student_id, status, time_in, time_out FROM attendance WHERE date = ? AND student_id IN (${placeholders})`, args: [today, ...ids] });
    const map = new Map(r.rows.map((a) => [a.student_id, a]));
    const lines = students.slice(0, 40).map((st) => {
      const a = map.get(st.id);
      const label = a ? (a.status === "hadir" ? `Hadir ${a.time_in || ""}` : `${a.status}`) : "Belum absen";
      return `• ${escapeTg(st.name)} (${escapeTg(st.class_id)}): ${escapeTg(label)}`;
    });
    await tgSendMessage(chatId, `📋 <b>Absensi ${today}</b>\n${lines.join("\n")}`);
    return { ok: true, reply: "absen" };
  }
  if (cmd === "anak") {
    if (!link.student_id) {
      await tgSendMessage(chatId, "Akun ini tidak tertaut ke data anak. Hubungi admin sekolah.");
      return { ok: true, reply: "anak-empty" };
    }
    const st = (await db.execute({ sql: "SELECT * FROM students WHERE id = ?", args: [link.student_id] })).rows[0];
    if (!st) {
      await tgSendMessage(chatId, "Data anak tidak ditemukan.");
      return { ok: true, reply: "anak-missing" };
    }
    const att = (await db.execute({ sql: "SELECT status, time_in, time_out FROM attendance WHERE student_id = ? AND date = ?", args: [st.id, today] })).rows[0];
    const merits = (await db.execute({ sql: "SELECT COALESCE(SUM(points),0) AS p FROM merits WHERE student_id = ?", args: [st.id] })).rows[0];
    const tasks = (await db.execute({ sql: "SELECT COALESCE(COUNT(*),0) AS n FROM tasks WHERE class_id = ?", args: [st.class_id] })).rows[0];
    await tgSendMessage(chatId, `🎓 <b>${escapeTg(st.name)}</b> · ${escapeTg(st.class_id)}\n\n` +
      `📋 Absensi hari ini: ${att ? escapeTg(att.status) + " " + escapeTg(att.time_in || "") : "belum absen"}\n` +
      `⭐ Merit: ${Number(merits?.p || 0)} poin\n` +
      `📚 Tugas: ${Number(tasks?.n || 0)} total`);
    return { ok: true, reply: "anak" };
  }
  if (cmd === "tugas") {
    let classId = link.class_id || "";
    if (!classId && link.student_id) {
      const st = (await db.execute({ sql: "SELECT class_id FROM students WHERE id = ?", args: [link.student_id] })).rows[0];
      classId = st?.class_id || "";
    }
    let rows;
    if (classId) rows = (await db.execute({ sql: "SELECT class_id, subject, title, due_date FROM tasks WHERE class_id = ? ORDER BY due_date DESC LIMIT 15", args: [classId] })).rows;
    else rows = (await db.execute("SELECT class_id, subject, title, due_date FROM tasks ORDER BY due_date DESC LIMIT 15")).rows;
    if (!rows.length) {
      await tgSendMessage(chatId, "Belum ada tugas aktif.");
      return { ok: true, reply: "tugas-empty" };
    }
    const lines = rows.map((t) => `• <b>${escapeTg(t.subject || "-")}</b> — ${escapeTg(t.title || "-")} (${escapeTg(t.class_id || "-")}, ${escapeTg(t.due_date || "-")})`);
    await tgSendMessage(chatId, `📚 <b>Tugas aktif</b>\n${lines.join("\n")}`);
    return { ok: true, reply: "tugas" };
  }
  if (cmd === "nilai") {
    let rows;
    if (link.student_id) {
      rows = (await db.execute({ sql: "SELECT subject, score, type, created_at FROM assessments WHERE student_id = ? ORDER BY created_at DESC LIMIT 15", args: [link.student_id] })).rows;
    } else if (link.class_id) {
      rows = (await db.execute({ sql: `SELECT a.subject, a.score, a.type, a.created_at, s.name FROM assessments a JOIN students s ON s.id = a.student_id WHERE s.class_id = ? ORDER BY a.created_at DESC LIMIT 15`, args: [link.class_id] })).rows;
    } else {
      rows = (await db.execute("SELECT a.subject, a.score, a.type, a.created_at, s.name FROM assessments a LEFT JOIN students s ON s.id = a.student_id ORDER BY a.created_at DESC LIMIT 15")).rows;
    }
    if (!rows.length) {
      await tgSendMessage(chatId, "Belum ada nilai tercatat.");
      return { ok: true, reply: "nilai-empty" };
    }
    const lines = rows.map((r) => `• ${escapeTg(r.name || "")} <b>${escapeTg(r.subject || "-")}</b>: ${escapeTg(String(r.score ?? "-"))} (${escapeTg(r.type || "-")})`);
    await tgSendMessage(chatId, `📊 <b>Nilai terbaru</b>\n${lines.join("\n")}`);
    return { ok: true, reply: "nilai" };
  }
  if (cmd === "rekap" || cmd === "rekap_kehadiran") {
    const dateArg = /^\d{4}-\d{2}-\d{2}$/.test(rest) ? rest : today;
    let students = [];
    if (link.role === "wali_murid" && link.student_id) {
      students = (await db.execute({ sql: "SELECT id, name, class_id FROM students WHERE id = ?", args: [link.student_id] })).rows;
    } else if (link.role === "wali" && link.class_id) {
      students = (await db.execute({ sql: "SELECT id, name, class_id FROM students WHERE class_id = ? AND status = 'aktif'", args: [link.class_id] })).rows;
    } else {
      students = (await db.execute("SELECT id, name, class_id FROM students WHERE status = 'aktif'")).rows;
    }
    if (!students.length) {
      await tgSendMessage(chatId, "Belum ada data siswa untuk rekap.");
      return { ok: true, reply: "rekap-empty" };
    }
    const ids = new Set(students.map((s) => s.id));
    const att = (await db.execute({ sql: "SELECT student_id, status FROM attendance WHERE date = ?", args: [dateArg] })).rows.filter((a) => ids.has(a.student_id));
    const count = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
    const byClass = new Map();
    for (const a of att) {
      const st = students.find((s) => s.id === a.student_id);
      const cid = st?.class_id || "-";
      if (!byClass.has(cid)) byClass.set(cid, { ...count, total: 0 });
      const bucket = byClass.get(cid);
      if (count[a.status] !== undefined) { count[a.status] += 1; bucket[a.status] += 1; }
      bucket.total += 1;
    }
    const total = students.length;
    const absent = total - att.length;
    const lines = [`📊 <b>Rekap kehadiran ${escapeTg(dateArg)}</b>`, `Total siswa: ${total}`, `• Hadir: ${count.hadir}`, `• Terlambat: ${count.terlambat}`, `• Izin: ${count.izin}`, `• Sakit: ${count.sakit}`, `• Alpa: ${count.alpa}`, `• Belum absen: ${absent}`];
    if (link.role !== "wali_murid" && byClass.size > 1) {
      lines.push("", "<b>Per kelas</b>");
      for (const [cid, b] of [...byClass.entries()].sort((a, b2) => a[0].localeCompare(b2[0])).slice(0, 15)) {
        lines.push(`• ${escapeTg(cid)}: H ${b.hadir} · T ${b.terlambat} · I ${b.izin} · S ${b.sakit} · A ${b.alpa}`);
      }
    }
    await tgSendMessage(chatId, lines.join("\n"));
    return { ok: true, reply: "rekap" };
  }
  if (cmd === "cuti" || cmd === "izin" || cmd === "surat") {
    let rows;
    if (link.student_id) {
      rows = (await db.execute({ sql: "SELECT l.*, s.name FROM leave_letters l LEFT JOIN students s ON s.id = l.student_id WHERE l.student_id = ? ORDER BY l.date DESC, l.id DESC LIMIT 10", args: [link.student_id] })).rows;
    } else if (link.class_id && link.role === "wali") {
      rows = (await db.execute({ sql: "SELECT l.*, s.name FROM leave_letters l LEFT JOIN students s ON s.id = l.student_id WHERE s.class_id = ? ORDER BY l.date DESC, l.id DESC LIMIT 10", args: [link.class_id] })).rows;
    } else {
      rows = (await db.execute("SELECT l.*, s.name FROM leave_letters l LEFT JOIN students s ON s.id = l.student_id ORDER BY l.date DESC, l.id DESC LIMIT 10")).rows;
    }
    if (!rows.length) {
      await tgSendMessage(chatId, "Belum ada surat izin / sakit tercatat.");
      return { ok: true, reply: "cuti-empty" };
    }
    const icon = { menunggu: "⏳", disetujui: "✅", ditolak: "❌" };
    const lines = rows.map((r) => `${icon[r.status] || "•"} <b>${escapeTg(r.name || "-")}</b> · ${escapeTg(r.type || "izin")} · ${escapeTg(r.start_date || r.date || "-")}${r.end_date && r.end_date !== r.start_date ? " s/d " + escapeTg(r.end_date) : ""} — ${escapeTg(r.status || "-")}`);
    await tgSendMessage(chatId, `📄 <b>Surat izin terbaru</b>\n${lines.join("\n")}`);
    return { ok: true, reply: "cuti" };
  }
  if (cmd === "info" || cmd === "info_sekolah") {
    const rows = (await db.execute("SELECT title, category, date, body FROM info_posts ORDER BY date DESC, created_at DESC LIMIT 5")).rows;
    if (!rows.length) {
      await tgSendMessage(chatId, "Belum ada info sekolah.");
      return { ok: true, reply: "info-empty" };
    }
    const lines = rows.map((r) => `• <b>${escapeTg(r.title || "-")}</b> (${escapeTg(r.category || "info")}, ${escapeTg(r.date || "-")})\n  ${escapeTg(String(r.body || "").slice(0, 140))}`);
    await tgSendMessage(chatId, `ℹ️ <b>Info sekolah terbaru</b>\n${lines.join("\n")}`);
    return { ok: true, reply: "info" };
  }
  if (cmd === "broadcast" || cmd === "umumkan") {
    if (!["owner", "edura_admin", "admin"].includes(link.role)) {
      await tgSendMessage(chatId, "❌ Perintah broadcast hanya untuk owner / admin sekolah.");
      return { ok: true, reply: "broadcast-denied" };
    }
    if (rest.length < 4) {
      await tgSendMessage(chatId, "Format: <code>/broadcast Pesan pengumuman</code>");
      return { ok: true, reply: "broadcast-empty" };
    }
    const out = await queueTelegramEvent({ kind: "announcement", role: "broadcast", title: "Pengumuman Sekolah", message: rest.slice(0, 1000) });
    await tgSendMessage(chatId, out.ok ? `📢 Broadcast diantrikan ke ${out.queued || 0} chat tertaut.` : `Gagal broadcast: ${escapeTg(out.error || "tidak diketahui")}`);
    return { ok: true, reply: "broadcast" };
  }
  if (cmd === "tanya" || cmd === "ai" || cmd === "ask") {
    if (!rest) {
      await tgSendMessage(chatId, "Tulis pertanyaan setelah perintah. Contoh: <code>/tanya ringkas absensi hari ini</code>");
      return { ok: true, reply: "tanya-empty" };
    }
    if (!tgRateAllow(chatId, "ai", 8, 5 * 60 * 1000)) {
      await tgSendMessage(chatId, "⏳ Terlalu banyak pertanyaan AI. Tunggu beberapa menit lalu coba lagi.");
      return { ok: true, reply: "tanya-throttled" };
    }
    const reply = await tgAskEdura(rest, link);
    await tgSendMessage(chatId, reply);
    return { ok: true, reply: "tanya" };
  }
  if (cmd === "start" || cmd === "menu" || cmd === "help" || cmd === "bantuan" || cmd === "perintah") {
    const profile = await tgBotProfileText(link);
    await tgSendMessage(chatId, profile, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "📋 Absensi", callback_data: "cmd:absen" }, { text: "📊 Rekap", callback_data: "cmd:rekap" }, { text: "📚 Tugas", callback_data: "cmd:tugas" }],
          [{ text: "📊 Nilai", callback_data: "cmd:nilai" }, { text: "🎓 Anak", callback_data: "cmd:anak" }, { text: "📄 Surat Izin", callback_data: "cmd:cuti" }],
          [{ text: "ℹ️ Info Sekolah", callback_data: "cmd:info" }, { text: "🤖 Tanya Edura", callback_data: "cmd:tanya" }],
          [{ text: "☎️ Customer Service", callback_data: "cmd:cs" }, { text: "🔒 Privasi", callback_data: "cmd:privasi" }],
        ],
      },
    });
    return { ok: true, reply: "menu" };
  }
  if (cmd === "cs" || cmd === "kontak" || cmd === "support" || cmd === "bantuanawa") {
    const email = await metaGet("support_email");
    const phone = await metaGet("support_phone");
    const hours = await metaGet("support_hours");
    const scEmail = await metaGet("school_cs_email");
    const scPhone = await metaGet("school_cs_phone");
    const scHours = await metaGet("school_cs_hours");
    const scName = await metaGet("school_cs_name");
    const lines = ["☎️ <b>Customer Service Sekolah</b>"];
    if (scName) lines.push(`🏫 ${escapeTg(scName)}`);
    if (scEmail) lines.push(`📧 Email sekolah: <code>${escapeTg(scEmail)}</code>`);
    if (scPhone) lines.push(`📱 WhatsApp sekolah: ${escapeTg(scPhone)}`);
    if (scHours) lines.push(`🕘 Jam layanan sekolah: ${escapeTg(scHours)}`);
    if (!scEmail && !scPhone) lines.push("Kontak CS sekolah belum diatur. Hubungi tata usaha / admin sekolah.");
    lines.push("", "🌐 <b>Website / kendala kritis aplikasi (AWA Teknologi)</b>");
    if (email) lines.push(`📧 Email AWA: <code>${escapeTg(email)}</code>`);
    if (phone) lines.push(`📱 WhatsApp AWA: ${escapeTg(phone)}`);
    if (hours) lines.push(`🕘 Jam layanan AWA: ${escapeTg(hours)}`);
    if (!email && !phone) lines.push("Kontak CS website belum diatur owner EDURA.");
    await tgSendMessage(chatId, lines.join("\n"));
    return { ok: true, reply: "cs" };
  }
  if (cmd === "privasi" || cmd === "privacy") {
    const email = await metaGet("support_email");
    await tgSendMessage(
      chatId,
      "🔒 <b>Privasi data</b>\n" +
        "EDURA hanya menyimpan data yang diperlukan untuk absensi, tugas, nilai, dan komunikasi sekolah. " +
        "Data anak tidak dibagikan ke pihak ketiga; akses dibatasi per peran.\n\n" +
        "Kebijakan lengkap ada di halaman <b>Privasi</b> pada aplikasi web." +
        (email ? `\nPertanyaan data: <code>${escapeTg(email)}</code>` : "")
    );
    return { ok: true, reply: "privasi" };
  }
  if (cmd === "id") {
    await tgSendMessage(chatId, `🆔 <b>Chat ID:</b> <code>${escapeTg(chatId)}</code>\n👤 <b>Akun:</b> ${escapeTg(link.name || link.email)} (${escapeTg(link.role)})`);
    return { ok: true, reply: "id" };
  }
  if (!cmd) {
    const reply = await tgAskEdura(text, link);
    await tgSendMessage(chatId, reply);
    return { ok: true, reply: "ai" };
  }
  return { ok: false, ignored: true };
}

/* --- Telegram anti-abuse & update dedupe (in-memory, per process) --- */
const tgSeenUpdates = new Set();
const tgSeenOrder = [];
function tgMarkUpdate(updateId) {
  if (updateId === undefined || updateId === null) return false;
  const id = String(updateId);
  if (tgSeenUpdates.has(id)) return true;
  tgSeenUpdates.add(id);
  tgSeenOrder.push(id);
  while (tgSeenOrder.length > 800) {
    const old = tgSeenOrder.shift();
    tgSeenUpdates.delete(old);
  }
  return false;
}
const tgChatBuckets = new Map();
function tgRateAllow(chatId, bucket, max, windowMs) {
  const key = `${bucket}:${chatId}`;
  const now = Date.now();
  let rec = tgChatBuckets.get(key);
  if (!rec || now > rec.reset) rec = { count: 0, reset: now + windowMs };
  rec.count += 1;
  tgChatBuckets.set(key, rec);
  if (tgChatBuckets.size > 5000) {
    for (const [k, v] of tgChatBuckets) if (now > v.reset) tgChatBuckets.delete(k);
  }
  return rec.count <= max;
}
const tgLinkFails = new Map();
function tgLinkBlocked(chatId) {
  const rec = tgLinkFails.get(String(chatId));
  return Boolean(rec && Date.now() < rec.until && rec.count >= 8);
}
function tgNoteLinkFail(chatId) {
  const key = String(chatId);
  const now = Date.now();
  const rec = tgLinkFails.get(key);
  const next = rec && now < rec.until ? { count: rec.count + 1, until: rec.until } : { count: 1, until: now + 10 * 60 * 1000 };
  tgLinkFails.set(key, next);
  if (tgLinkFails.size > 2000) {
    for (const [k, v] of tgLinkFails) if (now > v.until) tgLinkFails.delete(k);
  }
}
function tgClearLinkFail(chatId) {
  tgLinkFails.delete(String(chatId));
}

async function handleTelegramUpdate(update) {
  if (update?.update_id !== undefined && tgMarkUpdate(update.update_id)) {
    return { ok: true, ignored: true, duplicate: true };
  }
  const cb = update?.callback_query;
  if (cb) {
    const chatId = String(cb.message?.chat?.id ?? cb.from?.id ?? "");
    const data = String(cb.data || "");
    try {
      const token = await tgToken();
      if (token && cb.id) {
        await fetch(`${TG_API}/bot${token}/answerCallbackQuery`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ callback_query_id: cb.id }),
        }).catch(() => {});
      }
    } catch { /* ignore */ }
    if (!tgRateAllow(chatId, "cb", 30, 60 * 1000)) return { ok: true, ignored: true, throttled: true };
    if (data.startsWith("cmd:")) {
      const link = await tgLinkByChat(chatId);
      if (!link) {
        await tgSendMessage(chatId, "Akun belum dikaitkan. Buka <b>Pengaturan → Integrasi → Kaitkan akun Telegram</b>.");
        return { ok: true, reply: "cb-unlinked" };
      }
      const cmd = data.slice(4);
      if (cmd === "tanya") {
        await tgSendMessage(chatId, "Tulis pertanyaanmu langsung di chat ini, atau pakai <code>/tanya pertanyaan</code>.");
        return { ok: true, reply: "cb-tanya" };
      }
      return await tgHandleLinkedMessage(link, chatId, cmd, "", cb.from?.username || "");
    }
    return { ok: true, ignored: true };
  }
  const msg = update?.message || update?.edited_message || update?.channel_post;
  if (!msg) return { ok: true, ignored: true };
  const chatId = String(msg.chat?.id ?? "");
  const chatTitle = msg.chat?.title || msg.chat?.username || msg.from?.username || chatId;
  const text = String(msg.text || "").trim();
  if (!chatId || !text) return { ok: true, ignored: true };
  const cmd = (text.match(/^\/(\w+)(?:@\w+)?/) || [])[1]?.toLowerCase() || "";
  const rest = text.replace(/^\/(\w+)(?:@\w+)?\s*/i, "").trim();
  const fromUsername = msg.from?.username || "";

  if (!tgRateAllow(chatId, "msg", 40, 60 * 1000)) {
    return { ok: true, ignored: true, throttled: true };
  }

  // Linking deep link: /start <CODE> or /kaitkan <CODE>
  if ((cmd === "start" || cmd === "kaitkan") && rest && /^[A-Za-z0-9]{4,10}$/.test(rest)) {
    if (tgLinkBlocked(chatId)) {
      await tgSendMessage(chatId, "⏳ Terlalu banyak percobaan kode tautan. Coba lagi 10 menit lagi.");
      return { ok: true, reply: "link-blocked" };
    }
    const linked = await linkTelegramAccount(chatId, rest, fromUsername);
    if (linked) {
      tgClearLinkFail(chatId);
      const row = (await db.execute({ sql: "SELECT * FROM telegram_links WHERE chat_id = ?", args: [String(chatId)] })).rows[0] || {
        role: linked.role, email: linked.email, name: linked.name, student_id: linked.studentId, class_id: linked.classId,
      };
      await tgSendMessage(chatId, await tgBotProfileText(row));
      return { ok: true, reply: "linked" };
    }
    tgNoteLinkFail(chatId);
    await tgSendMessage(chatId, "❌ Kode tautan tidak valid atau sudah kedaluwarsa. Ambil kode baru di <b>Pengaturan → Integrasi → Kaitkan akun Telegram</b>.");
    return { ok: true, reply: "link-invalid" };
  }

  // If this chat is linked to a web account, serve role-aware commands.
  const link = !(await isTgOwnerChat(chatId)) ? await tgLinkByChat(chatId) : null;
  if (link && (cmd || text)) {
    const out = await tgHandleLinkedMessage(link, chatId, cmd, rest, chatTitle);
    if (out && !out.ignored) return out;
  }

  if (!cmd) return { ok: true, ignored: true };

  if (cmd === "cs" || cmd === "kontak" || cmd === "privasi" || cmd === "privacy") {
    const email = await metaGet("support_email");
    const phone = await metaGet("support_phone");
    if (cmd === "cs" || cmd === "kontak") {
      const lines = ["☎️ <b>Customer Service AWA Teknologi</b>"];
      if (email) lines.push(`📧 Email: <code>${escapeTg(email)}</code>`);
      if (phone) lines.push(`📱 WhatsApp/Telepon: ${escapeTg(phone)}`);
      if (!email && !phone) lines.push("Kontak customer service belum diatur di Pengaturan sekolah.");
      await tgSendMessage(chatId, lines.join("\n"));
    } else {
      await tgSendMessage(chatId, "🔒 Data sekolah & anak hanya dipakai untuk operasional sekolah. Kaitkan akun web lewat <b>Pengaturan → Integrasi</b> untuk fitur pribadi.");
    }
    return { ok: true, reply: cmd };
  }

  if (cmd === "start" || cmd === "id" || cmd === "help" || cmd === "bantuan" || cmd === "menu") {
    const isOwner = await isTgOwnerChat(chatId);
    const bot = (await metaGet("telegram_bot")) || "bot";
    const reply =
      `🆔 <b>Chat ID:</b> <code>${escapeTg(chatId)}</code>\n` +
      `🏷 <b>Nama:</b> ${escapeTg(chatTitle)}\n` +
      `🔑 <b>Status:</b> ${isOwner ? "grup data / owner" : "belum dikaitkan ke akun web"}\n\n` +
      `<b>Kaitkan akun web</b>\n` +
      `Buka <b>Pengaturan → Integrasi → Kaitkan akun Telegram</b> di web, lalu tekan Start pada bot @${escapeTg(bot)}.\n\n` +
      `<b>Perintah</b>\n` +
      `/kaitkan KODE — kaitkan akun web ke chat ini\n` +
      `/absen — absensi hari ini\n` +
      `/rekap — rekap kehadiran\n` +
      `/tugas — tugas aktif\n` +
      `/nilai — nilai terbaru\n` +
      `/cuti — surat izin terbaru\n` +
      `/info — info sekolah terbaru\n` +
      `/menu atau /bantuan — daftar perintah lengkap\n` +
      `/tanya pertanyaan — tanya Edura AI\n` +
      `/cs — kontak customer service AWA\n` +
      `/privasi — ringkasan privasi data\n` +
      `/lepas — lepas tautan akun\n` +
      `/id — tampilkan chat ID\n` +
      `/murid — tambah murid + akun wali (khusus grup owner)\n` +
      `/owner KODE — daftarkan grup ini sebagai grup owner`;
    await tgSendMessage(chatId, reply);
    return { ok: true, reply: "info" };
  }

  if (cmd === "owner") {
    const code = await ensureOwnerCode();
    if (rest.toUpperCase() !== code.toUpperCase()) {
      await tgSendMessage(chatId, "❌ Kode owner salah. Ambil kode di <b>Integrasi → Bot Telegram</b>.");
      return { ok: true, reply: "owner-denied" };
    }
    await addOwnerChat(chatId);
    await tgSendMessage(chatId, `✅ Grup <b>${escapeTg(chatTitle)}</b> terdaftar sebagai grup owner. Bot sekarang menerima data murid dari sini.`);
    return { ok: true, reply: "owner-ok" };
  }

  if (cmd === "akun") {
    const counts = await accountRolesCount();
    const lines = Object.entries(counts).map(([r, n]) => `• ${r}: ${n}`).join("\n") || "Belum ada akun.";
    const students = (await db.execute("SELECT COUNT(*) AS n FROM students")).rows[0]?.n || 0;
    const links = (await db.execute("SELECT COUNT(*) AS n FROM telegram_links")).rows[0]?.n || 0;
    await tgSendMessage(chatId, `<b>Ringkasan akun</b>\n${lines}\n• siswa: ${students}\n• Telegram tertaut: ${links}`);
    return { ok: true, reply: "akun" };
  }

  if (cmd === "murid") {
    if (!(await isTgOwnerChat(chatId))) {
      await tgSendMessage(chatId, "❌ Grup ini belum diizinkan. Owner kirim <code>/owner KODE</code> (kode ada di Pengaturan → Integrasi).");
      return { ok: true, reply: "murid-denied" };
    }
    const entries = parseRoster(text);
    if (!entries.length) {
      await tgSendMessage(chatId, "Format: <code>Nama | Kelas | Nama Wali | Hubungan | No HP | TTL</code>\nContoh:\n<code>Aisyah Rahma | 6A | Bu Ratna | Ibu | 08123456789</code>");
      return { ok: true, reply: "murid-empty" };
    }
    const created = [];
    const errors = [];
    for (const e of entries) {
      if (e.error) {
        errors.push(e.error);
        continue;
      }
      try {
        const res = await provisionStudent(e, { actor: `Telegram · ${chatTitle}`, source: "telegram" });
        if (res.ok) created.push(res);
        else errors.push(`${e.name}: ${res.error}`);
      } catch (err) {
        errors.push(`${e.name}: ${String(err.message || err)}`);
      }
    }
    if (created.length) {
      const lines = created.map(
        (c) =>
          `✅ <b>${escapeTg(c.name)}</b> · kelas ${escapeTg(c.classId)}\n` +
          `   QR: <code>${escapeTg(c.qrCode)}</code>\n` +
          `   Akun wali: <code>${escapeTg(c.email)}</code>\n` +
          `   Sandi: <code>${escapeTg(c.password)}</code>`
      );
      await tgSendMessage(chatId, `<b>${created.length} murid ditambahkan</b>\n\n${lines.join("\n\n")}\n\n<i>Simpan sandi ini — tidak ditampilkan lagi.</i>`);
    }
    if (errors.length) {
      await tgSendMessage(chatId, `⚠️ ${errors.length} baris dilewati:\n${errors.map((e) => `• ${escapeTg(e)}`).join("\n")}`);
    }
    return { ok: true, reply: `murid-created:${created.length}` };
  }

  if (cmd) {
    await tgSendMessage(chatId, `❓ Perintah <code>/${escapeTg(cmd)}</code> tidak dikenali. Ketik /menu atau /bantuan untuk daftar perintah.`);
    return { ok: true, reply: "unknown" };
  }
  return { ok: true, ignored: true };
}

app.post("/api/telegram/webhook/:secret", async (req, res) => {
  const expected = await metaGet("telegram_webhook_secret");
  if (!expected || String(req.params.secret) !== expected) return res.status(404).json({ ok: false });
  const requireHeader = (await metaGet("telegram_webhook_require_header")) === "1";
  if (requireHeader) {
    const header = req.get("x-telegram-bot-api-secret-token") || "";
    if (!secretMatches(header, expected)) return res.status(401).json({ ok: false });
  }
  try {
    await handleTelegramUpdate(req.body || {});
  } catch (err) {
    console.error("telegram webhook error", err);
  }
  res.json({ ok: true });
});

app.post("/api/telegram/webhook", requireRole(ACCOUNT_ADMIN), async (req, res) => {
  const token = await tgToken();
  if (!token) return res.status(400).json({ ok: false, error: "Bot Telegram belum tersambung" });
  const secret = (await metaGet("telegram_webhook_secret")) || crypto.randomBytes(16).toString("hex");
  await metaSet("telegram_webhook_secret", secret);
  const url = `${PUBLIC_API_URL}/api/telegram/webhook/${secret}`;
  try {
    const r = await fetch(`${TG_API}/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url,
        secret_token: secret,
        allowed_updates: ["message", "edited_message", "channel_post", "callback_query"],
        drop_pending_updates: true,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) return res.status(400).json({ ok: false, error: data.description || "Telegram menolak webhook" });
    await metaSet("telegram_webhook_url", url);
    await metaSet("telegram_webhook_require_header", "1");
    await tgSetCommands(token).catch(() => {});
    if (req.body?.dataChatId !== undefined) await metaSet("telegram_data_chat_id", String(req.body.dataChatId || "").trim());
    const ownerCode = await ensureOwnerCode();
    res.json({ ok: true, url, ownerCode });
  } catch (err) {
    res.status(502).json({ ok: false, error: String(err.message || err) });
  }
});

/** Pulls pending updates manually (useful when webhooks are blocked). */
app.post("/api/telegram/poll", requireRole(ACCOUNT_ADMIN), async (_req, res) => {
  const token = await tgToken();
  if (!token) return res.status(400).json({ ok: false, error: "Bot Telegram belum tersambung" });
  try {
    const offset = Number((await metaGet("telegram_offset")) || 0);
    const r = await fetch(`${TG_API}/bot${token}/getUpdates?timeout=0&offset=${offset}`);
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) return res.status(400).json({ ok: false, error: data.description || "getUpdates gagal" });
    let handled = 0;
    let lastId = offset;
    for (const upd of data.result || []) {
      if (upd.update_id >= lastId) lastId = upd.update_id + 1;
      try {
        const out = await handleTelegramUpdate(upd);
        if (!out.ignored) handled += 1;
      } catch (err) {
        console.error("poll handler error", err);
      }
    }
    if (lastId !== offset) await metaSet("telegram_offset", String(lastId));
    res.json({ ok: true, handled, nextOffset: lastId });
  } catch (err) {
    res.status(502).json({ ok: false, error: String(err.message || err) });
  }
});



/** Registers the visible command list in the Telegram chat menu. */
async function tgSetCommands(token) {
  const commands = [
    { command: "start", description: "Mulai & lihat menu" },
    { command: "menu", description: "Menu perintah bot" },
    { command: "bantuan", description: "Bantuan & kontak customer service" },
    { command: "kaitkan", description: "Kaitkan akun web (kode dari Pengaturan)" },
    { command: "absen", description: "Absensi hari ini" },
    { command: "rekap", description: "Rekap kehadiran (bisa /rekap YYYY-MM-DD)" },
    { command: "tugas", description: "Tugas aktif" },
    { command: "nilai", description: "Nilai terbaru" },
    { command: "cuti", description: "Surat izin / sakit terbaru" },
    { command: "info", description: "Info sekolah terbaru" },
    { command: "anak", description: "Data anak (wali murid)" },
    { command: "broadcast", description: "Kirim pengumuman ke semua chat tertaut (admin)" },
    { command: "tanya", description: "Tanya Edura AI" },
    { command: "cs", description: "Kontak customer service AWA" },
    { command: "privasi", description: "Ringkasan privasi data" },
    { command: "lepas", description: "Lepas tautan akun" },
    { command: "id", description: "Lihat chat ID" },
  ];
  const call = (method, body) =>
    fetch(`${TG_API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
  const results = await Promise.all([
    call("setMyCommands", { commands }),
    call("setMyCommands", { commands, scope: { type: "all_private_chats" } }),
    call("setMyCommands", { commands, scope: { type: "all_group_chats" } }),
    call("setChatMenuButton", { menu_button: { type: "commands" } }),
    call("setMyShortDescription", { short_description: "AWA EDURA — absensi QR, tugas, nilai & AI sekolah." }),
    call("setMyDescription", {
      description: "Bot resmi EDURA (PT AWA Teknologi Indonesia). Kaitkan akun web lewat Pengaturan → Integrasi, lalu gunakan /menu untuk daftar perintah.",
    }),
  ]);
  return results.some((r) => r && r.ok);
}

app.post("/api/telegram/connect", requireRole(ADMIN_ROLES), async (req, res) => {
  const token = String(req.body?.token || "").trim();
  if (!/^\d{6,12}:[\w-]{20,}$/.test(token)) return res.status(400).json({ ok: false, error: "Format token BotFather tidak valid" });
  try {
    const r = await fetch(`${TG_API}/bot${token}/getMe`);
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) return res.status(400).json({ ok: false, error: data.description || "Token ditolak Telegram" });
    await metaSet("telegram_token", token);
    await metaSet("telegram_bot", data.result?.username || "");
    await tgSetCommands(token).catch(() => {});
    res.json({ ok: true, botUsername: data.result?.username, botName: data.result?.first_name, id: data.result?.id });
  } catch (err) {
    res.status(502).json({ ok: false, error: String(err.message || err) });
  }
});

/* ---- Telegram per-account linking + role-aware bot ---- */

async function tgLinkCodes() {
  try {
    const raw = await metaGet("telegram_link_codes");
    const map = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    const out = {};
    for (const [k, v] of Object.entries(map)) if (v && v.exp > now) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

async function tgLinkSaveCodes(map) {
  await metaSet("telegram_link_codes", JSON.stringify(map));
}

function tgLinkMakeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[crypto.randomInt(alphabet.length)];
  return out;
}

async function tgLinkByChat(chatId) {
  try {
    const r = await db.execute({ sql: "SELECT * FROM telegram_links WHERE chat_id = ? LIMIT 1", args: [String(chatId)] });
    return r.rows[0] || null;
  } catch {
    return null;
  }
}

async function tgLinksByEmail(email) {
  try {
    const r = await db.execute({ sql: "SELECT * FROM telegram_links WHERE lower(email) = lower(?) ORDER BY linked_at DESC", args: [String(email || "")] });
    return r.rows || [];
  } catch {
    return [];
  }
}

async function tgLinkStats() {
  try {
    const r = await db.execute("SELECT role, COUNT(*) AS n FROM telegram_links GROUP BY role");
    const byRole = {};
    let total = 0;
    for (const row of r.rows || []) {
      const n = Number(row.n || 0);
      byRole[String(row.role || "")] = n;
      total += n;
    }
    return { total, byRole };
  } catch {
    return { total: 0, byRole: {} };
  }
}

async function tgBotUsername() {
  const token = await tgToken();
  if (!token) return (await metaGet("telegram_bot")) || "";
  try {
    const r = await fetch(`${TG_API}/bot${token}/getMe`);
    const data = await r.json().catch(() => ({}));
    if (data?.ok && data.result?.username) {
      await metaSet("telegram_bot", data.result.username);
      return data.result.username;
    }
  } catch {
    /* fall back to cached */
  }
  return (await metaGet("telegram_bot")) || "";
}

async function tgChannelUsername() {
  const saved = (await metaGet("telegram_channel")) || "";
  if (saved) return saved.replace(/^@/, "");
  const chat = (await metaGet("telegram_chat_id")) || "";
  return chat.startsWith("@") ? chat.replace(/^@/, "") : "";
}

app.post("/api/telegram/link-code", rateLimit, requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const bot = await tgBotUsername();
    if (!bot) return res.status(400).json({ ok: false, error: "Bot Telegram belum tersambung. Minta admin menyambungkan token BotFather dulu." });
    const codes = await tgLinkCodes();
    const code = tgLinkMakeCode();
    const exp = Date.now() + 15 * 60 * 1000;
    codes[code] = {
      email: who.email || "",
      role: who.role || "",
      name: who.name || who.email || "",
      classId: who.classId || "",
      studentId: who.studentId || "",
      exp,
    };
    // keep the map small
    const entries = Object.entries(codes).sort((a, b) => b[1].exp - a[1].exp).slice(0, 30);
    await tgLinkSaveCodes(Object.fromEntries(entries));
    res.json({
      ok: true,
      code,
      expiresAt: exp,
      botUsername: bot,
      deepLink: `https://t.me/${bot}?start=${code}`,
      channel: await tgChannelUsername(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.get("/api/telegram/link-status", requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const links = await tgLinksByEmail(who.email || "");
    const primary = links[0] || null;
    res.json({
      ok: true,
      linked: Boolean(primary),
      link: primary ? { chatId: String(primary.chat_id), username: primary.username || "", linkedAt: primary.linked_at || "" } : null,
      botUsername: await tgBotUsername(),
      channel: await tgChannelUsername(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/telegram/unlink", requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    await db.execute({ sql: "DELETE FROM telegram_links WHERE lower(email) = lower(?)", args: [who.email || ""] });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/telegram/channel", requireRole(ADMIN_ROLES), async (req, res) => {
  const raw = String(req.body?.channel || "").trim().replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "");
  if (raw && !/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(raw)) {
    return res.status(400).json({ ok: false, error: "Username channel tidak valid (contoh: sdnceng09)" });
  }
  await metaSet("telegram_channel", raw);
  res.json({ ok: true, channel: raw });
});

app.get("/api/telegram/status", async (req, res) => {
  try {
    const who = caller(req);
    const priv = Boolean(who && ADMIN_ROLES.includes(who.role));
    const token = await metaGet("telegram_token");
    if (!token) return res.json({ ok: true, connected: false, chatId: priv ? (await metaGet("telegram_chat_id")) || "" : "", ownerCode: priv ? await ensureOwnerCode() : "", ownerChats: priv ? await tgOwnerChatIds() : [], webhookUrl: "", channel: await tgChannelUsername(), linkStats: priv ? await tgLinkStats() : { total: 0, byRole: {} } });
    const r = await fetch(`${TG_API}/bot${token}/getMe`);
    const data = await r.json().catch(() => ({}));
    res.json({
      ok: true,
      connected: Boolean(data.ok),
      botUsername: data.result?.username || (await metaGet("telegram_bot")) || "",
      chatId: priv ? (await metaGet("telegram_chat_id")) || "" : "",
      webhookUrl: priv ? (await metaGet("telegram_webhook_url")) || "" : "",
      ownerCode: priv ? await ensureOwnerCode() : "",
      ownerChats: priv ? await tgOwnerChatIds() : [],
      dataChatId: priv ? (await metaGet("telegram_data_chat_id")) || "" : "",
      channel: await tgChannelUsername(),
      linkStats: priv ? await tgLinkStats() : { total: 0, byRole: {} },
    });
  } catch {
    res.json({ ok: true, connected: false });
  }
});

/* ---- Web Push (PWA notifications) ---- */

function getWebPushLib() {
  try {
    return requireDep("web-push");
  } catch {
    return null;
  }
}

async function getVapidKeys() {
  const raw = await metaGet("webpush_vapid");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.publicKey && parsed.privateKey) return parsed;
    } catch { /* regenerate */ }
  }
  const wp = getWebPushLib();
  if (!wp) return null;
  const keys = wp.generateVAPIDKeys();
  await metaSet("webpush_vapid", JSON.stringify(keys));
  return keys;
}

function pushUrlForKind(kind) {
  return {
    attendance: "/notifikasi",
    assessment: "/notifikasi",
    task_submission: "/notifikasi",
    announcement: "/info",
    info: "/info",
    task: "/tugas",
    leave: "/info",
  }[kind] || "/notifikasi";
}

/** Sends a web push payload to subscription rows; prunes expired endpoints. */
async function sendWebPushRows(rows, payload) {
  const wp = getWebPushLib();
  if (!wp || !rows.length) return { sent: 0, failed: 0 };
  const keys = await getVapidKeys();
  if (!keys) return { sent: 0, failed: 0 };
  const email = (await metaGet("support_email")) || "";
  const vapidDetails = {
    subject: `mailto:${email || "support@awateknologi.com"}`,
    publicKey: keys.publicKey,
    privateKey: keys.privateKey,
  };
  let sent = 0;
  let failed = 0;
  const data = JSON.stringify(payload);
  const queue = rows.slice();
  const worker = async () => {
    while (queue.length) {
      const row = queue.shift();
      try {
        await wp.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          data,
          { vapidDetails, TTL: 3600, urgency: "normal" }
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const code = Number(err?.statusCode || 0);
        if (code === 404 || code === 410) {
          try {
            await db.execute({ sql: "DELETE FROM push_subscriptions WHERE id = ?", args: [row.id] });
          } catch { /* ignore */ }
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, rows.length) }, () => worker()));
  return { sent, failed };
}

const OUTBOX_MAX_ATTEMPTS = 3;

/** Delivers one outbox row via Telegram and records the outcome. */
async function tgDeliverOutboxRow(row) {
  const token = await tgToken();
  if (!token) {
    await db.execute({ sql: "UPDATE telegram_outbox SET status = 'gagal', error = ? WHERE id = ?", args: ["Bot Telegram belum tersambung", row.id] });
    return false;
  }
  try {
    const r = await fetch(`${TG_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: row.chat_id, text: row.text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) {
      const err = data.description || `Telegram ${r.status}`;
      const plan = nextAttempt(row.attempts, err);
      await db.execute({
        sql: "UPDATE telegram_outbox SET status = ?, attempts = ?, error = ?, next_at = ?, sent_at = ? WHERE id = ?",
        args: [plan.done ? "gagal" : "pending", plan.attempts, String(err).slice(0, 300), plan.done ? 0 : Date.now() + plan.delayMs, plan.done ? "" : row.sent_at || "", row.id],
      });
      return false;
    }
    await db.execute({
      sql: "UPDATE telegram_outbox SET status = 'terkirim', attempts = ?, error = '', sent_at = ?, next_at = 0 WHERE id = ?",
      args: [Number(row.attempts || 0) + 1, new Date().toISOString(), row.id],
    });
    return true;
  } catch (err) {
    const plan = nextAttempt(row.attempts, err.message || err);
    await db.execute({
      sql: "UPDATE telegram_outbox SET status = ?, attempts = ?, error = ?, next_at = ? WHERE id = ?",
      args: [plan.done ? "gagal" : "pending", plan.attempts, String(err.message || err).slice(0, 300), plan.done ? 0 : Date.now() + plan.delayMs, row.id],
    });
    return false;
  }
}

/** Processes due outbox rows (scheduler + immediately after queueing). */
async function processTelegramOutbox(limit = 20) {
  try {
    const rs = await db.execute({
      sql: "SELECT * FROM telegram_outbox WHERE status = 'pending' AND next_at <= ? ORDER BY created_at ASC LIMIT ?",
      args: [Date.now(), limit],
    });
    let sent = 0;
    for (const row of rs.rows) {
      if (await tgDeliverOutboxRow(row)) sent += 1;
    }
    return sent;
  } catch {
    return 0;
  }
}

/** Queues a role/student/class/broadcast event to linked personal chats. */
async function queueTelegramEvent(event, schoolName = "") {
  try {
    const token = await tgToken();
    const links = (await db.execute("SELECT chat_id, email, role, class_id, student_id, name FROM telegram_links")).rows || [];
    const recipients = token ? resolveRecipients(links, event) : [];
    const school = schoolName || (await metaGet("school_name")) || "Sekolah";
    let sent = 0;
    let pushResult = { sent: 0, failed: 0 };
    if (token && recipients.length) {
      const text = buildEventText(event, school);
      const now = Date.now();
      for (const chatId of recipients) {
        const id = `tgq-${now.toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
        await db.execute({
          sql: "INSERT INTO telegram_outbox (id, chat_id, kind, text, status, attempts, error, created_at, sent_at, next_at) VALUES (?, ?, ?, ?, 'pending', 0, '', ?, '', 0)",
          args: [id, chatId, event.kind || "info", text, new Date(now).toISOString()],
        });
      }
      sent = await processTelegramOutbox(30);
    }
    // Web Push (PWA) works even when Telegram is not connected.
    try {
      const subs = (await db.execute("SELECT * FROM push_subscriptions")).rows || [];
      if (subs.length) {
        const pushRows = subs.map((row) => ({ ...row, chat_id: row.endpoint }));
        const endpoints = new Set(resolveRecipients(pushRows, event));
        const targets = subs.filter((row) => endpoints.has(row.endpoint));
        if (targets.length) {
          pushResult = await sendWebPushRows(targets, {
            title: String(event.title || school).slice(0, 120),
            body: String(event.message || "").slice(0, 500),
            url: pushUrlForKind(event.kind),
            tag: event.kind || "edura",
          });
        }
      }
    } catch { /* push best effort */ }
    if (!token) return { ok: false, queued: 0, sent: 0, error: "Bot Telegram belum tersambung", push: pushResult };
    if (!recipients.length) return { ok: true, queued: 0, sent, push: pushResult };
    return { ok: true, queued: recipients.length, sent, push: pushResult };
  } catch (err) {
    return { ok: false, queued: 0, sent: 0, error: String(err.message || err) };
  }
}

app.post("/api/telegram/notify", rateLimit, requireRole(WRITE_ROLES), async (req, res) => {
  const body = req.body || {};
  if (!body.title && !body.message) return res.status(400).json({ ok: false, error: "title atau message wajib" });
  const result = await queueTelegramEvent({
    kind: String(body.kind || "info"),
    role: String(body.role || "student"),
    studentId: body.studentId ? String(body.studentId) : "",
    classId: body.classId ? String(body.classId) : "",
    title: String(body.title || "").slice(0, 200),
    message: String(body.message || "").slice(0, 1500),
  });
  res.json(result);
});

app.get("/api/telegram/outbox", requireRole(ADMIN_ROLES), async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const rs = await db.execute({ sql: "SELECT * FROM telegram_outbox ORDER BY created_at DESC LIMIT ?", args: [limit] });
    res.json({
      ok: true,
      items: (rs.rows || []).map((r) => ({
        id: r.id,
        chatId: r.chat_id,
        kind: r.kind,
        status: r.status,
        attempts: Number(r.attempts || 0),
        error: r.error || "",
        createdAt: r.created_at || "",
        sentAt: r.sent_at || "",
      })),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/telegram/send", requireRole(ADMIN_ROLES), async (req, res) => {
  try {
    const token = await metaGet("telegram_token");
    if (!token) return res.status(400).json({ ok: false, error: "Bot Telegram belum tersambung" });
    const { chatId, text } = req.body || {};
    if (!chatId || !text) return res.status(400).json({ ok: false, error: "chatId dan text wajib" });
    const r = await fetch(`${TG_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) return res.status(400).json({ ok: false, error: data.description || "Telegram menolak pesan" });
    res.json({ ok: true, messageId: data.result?.message_id });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

/* ---- generic AI chat log ---- */

/* ---- Web Push subscription endpoints ---- */

app.get("/api/push/public-key", async (_req, res) => {
  try {
    const keys = await getVapidKeys();
    if (!keys) return res.status(503).json({ ok: false, error: "Web Push belum tersedia di server" });
    res.json({ ok: true, publicKey: keys.publicKey });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.get("/api/push/status", requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const rs = await db.execute({ sql: "SELECT id, endpoint, created_at FROM push_subscriptions WHERE lower(email) = lower(?)", args: [who.email || ""] });
    res.json({ ok: true, subscribed: (rs.rows || []).length > 0, count: (rs.rows || []).length });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/push/subscribe", rateLimit, requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const sub = req.body?.subscription || {};
    const endpoint = String(sub.endpoint || "").trim();
    const p256dh = String(sub.keys?.p256dh || "").trim();
    const auth = String(sub.keys?.auth || "").trim();
    if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return res.status(400).json({ ok: false, error: "Langganan push tidak sah" });
    const id = `push-${crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 24)}`;
    await db.execute({
      sql: `INSERT INTO push_subscriptions (id, endpoint, p256dh, auth, email, role, name, class_id, student_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth,
              email = excluded.email, role = excluded.role, name = excluded.name, class_id = excluded.class_id,
              student_id = excluded.student_id, created_at = excluded.created_at`,
      args: [id, endpoint, p256dh, auth, who.email || "", who.role || "", who.name || who.email || "", who.classId || "", who.studentId || "", new Date().toISOString()],
    });
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/push/unsubscribe", requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const endpoint = String(req.body?.endpoint || "").trim();
    if (endpoint) await db.execute({ sql: "DELETE FROM push_subscriptions WHERE endpoint = ? AND lower(email) = lower(?)", args: [endpoint, who.email || ""] });
    else await db.execute({ sql: "DELETE FROM push_subscriptions WHERE lower(email) = lower(?)", args: [who.email || ""] });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/push/test", rateLimit, requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const rs = await db.execute({ sql: "SELECT * FROM push_subscriptions WHERE lower(email) = lower(?)", args: [who.email || ""] });
    const rows = rs.rows || [];
    if (!rows.length) return res.status(400).json({ ok: false, error: "Belum ada perangkat yang berlangganan push" });
    const result = await sendWebPushRows(rows, { title: "EDURA", body: "Notifikasi push berhasil aktif di perangkat ini.", url: "/notifikasi", tag: "test" });
    res.json({ ok: result.sent > 0, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

/* ---- Customer service ticket (email via Resend + Telegram owner) ---- */

async function sendResendEmail({ to, subject, text }) {
  const key = await metaGet("resend_api_key");
  if (!key) return { ok: false, status: "belum diatur" };
  if (!to) return { ok: false, status: "email tujuan belum diatur" };
  const from = (await metaGet("resend_from")) || "EDURA <onboarding@resend.dev>";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: `gagal: ${data.message || `HTTP ${r.status}`}`.slice(0, 200) };
    return { ok: true, status: "terkirim" };
  } catch (err) {
    return { ok: false, status: `gagal: ${String(err.message || err)}`.slice(0, 200) };
  }
}

async function ticketTelegramTargets() {
  const explicit = ((await metaGet("ticket_telegram_chat")) || "").trim();
  if (explicit) return [explicit];
  const owners = await tgOwnerChatIds();
  if (owners.length) return owners;
  const dataChat = ((await metaGet("telegram_data_chat_id")) || "").trim();
  if (dataChat) return [dataChat];
  const primary = ((await metaGet("telegram_chat_id")) || "").trim();
  return primary ? [primary] : [];
}

app.post("/api/support/ticket", rateLimit, requireRole(ROLES), async (req, res) => {
  try {
    const who = req.caller || caller(req);
    const subject = String(req.body?.subject || "").trim().slice(0, 140);
    const message = String(req.body?.message || "").trim().slice(0, 2000);
    if (subject.length < 4) return res.status(400).json({ ok: false, error: "Subjek tiket minimal 4 karakter" });
    if (message.length < 8) return res.status(400).json({ ok: false, error: "Isi tiket minimal 8 karakter" });
    const school = (await metaGet("school_name")) || "Sekolah";
    const id = `tkt-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`;
    const fromEmail = who.email || "";
    const bodyText = `Tiket EDURA #${id}\nSekolah: ${school}\nPengirim: ${who.name || fromEmail} (${who.role})\nEmail: ${fromEmail}\n\nSubjek: ${subject}\n\n${message}`;
    const emailResult = await sendResendEmail({ to: (await metaGet("ticket_email")) || "", subject: `[EDURA] [${school}] ${subject}`, text: bodyText });
    let telegramStatus = "belum diatur";
    const token = await tgToken();
    if (token) {
      const targets = await ticketTelegramTargets();
      if (targets.length) {
        let okCount = 0;
        for (const chatId of targets) {
          try {
            await fetch(`${TG_API}/bot${token}/sendMessage`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ chat_id: chatId, text: `🎫 <b>Tiket CS EDURA</b>\n${escapeTg(bodyText).replace(/\n/g, "\n")}`, parse_mode: "HTML", disable_web_page_preview: true }),
            }).then(async (r) => { if (r.ok) okCount += 1; }).catch(() => {});
          } catch { /* ignore */ }
        }
        telegramStatus = okCount > 0 ? "terkirim" : "gagal";
      }
    } else {
      telegramStatus = "bot belum tersambung";
    }
    await db.execute({
      sql: "INSERT INTO support_tickets (id, created_at, from_email, role, name, school, subject, message, status, email_status, telegram_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'terbuka', ?, ?)",
      args: [id, new Date().toISOString(), fromEmail, who.role || "", who.name || "", school, subject, message, emailResult.status, telegramStatus],
    });
    try {
      await db.execute({
        sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
        args: [`aud-ticket-${Date.now().toString(36)}`, wibParts().hhmm, fromEmail || who.role, "Tiket CS", `${subject} · email ${emailResult.status} · Telegram ${telegramStatus}`],
      });
    } catch { /* best effort */ }
    res.json({ ok: true, id, email: emailResult, telegram: telegramStatus });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.post("/api/ai/log", async (req, res) => {
  const { id, agentId, role, content } = req.body || {};
  if (!id || !content) return res.status(400).json({ error: "id dan content wajib" });
  try {
    await db.execute({
      sql: "INSERT INTO ai_chat (id, agent_id, role, content, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET content = excluded.content",
      args: [id, agentId || "", role || "user", String(content).slice(0, 8000), new Date().toISOString()],
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/* ---- legacy generic push (kept for backward compatibility) ---- */

app.post("/api/:table", async (req, res) => {
  const allowed = ["classes", "info_posts", "announcements", "tasks", "notifications", "audit_log"];
  const t = req.params.table;
  if (!allowed.includes(t)) return res.status(400).json({ error: "invalid table" });
  const who = caller(req);
  if (!who || !canWriteTable(who.role, t)) return res.status(403).json({ error: "Tidak diizinkan menulis tabel ini" });
  const bearer = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!(bearer && verifyTokenString(bearer)) && !csrfMatches(req)) {
    return res.status(403).json({ error: "CSRF token tidak valid. Muat ulang halaman." });
  }
  const body = req.body || {};
  const keys = Object.keys(body);
  if (!keys.length) return res.status(400).json({ error: "empty body" });
  const cols = keys.join(", ");
  const marks = keys.map(() => "?").join(", ");
  try {
    await db.execute({ sql: `INSERT INTO ${t} (${cols}) VALUES (${marks})`, args: keys.map((k) => body[k]) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});


/* ------------------------------------------------------------------ scheduler
   Runs every minute: materialises task reminders (H-1 19.00 and 06.00 WIB)
   into notifications, sends them to the configured Telegram channel when a bot
   token + chat id exist, and resets pulang_mode just after midnight WIB. */

const SCHEDULER_ON = process.env.SCHEDULER !== "0";

async function sendTelegramText(text) {
  const token = await metaGet("telegram_token");
  const chatId = await metaGet("telegram_chat_id");
  if (!token || !chatId) return { ok: false, error: "Bot token atau chat ID channel belum diatur" };
  try {
    const r = await fetch(`${TG_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) return { ok: false, error: data.description || `Telegram ${r.status}` };
    return { ok: true, messageId: data.result?.message_id };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

async function sendTaskReminder(task, level) {
  const key = `reminder:${task.id}:${level}`;
  if (await metaGet(key)) return;
  const students = await db.execute({ sql: "SELECT id, name, class_id, status FROM students WHERE class_id = ? AND status = 'aktif'", args: [task.class_id] });
  const guardians = await db.execute("SELECT student_id, name, tg_handle, telegram_linked FROM guardians");
  const linked = guardians.rows.filter((g) => students.rows.some((s) => s.id === g.student_id) && Number(g.telegram_linked) === 1);
  const when = level === "h1" ? "besok" : "hari ini";
  const text = `📚 <b>Pengingat tugas</b> — Kelas ${task.class_id}\n<b>${escapeHtml(task.subject)}</b>: ${escapeHtml(task.title)}\nBatas pengumpulan: ${escapeHtml(task.due_date || "-")} (${when}).`;
  const { hhmm, date } = wibParts();
  let status = "terjadwal";
  let errorText = "";
  const send = await sendTelegramText(text);
  if (send.ok) status = "terkirim";
  else {
    status = "gagal";
    errorText = send.error;
  }
  const id = `ntf-rem-${task.id}-${level}`;
  await db.execute({
    sql: "INSERT INTO notifications (id, to_label, channel, message, time, status, error) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, error = excluded.error",
    args: [id, `Kelas ${task.class_id} · ${linked.length} wali tertaut`, "Telegram", text.replace(/<[^>]+>/g, ""), hhmm, status, errorText],
  });
  await db.execute({
    sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
    args: [`aud-sched-${Date.now()}-${level}`, hhmm, "Penjadwal EDURA", `Pengingat tugas ${level.toUpperCase()}`, `${task.class_id} ${task.subject}: ${task.title}`],
  });
  // Only remember the reminder as sent when Telegram actually accepted it;
  // failed sends stay eligible for the next scheduler tick (retry).
  if (send.ok) await metaSet(key, new Date().toISOString());
}

function escapeHtml(str = "") {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function parseWibLocal(iso) {
  if (!iso) return null;
  const normalized = String(iso).trim().replace(" ", "T");
  const m = normalized.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]) - 7, Number(m[5]));
}

let schedulerBusy = false;
let lastPruneDay = "";
async function runScheduler() {
  const todayIso = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  if (lastPruneDay !== todayIso) {
    lastPruneDay = todayIso;
    await pruneAudit();
  }
  if (!SCHEDULER_ON || schedulerBusy) return;
  try {
    await db.execute({ sql: "DELETE FROM rate_buckets WHERE reset_at < ?", args: [Date.now() - 300000] });
  } catch { /* best effort */ }
  // DB-backed lease so running more than one backend replica does not
  // duplicate reminders/backups/polls.
  try {
    const raw = await metaGet("scheduler_lease");
    const leaseMs = Number(process.env.SCHEDULER_LOCK_MS || 90000);
    let lease = null;
    try { lease = raw ? JSON.parse(raw) : null; } catch {}
    if (lease && lease.until > Date.now()) return;
    await metaSet("scheduler_lease", JSON.stringify({ until: Date.now() + leaseMs, pid: process.pid, at: new Date().toISOString() }));
  } catch { /* if lease check fails, continue single-instance */ }
  schedulerBusy = true;
  try {
    await processTelegramOutbox(20);
    const { date, hh, mm } = wibParts();
    // Daily automatic snapshot (kept 7 days, owner can download/restore).
    if ((await metaGet("backup_last_date")) !== date) {
      try {
        const info = await createBackupRow("otomatis harian");
        await metaSet("backup_last_date", date);
        await db.execute({
          sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
          args: [`aud-bkp-${Date.now().toString(36)}`, hh + ":" + mm, "Penjadwal EDURA", "Backup Harian", `${info.id} · ${Math.round(info.size / 1024)} KB`],
        });
      } catch { /* never block scheduler */ }
    }
    const nowMs = Date.now();

    // daily reset of pulang mode shortly after midnight WIB
    if (hh === 0 && mm < 15) {
      const lastReset = await metaGet("last_pulang_reset");
      if (lastReset !== date) {
        const active = await db.execute("SELECT id FROM classes WHERE pulang_mode = 1");
        for (const c of active.rows) {
          await db.execute({ sql: "UPDATE classes SET pulang_mode = 0, pulang_time = NULL WHERE id = ?", args: [c.id] });
        }
        await metaSet("last_pulang_reset", date);
        if (active.rows.length) {
          await db.execute({
            sql: "INSERT INTO audit_log (id, time, actor, action, detail) VALUES (?, ?, ?, ?, ?)",
            args: [`aud-reset-${date}`, "00.05", "Penjadwal EDURA", "Reset mode pulang harian", `${active.rows.length} kelas dikembalikan ke mode belajar`],
          });
        }
      }
    }

    // Telegram bot: when no webhook is registered, poll getUpdates so the
    // /murid command still works (and always when SCHEDULER_POLL=1).
    const tgTok = await metaGet("telegram_token");
    const tgHook = await metaGet("telegram_webhook_url");
    if (tgTok && (!tgHook || process.env.SCHEDULER_POLL === "1")) {
      try {
        const offset = Number((await metaGet("telegram_offset")) || 0);
        const r = await fetch(`${TG_API}/bot${tgTok}/getUpdates?timeout=0&offset=${offset}`);
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.ok) {
          let lastId = offset;
          for (const upd of data.result || []) {
            if (upd.update_id >= lastId) lastId = upd.update_id + 1;
            try {
              await handleTelegramUpdate(upd);
            } catch (err) {
              console.error("telegram poll error", err);
            }
          }
          if (lastId !== offset) await metaSet("telegram_offset", String(lastId));
        }
      } catch {
        /* best effort */
      }
    }

    // task reminders
    const tasks = await db.execute("SELECT * FROM tasks WHERE reminder_enabled = 1 AND due_at IS NOT NULL");
    for (const task of tasks.rows) {
      if (!task.due_at) continue;
      const dueMs = parseWibLocal(task.due_at);
      if (!dueMs) continue;
      const dueDate = String(task.due_at).slice(0, 10);
      const [y, mo, d] = dueDate.split("-").map(Number);
      const h1At = Date.UTC(y, mo - 1, d, 19, 0) - 24 * 3600000 - 7 * 3600000; // day before at 19:00 WIB
      const amAt = Date.UTC(y, mo - 1, d, 6, 0) - 7 * 3600000; // same day 06:00 WIB
      if (nowMs >= h1At && nowMs < h1At + 26 * 3600000) await sendTaskReminder(task, "h1");
      if (nowMs >= amAt && nowMs < amAt + 10 * 3600000) await sendTaskReminder(task, "am");
    }
  } catch (err) {
    console.error("scheduler error", err);
  } finally {
    schedulerBusy = false;
  }
}

const PORT = process.env.PORT || 3000;
const LISTEN_HOST = process.env.HOST || (process.env.NODE_ENV === "test" ? "127.0.0.1" : "0.0.0.0");

ensureSchema()
  .then(() => {
    const server = app.listen(PORT, LISTEN_HOST, () => console.log(`awa-edura-api listening on ${PORT}`));
    if (SCHEDULER_ON) {
      runScheduler();
      setInterval(runScheduler, 60_000);
    }
    (async () => {
      try {
        const token = await tgToken();
        if (token) await tgSetCommands(token);
      } catch {
        /* best effort */
      }
    })();
    const shutdown = (sig) => {
      console.log(`awa-edura-api ${sig} — closing`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 8000).unref();
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  })
  .catch((err) => {
    console.error("schema error", err);
    app.listen(PORT, LISTEN_HOST, () => console.log(`awa-edura-api (no schema) on ${PORT}`));
  });
