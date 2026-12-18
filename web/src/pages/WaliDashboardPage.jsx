import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { L } from "../i18n/translations";

export default function WaliDashboardPage({ navigate }) {
  const { lang, classes, students, attendance, tasks, togglePulang, correctAttendance, toggleTaskReminder } = useEdura();
  const [selectedClass, setSelectedClass] = useState("6A");
  const [correctModal, setCorrectModal] = useState(null);
  const [newStatus, setNewStatus] = useState("izin");
  const [reason, setReason] = useState("");

  const cls = classes.find((c) => c.id === selectedClass);
  const classStudents = students.filter((s) => s.classId === selectedClass && s.status === "aktif");
  const classTasks = tasks.filter((t) => t.classId === selectedClass);

  const handleSaveCorrection = (e) => {
    e.preventDefault();
    if (correctAttendance(correctModal.id, newStatus, reason)) {
      setCorrectModal(null);
      setReason("");
    }
  };

  return (
    <AppShell
      route="/dashboard/wali-kelas"
      navigate={navigate}
      title={L(lang, "Dashboard Wali Kelas", "Homeroom Dashboard")}
      subtitle={L(lang, "Aktifkan Mulai Pulang untuk kelas sendiri dan koreksi izin, sakit, atau alpa.", "Start dismissal for your class and correct leave, sick, or absent status.")}
    >
      <section className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <GlassSelect
              value={selectedClass}
              onChange={setSelectedClass}
              className="w-44"
              options={classes.map((c) => ({ value: c.id, label: `${c.name}` }))}
            />
            <div className="text-[12px] text-[var(--text-muted)] hidden sm:block">
              Wali: <strong className="text-[var(--text-main)]">{cls?.wali}</strong>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => togglePulang(selectedClass, "Pulang Cepat")}
              className="glass-tile px-4 py-2.5 rounded-full text-[12px] font-bold cursor-pointer"
            >
              Pulang Cepat
            </button>
            <button
              type="button"
              onClick={() => togglePulang(selectedClass)}
              className={`px-5 py-2.5 rounded-full text-[12.5px] font-extrabold cursor-pointer transition ${
                cls?.pulangMode
                  ? "bg-sky-500 text-white"
                  : "bg-[var(--accent)] text-[var(--accent-ink)]"
              }`}
            >
              {cls?.pulangMode ? "Selesai Pulang " : "Mulai Pulang Kelas Ini"}
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <section className="lg:col-span-3 glass-card p-5 space-y-3">
          <div>
            <h3 className="text-[15px] font-extrabold">Siswa {cls?.name}</h3>
          </div>

          {classStudents.length === 0 ? (
            <div className="glass-tile p-4 text-center text-[12.5px] text-[var(--text-muted)]">
              Belum ada siswa di {cls?.name}.
            </div>
          ) : (
            <div className="space-y-2">
              {classStudents.map((stu) => {
                const idx = students.findIndex((s) => s.id === stu.id);
                const att = attendance.find((a) => a.studentId === stu.id);
                return (
                  <div key={stu.id} className="glass-tile p-3 flex items-center gap-3">
                    <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-11 h-11 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-bold truncate">{stu.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {att ? `Masuk: ${att.timeIn || "-"} · Pulang: ${att.timeOut || "-"}` : "Belum scan"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCorrectModal(stu);
                        setNewStatus("izin");
                        setReason("");
                      }}
                      className="glass-tile px-3.5 py-1.5 rounded-full text-[11.5px] font-bold cursor-pointer"
                    >
                      Koreksi
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-2 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-extrabold">Tugas {cls?.name}</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate("/pengumuman")}
              className="bg-[var(--accent)] text-[var(--accent-ink)] text-[11.5px] font-bold px-3.5 py-1.5 rounded-full cursor-pointer"
            >
              + Tugas
            </button>
          </div>
          {classTasks.length === 0 ? (
            <div className="glass-tile p-4 text-center text-[12px] text-[var(--text-muted)]">
              Belum ada tugas aktif untuk {cls?.name}.
            </div>
          ) : (
            classTasks.map((t) => (
              <div key={t.id} className="glass-tile p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">{t.subject}</span>
                    <div className="text-[13.5px] font-bold">{t.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{t.dueDate}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaskReminder(t.id)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                      t.reminderEnabled ? "bg-emerald-500/20 text-emerald-300" : "glass-tile"
                    }`}
                  >
                    {t.reminderEnabled ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      {correctModal && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveCorrection} className="glass-card-strong p-6 w-full max-w-[400px] space-y-4">
            <div>
              <h3 className="text-[17px] font-extrabold">Koreksi Absensi</h3>
              <p className="text-[12px] text-[var(--text-muted)]">{correctModal.name} · {correctModal.classId}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["izin", "sakit", "alpa"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setNewStatus(st)}
                  className={`py-2.5 rounded-2xl text-[12px] font-bold uppercase cursor-pointer ${
                    newStatus === st ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Alasan wajib..."
              className="w-full glass-input rounded-2xl p-3 text-[13px]"
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setCorrectModal(null)} className="flex-1 py-2.5 rounded-full glass-tile text-[12.5px] font-bold cursor-pointer">
                Batal
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[12.5px] font-extrabold cursor-pointer">
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
