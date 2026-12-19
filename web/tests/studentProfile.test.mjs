import test from "node:test";
import assert from "node:assert/strict";
import { filterStudents, studentStats } from "../src/lib/studentProfile.js";

const students = [
  { id: "s1", name: "Aisyah Putri 1A", classId: "1A", qrCode: "QR-AAA-111", guardian: { name: "Bu Sari", phone: "081234567890" } },
  { id: "s2", name: "Budi Santoso 6C", classId: "6C", qrCode: "QR-BBB-222", guardian: { name: "Pak Joko", phone: "081299998888" } },
];

test("search by name, class, QR code, guardian name or phone", () => {
  assert.equal(filterStudents(students, "aisyah").length, 1);
  assert.equal(filterStudents(students, "6c")[0].id, "s2");
  assert.equal(filterStudents(students, "QR-AAA-111")[0].id, "s1");
  assert.equal(filterStudents(students, "joko")[0].id, "s2");
  assert.equal(filterStudents(students, "0812345")[0].id, "s1");
  assert.equal(filterStudents(students, "6c budi")[0].id, "s2");
  assert.equal(filterStudents(students, "").length, 2);
  assert.equal(filterStudents(students, "zzz").length, 0);
});

test("student stats summarise attendance, grades, merits, tasks and leave", () => {
  const stats = studentStats(students[0], {
    history: [
      { studentId: "s1", date: "2026-01-01", status: "hadir" },
      { studentId: "s1", date: "2026-01-02", status: "terlambat" },
      { studentId: "s1", date: "2026-01-03", status: "sakit" },
      { studentId: "s2", date: "2026-01-03", status: "alpa" },
    ],
    assessments: [
      { type: "siswa", studentId: "s1", subject: "IPA", score: 90 },
      { type: "siswa", studentId: "s1", subject: "IPS", score: 80 },
    ],
    merits: [{ studentId: "s1", points: 10 }, { studentId: "s1", points: 5 }],
    tasks: [{ id: "t1", classId: "1A" }, { id: "t2", classId: "6C" }],
    taskSubmissions: [
      { studentId: "s1", taskId: "t1", score: 88 },
      { studentId: "s1", taskId: "t2", score: null },
    ],
    leaveLetters: [{ studentId: "s1" }],
  });
  assert.equal(stats.counts.hadir, 1);
  assert.equal(stats.counts.terlambat, 1);
  assert.equal(stats.totalDays, 3);
  assert.equal(stats.presentDays, 2);
  assert.equal(stats.attendanceRate, 67);
  assert.equal(stats.avgScore, 85);
  assert.equal(stats.meritPoints, 15);
  assert.equal(stats.classTasks.length, 1);
  assert.equal(stats.submittedCount, 2);
  assert.equal(stats.taskAvg, 88);
  assert.equal(stats.leaveCount, 1);
  assert.equal(stats.lastAttendance.date, "2026-01-03");
});

test("empty history yields zero stats without NaN", () => {
  const stats = studentStats({ id: "x", classId: "1A", scoreAvg: 0 }, {});
  assert.equal(stats.attendanceRate, 0);
  assert.equal(stats.avgScore, 0);
  assert.equal(stats.taskAvg, null);
  assert.equal(studentStats(null), null);
});
