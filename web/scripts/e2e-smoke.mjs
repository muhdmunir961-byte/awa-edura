/* E2E smoke test: boots a temporary backend + preview server and drives the
 * main pages with Playwright. Run: node web/scripts/e2e-smoke.mjs
 * Expects web/dist built with VITE_API_BASE=http://127.0.0.1:3998
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("/usr/local/lib/node_modules/playwright"));
}

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const API_PORT = 3998;
const WEB_PORT = 4173;
const BASE = `http://127.0.0.1:${WEB_PORT}`;
const API = `http://127.0.0.1:${API_PORT}`;
const DB_FILE = path.join(os.tmpdir(), `edura-e2e-${process.pid}-${Date.now()}.db`);
const children = [];
let failed = false;

function spawnLogged(cmd, args, opts) {
  const child = spawn(cmd, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => process.env.E2E_VERBOSE && process.stdout.write(d));
  child.stderr.on("data", (d) => process.env.E2E_VERBOSE && process.stderr.write(d));
  children.push(child);
  return child;
}

async function waitFor(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function cleanup() {
  for (const c of children) {
    try { c.kill("SIGTERM"); } catch {}
  }
  try { fs.rmSync(DB_FILE, { force: true }); } catch {}
}

async function main() {
  spawnLogged(process.execPath, ["backend/src/index.js"], {
    cwd: repo,
    env: {
      ...process.env,
      PORT: String(API_PORT),
      TURSO_DATABASE_URL: `file:${DB_FILE}`,
      TURSO_AUTH_TOKEN: "",
      OWNER_EMAIL: "owner@e2e.local",
      OWNER_PASSWORD: "e2e-owner-123",
      AUTH_SECRET: "e2e-secret",
      SCHEDULER: "0",
      NODE_ENV: "test",
    },
  });
  spawnLogged(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(WEB_PORT), "--host", "127.0.0.1", "--strictPort"], {
    cwd: path.join(repo, "web"),
    env: { ...process.env, NODE_ENV: "production" },
  });
  if (!(await waitFor(`${API}/health`))) throw new Error("backend did not start");
  if (!(await waitFor(BASE))) throw new Error("preview did not start");

  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 160)}`));
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(`5xx ${r.status()} ${r.url().slice(0, 100)}`);
  });
  await page.addInitScript(() => {
    localStorage.setItem("edura_welcome_v1_owner", "1");
    localStorage.setItem("edura_tour_v2_owner", "1");
  });

  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.locator("fieldset button").nth(5).click();
  await page.locator('input[type="email"], input[name="email"], input[autocomplete="username"]').first().fill("owner@e2e.local");
  await page.locator('input[type="password"]').first().fill("e2e-owner-123");
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(2500);
  if (!page.url().includes("/dashboard/admin")) throw new Error(`owner login failed: ${page.url()}`);

  const checks = [
    ["/siswa", /Tambah siswa|Import CSV/i],
    ["/bantuan", /Customer Service|Buat Tiket/i],
    ["/privasi", /Kebijakan Privasi|Privasi/i],
    ["/persetujuan", /SURAT PERSETUJUAN|Consent Letter/i],
    ["/pengaturan", /Pengaturan|Identitas sekolah/i],
    ["/notifikasi", /Notifikasi|Kotak masuk/i],
  ];
  for (const [route, rx] of checks) {
    await page.goto(BASE + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    const text = await page.evaluate(() => document.body.innerText);
    if (text.length < 80 || !rx.test(text)) throw new Error(`route ${route} failed content check`);
  }
  if (errors.length) throw new Error("browser errors:\n" + errors.join("\n"));
  await browser.close();
  console.log("E2E smoke passed: login owner + 6 routes, no page errors");
}

try {
  await main();
} catch (err) {
  failed = true;
  console.error("E2E smoke failed:", err.message || err);
} finally {
  cleanup();
  setTimeout(() => process.exit(failed ? 1 : 0), 400);
}
