import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import Dialog from "../components/Dialog";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonList } from "../components/Skeleton";
import { scheduleState } from "../lib/schedule";
import Icon from "../components/Icon";
import { minutesOfDay, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { classAttendanceRows, statusBadge } from "../lib/stats";
import DashboardHub from "../components/DashboardHub";
import { ROLE_ROUTES } from "../store/eduraStore";

export default function WaliDashboardPage({ navigate }) {
  const { lang, classes, students, history, tasks, togglePulang, correctAttendance, toggleTaskReminder, hydrating, user, school } = useEdura();
  const t = useT(lang);
  const [selectedClass, setSelectedClass] = useState(user?.classId && classes.some((c) => c.id === user.classId) ? user.classId : classes[0]?.id || "6A");
  const [correctModal, setCorrectModal] = useState(null);
  const [newStatus, setNewStatus] = useState("izin");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  const cls = classes.find((c) => c.id === selectedClass);
  const classStudents = useMemo(() => students.filter((s) => s.classId === selectedClass && s.status === "aktif"), [students, selectedClass]);
  const autoPulang = scheduleState({ nowMins: minutesOfDay(), schedule: { entryCutoff: school.entryCutoff, pulangStart: school.pulangStart, pulangEnd: school.pulangEnd } }).id !== "belajar";
  const rows = classAttendanceRows(classStudents, history);
  const classTasks = tasks.filter((t2) => t2.classId === selectedClass);
  const recorded = rows.filter((r) => r.record).length;

  const handleSaveCorrection = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setReasonError("Alasan koreksi wajib diisi.");
      return;
    }
    if (correctAttendance(correctModal.id, newStatus, reason.trim())) {
      setCorrectModal(null);
      setReason("");
      setReasonError("");
    }
  };

  return (
    <AppShell
      route="/dashboard/wali-kelas"
      navigate={navigate}
      title={cls?.name ? `${t("navWali")} · ${cls.name}` : t("navWali")}
      subtitle="Aktifkan mode pulang untuk kelas sendiri dan koreksi izin, sakit, atau alpa dengan alasan."
    >
      <section className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <GlassSelect
              value={selectedClass}
              onChange={setSelectedClass}
              className="w-44"
              ariaLabel="Pilih kelas"
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            <div className="t-300 text-[var(--text-muted)] hidden sm:block">
              Wali: <strong className="text-[var(--text-main)]">{cls?.wali}</strong>
            </div>
            <span className="badge badge-muted num">
              {recorded}/{classStudents.length} tercatat
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => togglePulang(selectedClass, "Pulang Cepat")} className="btn btn-ghost btn-sm">
              <Icon name="clock" size={14} /> Pulang cepat
            </button>
            <button type="button" onClick={() => togglePulang(selectedClass)} className={`btn btn-sm ${cls?.pulangMode ? "btn-ghost" : "btn-primary"}`}>
              <Icon name={cls?.pulangMode ? "check" : "logout"} size={14} />
              {cls?.pulangMode ? "Selesai pulang" : "Mulai pulang kelas ini"}
            </button>
          </div>
        </div>
        {(cls?.pulangMode || autoPulang) && (
          <p className="badge badge-info">
            <Icon name="info" size={12} /> {cls?.pulangMode ? "Mode pulang manual" : `Auto pulang ${school.pulangStart}`} — scan berikutnya mencatat jam pulang.
          </p>
        )}
      </section>

      <DashboardHub navigate={navigate} allowed={ROLE_ROUTES[user.role] || []} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <section className="lg:col-span-3 glass-card p-5 space-y-3">
          <h2 className="t-400 font-extrabold">Siswa {cls?.name}</h2>

          {hydrating ? (
            <SkeletonList rows={5} />
          ) : classStudents.length === 0 ? (
            <div className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">Belum ada siswa aktif di {cls?.name}.</div>
          ) : (
            <div className="space-y-2">
              {rows.map(({ student: stu, record }) => {
                const idx = students.findIndex((s) => s.id === stu.id);
                return (
                  <div key={stu.id} className="glass-tile p-3 flex items-center gap-3">
                    <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-11 h-11 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="t-300 font-bold truncate">{stu.name}</div>
                      <div className="t-200 num text-[var(--text-muted)]">
                        {record ? `Masuk ${record.timeIn || "-"} · Pulang ${record.timeOut || "-"}` : "Belum scan"}
                      </div>
                    </div>
                    {record && <span className={`badge ${statusBadge(record.status)} shrink-0 hidden sm:inline-flex`}>{record.status}</span>}
                    <button
                      type="button"
                      onClick={() => {
                        setCorrectModal(stu);
                        setNewStatus("izin");
                        setReason("");
                        setReasonError("");
                      }}
                      className="btn btn-ghost btn-sm shrink-0"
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Tugas {cls?.name}</h2>
            <button type="button" onClick={() => navigate("/pengumuman")} className="btn btn-primary btn-sm">
              <Icon name="plus" size={14} /> Tugas
            </button>
          </div>
          {classTasks.length === 0 ? (
            <div className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada tugas untuk {cls?.name}.</div>
          ) : (
            classTasks.map((tk) => (
              <div key={tk.id} className="glass-tile p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">{tk.subject}</span>
                    <div className="t-300 font-bold">{tk.title}</div>
                    <div className="t-200 text-[var(--text-muted)]">Batas: {tk.dueDate}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaskReminder(tk.id)}
                    aria-pressed={tk.reminderEnabled}
                    className={`btn btn-sm shrink-0 cursor-pointer ${tk.reminderEnabled ? "btn-primary" : "btn-ghost"}`}
                  >
                    {tk.reminderEnabled ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      <Dialog
        open={Boolean(correctModal)}
        onClose={() => setCorrectModal(null)}
        title="Koreksi absensi"
        description={correctModal ? `${correctModal.name} · Kelas ${correctModal.classId}` : ""}
        width={420}
      >
        <form onSubmit={handleSaveCorrection} className="space-y-4">
          <fieldset>
            <legend className="t-200 font-bold text-[var(--text-muted)] mb-1.5">Status baru</legend>
            <div className="grid grid-cols-3 gap-2">
              {["izin", "sakit", "alpa"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setNewStatus(st)}
                  aria-pressed={newStatus === st}
                  className={`py-3 rounded-2xl t-300 font-bold uppercase cursor-pointer ${newStatus === st ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"}`}
                >
                  {st}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="correction-reason" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Alasan koreksi <span className="fg-danger">*</span>
            </label>
            <textarea
              id="correction-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: surat dokter menyusul, siswa mengikuti lomba"
              data-autofocus
              className="w-full glass-input rounded-2xl p-3 t-300"
            />
            {reasonError && (
              <p role="alert" className="badge badge-danger mt-2">
                {reasonError}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setCorrectModal(null)} className="btn btn-ghost flex-1">
              Batal
            </button>
            <button type="submit" className="btn btn-primary flex-1">
              Simpan koreksi
            </button>
          </div>
        </form>
      </Dialog>
    </AppShell>
  );
}
