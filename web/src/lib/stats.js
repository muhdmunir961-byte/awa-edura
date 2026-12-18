import { isoDate, wibNow } from "./time.js";

/* Every chart on the app is fed by these functions. No literal percentages,
   no Math.max floors: a day with no records is `null` and the chart draws a gap. */

const PRESENT = ["hadir", "terlambat"];
const EXCUSED = ["izin", "sakit", "alpa"];

export function attendanceStats(attendance = [], students = []) {
  const active = students.filter((s) => s.status === "aktif");
  const hadir = attendance.filter((a) => a.status === "hadir").length;
  const terlambat = attendance.filter((a) => a.status === "terlambat").length;
  const izinSakit = attendance.filter((a) => EXCUSED.includes(a.status)).length;
  const scanned = new Set(attendance.map((a) => a.studentId));
  const belumScan = Math.max(0, active.length - scanned.size);
  const total = active.length;
  return { total, hadir, terlambat, izinSakit, belumScan, masuk: hadir + terlambat, activeCount: active.length };
}

export function donutSlices(stats) {
  return [
    { label: "Hadir tepat", value: stats.hadir },
    { label: "Terlambat", value: stats.terlambat },
    { label: "Izin / sakit", value: stats.izinSakit },
    { label: "Belum scan", value: stats.belumScan },
  ];
}

export function gradeBars(students = [], history = [], grades = [1, 2, 3, 4, 5, 6]) {
  const active = students.filter((s) => s.status === "aktif");
  return grades.map((g) => {
    const inGrade = active.filter((s) => String(s.classId).startsWith(String(g)));
    if (!inGrade.length) return { label: `Kls ${g}`, value: null, caption: "0 siswa aktif", detail: "belum ada siswa aktif" };
    const present = inGrade.filter((s) =>
      history.some((a) => a.studentId === s.id && PRESENT.includes(a.status) && a.date === isoDate())
    ).length;
    return {
      label: `Kls ${g}`,
      value: Math.round((present / inGrade.length) * 100),
      caption: `${present} dari ${inGrade.length} siswa aktif`,
      detail: `${present}/${inGrade.length} tercatat hari ini`,
    };
  });
}

const DAY_LABEL = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Attendance rate for the last `days` school days (Sunday is a closed day). */
export function trendSeries(students = [], history = [], days = 7) {
  const active = students.filter((s) => s.status === "aktif");
  const denom = active.length;
  const out = [];
  for (let back = days - 1; back >= 0; back--) {
    const d = wibNow();
    d.setDate(d.getDate() - back);
    if (d.getDay() === 0) continue; // Sunday: school closed, skip the point
    const key = isoDate(d);
    const dayRows = history.filter((a) => a.date === key);
    const present = dayRows.filter((a) => PRESENT.includes(a.status)).length;
    out.push({
      label: DAY_SHORT[d.getDay()],
      fullLabel: `${DAY_LABEL[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`,
      value: dayRows.length && denom ? Math.round((present / denom) * 100) : null,
      detail: dayRows.length ? `${present}/${denom} siswa tercatat` : "tidak ada catatan",
    });
  }
  return out;
}

export function classAttendanceRows(students = [], history = []) {
  return students.map((s) => ({
    student: s,
    record: history.find((a) => a.studentId === s.id && a.date === isoDate()) || null,
  }));
}

export function topStudents(students = [], limit = 5) {
  return [...students.filter((s) => s.status === "aktif")]
    .filter((s) => Number.isFinite(Number(s.scoreAvg)) && Number(s.scoreAvg) > 0)
    .sort((a, b) => Number(b.scoreAvg) - Number(a.scoreAvg))
    .slice(0, limit)
    .map((s) => ({ id: s.id, name: s.name, classId: s.classId, score: Number(s.scoreAvg) }));
}

export function teacherRatings(teachers = [], assessments = []) {
  return [...teachers]
    .map((t) => {
      const row = assessments.find((a) => a.type === "guru" && a.teacherId === t.id);
      return { id: t.id, name: t.name, role: t.role, score: row ? Number(row.score) : null, note: row?.note || "" };
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}

export function schoolScoreAverage(students = []) {
  const scores = students.filter((s) => s.status === "aktif").map((s) => Number(s.scoreAvg)).filter((n) => Number.isFinite(n) && n > 0);
  if (!scores.length) return null;
  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
}

export function statusBadge(status) {
  if (status === "hadir") return "badge-ok";
  if (status === "terlambat") return "badge-warn";
  if (status === "sakit") return "badge-info";
  if (status === "izin") return "badge-info";
  if (status === "alpa") return "badge-danger";
  return "badge-muted";
}

/** Attendance counts over a date range (inclusive ISO dates). Pure so it can
 *  be unit-tested; used by /rekap for the class + student tables. */
export const RECAP_STATUSES = ["hadir", "terlambat", "izin", "sakit", "alpa"];

export function inDateRange(date, from, to) {
  if (!date) return false;
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

export function recapRows(students = [], history = [], { from = "", to = "", classId = "" } = {}) {
  const active = students.filter((s) => s.status === "aktif" && (!classId || s.classId === classId));
  const ids = new Set(active.map((s) => s.id));
  const inRange = history.filter((a) => ids.has(a.studentId) && inDateRange(a.date, from, to));
  const perStudent = new Map();
  for (const a of inRange) {
    const cur = perStudent.get(a.studentId) || { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, total: 0 };
    const key = RECAP_STATUSES.includes(a.status) ? a.status : null;
    if (key) {
      cur[key] += 1;
      cur.total += 1;
    }
    perStudent.set(a.studentId, cur);
  }
  return active.map((s) => {
    const c = perStudent.get(s.id) || { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, total: 0 };
    const present = c.hadir + c.terlambat;
    return {
      student: s,
      ...c,
      present,
      percent: c.total ? Math.round((present / c.total) * 100) : null,
    };
  });
}

export function tallyStatuses(rows = []) {
  const out = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, total: 0 };
  for (const r of rows) {
    for (const k of RECAP_STATUSES) out[k] += r[k] || 0;
    out.total += r.total || 0;
  }
  out.percent = out.total ? Math.round(((out.hadir + out.terlambat) / out.total) * 100) : null;
  return out;
}
