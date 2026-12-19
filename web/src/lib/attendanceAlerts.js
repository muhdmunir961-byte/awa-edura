/* Attendance watchlist: flags students with repeated lateness or consecutive
   absences so the homeroom teacher can follow up before it becomes a habit. */

import { wibNow, isoDate } from "./time.js";

/** Returns [{ studentId, name, classId, kind, count, detail }] for a class. */
export function attendanceAlerts(students = [], history = [], { lateThreshold = 3, absentThreshold = 3, windowDays = 14 } = {}) {
  const active = students.filter((s) => s.status === "aktif");
  const alerts = [];
  const now = wibNow();
  const days = [];
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    if (d.getDay() === 0) continue;
    days.push(isoDate(d));
  }
  const daySet = new Set(days);
  for (const s of active) {
    const rows = history.filter((a) => a.studentId === s.id && daySet.has(a.date));
    const late = rows.filter((a) => a.status === "terlambat").length;
    if (late >= lateThreshold) {
      alerts.push({ studentId: s.id, name: s.name, classId: s.classId, kind: "terlambat", count: late, detail: `${late}x terlambat dalam ${windowDays} hari terakhir` });
    }
    // consecutive alpa ending at the latest day the student has a record
    const byDate = new Map(rows.map((a) => [a.date, a.status]));
    let streak = 0;
    let started = false;
    for (let i = days.length - 1; i >= 0; i--) {
      const st = byDate.get(days[i]);
      if (st === undefined) {
        // today (or a day with no scan yet) is not an absence; skip until the streak starts
        if (!started) continue;
        break;
      }
      if (st === "alpa") {
        streak += 1;
        started = true;
      } else break;
    }
    if (streak >= absentThreshold) {
      alerts.push({ studentId: s.id, name: s.name, classId: s.classId, kind: "alpa", count: streak, detail: `${streak} hari berturut-turut alpa` });
    }
  }
  return alerts;
}
