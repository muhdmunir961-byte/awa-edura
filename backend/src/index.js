import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import { createClient } from "@libsql/client";

const app = express();
app.use(cors());
app.use(express.json({ limit: "4mb" }));

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:local.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS classes (id TEXT PRIMARY KEY, name TEXT, grade INTEGER, wali TEXT, rating REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, name TEXT, class_id TEXT, dob TEXT, status TEXT DEFAULT 'aktif', photo_url TEXT, input_by TEXT, qr_code TEXT UNIQUE, qr_active INTEGER DEFAULT 1, score_avg REAL DEFAULT 90);
CREATE TABLE IF NOT EXISTS guardians (id TEXT PRIMARY KEY, student_id TEXT, name TEXT, relation TEXT, phone TEXT, telegram_linked INTEGER DEFAULT 0, tg_handle TEXT);
CREATE TABLE IF NOT EXISTS attendance (id TEXT PRIMARY KEY, student_id TEXT, date TEXT, time_in TEXT, time_out TEXT, status TEXT, late_minutes INTEGER DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS info_posts (id TEXT PRIMARY KEY, title TEXT, category TEXT, date TEXT, time TEXT, target TEXT, channel TEXT, body TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY, title TEXT, target TEXT, schedule TEXT, body TEXT, photo_url TEXT, sent_count INTEGER DEFAULT 0, total_count INTEGER DEFAULT 0, status TEXT DEFAULT 'terkirim');
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, class_id TEXT, subject TEXT, title TEXT, due_date TEXT, reminder_enabled INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, to_label TEXT, channel TEXT, message TEXT, time TEXT, status TEXT, error TEXT);
CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, time TEXT, actor TEXT, action TEXT, detail TEXT);
`;

async function ensureSchema() {
  for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) {
    await db.execute(stmt);
  }
}

function secretMatches(value, expected) {
  if (!value || !expected) return false;
  const a = Buffer.from(String(value));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function controlKey(req) {
  return req.get("x-edura-control-key") || (req.get("authorization") || "").replace(/^Bearer\\s+/i, "");
}

app.get("/", (_req, res) => res.json({ service: "awa-edura-api", ok: true }));
app.get("/api/system/status", async (_req, res) => {
  const row = await db.execute("SELECT value FROM meta WHERE key = 'maintenance'");
  res.json({ maintenance: row.rows[0]?.value === "1", api: "online", database: "turso" });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password, role = "admin" } = req.body || {};
  const configured = {
    owner: [process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD],
    edura_admin: [process.env.EDURA_ADMIN_EMAIL, process.env.EDURA_ADMIN_PASSWORD],
    admin: [process.env.SCHOOL_ADMIN_EMAIL, process.env.SCHOOL_ADMIN_PASSWORD],
    wali: [process.env.HOMEROOM_EMAIL, process.env.HOMEROOM_PASSWORD],
  }[role];
  if (!configured?.[0] || !configured?.[1]) return res.status(503).json({ error: "Role belum dikonfigurasi di server" });
  if (email !== configured[0] || !secretMatches(password, configured[1])) return res.status(401).json({ error: "Email atau password salah" });
  const payload = Buffer.from(JSON.stringify({ email, role, issuedAt: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", process.env.AUTH_SECRET || "configure-auth-secret").update(payload).digest("base64url");
  res.json({ token: `${payload}.${sig}`, role, email });
});

app.post("/api/system/maintenance", async (req, res) => {
  if (!secretMatches(controlKey(req), process.env.OWNER_CONTROL_KEY)) return res.status(403).json({ error: "Owner control required" });
  const enabled = Boolean(req.body?.enabled);
  await db.execute({ sql: "INSERT INTO meta (key, value) VALUES ('maintenance', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", args: [enabled ? "1" : "0"] });
  res.json({ ok: true, maintenance: enabled });
});

app.get("/health", async (_req, res) => {
  try {
    await db.execute("SELECT 1");
    res.json({ ok: true, database: "turso" });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

// Generic state endpoints used by the frontend sync layer
app.get("/api/state/:table", async (req, res) => {
  const allowed = ["classes", "students", "guardians", "attendance", "info_posts", "announcements", "tasks", "notifications", "audit_log"];
  const t = req.params.table;
  if (!allowed.includes(t)) return res.status(400).json({ error: "invalid table" });
  const rs = await db.execute(`SELECT * FROM ${t}`);
  res.json({ rows: rs.rows });
});

app.post("/api/attendance/scan", async (req, res) => {
  const { qrCode, timeMins } = req.body || {};
  if (!qrCode) return res.status(400).json({ error: "qrCode required" });
  const stu = await db.execute({ sql: "SELECT * FROM students WHERE qr_code = ? AND qr_active = 1", args: [qrCode] });
  if (!stu.rows.length) return res.status(404).json({ error: "Kartu tidak aktif atau tidak dikenali" });
  const s = stu.rows[0];
  const date = new Date().toISOString().slice(0, 10);
  const timeStr = `${String(Math.floor(timeMins / 60)).padStart(2, "0")}.${String(timeMins % 60).padStart(2, "0")}`;
  const existing = await db.execute({ sql: "SELECT * FROM attendance WHERE student_id = ? AND date = ?", args: [s.id, date] });
  if (existing.rows.length) return res.status(409).json({ error: "Sudah tercatat hari ini" });
  const late = Math.max(0, timeMins - 390);
  const status = late > 0 ? "terlambat" : "hadir";
  await db.execute({
    sql: "INSERT INTO attendance (id, student_id, date, time_in, status, late_minutes, note) VALUES (?, ?, ?, ?, ?, ?, '')",
    args: [`att-${Date.now()}`, s.id, date, timeStr, status, late],
  });
  res.json({ ok: true, student: s, status, lateMinutes: late, timeStr });
});

app.post("/api/:table", async (req, res) => {
  const allowed = ["classes", "info_posts", "announcements", "tasks", "notifications", "audit_log"];
  const t = req.params.table;
  if (!allowed.includes(t)) return res.status(400).json({ error: "invalid table" });
  const body = req.body || {};
  const keys = Object.keys(body);
  const cols = keys.join(", ");
  const marks = keys.map(() => "?").join(", ");
  await db.execute({ sql: `INSERT INTO ${t} (${cols}) VALUES (${marks})`, args: keys.map((k) => body[k]) });
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
ensureSchema()
  .then(() => app.listen(PORT, () => console.log(`awa-edura-api listening on ${PORT}`)))
  .catch((err) => {
    console.error("schema error", err);
    app.listen(PORT, () => console.log(`awa-edura-api (no schema) on ${PORT}`));
  });
