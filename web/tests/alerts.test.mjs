import test from "node:test";
import assert from "node:assert/strict";
import { attendanceAlerts } from "../src/lib/attendanceAlerts.js";
import { wibNow } from "../src/lib/time.js";

function isoDaysAgo(n) {
  const d = wibNow();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("attendanceAlerts flags repeated lateness and consecutive alpa", () => {
  const students = [
    { id: "a", name: "Aisyah", classId: "6A", status: "aktif" },
    { id: "b", name: "Bima", classId: "6A", status: "aktif" },
    { id: "c", name: "Citra", classId: "6A", status: "aktif" },
  ];
  const history = [
    { studentId: "a", date: isoDaysAgo(1), status: "terlambat" },
    { studentId: "a", date: isoDaysAgo(2), status: "terlambat" },
    { studentId: "a", date: isoDaysAgo(3), status: "terlambat" },
    { studentId: "b", date: isoDaysAgo(1), status: "alpa" },
    { studentId: "b", date: isoDaysAgo(2), status: "alpa" },
    { studentId: "b", date: isoDaysAgo(3), status: "alpa" },
    { studentId: "c", date: isoDaysAgo(1), status: "hadir" },
  ];
  const alerts = attendanceAlerts(students, history);
  const kinds = alerts.map((a) => `${a.studentId}:${a.kind}`);
  assert.ok(kinds.includes("a:terlambat"));
  assert.ok(kinds.includes("b:alpa"));
  assert.equal(kinds.some((k) => k.startsWith("c:")), false);
});

test("attendanceAlerts returns empty when nothing crosses thresholds", () => {
  const students = [{ id: "a", name: "Aisyah", classId: "6A", status: "aktif" }];
  const history = [{ studentId: "a", date: isoDaysAgo(1), status: "terlambat" }];
  assert.deepEqual(attendanceAlerts(students, history), []);
  assert.deepEqual(attendanceAlerts([], []), []);
});
