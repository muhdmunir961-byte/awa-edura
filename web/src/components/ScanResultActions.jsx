import React, { useMemo, useState } from "react";
import Icon from "./Icon";
import { StudentPortrait } from "./StudentPortrait";
import { isoDate, minutesOfDay, minutesToHHMM, useEdura } from "../store/eduraStore";
import { scheduleState } from "../lib/schedule";
import { useT } from "../i18n/translations";

/* Consolidated actions shown right after a QR scan succeeds.
   One panel instead of scattered buttons:
   - attendance status (masuk / pulang) with a single primary action when relevant
   - register to an active Event/Aktiviti
   - give Apresiasi/Merit
   - "Lagi apa sekarang" summary
   - emergency info to the guardian (write roles) */

const MERIT_PRESETS = [
  { reason: "Membantu guru", points: 10, badge: "Bintang Bantu" },
  { reason: "Kerja bakti kelas", points: 10, badge: "Bintang Kerja Sama" },
  { reason: "Berprestasi", points: 20, badge: "Bintang Prestasi" },
  { reason: "Disiplin & rapi", points: 5, badge: "Bintang Disiplin" },
];

export default function ScanResultActions({ scan, onDone }) {
  const {
    lang,
    students,
    classes,
    history,
    activities,
    school,
    merits,
    user,
    scanActivity,
    awardMerit,
    sendEmergencyAlert,
    scanQr,
    toast,
  } = useEdura();
  const t = useT(lang);
  const [tab, setTab] = useState("ringkas");
  const [pickedActivity, setPickedActivity] = useState("");
  const [pickedMerit, setPickedMerit] = useState(MERIT_PRESETS[0].reason);
  const [emergency, setEmergency] = useState("");
  const [busy, setBusy] = useState(false);

  const student = scan?.student;
  const role = user?.role || "";
  const canWrite = ["owner", "edura_admin", "admin", "wali", "tutor"].includes(role);
  const canAttendance = ["owner", "edura_admin", "admin", "wali", "scan", "tutor"].includes(role);

  const today = isoDate();
  const record = student ? history.find((a) => a.studentId === student.id && a.date === today) : null;
  const cls = student ? classes.find((c) => c.id === student.classId) : null;
  const autoState = scheduleState({
    nowMins: minutesOfDay(),
    schedule: { entryCutoff: school.entryCutoff, pulangStart: school.pulangStart, pulangEnd: school.pulangEnd },
    manualPulang: Boolean(cls?.pulangMode),
  });

  const activeActivities = useMemo(
    () =>
      activities.filter(
        (a) =>
          a.status === "aktif" &&
          (a.classScope === "ALL" || !a.classScope || a.classScope === student?.classId) &&
          (!a.date || a.date === today)
      ),
    [activities, student, today]
  );

  const studentMeritTotal = useMemo(
    () => (merits || []).filter((m) => m.studentId === student?.id).reduce((sum, m) => sum + (Number(m.points) || 0), 0),
    [merits, student]
  );

  if (!student) return null;

  const isLate = Number(scan.late) > 0;
  const modeLabel = scan.mode === "pulang" ? "Pulang" : scan.mode === "aktiviti" ? `Aktiviti: ${scan.activity?.title || "Sekolah"}` : isLate ? `Terlambat ${scan.late} menit` : "Hadir tepat waktu";
  const canMarkPulang = canAttendance && record?.timeIn && !record?.timeOut && scan.mode !== "pulang";
  const canMarkMasuk = canAttendance && !record;

  const markNow = () => {
    setBusy(true);
    // force the requested mode by passing the right time: use a small helper via scanQr when available
    const forced = canMarkPulang ? "pulang" : "masuk";
    const res = scanQr(student.qrCode || student.id, minutesOfDay(), { mode: forced });
    setBusy(false);
    if (res?.ok) toast(`${student.name}: ${res.mode === "pulang" ? "pulang" : "tercatat"} ${res.timeStr || ""}`, "ok");
  };

  const registerActivity = (id) => {
    if (!id) return;
    const res = scanActivity(id, student.qrCode || student.id, {});
    if (res?.ok) setPickedActivity("");
  };

  const giveMerit = () => {
    const preset = MERIT_PRESETS.find((m) => m.reason === pickedMerit) || MERIT_PRESETS[0];
    awardMerit(student.id, preset);
  };

  const sendEmergency = (e) => {
    e.preventDefault();
    if (!emergency.trim()) return;
    if (sendEmergencyAlert(student.id, emergency)) setEmergency("");
  };

  const tabs = [
    { id: "ringkas", label: "Ringkas", icon: "info" },
    ...(activeActivities.length ? [{ id: "event", label: "Event", icon: "calendar" }] : []),
    ...(canWrite ? [{ id: "apresiasi", label: "Apresiasi", icon: "sparkles" }] : []),
    ...(canWrite ? [{ id: "darurat", label: "Darurat", icon: "alert" }] : []),
  ];

  return (
    <div className="glass-card-strong p-4 space-y-3 anim-pop-in" role="region" aria-label={`Aksi untuk ${student.name}`}>
      {/* header */}
      <div className="flex items-start gap-3">
        <StudentPortrait index={students.findIndex((s) => s.id === student.id)} name={student.name} photoUrl={student.photoUrl} className="w-14 h-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className={`badge ${isLate ? "badge-warn" : scan.mode === "pulang" ? "badge-info" : "badge-ok"}`}>{modeLabel}</div>
          <div className="t-500 font-extrabold truncate mt-1">{student.name}</div>
          <div className="t-200 num text-[var(--text-muted)]">
            {student.classId} · {scan.timeStr || minutesToHHMM(minutesOfDay())}
            {studentMeritTotal > 0 ? ` · ${studentMeritTotal} merit` : ""}
          </div>
        </div>
        {onDone && (
          <button type="button" onClick={onDone} className="btn btn-ghost btn-sm shrink-0">
            Selesai
          </button>
        )}
      </div>

      {/* one primary attendance action, only when it makes sense */}
      {canMarkPulang && (
        <button type="button" disabled={busy} onClick={markNow} className="btn btn-primary w-full">
          <Icon name="logout" size={15} /> Catat pulang sekarang
        </button>
      )}
      {canMarkMasuk && autoState.id !== "belajar" && (
        <button type="button" disabled={busy} onClick={markNow} className="btn btn-ghost w-full">
          <Icon name="clock" size={15} /> Catat masuk (koreksi)
        </button>
      )}

      {/* tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Pilihan aksi">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            role="tab"
            aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className={`px-3 py-2 rounded-full t-200 font-bold cursor-pointer flex items-center gap-1.5 ${
              tab === tb.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
            }`}
          >
            <Icon name={tb.icon} size={13} /> {tb.label}
          </button>
        ))}
      </div>

      {tab === "ringkas" && (
        <div className="space-y-2 t-200">
          <div className="glass-tile p-3 space-y-1">
            <div className="font-extrabold t-300">Lagi apa sekarang?</div>
            <p className="text-[var(--text-muted)]">
              {autoState.id === "belajar"
                ? `Jam belajar — masuk ${school.entryCutoff}, pulang otomatis mulai ${school.pulangStart}.`
                : autoState.id === "pulang"
                ? `Mode pulang aktif sejak ${school.pulangStart}.`
                : autoState.label}
            </p>
            <p className="text-[var(--text-muted)]">
              {record?.timeIn ? `Masuk ${record.timeIn}` : "Belum scan masuk"} · {record?.timeOut ? `Pulang ${record.timeOut}` : "Belum pulang"}
            </p>
          </div>
          {activeActivities.length > 0 && (
            <div className="glass-tile p-3 space-y-1">
              <div className="font-extrabold t-300">Kegiatan berjalan</div>
              <ul className="space-y-1">
                {activeActivities.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{a.title}{a.startTime ? ` · ${a.startTime}` : ""}</span>
                    <button type="button" onClick={() => registerActivity(a.id)} className="btn btn-primary btn-sm shrink-0">
                      Daftar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === "event" && (
        <div className="space-y-2">
          <label htmlFor="scan-activity" className="t-200 font-bold text-[var(--text-muted)] block">
            Daftarkan {student.name.split(" ")[0]} ke kegiatan
          </label>
          <div className="flex flex-wrap gap-1.5">
            {activeActivities.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setPickedActivity(a.id)}
                aria-pressed={pickedActivity === a.id}
                className={`px-3 py-2 rounded-full t-200 font-bold cursor-pointer ${
                  pickedActivity === a.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                }`}
              >
                {a.title}
              </button>
            ))}
          </div>
          {activeActivities.length === 0 ? (
            <p className="t-200 text-[var(--text-muted)]">Belum ada kegiatan aktif hari ini. Buat di menu Aktiviti.</p>
          ) : (
            <button type="button" disabled={!pickedActivity} onClick={() => registerActivity(pickedActivity)} className="btn btn-primary w-full">
              <Icon name="check" size={15} /> Daftarkan sekarang
            </button>
          )}
        </div>
      )}

      {tab === "apresiasi" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {MERIT_PRESETS.map((m) => (
              <button
                key={m.reason}
                type="button"
                onClick={() => setPickedMerit(m.reason)}
                aria-pressed={pickedMerit === m.reason}
                className={`px-3 py-2 rounded-full t-200 font-bold cursor-pointer ${
                  pickedMerit === m.reason ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                }`}
              >
                {m.reason} (+{m.points})
              </button>
            ))}
          </div>
          <button type="button" onClick={giveMerit} className="btn btn-primary w-full">
            <Icon name="sparkles" size={15} /> Beri apresiasi
          </button>
        </div>
      )}

      {tab === "darurat" && (
        <form onSubmit={sendEmergency} className="space-y-2">
          <label htmlFor="scan-emergency" className="t-200 font-bold text-[var(--text-muted)] block">
            Info darurat ke wali {student.guardian?.name || student.name.split(" ")[0]}
          </label>
          <textarea
            id="scan-emergency"
            rows={2}
            value={emergency}
            onChange={(e) => setEmergency(e.target.value)}
            placeholder="Contoh: siswa sakit, mohon segera dijemput."
            className="w-full glass-input rounded-2xl p-3 t-300"
          />
          <button type="submit" className="btn btn-danger w-full">
            <Icon name="alert" size={15} /> Kirim info darurat
          </button>
        </form>
      )}
    </div>
  );
}
