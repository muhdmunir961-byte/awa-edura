#!/usr/bin/env node
/**
 * Cloudflare Pages direct upload without wrangler.
 *
 * Wrangler does not install reliably in this environment (npm cache rename
 * failures), so this script talks to the Pages REST API directly:
 *   1. GET  /accounts/{id}/pages/projects/{project}/upload-token
 *   2. POST /pages/assets/upload                 (base64 assets, keyed by hash)
 *   3. POST /accounts/{id}/pages/projects/{project}/deployments  (multipart manifest)
 *
 * Usage: node scripts/cf-deploy.mjs [distDir] [projectName]
 * Env:   CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const distDir = path.resolve(process.argv[2] || "dist");
const project = process.argv[3] || "awa-edura";
const branch = process.argv[4] || "main";
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const API = "https://api.cloudflare.com/client/v4";

if (!account || !token) {
  console.error("Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

async function call(url, init, label) {
  const res = await fetch(url, init);
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!res.ok || (data && data.success === false)) {
    throw new Error(`${label}: HTTP ${res.status} ${JSON.stringify(data?.errors || text.slice(0, 300))}`);
  }
  return data;
}

function walk(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full));
  }
  return out;
}

const files = walk(distDir);
const metaFiles = files.filter((f) => /^_(headers|redirects|routes\.json)$/.test(path.basename(f)));
const assets = files.filter((f) => !metaFiles.includes(f));

// 1. upload token
const tokenRes = await call(
  `${API}/accounts/${account}/pages/projects/${project}/upload-token`,
  { headers: { authorization: `Bearer ${token}` } },
  "upload-token"
);
const uploadToken = typeof tokenRes.result === "string" ? tokenRes.result : tokenRes.result?.jwt;
if (!uploadToken) throw new Error("upload-token: no jwt in response");

// 2. assets
const manifest = {};
const payload = [];
const hash = (bytes, ext) =>
  crypto.createHash("sha256").update(`${bytes.toString("base64")}${ext}`).digest("hex").slice(0, 32);

for (const rel of assets) {
  const abs = path.join(distDir, rel);
  const bytes = fs.readFileSync(abs);
  const ext = path.extname(rel).slice(1);
  const key = hash(bytes, ext);
  manifest[`/${rel.split(path.sep).join("/")}`] = key;
  payload.push({
    base64: true,
    key,
    metadata: { contentType: MIME[path.extname(rel)] || "application/octet-stream" },
    value: bytes.toString("base64"),
  });
}

// chunked upload to stay well under any single-request body limit
const CHUNK = 8;
for (let i = 0; i < payload.length; i += CHUNK) {
  const chunk = payload.slice(i, i + CHUNK);
  const result = await call(
    `${API}/pages/assets/upload`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${uploadToken}`, "content-type": "application/json" },
      body: JSON.stringify(chunk),
    },
    "assets/upload"
  );
  const unsuccessful = result?.result?.unsuccessful_keys || [];
  if (unsuccessful.length) console.warn("unsuccessful keys:", unsuccessful.join(", "));
}

// 3. deployment (manifest as a plain text field; _headers/_redirects as file parts)
const form = new FormData();
form.append("manifest", JSON.stringify(manifest));
form.append("branch", branch);
for (const rel of metaFiles) {
  form.append(path.basename(rel), new Blob([fs.readFileSync(path.join(distDir, rel))]), path.basename(rel));
}

const deployment = await call(
  `${API}/accounts/${account}/pages/projects/${project}/deployments`,
  { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form },
  "deployments"
);

console.log("deployed:", deployment?.result?.id);
console.log("url:     ", deployment?.result?.url);
console.log("alias:   ", deployment?.result?.aliases?.join(", "));
