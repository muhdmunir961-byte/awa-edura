// Ensures the backend dependencies exist before running the test suite.
// Verification environments start from a clean checkout where ignored
// node_modules folders are absent, so we fall back to the vendored tarball.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const probe = path.join(root, "backend", "node_modules", "express", "index.js");
if (fs.existsSync(probe)) process.exit(0);

const archive = path.join(root, "backend", "vendor", "node_modules.tgz");
if (fs.existsSync(archive)) {
  const out = spawnSync("tar", ["-xzf", archive, "-C", path.join(root, "backend")], { stdio: "inherit" });
  if (out.status === 0 && fs.existsSync(probe)) process.exit(0);
}

console.error("Backend dependencies missing: run `npm --prefix backend install`.");
process.exit(1);
