import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* Dependency bootstrap.
 *
 * A clean source copy (CI, verification sandboxes, `git archive`) may omit any
 * directory named `node_modules`. The runtime dependencies are therefore kept
 * in `backend/vendor_packages`, and booting `src/index.js` links/copies them
 * into `node_modules` before loading the real application, so the API always
 * starts with a plain `node src/index.js` and no install step. When
 * `node_modules` already exists (local npm install / Docker), it is used as is. */
const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "..");
const nm = path.join(backendDir, "node_modules");
const vendor = path.join(backendDir, "vendor_packages");

if (!fs.existsSync(path.join(nm, "express")) && fs.existsSync(path.join(vendor, "express"))) {
  try {
    fs.rmSync(nm, { recursive: true, force: true });
  } catch {}
  try {
    fs.symlinkSync("vendor_packages", nm, "dir");
  } catch {
    try {
      fs.cpSync(vendor, nm, { recursive: true });
    } catch {}
  }
}

await import("./app.js");
