import test from "node:test";
import assert from "node:assert/strict";
import { quickActionsForRole, searchQuickActions } from "../src/lib/quickActions.js";

test("role filtering respects permissions and allowed routes", () => {
  const scan = quickActionsForRole("scan");
  assert.ok(scan.some((a) => a.id === "scan"));
  assert.ok(!scan.some((a) => a.id === "pengaturan"));
  const parent = quickActionsForRole("wali_murid");
  assert.ok(parent.some((a) => a.id === "canvas"));
  assert.ok(!parent.some((a) => a.id === "penilaian"));
  const owner = quickActionsForRole("owner", ["/scan", "/siswa"]);
  assert.deepEqual(owner.filter((a) => a.path).map((a) => a.path).sort(), ["/scan", "/siswa"]);
});

test("search matches label, hint and keywords with ranking", () => {
  const actions = quickActionsForRole("owner");
  assert.equal(searchQuickActions(actions, "telegram")[0].id, "integrasi");
  assert.equal(searchQuickActions(actions, "nilai")[0].id, "penilaian");
  assert.equal(searchQuickActions(actions, "tema")[0].id, "tema");
  assert.equal(searchQuickActions(actions, "zzz").length, 0);
  assert.equal(searchQuickActions(actions, "").length, actions.length);
  assert.equal(searchQuickActions(actions, "cetak rapor")[0].id, "rapor");
});

test("every action has a label, icon and target", () => {
  for (const role of ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"]) {
    for (const a of quickActionsForRole(role)) {
      assert.ok(a.label && a.hint && a.icon, `${role}: ${a.id}`);
      assert.ok(a.path || a.action, `${role}: ${a.id} needs path or action`);
    }
  }
});
