import React, { useMemo, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import Icon from "../components/Icon";
import { StudentPortrait } from "../components/StudentPortrait";
import StudentSearch from "../components/StudentSearch";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { isoDate } from "../lib/time";

const SUBJECTS = ["Matematika", "Bahasa Indonesia", "IPA", "IPS", "Pendidikan Pancasila", "Seni Budaya", "PJOK"];

export default function RaporPage({ navigate }) {
  const { lang, school, classes, students, history, assessments, tasks, taskSubmissions, merits, user, hydrating } = useEdura();
  const t = useT(lang);
  const role = user?.role || "";
  const isParent = role === "wali_murid";
  const [classId, setClassId] = useState("ALL");
  const [studentId, setStudentId] = useState("");
  const [note, setNote] = useState({});
  const printRef = useRef(null);

  const scopedStudents = useMemo(() => {
    let list = students.filter((s) => s.status === "aktif");
    if (isParent) {
      if (user?.studentId) list = list.filter((s) => s.id === user.studentId);
      else if (user?.classId) list = list.filter((s) => s.classId === user.classId);
      else list = [];
    } else if (classId !== "ALL") {
      list = list.filter((s) => s.classId === classId);
    }
    return list;
  }, [students, classId, isParent, user?.studentId, user?.classId]);

  const student = scopedStudents.find((s) => s.id === studentId) || scopedStudents[0] || null;

  const report = useMemo(() => {
    if (!student) return null;
    const rows = history.filter((a) => a.studentId === student.id);
    const counts = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
    for (const r of rows) if (counts[r.status] !== undefined) counts[r.status] += 1;
    const total = rows.length;
    const present = counts.hadir + counts.terlambat;
    const percent = total ? Math.round((present / total) * 100) : null;
    const scores = assessments.filter((a) => a.type === "siswa" && a.studentId === student.id);
    const subjects = SUBJECTS.map((sub) => {
      const found = scores.find((a) => a.subject === sub);
      return { subject: sub, score: found ? Number(found.score) : null, note: found?.note || "" };
    });
    const extra = scores.filter((a) => !SUBJECTS.includes(a.subject)).map((a) => ({ subject: a.subject, score: Number(a.score) }));
    const studentTasks = tasks.filter((tk) => tk.classId === student.classId);
    const subs = taskSubmissions.filter((s) => s.studentId === student.id);
    const graded = subs.filter((s) => s.score !== null);
    const avg = graded.length ? Math.round(graded.reduce((n, s) => n + Number(s.score), 0) / graded.length) : null;
    const studentMerits = merits.filter((m) => m.studentId === student.id);
    const points = studentMerits.reduce((n, m) => n + (Number(m.points) || 0), 0);
    return { counts, total, percent, subjects, extra, studentTasks, subs, avg, studentMerits, points };
  }, [student, history, assessments, tasks, taskSubmissions, merits]);

  const cls = classes.find((c) => c.id === student?.classId);
  const today = isoDate();

  return (
    <AppShell
      route="/rapor"
      navigate={navigate}
      title="Rapor siswa"
      subtitle="Ringkasan kehadiran, nilai mapel, tugas, dan apresiasi — siap dicetak menjadi PDF."
      actions={
        <button type="button" onClick={() => window.print()} disabled={!student} className="btn btn-primary btn-sm no-print">
          <Icon name="printer" size={14} /> Cetak / PDF
        </button>
      }
    >
      <section className="glass-card p-4 sm:p-5 flex flex-wrap items-center gap-2.5 no-print">
        {!isParent && (
          <GlassSelect
            value={classId}
            onChange={setClassId}
            className="w-40"
            ariaLabel="Filter kelas"
            options={[{ value: "ALL", label: "Semua kelas" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
          />
        )}
        <div className="w-full sm:w-72">
          <StudentSearch
            students={scopedStudents}
            value={student?.id || ""}
            onPick={(s) => setStudentId(s.id)}
            placeholder="Cari nama / kode QR…"
            ariaLabel="Cari siswa untuk rapor"
          />
        </div>
        <span className="t-200 text-[var(--text-muted)]">{scopedStudents.length} siswa</span>
      </section>

      {hydrating ? (
        <p className="glass-card p-6 text-center t-300 text-[var(--text-muted)]" role="status">Memuat rapor…</p>
      ) : !student || !report ? (
        <section className="glass-card p-8 text-center space-y-2">
          <h2 className="t-500 font-extrabold">Belum ada siswa</h2>
          <p className="t-300 text-[var(--text-muted)]">Tambahkan siswa di menu Siswa untuk melihat rapor.</p>
        </section>
      ) : (
        <article ref={printRef} className="print-area glass-card p-5 sm:p-6 space-y-5">
          <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-soft)]">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/assets/sdn-cb-logo.svg" alt="" className="w-12 h-12 shrink-0" />
              <div className="min-w-0">
                <div className="t-100 font-bold uppercase tracking-[0.14em] text-[var(--text-faint)]">Rapor singkat</div>
                <h2 className="t-500 font-extrabold truncate">{school.name}</h2>
                <p className="t-200 text-[var(--text-muted)]">Dicetak {today}</p>
              </div>
            </div>
            <span className="badge badge-accent no-print">Tahun ajaran {school.academicYear || "-"}</span>
          </header>

          <section className="flex flex-wrap items-center gap-4">
            <StudentPortrait index={Math.max(0, students.findIndex((s) => s.id === student.id))} name={student.name} photoUrl={student.photoUrl} className="w-16 h-16 shrink-0" />
            <div className="min-w-0">
              <h3 className="t-500 font-extrabold">{student.name}</h3>
              <p className="t-200 text-[var(--text-muted)]">Kelas {student.classId} · Wali: {cls?.wali || "-"}</p>
              <p className="t-200 text-[var(--text-muted)]">Wali murid: {student.guardian?.name || "-"} ({student.guardian?.relation || "-"})</p>
            </div>
            <div className="ml-auto text-right">
              <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Kehadiran</span>
              <div className="t-700 font-extrabold num fg-ok">{report.percent === null ? "—" : `${report.percent}%`}</div>
              <span className="t-100 text-[var(--text-muted)]">{report.total} hari tercatat</span>
            </div>
          </section>

          <section className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              ["Hadir", report.counts.hadir, "fg-ok"],
              ["Terlambat", report.counts.terlambat, "fg-warn"],
              ["Izin", report.counts.izin, "fg-info"],
              ["Sakit", report.counts.sakit, "fg-info"],
              ["Alpa", report.counts.alpa, "fg-danger"],
            ].map(([label, val, cls2]) => (
              <div key={label} className="glass-tile p-3">
                <span className="t-100 text-[var(--text-muted)] block">{label}</span>
                <strong className={`t-500 num ${cls2}`}>{val}</strong>
              </div>
            ))}
          </section>

          <section className="space-y-2">
            <h3 className="t-400 font-extrabold">Nilai per mata pelajaran</h3>
            <div className="glass-tile overflow-x-auto">
              <table className="w-full t-300">
                <thead>
                  <tr>
                    <th scope="col">Mata pelajaran</th>
                    <th scope="col">Nilai</th>
                    <th scope="col">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {report.subjects.map((s) => (
                    <tr key={s.subject}>
                      <td className="font-semibold">{s.subject}</td>
                      <td className="num font-extrabold">{s.score === null ? "—" : s.score}</td>
                      <td className="text-[var(--text-muted)]">{s.note || "—"}</td>
                    </tr>
                  ))}
                  {report.extra.map((s) => (
                    <tr key={`x-${s.subject}`}>
                      <td className="font-semibold">{s.subject}</td>
                      <td className="num font-extrabold">{s.score}</td>
                      <td className="text-[var(--text-muted)]">—</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="glass-tile p-4 space-y-1.5">
              <h3 className="t-300 font-extrabold">Tugas kelas</h3>
              <p className="t-200 text-[var(--text-muted)]">{report.studentTasks.length} tugas · {report.subs.length} dikumpulkan · {report.subs.filter((s) => s.status === "dinilai").length} dinilai</p>
              {report.avg !== null && <p className="t-200">Rata-rata nilai tugas: <strong className="fg-ok">{report.avg}</strong></p>}
            </div>
            <div className="glass-tile p-4 space-y-1.5">
              <h3 className="t-300 font-extrabold">Apresiasi &amp; merit</h3>
              <p className="t-200 text-[var(--text-muted)]">{report.studentMerits.length} catatan · {report.points} poin</p>
              <div className="flex flex-wrap gap-1.5">
                {report.studentMerits.slice(0, 4).map((m) => (
                  <span key={m.id} className="badge badge-accent">{m.badge || m.reason || `${m.points} poin`}</span>
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <label className="t-300 font-extrabold block" htmlFor={`note-${student.id}`}>Catatan wali kelas</label>
            <textarea
              id={`note-${student.id}`}
              rows={3}
              value={note[student.id] || ""}
              onChange={(e) => setNote((n) => ({ ...n, [student.id]: e.target.value }))}
              placeholder="Tulis catatan perkembangan siswa untuk orang tua…"
              className="w-full glass-input rounded-2xl p-3 t-300 no-print"
            />
            {(note[student.id] || "").trim() && (
              <p className="hidden print:block t-300 border-t border-[var(--border-soft)] pt-2">{note[student.id]}</p>
            )}
          </section>

          <footer className="pt-3 border-t border-[var(--border-soft)] t-100 text-[var(--text-muted)]">
            Dicetak dari EDURA · {school.name} · {today}
          </footer>
        </article>
      )}
    </AppShell>
  );
}
