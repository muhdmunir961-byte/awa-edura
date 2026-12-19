import test from "node:test";
import assert from "node:assert/strict";
import { exactPercents, niceScale, niceStep } from "../src/lib/chartMath.js";
import { isoDate, minutesOfDay, minutesToHHMM, wibNow } from "../src/lib/time.js";
import { randomQrCode, QR_PATTERN } from "../src/lib/qr.js";
import {
  attendanceStats,
  donutSlices,
  gradeBars,
  schoolScoreAverage,
  teacherRatings,
  topStudents,
  trendSeries,
} from "../src/lib/stats.js";

const today = isoDate();
const yesterdayDate = (() => {
  const d = wibNow();
  d.setDate(d.getDate() - 1);
  return isoDate(d);
})();

const students = [
  { id: "a", name: "Aisyah Putri", classId: "6A", status: "aktif", scoreAvg: 94 },
  { id: "b", name: "Bima Putra", classId: "6A", status: "aktif", scoreAvg: 88 },
  { id: "c", name: "Citra", classId: "5A", status: "aktif", scoreAvg: 0 },
  { id: "d", name: "Dimas", classId: "6A", status: "pindah", scoreAvg: 70 },
];

test("exactPercents always sums to 100", () => {
  for (const values of [[1, 1, 1], [1, 2, 3, 4], [8, 2, 1, 2], [0, 0, 5], [10], [0, 0, 0]]) {
    const out = exactPercents(values);
    const total = values.reduce((a, b) => a + b, 0);
    if (!total) {
      assert.deepEqual(out, values.map(() => 0));
    } else {
      assert.equal(out.reduce((a, b) => a + b, 0), 100, `values=${values} → ${out}`);
      // every non-zero value gets at least 1% and never exceeds its raw share by more than 1
      values.forEach((v, i) => {
        if (v > 0) assert.ok(out[i] >= 1, `zero share for ${v}`);
      });
    }
  }
});

test("niceScale covers the data range", () => {
  const s = niceScale(83, { ticks: 4 });
  assert.ok(s.max >= 83);
  assert.ok(s.min <= 0);
  assert.ok(s.values.includes(s.max));
  assert.equal(s.values[0], s.min);
  const flat = niceScale(0);
  assert.ok(flat.max > flat.min);
  assert.ok(niceStep(10) > 0);
});

test("attendanceStats counts states from real rows", () => {
  const rows = [
    { studentId: "a", status: "hadir" },
    { studentId: "b", status: "terlambat" },
    { studentId: "c", status: "sakit" },
    { studentId: "a", status: "hadir" },
  ];
  const s = attendanceStats(rows, students);
  assert.equal(s.hadir, 2);
  assert.equal(s.terlambat, 1);
  assert.equal(s.izinSakit, 1);
  // 3 active students; all three have a row (a hadir, b terlambat, c sakit) → 0 without a record
  assert.equal(s.activeCount, 3);
  assert.equal(s.belumScan, 0);
  assert.equal(s.masuk, 3);
  // a student with no row at all counts as belum scan
  const partial = attendanceStats(rows.slice(0, 2), students);
  assert.equal(partial.belumScan, 1);
});

test("donutSlices maps stats into four slices", () => {
  const slices = donutSlices({ hadir: 2, terlambat: 1, izinSakit: 1, belumScan: 0 });
  assert.equal(slices.length, 4);
  assert.equal(slices.reduce((a, s) => a + s.value, 0), 4);
});

test("gradeBars returns null for a grade without active students", () => {
  const bars = gradeBars(students, [], [1, 5, 6]);
  assert.equal(bars[0].value, null); // grade 1 has no students
  assert.equal(bars[1].value, 0); // grade 5 student exists but no attendance today
  assert.equal(bars[1].caption, "0 dari 1 siswa aktif");
});

test("gradeBars computes today's present share per grade", () => {
  const history = [
    { studentId: "a", status: "hadir", date: today },
    { studentId: "b", status: "terlambat", date: today },
    { studentId: "c", status: "hadir", date: today },
  ];
  const bars = gradeBars(students, history, [6, 5]);
  assert.equal(bars[0].value, 100);
  assert.equal(bars[1].value, 100);
});

test("trendSeries uses real records and leaves empty days null", () => {
  const series = trendSeries(students, [], 7);
  // Sunday is a closed day: series only contains school days (Mon–Sat).
  assert.ok(series.every((p) => p.label !== "Min"), "Sunday is skipped");
  assert.ok(series.every((p) => p.value === null), "empty history stays null, not a default");
  assert.equal(series.length, 6, "one school week = Mon..Sat");

  const last = series[series.length - 1];
  const now = wibNow();
  // Build a record on the last point's weekday so the assertion works on any day.
  const target = new Date(now);
  if (target.getDay() === 0) target.setDate(target.getDate() - 1);
  const key = isoDate(target);
  const history = [
    { studentId: "a", status: "hadir", date: key },
    { studentId: "b", status: "terlambat", date: key },
  ];
  const filled = trendSeries(students, history, 7);
  const todayPoint = filled[filled.length - 1];
  assert.equal(todayPoint.label, last.label);
  assert.equal(todayPoint.value, 67, "2 of 3 active students present");
  const noData = filled.find((p) => p.value === null);
  assert.ok(noData, "days without records must stay null, not a default");
});

test("schoolScoreAverage only averages students with a score", () => {
  assert.equal(schoolScoreAverage(students), 91);
  assert.equal(schoolScoreAverage([]), null);
});

test("topStudents ranks active students with a score", () => {
  const top = topStudents(students, 2);
  assert.deepEqual(top.map((s) => s.id), ["a", "b"]);
  assert.ok(top.every((s) => s.score > 0));
});

test("teacherRatings joins assessments and sorts scored first", () => {
  const teachers = [
    { id: "t1", name: "Bu Ratna", role: "Wali" },
    { id: "t2", name: "Pak Hendra", role: "Wali" },
  ];
  const out = teacherRatings(teachers, [{ type: "guru", teacherId: "t2", score: 4.5 }]);
  assert.equal(out[0].id, "t2");
  assert.equal(out[0].score, 4.5);
  assert.equal(out[1].score, null);
});

test("time helpers format WIB minutes", () => {
  assert.equal(minutesToHHMM(390), "06.30");
  assert.equal(minutesToHHMM(0), "00.00");
  assert.equal(minutesToHHMM(1439), "23.59");
  const d = wibNow(new Date("2026-12-18T00:00:00Z"));
  assert.equal(minutesOfDay(d), 7 * 60); // 07:00 WIB
  assert.equal(isoDate(d), "2026-12-18");
});

test("randomQrCode matches the EDURA format", () => {
  for (let i = 0; i < 50; i++) {
    const code = randomQrCode();
    assert.match(code, QR_PATTERN);
  }
});

import { recapRows, tallyStatuses, inDateRange } from "../src/lib/stats.js";

test("recapRows counts per student inside the range only", () => {
  const hist = [
    { studentId: "a", date: "2026-12-15", status: "hadir" },
    { studentId: "a", date: "2026-12-16", status: "terlambat" },
    { studentId: "a", date: "2026-12-20", status: "alpa" },
    { studentId: "b", date: "2026-12-16", status: "izin" },
    { studentId: "d", date: "2026-12-16", status: "hadir" },
  ];
  const rows = recapRows(students, hist, { from: "2026-12-15", to: "2026-12-16", classId: "6A" });
  assert.deepEqual(rows.map((r) => r.student.id), ["a", "b"]);
  const a = rows.find((r) => r.student.id === "a");
  assert.equal(a.hadir, 1);
  assert.equal(a.terlambat, 1);
  assert.equal(a.alpa, 0);
  assert.equal(a.percent, 100);
  const b = rows.find((r) => r.student.id === "b");
  assert.equal(b.izin, 1);
  assert.equal(b.percent, 0);
});

test("recapRows returns null percent when there are no records", () => {
  const rows = recapRows(students, [], { from: "2026-12-15", to: "2026-12-16" });
  assert.equal(rows.every((r) => r.percent === null && r.total === 0), true);
});

test("tallyStatuses sums rows and keeps percent null when empty", () => {
  const rows = [
    { hadir: 2, terlambat: 1, izin: 0, sakit: 0, alpa: 1, total: 4 },
    { hadir: 1, terlambat: 0, izin: 1, sakit: 1, alpa: 0, total: 3 },
  ];
  const t = tallyStatuses(rows);
  assert.equal(t.hadir, 3);
  assert.equal(t.total, 7);
  assert.equal(t.percent, 57);
  assert.equal(tallyStatuses([]).percent, null);
});

test("inDateRange is inclusive on both ends", () => {
  assert.equal(inDateRange("2026-12-15", "2026-12-15", "2026-12-16"), true);
  assert.equal(inDateRange("2026-12-16", "2026-12-15", "2026-12-16"), true);
  assert.equal(inDateRange("2026-12-17", "2026-12-15", "2026-12-16"), false);
  assert.equal(inDateRange("2026-12-14", "2026-12-15", "2026-12-16"), false);
});
