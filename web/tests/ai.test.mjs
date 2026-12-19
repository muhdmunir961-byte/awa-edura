import test from "node:test";
import assert from "node:assert/strict";
import { ROLES } from "../../backend/src/accounts.js";
import { aiRoutesForRole, detectNavIntent, extractAiActions, routeLabel, ROUTE_CATALOG } from "../src/lib/aiActions.js";

test("tutor role exists and can be listed", () => {
  assert.ok(ROLES.includes("tutor"));
  assert.ok(ROLES.includes("wali_murid"));
});

test("extractAiActions strips @@NAV directive and keeps the answer clean", () => {
  const out = extractAiActions("Baik, saya buka Canvas PR.\n@@NAV:/edura-canvas");
  assert.equal(out.nav, "/edura-canvas");
  assert.equal(out.text, "Baik, saya buka Canvas PR.");
  assert.equal(out.text.includes("@@NAV"), false);
});

test("extractAiActions supports inline [[nav:...]] and strips action fences", () => {
  const out = extractAiActions("Mari belajar [[nav:/edura-canvas]]\n```action\n{\"to\":\"/siswa\"}\n```");
  assert.equal(out.nav, "/edura-canvas");
  assert.equal(out.text.includes("nav:"), false);
  assert.equal(out.text.includes("```"), false);
});

test("detectNavIntent finds the page for 'bawa saya ke canvas pr'", () => {
  const allowed = ["/edura-canvas", "/siswa", "/pengaturan"];
  assert.equal(detectNavIntent("erm bawa saya ke canvas pr dan ajari saya", allowed), "/edura-canvas");
  assert.equal(detectNavIntent("tolong buka halaman siswa", allowed), "/siswa");
  assert.equal(detectNavIntent("ke pengaturan dong", allowed), "/pengaturan");
});

test("detectNavIntent ignores non-navigation questions and disallowed routes", () => {
  assert.equal(detectNavIntent("apa arti pecahan 3/4?", ["/edura-canvas"]), null);
  assert.equal(detectNavIntent("buka siswa", ["/edura-canvas"]), null);
  assert.equal(detectNavIntent("", ["/edura-canvas"]), null);
});

test("aiRoutesForRole only returns routes the role may open", () => {
  const allowed = ["/edura-canvas", "/scan"];
  const routes = aiRoutesForRole(allowed);
  assert.deepEqual(routes.map((r) => r.path).sort(), ["/edura-canvas", "/scan"]);
  assert.ok(routes.every((r) => r.label && r.desc));
});

test("route catalog has unique paths and labels", () => {
  const paths = ROUTE_CATALOG.map((r) => r.path);
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(routeLabel("/edura-canvas"), "Canvas PR / Edura Belajar");
});
