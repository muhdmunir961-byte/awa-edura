import React, { useMemo, useState } from "react";
import Dialog from "./Dialog";
import Icon from "./Icon";
import GlassSelect from "./GlassSelect";
import { StudentPortrait } from "./StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { studentStats, ATT_STATUSES } from "../lib/studentProfile";
import { api, settle } from "../lib/api";

const SUBJECTS = ["Matematika", "Bahasa Indonesia", "IPA", "IPS", "Pendidikan Pancasila", "Seni Budaya", "PJOK"];
const STATUS_LABEL = { hadir: "Hadir", terlambat: "Terlambat", izin: "Izin", sakit: "Sakit", alpa: "Alpa" };

/** One sheet showing a student's full profile, stats and quick data entry. */
export default function StudentDetailSheet({ student, open, onClose, canScore = false, canAttendance = false, canMerit = false }) {
  const { students, history, assessments, merits, tasks, taskSubmissions, leaveLetters, saveAssessment, correctAttendance, awardMerit, toast, user } = useEdura();
  const [tab, setTab] = useState("ringkasan");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [score, setScore] = useState("");
  const [note, setNote] = useState("");
  const [attStatus, setAttStatus] = useState("hadir");
  const [attReason, setAttReason] = useState("");
  const [meritPoints, setMeritPoints] = useState("10");
  const [meritReason, setMeritReason] = useState("");

  const live = students.find((s) => s.id === student?.id) || student;
  const stats = useMemo(
    () => studentStats(live, { history, assessments, merits, tasks, taskSubmissions, leaveLetters }),
    [live, history, assessments, merits, tasks, taskSubmissions, leaveLetters]
  );
  if (!live || !stats) return null;
  const idx = students.findIndex((s) => s.id === live.id);

  const submitScore = (e) => {
    e.preventDefault();
    const n = Number(score);
    if (!Number.isFinite(n) || n < 0 || n > 100) return toast("Nilai harus 0–100.", "warn");
    saveAssessment({ type: "siswa", studentId: live.id, subject, score: n, note: note.trim() });
    setScore("");
    setNote("");
    toast(`Nilai ${subject} untuk ${live.name} disimpan.`, "ok");
  };

  const submitAttendance = (e) => {
    e.preventDefault();
    if (!attReason.trim()) return toast("Tulis alasan singkat koreksi.", "warn");
    if (correctAttendance(live.id, attStatus, attReason.trim())) {
      setAttReason("");
      setTab("ringkasan");
    }
  };

  const submitMerit = (e) => {
    e.preventDefault();
    const pts = Number(meritPoints);
    if (!Number.isFinite(pts) || pts <= 0) return toast("Poin merit harus lebih dari 0.", "warn");
    awardMerit(live.id, { reason: meritReason.trim() || "Apresiasi dari sekolah", points: pts });
    setMeritReason("");
    toast(`+${pts} merit untuk ${live.name}.`, "ok");
  };

  const tabs = [
    { id: "ringkasan", label: "Ringkasan" },
    { id: "nilai", label: `Nilai (${stats.scoreCount})` },
    { id: "tugas", label: `Tugas (${stats.submittedCount}/${stats.classTasks.length})` },
    { id: "kehadiran", label: "Kehadiran & merit" },
  ];

  return (
    <Dialog open={open} onClose={onClose} title={live.name} description={`Kelas ${live.classId}${live.qrCode ? ` · QR ${live.qrCode}` : ""}`} width={580} sheet>
      <div className="space-y-3">
        <div className="flex items-center gap-3 glass-tile p-3">
          <StudentPortrait index={idx} name={live.name} photoUrl={live.photoUrl} className="w-14 h-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="t-300 font-extrabold truncate">{live.name}</p>
            <p className="t-200 text-[var(--text-muted)] truncate">
              {live.guardian?.name || "Wali belum ada"} ({live.guardian?.relation || "-"}) · {live.guardian?.phone || "-"}
            </p>
          </div>
          <span className={`badge ${live.status === "aktif" ? "badge-ok" : "badge-muted"}`}>{live.status}</span>
        </div>
        {["owner", "edura_admin", "admin"].includes(user?.role) && (
          <button
            type="button"
            onClick={async () => {
              const res = await settle(api.studentExport(live.id));
              if (!res.ok || !res.data?.ok) return toast("Gagal mengekspor data siswa.", "danger");
              const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `edura-data-${live.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.json`;
              a.click();
              URL.revokeObjectURL(url);
              toast("Data siswa diekspor (JSON).", "ok");
            }}
            className="btn btn-ghost btn-sm w-fit"
          >
            <Icon name="download" size={13} /> Ekspor data siswa
          </button>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="glass-tile p-3 text-center">
            <div className="t-500 font-extrabold num fg-ok">{stats.attendanceRate}%</div>
            <div className="t-100 text-[var(--text-muted)]">Kehadiran ({stats.presentDays}/{stats.totalDays})</div>
          </div>
          <div className="glass-tile p-3 text-center">
            <div className="t-500 font-extrabold num">{stats.avgScore || "-"}</div>
            <div className="t-100 text-[var(--text-muted)]">Rata-rata nilai</div>
          </div>
          <div className="glass-tile p-3 text-center">
            <div className="t-500 font-extrabold num fg-info">{stats.meritPoints}</div>
            <div className="t-100 text-[var(--text-muted)]">Poin merit</div>
          </div>
          <div className="glass-tile p-3 text-center">
            <div className="t-500 font-extrabold num">{stats.taskAvg ?? "-"}</div>
            <div className="t-100 text-[var(--text-muted)]">Rata-rata tugas</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Bagian detail siswa">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className={`px-3.5 py-2 rounded-full t-200 font-bold cursor-pointer ${tab === x.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"}`}
            >
              {x.label}
            </button>
          ))}
        </div>

        {tab === "ringkasan" && (
          <div className="space-y-2.5">
            <div className="glass-tile p-3 space-y-1.5">
              <span className="t-200 font-bold block">Kehadiran per status</span>
              <div className="flex flex-wrap gap-1.5">
                {ATT_STATUSES.map((st) => (
                  <span key={st} className="badge badge-muted num">{STATUS_LABEL[st]} {stats.counts[st]}</span>
                ))}
              </div>
              {stats.lastAttendance && (
                <p className="t-100 text-[var(--text-muted)]">
                  Terakhir: {stats.lastAttendance.date} · {STATUS_LABEL[stats.lastAttendance.status] || stats.lastAttendance.status}
                </p>
              )}
            </div>
            <div className="glass-tile p-3 space-y-1">
              <span className="t-200 font-bold block">Tugas kelas {live.classId} ({stats.classTasks.length})</span>
              {stats.classTasks.length === 0 ? (
                <p className="t-200 text-[var(--text-muted)]">Belum ada tugas.</p>
              ) : (
                stats.classTasks.slice(0, 6).map((tk) => {
                  const sub = stats.submissions.find((s) => s.taskId === tk.id);
                  return (
                    <div key={tk.id} className="flex items-center justify-between gap-2 py-1 border-b border-[var(--border-inset)] last:border-none">
                      <span className="min-w-0 t-200 truncate">
                        {tk.subject} — {tk.title}
                      </span>
                      <span className={`badge shrink-0 ${sub ? "badge-ok" : "badge-warn"}`}>
                        {sub ? (sub.score !== null && sub.score !== undefined ? `Nilai ${sub.score}` : "Terkumpul") : "Belum"}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === "nilai" && (
          <div className="space-y-3">
            {stats.scores.length === 0 ? (
              <p className="glass-tile p-4 text-center t-200 text-[var(--text-muted)]">Belum ada nilai.</p>
            ) : (
              <div className="space-y-1.5">
                {stats.scores.map((a) => (
                  <div key={a.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 t-200">
                      <strong className="block truncate">{a.subject}</strong>
                      {a.note ? <span className="t-100 text-[var(--text-muted)] block truncate">{a.note}</span> : null}
                    </span>
                    <span className="num t-400 font-extrabold">{a.score}</span>
                  </div>
                ))}
              </div>
            )}
            {canScore && (
              <form onSubmit={submitScore} className="glass-tile p-3 space-y-2.5">
                <span className="t-200 font-bold block">Tambah / perbarui nilai</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2 sm:col-span-1">
                    <GlassSelect value={subject} onChange={setSubject} ariaLabel="Mata pelajaran" options={SUBJECTS} className="w-full" />
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    inputMode="numeric"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder="Nilai 0–100"
                    aria-label="Nilai"
                    className="glass-input rounded-2xl px-3.5 py-2.5 t-300 num w-full"
                  />
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan (opsional)"
                  aria-label="Catatan nilai"
                  className="glass-input rounded-2xl px-3.5 py-2.5 t-300 w-full"
                />
                <button type="submit" className="btn btn-primary btn-sm w-full">Simpan nilai</button>
              </form>
            )}
          </div>
        )}

        {tab === "tugas" && (
          <div className="space-y-2">
            {stats.classTasks.length === 0 ? (
              <p className="glass-tile p-4 text-center t-200 text-[var(--text-muted)]">Belum ada tugas untuk kelas ini.</p>
            ) : (
              stats.classTasks.map((tk) => {
                const sub = stats.submissions.find((s) => s.taskId === tk.id);
                return (
                  <div key={tk.id} className="glass-tile p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="t-200 font-bold truncate">{tk.subject} — {tk.title}</span>
                      <span className={`badge shrink-0 ${sub ? (sub.status === "perlu_perbaikan" ? "badge-warn" : "badge-ok") : "badge-muted"}`}>
                        {sub ? (sub.status === "dinilai" ? `Nilai ${sub.score}` : sub.status === "perlu_perbaikan" ? "Perlu perbaiki" : "Terkumpul") : "Belum kumpul"}
                      </span>
                    </div>
                    <p className="t-100 text-[var(--text-muted)]">Batas: {tk.dueDate || "-"}</p>
                    {sub?.note && <p className="t-200 text-[var(--text-muted)]">Jawaban: {sub.note}</p>}
                    {sub?.feedback && <p className="t-200 fg-info">Catatan guru: {sub.feedback}</p>}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "kehadiran" && (
          <div className="space-y-3">
            {canAttendance && (
              <form onSubmit={submitAttendance} className="glass-tile p-3 space-y-2.5">
                <span className="t-200 font-bold block">Catat / koreksi kehadiran hari ini</span>
                <div className="flex flex-wrap gap-1.5">
                  {ATT_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setAttStatus(st)}
                      aria-pressed={attStatus === st}
                      className={`btn btn-sm ${attStatus === st ? "btn-primary" : "btn-ghost"}`}
                    >
                      {STATUS_LABEL[st]}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={attReason}
                  onChange={(e) => setAttReason(e.target.value)}
                  placeholder="Alasan koreksi (wajib)"
                  aria-label="Alasan koreksi kehadiran"
                  className="glass-input rounded-2xl px-3.5 py-2.5 t-300 w-full"
                />
                <button type="submit" className="btn btn-primary btn-sm w-full">Simpan kehadiran</button>
              </form>
            )}
            {canMerit && (
              <form onSubmit={submitMerit} className="glass-tile p-3 space-y-2.5">
                <span className="t-200 font-bold block">Beri merit / apresiasi</span>
                <div className="grid grid-cols-[90px_1fr] gap-2">
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={meritPoints}
                    onChange={(e) => setMeritPoints(e.target.value)}
                    aria-label="Poin merit"
                    className="glass-input rounded-2xl px-3.5 py-2.5 t-300 num w-full"
                  />
                  <input
                    type="text"
                    value={meritReason}
                    onChange={(e) => setMeritReason(e.target.value)}
                    placeholder="Alasan apresiasi"
                    aria-label="Alasan merit"
                    className="glass-input rounded-2xl px-3.5 py-2.5 t-300 w-full"
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm w-full">Simpan merit</button>
              </form>
            )}
            {stats.merits.length > 0 && (
              <div className="glass-tile p-3 space-y-1">
                <span className="t-200 font-bold block">Riwayat merit</span>
                {stats.merits.slice(0, 6).map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 t-200 py-0.5">
                    <span className="min-w-0 truncate">{m.reason || "Apresiasi"}</span>
                    <span className="num font-bold fg-info shrink-0">+{m.points}</span>
                  </div>
                ))}
              </div>
            )}
            {stats.leaveLetters.length > 0 && (
              <div className="glass-tile p-3 space-y-1">
                <span className="t-200 font-bold block">Surat izin ({stats.leaveLetters.length})</span>
                {stats.leaveLetters.slice(0, 4).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-2 t-200 py-0.5">
                    <span className="min-w-0 truncate">{l.type || "Izin"} · {l.date || l.start_date || "-"}</span>
                    <span className="badge badge-muted shrink-0">{l.status || "menunggu"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
