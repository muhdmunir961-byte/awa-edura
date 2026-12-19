import test from "node:test";
import assert from "node:assert/strict";
import { buildTour } from "../src/lib/tours.js";
import { ROLES } from "../../backend/src/accounts.js";

const ROUTES = {
  owner: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan"],
  admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/tv", "/rekap", "/notifikasi", "/pengaturan"],
  wali: ["/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/rekap", "/notifikasi"],
  tutor: ["/dashboard/wali-kelas", "/edura-canvas", "/siswa", "/kelas", "/penilaian", "/aktiviti", "/pengumuman", "/info", "/informasi", "/kartu-qr", "/rekap", "/notifikasi", "/scan"],
  scan: ["/scan", "/aktiviti", "/info", "/informasi", "/notifikasi"],
  wali_murid: ["/info", "/informasi", "/edura-canvas", "/notifikasi", "/kartu-qr"],
};

test("every role has a tour that visits every allowed page in order", () => {
  for (const [role, routes] of Object.entries(ROUTES)) {
    const steps = buildTour(role, routes);
    const pathSteps = steps.filter((s) => s.path).map((s) => s.path);
    const expected = routes.filter((p) => !["/tv", "/integrasi"].includes(p));
    assert.deepEqual(pathSteps, expected, `${role} tour must cover every allowed shell page`);
    assert.ok(steps.length >= expected.length + 6, `${role} has intro + nav + notif + pages + AI + menu + done`);
  }
});

test("tutor tour includes Canvas PR and Scan with role-specific copy", () => {
  const steps = buildTour("tutor", ROUTES.tutor);
  const canvas = steps.find((s) => s.path === "/edura-canvas");
  assert.ok(canvas && /Canvas PR/.test(canvas.title));
  assert.match(canvas.body, /bimbing|terbitkan/i);
  const scan = steps.find((s) => s.path === "/scan");
  assert.match(scan.body, /apresiasi|merit/i);
});

test("tour steps always have title, body, and a target or path", () => {
  for (const role of Object.keys(ROUTES)) {
    for (const step of buildTour(role, ROUTES[role])) {
      assert.ok(step.title && step.body, `${role}: ${step.title}`);
      assert.ok(step.target !== undefined || step.path, `${role}: ${step.title} needs target or path`);
    }
  }
});

test("all login roles are covered by a tour", () => {
  const loginRoles = ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"];
  for (const role of loginRoles) {
    const steps = buildTour(role, ROUTES[role === "edura_admin" ? "owner" : role] || []);
    assert.ok(steps.length > 5, `${role} tour too short`);
  }
  for (const role of loginRoles) assert.ok(ROLES.includes(role) || role === "edura_admin");
});
