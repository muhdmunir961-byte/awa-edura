import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { TeacherPortrait } from "../components/TeacherPortrait";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import StudentSearch from "../components/StudentSearch";
import StudentDetailSheet from "../components/StudentDetailSheet";
import { filterStudents } from "../lib/studentProfile";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const SUBJECTS = ["Matematika", "Bahasa Indonesia", "IPA", "IPS", "Pendidikan Pancasila", "Seni Budaya", "PJOK"];

export default function PenilaianPage({ navigate }) {
  const { students, teachers, assessments, saveAssessment, correctAttendance, awardMerit, user, lang, hydrating } = useEdura();
  const t = useT(lang);
  const canScore = ["owner", "edura_admin", "admin", "wali"].includes(user.role);
  const [tab, setTab] = useState("siswa");
  const [studentId, setStudentId] = useState(students[0]?.id || "");
  const [listQuery, setListQuery] = useState("");
  const [detailStudent, setDetailStudent] = useState(null);
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [score, setScore] = useState("90");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id || "");
  const [tScore, setTScore] = useState("4.8");
  const [tNote, setTNote] = useState("");

  const studentScores = useMemo(
    () =>
      assessments
        .filter((a) => a.type === "siswa")
        .map((a) => ({ ...a, student: students.find((s) => s.id === a.studentId) }))
        .filter((a) => a.student)
        .sort((a, b) => Number(b.score) - Number(a.score)),
    [assessments, students]
  );
  const filteredScores = useMemo(() => {
    const q = String(listQuery || "").trim().toLowerCase();
    if (!q) return studentScores;
    const ids = new Set(filterStudents(students, q).map((s) => s.id));
    return studentScores.filter((a) => ids.has(a.studentId));
  }, [studentScores, listQuery, students]);
  const teacherScores = useMemo(() => assessments.filter((a) => a.type === "guru"), [assessments]);

  const submitStudent = (e) => {
    e.preventDefault();
    if (!studentId) return setError("Pilih siswa dulu.");
    const n = Number(score);
    if (!Number.isFinite(n) || n < 0 || n > 100) return setError("Nilai harus 0–100.");
    setError("");
    saveAssessment({ type: "siswa", studentId, subject, score: n, note: note.trim() });
    setNote("");
  };

  const submitTeacher = (e) => {
    e.preventDefault();
    if (!teacherId) return setError("Pilih guru dulu.");
    const n = Number(tScore);
    if (!Number.isFinite(n) || n < 1 || n > 5) return setError("Rating guru harus 1–5.");
    setError("");
    saveAssessment({ type: "guru", teacherId, score: n, note: tNote.trim() });
    setTNote("");
  };

  const currentStudent = students.find((s) => s.id === studentId);

  return (
    <AppShell route="/penilaian" navigate={navigate} title={t("nilaiTitle")} subtitle={t("nilaiSub")}>
      <div className="inline-flex glass-card p-1.5 rounded-full" role="tablist" aria-label="Jenis penilaian">
        {[
          { id: "siswa", label: "Nilai siswa" },
          { id: "guru", label: "Penilaian guru" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-5 py-2.5 rounded-full t-300 font-bold cursor-pointer transition ${
              tab === item.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "siswa" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="t-400 font-extrabold">Nilai tersimpan ({studentScores.length})</h2>
              <span className="t-100 text-[var(--text-muted)]">Ketuk baris untuk lihat profil &amp; input cepat</span>
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" aria-hidden="true">
                <Icon name="search" size={15} />
              </span>
              <input
                id="nilai-search"
                type="search"
                value={listQuery}
                onChange={(e) => setListQuery(e.target.value)}
                placeholder="Cari nama, kelas, atau kode QR…"
                aria-label="Cari siswa di daftar nilai"
                className="glass-input rounded-2xl pl-10 pr-4 py-2.5 t-300 w-full"
              />
            </div>
            {hydrating ? (
              <SkeletonList rows={4} />
            ) : filteredScores.length === 0 ? (
              <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">{listQuery.trim() ? "Tidak ada siswa yang cocok dengan pencarian." : "Belum ada nilai. Isi lewat formulir di samping atau ketuk siswa di bawah."}</p>
            ) : (
              <div className="space-y-2 stagger">
                {filteredScores.map((a) => {
                  const idx = students.findIndex((s) => s.id === a.studentId);
                  return (
                    <button key={a.id} type="button" onClick={() => setDetailStudent(a.student)} className="w-full glass-tile p-3 flex items-center gap-3 text-left cursor-pointer">
                      <StudentPortrait index={idx} name={a.student?.name} photoUrl={a.student?.photoUrl} className="w-10 h-10 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="t-300 font-bold truncate">{a.student?.name}</div>
                        <div className="t-200 text-[var(--text-muted)] truncate">
                          Kelas {a.student?.classId} · {a.subject}
                          {a.note ? ` · ${a.note}` : ""}
                        </div>
                      </div>
                      <span className="num t-500 font-extrabold">{a.score}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {canScore ? (
            <form onSubmit={submitStudent} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h2 className="t-400 font-extrabold">Input nilai siswa</h2>
              <StudentSearch students={students} value={studentId} onPick={(s) => setStudentId(s.id)} placeholder="Cari nama / kode QR / kelas…" ariaLabel="Cari siswa untuk dinilai" />
              <button type="button" onClick={() => setDetailStudent(currentStudent)} disabled={!currentStudent} className="btn btn-ghost btn-sm w-full">
                <Icon name="users" size={13} /> Lihat profil {currentStudent ? currentStudent.name.split(" ")[0] : "siswa"}
              </button>
              <GlassSelect value={subject} onChange={setSubject} ariaLabel="Mata pelajaran" options={SUBJECTS} className="w-full" />
              <div>
                <label htmlFor="score-input" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Nilai (0–100)
                </label>
                <input id="score-input" type="number" min="0" max="100" inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} className="w-full glass-input rounded-2xl px-4 py-2.5 t-400 num" />
              </div>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan (opsional)" aria-label="Catatan nilai" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              {currentStudent && Number(currentStudent.scoreAvg) > 0 && (
                <p className="t-200 text-[var(--text-muted)]">
                  Rata-rata {currentStudent.name} saat ini <strong className="num">{currentStudent.scoreAvg}</strong> — dihitung ulang otomatis setelah simpan.
                </p>
              )}
              {error && (
                <p role="alert" className="badge badge-danger">
                  <Icon name="alert" size={12} /> {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary w-full">
                Simpan nilai
              </button>
            </form>
          ) : (
            <p className="lg:col-span-5 glass-tile p-5 t-300 text-[var(--text-muted)]">Peranmu hanya bisa melihat nilai.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Penilaian guru ({teacherScores.length})</h2>
            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : teacherScores.length === 0 ? (
              <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada penilaian guru.</p>
            ) : (
              <div className="space-y-2 stagger">
                {teacherScores.map((a) => {
                  const tc = teachers.find((x) => x.id === a.teacherId);
                  return (
                    <div key={a.id} className="glass-tile p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <TeacherPortrait name={tc?.name} photoUrl={tc?.photoUrl} className="w-10 h-10" />
                        <div className="min-w-0">
                          <div className="t-300 font-bold truncate">{tc?.name || "Guru"}</div>
                          <div className="t-200 text-[var(--text-muted)]">{a.note || "Tanpa catatan"}</div>
                        </div>
                      </div>
                      <span className="num t-500 font-extrabold">{Number(a.score).toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {canScore && (
            <form onSubmit={submitTeacher} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h2 className="t-400 font-extrabold">Beri penilaian guru</h2>
              <GlassSelect value={teacherId} onChange={setTeacherId} ariaLabel="Pilih guru" placeholder="Pilih guru" options={teachers.map((x) => ({ value: x.id, label: x.name }))} className="w-full" />
              <div>
                <label htmlFor="teacher-score" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Rating (1–5)
                </label>
                <input id="teacher-score" type="number" step="0.1" min="1" max="5" inputMode="decimal" value={tScore} onChange={(e) => setTScore(e.target.value)} className="w-full glass-input rounded-2xl px-4 py-2.5 t-400 num" />
              </div>
              <input type="text" value={tNote} onChange={(e) => setTNote(e.target.value)} placeholder="Catatan" aria-label="Catatan penilaian guru" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              {error && (
                <p role="alert" className="badge badge-danger">
                  <Icon name="alert" size={12} /> {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary w-full">
                Simpan penilaian
              </button>
            </form>
          )}
        </div>
      )}

      <StudentDetailSheet
        student={detailStudent}
        open={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        canScore={canScore}
        canAttendance={["owner", "edura_admin", "admin", "wali", "tutor", "scan"].includes(user.role)}
        canMerit={["owner", "edura_admin", "admin", "wali", "tutor"].includes(user.role)}
      />
    </AppShell>
  );
}
