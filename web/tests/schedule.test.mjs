import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SCHEDULE, resolveScanMode, scheduleState, toHHMM, toMins, scanModeToast } from "../src/lib/schedule.js";

test("toMins parses dot/colon and rejects junk", () => {
  assert.equal(toMins("06.30"), 390);
  assert.equal(toMins("6:30"), 390);
  assert.equal(toMins(390), 390);
  assert.equal(toMins("24.00"), null);
  assert.equal(toMins("06.61"), null);
  assert.equal(toMins(""), null);
  assert.equal(toHHMM(390), "06.30");
});

test("before pulangStart the scan is masuk", () => {
  const out = resolveScanMode({ nowMins: 6 * 60 + 45, schedule: DEFAULT_SCHEDULE, today: "2026-12-19" });
  assert.equal(out.mode, "masuk");
});

test("at/after pulangStart the scan auto-switches to pulang", () => {
  const out = resolveScanMode({ nowMins: 12 * 60 + 30, schedule: DEFAULT_SCHEDULE, today: "2026-12-19" });
  assert.equal(out.mode, "pulang");
  assert.equal(out.stage, "pulang");
});

test("custom schedule moves the pulang boundary", () => {
  const s = { entryCutoff: "07.00", pulangStart: "13.15", pulangEnd: "15.00" };
  assert.equal(resolveScanMode({ nowMins: 13 * 60, schedule: s }).mode, "masuk");
  assert.equal(resolveScanMode({ nowMins: 13 * 60 + 15, schedule: s }).mode, "pulang");
});

test("manual pulang button still forces pulang before the scheduled time", () => {
  const out = resolveScanMode({ nowMins: 9 * 60, manualPulang: true, today: "2026-12-19" });
  assert.equal(out.mode, "pulang");
});

test("a running activity takes priority over pulang and is class-scoped", () => {
  const today = "2026-12-19";
  const act = { id: "a1", kind: "kehadiran", date: today, startTime: "12.00", endTime: "13.30", classScope: "6A", status: "aktif" };
  const for6a = resolveScanMode({ nowMins: 12 * 60 + 40, today, classId: "6A", activities: [act] });
  assert.equal(for6a.mode, "aktiviti");
  assert.equal(for6a.activity.id, "a1");
  const for5a = resolveScanMode({ nowMins: 12 * 60 + 40, today, classId: "5A", activities: [act] });
  assert.equal(for5a.mode, "pulang");
});

test("a late event (after school hours) still records attendance, not pulang", () => {
  const today = "2026-12-19";
  const act = { id: "a2", kind: "event", date: today, startTime: "14.00", endTime: "16.00", classScope: "ALL", status: "aktif" };
  const out = resolveScanMode({ nowMins: 14 * 60 + 30, today, classId: "6A", activities: [act] });
  assert.equal(out.mode, "aktiviti");
});

test("draft, other-day and merit activities are ignored", () => {
  const today = "2026-12-19";
  const acts = [
    { id: "d", kind: "kehadiran", date: today, startTime: "12.00", endTime: "13.00", status: "draf" },
    { id: "o", kind: "kehadiran", date: "2026-12-18", startTime: "12.00", endTime: "13.00", status: "aktif" },
    { id: "m", kind: "merit", date: today, startTime: "12.00", endTime: "13.00", status: "aktif" },
  ];
  const out = resolveScanMode({ nowMins: 12 * 60 + 40, today, classId: "6A", activities: acts });
  assert.equal(out.mode, "pulang");
});

test("scheduleState labels the current phase", () => {
  assert.equal(scheduleState({ nowMins: 7 * 60, schedule: DEFAULT_SCHEDULE }).id, "belajar");
  assert.equal(scheduleState({ nowMins: 13 * 60, schedule: DEFAULT_SCHEDULE }).id, "pulang-auto");
  assert.equal(scheduleState({ nowMins: 7 * 60, manualPulang: true }).id, "pulang-manual");
});

test("scanModeToast phrases each outcome", () => {
  assert.match(scanModeToast("pulang", "Aisyah", "12.31"), /PULANG/);
  assert.match(scanModeToast("aktiviti", "Aisyah", "12.31"), /aktiviti/);
  assert.match(scanModeToast("masuk", "Aisyah", "06.40", 10), /TERLAMBAT 10/);
});
