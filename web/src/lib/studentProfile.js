/* Pure search + statistics helpers for the student detail view. */

export const ATT_STATUSES = ["hadir", "terlambat", "izin", "sakit", "alpa"];

/** Match students by name, class, QR code, guardian name or phone. */
export function filterStudents(students = [], query = "") {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return students;
  const terms = q.split(/\s+/).filter(Boolean);
  return students.filter((s) => {
    const hay = [
      s.name,
      s.classId,
      s.qrCode,
      s.id,
      s.guardian?.name,
      s.guardian?.phone,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

/** Full summary for one student: attendance, grades, merits, tasks, leave. */
export function studentStats(student, { history = [], assessments = [], merits = [], tasks = [], taskSubmissions = [], leaveLetters = [] } = {}) {
  if (!student) return null;
  const id = student.id;
  const att = history.filter((a) => a.studentId === id);
  const counts = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
  for (const a of att) {
    if (counts[a.status] !== undefined) counts[a.status] += 1;
  }
  const totalDays = att.length;
  const presentDays = counts.hadir + counts.terlambat;
  const attendanceRate = totalDays ? Math.round((presentDays / totalDays) * 100) : 0;
  const myScores = assessments.filter((a) => a.type === "siswa" && a.studentId === id);
  const avgScore = myScores.length
    ? Math.round((myScores.reduce((sum, a) => sum + (Number(a.score) || 0), 0) / myScores.length) * 10) / 10
    : Number(student.scoreAvg) || 0;
  const myMerits = merits.filter((m) => m.studentId === id);
  const meritPoints = myMerits.reduce((sum, m) => sum + (Number(m.points) || 0), 0);
  const classTasks = tasks.filter((t) => t.classId === student.classId);
  const mySubs = taskSubmissions.filter((s) => s.studentId === id);
  const graded = mySubs.filter((s) => s.score !== null && s.score !== undefined && Number.isFinite(Number(s.score)));
  const taskAvg = graded.length ? Math.round((graded.reduce((sum, s) => sum + Number(s.score), 0) / graded.length) * 10) / 10 : null;
  const myLeave = leaveLetters.filter((l) => l.studentId === id);
  const lastAtt = [...att].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0] || null;
  return {
    counts,
    totalDays,
    presentDays,
    attendanceRate,
    avgScore,
    scoreCount: myScores.length,
    scores: myScores,
    meritPoints,
    merits: myMerits,
    classTasks,
    submissions: mySubs,
    submittedCount: mySubs.length,
    taskAvg,
    leaveCount: myLeave.length,
    leaveLetters: myLeave,
    lastAttendance: lastAtt,
  };
}
