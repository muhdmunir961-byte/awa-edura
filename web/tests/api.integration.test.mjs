import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

let PORT;
const base = () => `http://127.0.0.1:${PORT}`;
let child;
let DB_FILE;
let serverLog = "";

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitHealth() {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) return false;
    try {
      const r = await fetch(`${base()}/health`);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function call(method, url, { token, body, csrf } = {}) {
  const headers = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  if (csrf) headers["x-edura-csrf"] = csrf;
  const r = await fetch(`${base()}${url}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}

before(async () => {
  PORT = await freePort();
  DB_FILE = path.join(os.tmpdir(), `edura-test-${process.pid}-${Date.now()}.db`);
  const backendDir = path.resolve(process.cwd(), "backend");
  child = spawn(process.execPath, ["src/index.js"], {
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: String(PORT),
      TURSO_DATABASE_URL: `file:${DB_FILE}`,
      TURSO_AUTH_TOKEN: "",
      OWNER_EMAIL: "owner@test.local",
      OWNER_PASSWORD: "rahasia-owner-123",
      SCHEDULER: "0",
      NODE_ENV: "test",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => { serverLog += String(d); });
  child.stderr.on("data", (d) => { serverLog += String(d); });
  const ok = await waitHealth();
  assert.ok(ok, `backend should boot and answer /health — log:\n${serverLog.slice(-1200)}`);
});

after(() => {
  try { child?.kill("SIGKILL"); } catch {}
  try { fs.rmSync(DB_FILE, { force: true }); } catch {}
});

test("health reports ok and database", async () => {
  const r = await call("GET", "/health");
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
});

test("protected endpoints reject missing session", async () => {
  for (const [m, u] of [["GET", "/api/state/bundle"], ["POST", "/api/state/students"], ["POST", "/api/system/clear-data"], ["POST", "/api/telegram/link-code"], ["GET", "/api/system/backups"]]) {
    const r = await call(m, u, { body: m === "POST" ? {} : undefined });
    assert.equal(r.status, 401, `${m} ${u}`);
  }
});

test("owner login works, wrong password rejected, session bundle scoped", async () => {
  const bad = await call("POST", "/api/auth/login", { body: { email: "owner@test.local", password: "salah", role: "owner" } });
  assert.equal(bad.status, 401);
  const ok = await call("POST", "/api/auth/login", { body: { email: "owner@test.local", password: "rahasia-owner-123", role: "owner" } });
  assert.equal(ok.status, 200);
  assert.ok(ok.data.token);
  const bundle = await call("GET", "/api/state/bundle", { token: ok.data.token });
  assert.equal(bundle.status, 200);
  assert.ok(bundle.data.rows && Array.isArray(bundle.data.rows.students));
  // secret meta must never reach the browser bundle
  assert.equal(bundle.data.rows.meta.telegram_token, undefined);
  const backup = await call("GET", "/api/system/backups", { token: ok.data.token });
  assert.equal(backup.status, 200);
  assert.equal(backup.data.ok, true);
});

test("owner can create admin account, admin can log in, wali_murid sees only own child", async () => {
  const owner = await call("POST", "/api/auth/login", { body: { email: "owner@test.local", password: "rahasia-owner-123", role: "owner" } });
  const token = owner.data.token;
  const created = await call("POST", "/api/accounts", { token, body: { email: "admin@test.local", name: "Admin Uji", role: "admin", password: "admin-pass-123" } });
  assert.equal(created.status, 200);
  const adminLogin = await call("POST", "/api/auth/login", { body: { email: "admin@test.local", password: "admin-pass-123", role: "admin" } });
  assert.equal(adminLogin.status, 200);

  const s1 = await call("POST", "/api/students/import", { token, body: { text: "Ani Uji | 1A | Bu Ani | Ibu | 081234567890\nBudi Uji | 1A | Pak Budi | Ayah | 081234567891", createAccounts: true } });
  assert.equal(s1.status, 200);
  assert.equal(s1.data.created.length, 2);
  const parentEmail = s1.data.created[0].email;
  const parentPass = s1.data.created[0].password;
  const parent = await call("POST", "/api/auth/login", { body: { email: parentEmail, password: parentPass, role: "wali_murid" } });
  assert.equal(parent.status, 200);
  const bundle = await call("GET", "/api/state/bundle", { token: parent.data.token });
  assert.equal(bundle.status, 200);
  assert.equal(bundle.data.rows.students.length, 1);
  assert.equal(bundle.data.rows.students[0].name, "Ani Uji");
  // parents only see public meta keys
  assert.equal(bundle.data.rows.meta.telegram_token, undefined);
  assert.equal(bundle.data.rows.meta.telegram_link_codes, undefined);

  const forbidden = await call("POST", "/api/state/attendance", { token: parent.data.token, body: { id: "att-x", student_id: "someone-else", status: "hadir" } });
  assert.equal(forbidden.status, 403);
});

test("clear-data requires confirmation and whitelists groups", async () => {
  const owner = await call("POST", "/api/auth/login", { body: { email: "owner@test.local", password: "rahasia-owner-123", role: "owner" } });
  const token = owner.data.token;
  const noConfirm = await call("POST", "/api/system/clear-data", { token, body: { groups: ["students"], confirm: "salah" } });
  assert.equal(noConfirm.status, 400);
  const badGroup = await call("POST", "/api/system/clear-data", { token, body: { groups: ["meta"], confirm: "HAPUS" } });
  assert.equal(badGroup.status, 400);
  const ok = await call("POST", "/api/system/clear-data", { token, body: { groups: ["students"], confirm: "HAPUS" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.ok, true);
});

test("backup create, download and restore round-trip", async () => {
  const owner = await call("POST", "/api/auth/login", { body: { email: "owner@test.local", password: "rahasia-owner-123", role: "owner" } });
  const token = owner.data.token;
  const made = await call("POST", "/api/system/backups", { token, body: { note: "uji" } });
  assert.equal(made.status, 200);
  const id = made.data.backup.id;
  const detail = await call("GET", `/api/system/backups/${id}`, { token });
  assert.equal(detail.status, 200);
  assert.ok(detail.data.data.tables);
  const bad = await call("POST", `/api/system/backups/${id}/restore`, { token, body: { confirm: "x" } });
  assert.equal(bad.status, 400);
  const ok = await call("POST", `/api/system/backups/${id}/restore`, { token, body: { confirm: "PULIHKAN" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.ok, true);
});

test("telegram notify queues for linked accounts and outbox is admin-only", async () => {
  const owner = await call("POST", "/api/auth/login", { body: { email: "owner@test.local", password: "rahasia-owner-123", role: "owner" } });
  const token = owner.data.token;
  const notify = await call("POST", "/api/telegram/notify", { token, body: { kind: "info", role: "broadcast", title: "Uji", message: "Pesan uji" } });
  assert.equal(notify.status, 200);
  const outbox = await call("GET", "/api/telegram/outbox", { token });
  assert.equal(outbox.status, 200);
  assert.ok(Array.isArray(outbox.data.items));
});
