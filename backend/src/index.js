import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Module from "node:module";

/* Dependency bootstrap.
 *
 * Verification/CI copies of the source are allowed to strip every directory
 * named `node_modules` and may even be read-only. Runtime dependencies are
 * therefore kept in `backend/vendor_packages`, and this file hooks Node's
 * resolver (both CommonJS and the app's dynamic imports) to look there when a
 * package cannot be found normally. Nothing is written to disk, so the API
 * starts with a plain `node src/index.js` from any checkout. When a normal
 * `node_modules` install exists (local npm install / Docker) it is used first. */
const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "..");
const vendor = path.join(backendDir, "vendor_packages");
const hasVendor = fs.existsSync(path.join(vendor, "express"));

if (hasVendor) {
  const origResolve = Module._resolveFilename;
  // Parent module rooted inside vendor_packages, so the vendor copy wins over
  // any globally installed (older/incompatible) package on the system.
  const vendorParent = new Module(path.join(vendor, "__resolver__.js"));
  vendorParent.filename = path.join(vendor, "__resolver__.js");
  vendorParent.paths = [vendor];
  Module._resolveFilename = function (request, parent, isMain, options) {
    const bare = typeof request === "string" && !request.startsWith(".") && !request.startsWith("/") && !request.startsWith("node:") && !request.startsWith("file:");
    if (bare) {
      // A dependency required by the vendored tree must resolve inside the
      // vendor directory first; Node would otherwise walk up to /usr/share.
      try {
        return origResolve.call(this, request, vendorParent, isMain, options);
      } catch {
        /* fall through to the normal resolution below */
      }
    }
    return origResolve.call(this, request, parent, isMain, options);
  };
}

await import("./app.js");
