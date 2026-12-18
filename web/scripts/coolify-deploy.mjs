#!/usr/bin/env node
/**
 * Trigger a Coolify deploy for the backend and wait for it to finish.
 *
 * Coolify does not auto-deploy on push here, so `main` can be ahead of the
 * running container. This script queues a deployment through the API and polls
 * until it reports `finished` / `failed`, then checks `/health`.
 *
 * Usage:
 *   node scripts/coolify-deploy.mjs                 # deploy backend
 *   node scripts/coolify-deploy.mjs --wait 300      # poll up to 300 s
 *   node scripts/coolify-deploy.mjs --no-wait       # queue only
 *
 * Env (put them in ~/.coolify.env and `set -a; . ~/.coolify.env; set +a`):
 *   COOLIFY_URL      e.g. http://43.134.91.79:8000
 *   COOLIFY_TOKEN    API token from Coolify → Keys & Tokens → API tokens
 *   COOLIFY_APP_UUID application uuid (or AWA_EDURA_APP_UUID)
 *   COOLIFY_HEALTH   optional health URL checked at the end
 */
const url = (process.env.COOLIFY_URL || "").replace(/\/+$/, "");
const token = process.env.COOLIFY_TOKEN || "";
const app = process.env.COOLIFY_APP_UUID || process.env.AWA_EDURA_APP_UUID || "";
const health = process.env.COOLIFY_HEALTH || "https://sdncb09-api.awatech.my.id/health";

const args = process.argv.slice(2);
const noWait = args.includes("--no-wait");
const waitIdx = args.indexOf("--wait");
const maxSeconds = waitIdx > -1 ? Number(args[waitIdx + 1]) || 600 : 600;

if (!url || !token || !app) {
  console.error("Missing COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID");
  process.exit(1);
}

const api = async (path, init = {}) => {
  const res = await fetch(url + "/api/v1" + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(init.headers || {}) },
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* plain text */
  }
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${text.slice(0, 300)}`);
  return data;
};

const appInfo = await api(`/applications/${app}`);
console.log(`app   ${appInfo.name} (${app})`);
console.log(`repo  ${appInfo.git_repository}@${appInfo.git_branch}`);
console.log(`site  ${appInfo.fqdn}`);

const queued = await api(`/deploy?uuid=${app}&force=true`, { method: "POST" });
const deployment = queued.deployments?.[0];
if (!deployment) throw new Error("Coolify did not return a deployment uuid");
console.log(`queue ${deployment.deployment_uuid} — ${deployment.message}`);

if (noWait) process.exit(0);

const deadline = Date.now() + maxSeconds * 1000;
let last = "";
for (;;) {
  const d = await api(`/deployments/${deployment.deployment_uuid}`);
  if (d.status !== last) {
    console.log(`      ${d.status}${d.finished_at ? ` at ${d.finished_at}` : ""}`);
    last = d.status;
  }
  if (["finished", "failed", "cancelled"].includes(d.status)) {
    if (d.status !== "finished") {
      console.error(`deploy ${d.status}`);
      if (d.logs) console.error(String(d.logs).split("\n").slice(-25).join("\n"));
      process.exit(1);
    }
    break;
  }
  if (Date.now() > deadline) {
    console.error(`timed out after ${maxSeconds}s (still ${d.status})`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 8000));
}

if (health) {
  // a container restart needs a few seconds before the proxy answers
  for (let i = 0; i < 10; i++) {
    try {
      const res = await fetch(health, { signal: AbortSignal.timeout(10000) });
      const body = await res.json().catch(() => null);
      console.log(`health ${res.status} ${JSON.stringify(body)}`);
      if (res.ok && body) process.exit(0);
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.error(`health check failed: ${health}`);
  process.exit(1);
}
