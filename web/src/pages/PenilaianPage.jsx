import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { L } from "../i18n/translations";

const SUBJECTS = ["Matematika", "Bahasa Indonesia", "IPA", "IPS", "Pendidikan Pancasila", "Seni Budaya"];

export default function PenilaianPage({ navigate }) {
  const { students, teachers, assessments, saveAssessment, user, lang } = useEdura();
  const canScore = ["owner", "edura_admin", "admin", "wali"].includes(user.role);
  const [tab, setTab] = useState("siswa");
  const [studentId, setStudentId] = useState(students[0]?.id);
  const [subject, setSubject] = useState("Matematika");
  const [score, setScore] = useState(90);
  const [note, setNote] = useState("");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id);
  const [tScore, setTScore] = useState(4.8);
  const [tNote, setTNote] = useState("");

  const studentScores = assessments.filter((a) => a.type === "siswa");
  const teacherScores = assessments.filter((a) => a.type === "guru");

  const submitStudent = (e) => {
    e.preventDefault();
    saveAssessment({ type: "siswa", studentId, subject, score: Number(score), note });
    setNote("");
  };
  const submitTeacher = (e) => {
    e.preventDefault();
    saveAssessment({ type: "guru", teacherId, score: Number(tScore), note: tNote });
    setTNote("");
  };

  return (
    <AppShell route="/penilaian" navigate={navigate} title={L(lang, "Penilaian", "Assessment")} subtitle={L(lang, "Nilai siswa per mapel dan penilaian guru.", "Student grades by subject and teacher evaluation.")}>
      <div className="inline-flex glass-card p-1.5 rounded-full">
        <button
          type="button"
          onClick={() => setTab("siswa")}
          className={`px-5 py-2 rounded-full text-[12px] font-bold cursor-pointer transition ${tab === "siswa" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"}`}
        >
          Nilai Siswa
        </button>
        <button
          type="button"
          onClick={() => setTab("guru")}
          className={`px-5 py-2 rounded-full text-[12px] font-bold cursor-pointer transition ${tab === "guru" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"}`}
        >
          Penilaian Guru
        </button>
      </div>

      {tab === "siswa" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Nilai Tersimpan</h3>
            <div className="space-y-2 stagger">
              {studentScores.map((a) => {
                const stu = students.find((s) => s.id === a.studentId);
                const idx = students.findIndex((s) => s.id === a.studentId);
                return (
                  <div key={a.id} className="glass-tile p-3 flex items-center gap-3">
                    <StudentPortrait index={idx} name={stu?.name} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold truncate">{stu?.name || "Siswa"}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {a.subject} · {a.note || "Tanpa catatan"}
                      </div>
                    </div>
                    <span className="text-[16px] font-extrabold tabular-nums">{a.score}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {canScore && (
            <form onSubmit={submitStudent} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h3 className="text-[15px] font-extrabold">Input Nilai</h3>
              <GlassSelect value={studentId} onChange={setStudentId} options={students.map((s) => ({ value: s.id, label: `${s.name} · ${s.classId}` }))} className="w-full" />
              <GlassSelect value={subject} onChange={setSubject} options={SUBJECTS} className="w-full" />
              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Nilai (0-100)</label>
                <input type="number" min="0" max="100" value={score} onChange={(e) => setScore(e.target.value)} className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px] tabular-nums" />
              </div>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan" className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]" />
              <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer btn-slide">
                Simpan Nilai
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Penilaian Guru</h3>
            <div className="space-y-2 stagger">
              {teacherScores.map((a) => {
                const t = teachers.find((x) => x.id === a.teacherId);
                return (
                  <div key={a.id} className="glass-tile p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold truncate">{t?.name || "Guru"}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{a.note || "Tanpa catatan"}</div>
                    </div>
                    <span className="text-[15px] font-extrabold tabular-nums">{Number(a.score).toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {canScore && (
            <form onSubmit={submitTeacher} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h3 className="text-[15px] font-extrabold">Beri Penilaian</h3>
              <GlassSelect value={teacherId} onChange={setTeacherId} options={teachers.map((t) => ({ value: t.id, label: t.name }))} className="w-full" />
              <input type="number" step="0.1" min="1" max="5" value={tScore} onChange={(e) => setTScore(e.target.value)} className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px] tabular-nums" />
              <input type="text" value={tNote} onChange={(e) => setTNote(e.target.value)} placeholder="Catatan" className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]" />
              <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer btn-slide">
                Simpan Penilaian
              </button>
            </form>
          )}
        </div>
      )}
    </AppShell>
  );
}
