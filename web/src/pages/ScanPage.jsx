import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import CameraQrScanner from "../components/CameraQrScanner";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { isoDate, minutesOfDay, useEdura, minutesToHHMM } from "../store/eduraStore";
import { scheduleState, toMins } from "../lib/schedule";
import { useT } from "../i18n/translations";
import { classAttendanceRows } from "../lib/stats";

export default function ScanPage({ navigate }) {
  const { students, classes, history, scanQr, togglePulang, hydrating, lang, user, school } = useEdura();
  const t = useT(lang);
  const [filterClass, setFilterClass] = useState(() => {
    const preferred = user?.classId && classes.some((c) => c.id === user.classId) ? user.classId : null;
    if (preferred) return preferred;
    const withPending = classes.find((c) =>
      students.some((s) => s.classId === c.id && s.status === "aktif" && !history.some((a) => a.studentId === s.id && a.date === isoDate()))
    );
    return withPending?.id || classes[0]?.id || "6A";
  });
  const [qrInput, setQrInput] = useState("");
  const [lastScan, setLastScan] = useState(null);
  const [showManual, setShowManual] = useState(false);
  const [useManualTime, setUseManualTime] = useState(false);
  const [clock, setClock] = useState(() => minutesOfDay());

  useEffect(() => {
    const id = setInterval(() => setClock(minutesOfDay()), 20000);
    return () => clearInterval(id);
  }, []);

  const effectiveMins = useManualTime ? clock : minutesOfDay();
  const currentClass = classes.find((c) => c.id === filterClass);
  const autoState = scheduleState({
    nowMins: effectiveMins,
    schedule: { entryCutoff: school.entryCutoff, pulangStart: school.pulangStart, pulangEnd: school.pulangEnd },
    manualPulang: Boolean(currentClass?.pulangMode),
  });
  const pulangActive = autoState.id !== "belajar";
  const canTogglePulang = ["owner", "edura_admin", "admin", "wali"].includes(user?.role);
  const pulangStartMins = toMins(school.pulangStart);
  const nextPulangIn = pulangStartMins !== null && effectiveMins < pulangStartMins ? pulangStartMins - effectiveMins : null;
  const rows = classAttendanceRows(students.filter((s) => s.status === "aktif" && s.classId === filterClass), history);
  const doneCount = rows.filter((r) => r.record && (pulangActive ? r.record.timeOut : r.record)).length;

  const runScan = (code) => {
    const res = scanQr(code.trim().toUpperCase(), effectiveMins);
    if (res.ok) setLastScan(res);
  };

  const handleManual = (e) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    const res = scanQr(qrInput.trim().toUpperCase(), effectiveMins);
    if (res.ok) {
      setLastScan(res);
      setQrInput("");
    }
  };

  return (
    <AppShell
      route="/scan"
      navigate={navigate}
      title={t("scanTitle")}
      subtitle={t("scanSub")}
      actions={
        <span className="badge badge-accent num" title="Waktu pencatatan memakai jam device (WIB)">
          <Icon name="clock" size={12} /> {minutesToHHMM(effectiveMins)}
        </span>
      }
    >
      {user?.role === "scan" && (
        <p className="badge badge-muted">
          <Icon name="info" size={12} /> Peran Petugas Gerbang: catat kehadiran masuk/pulang sahaja — data kelas, siswa dan tetapan diurus admin sekolah.
        </p>
      )}
      <section className="glass-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <GlassSelect
              value={filterClass}
              onChange={setFilterClass}
              className="w-40"
              ariaLabel="Pilih kelas"
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            {canTogglePulang && (
              <button
                type="button"
                onClick={() => togglePulang(filterClass)}
                className={`btn btn-sm ${currentClass?.pulangMode ? "btn-ghost" : "btn-primary"}`}
              >
                <Icon name={currentClass?.pulangMode ? "logout" : "scan"} size={14} />
                {currentClass?.pulangMode ? "Selesai Pulang" : "Mulai Pulang"}
              </button>
            )}
            <span className={`badge ${pulangActive ? "badge-info" : "badge-ok"}`} title={pulangActive ? "Scan kini dicatat sebagai pulang" : "Scan dicatat sebagai masuk"}>
              {autoState.label}
            </span>
            {nextPulangIn !== null && (
              <span className="t-200 text-[var(--text-muted)] num">auto pulang {school.pulangStart}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="t-200 text-[var(--text-muted)]">{t("scanClock")}</span>
            <button
              type="button"
              onClick={() => setUseManualTime(false)}
              aria-pressed={!useManualTime}
              className={`px-3 py-2 rounded-full t-200 num font-bold cursor-pointer ${!useManualTime ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"}`}
            >
              {t("scanClockNow")}
            </button>
            <button
              type="button"
              onClick={() => setUseManualTime(true)}
              aria-pressed={useManualTime}
              className={`px-3 py-2 rounded-full t-200 num font-bold cursor-pointer ${useManualTime ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"}`}
              title="Koreksi waktu manual untuk kartu tertinggal"
            >
              {minutesToHHMM(clock)}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="space-y-3">
            <CameraQrScanner onCode={runScan} />

            {lastScan && (
              <div className="glass-card-strong p-4 flex items-center gap-3.5 anim-pop-in" style={{ borderColor: "var(--ok)" }} role="status">
                <StudentPortrait
                  index={students.findIndex((s) => s.id === lastScan.student.id)}
                  name={lastScan.student.name}
                  className="w-14 h-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className={`badge ${lastScan.late > 0 ? "badge-warn" : "badge-ok"}`}>
                    {lastScan.late > 0 ? `Terlambat ${lastScan.late} menit` : lastScan.mode === "pulang" ? "Pulang" : "Hadir"}
                  </div>
                  <div className="t-500 font-extrabold truncate mt-1">{lastScan.student.name}</div>
                  <div className="t-200 num text-[var(--text-muted)]">
                    {lastScan.student.classId} · {lastScan.timeStr}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              aria-expanded={showManual}
              className="t-200 font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer py-3 px-1 min-h-11 self-start"
            >
              {showManual ? t("scanManualClose") : t("scanManual")}
            </button>
            {showManual && (
              <form onSubmit={handleManual} className="flex gap-2 anim-slide-down">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="EDURA-XXXX-XXX"
                  aria-label="Kode QR"
                  className="flex-1 glass-input rounded-full px-4 py-2.5 t-300 mono min-w-0"
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  Proses
                </button>
              </form>
            )}
          </div>

          <div className="glass-tile p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="t-400 font-extrabold">{currentClass?.name || filterClass}</h3>
              <span className="t-200 num text-[var(--text-muted)]">
                {doneCount}/{rows.length} {t("classRecorded")}
              </span>
            </div>
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1 scroll-thin">
              {hydrating ? (
                <SkeletonList rows={4} />
              ) : rows.length === 0 ? (
                <div className="t-300 text-[var(--text-muted)] text-center py-6">Belum ada siswa aktif di kelas ini.</div>
              ) : (
                rows.map(({ student, record }) => {
                  const idx = students.findIndex((s) => s.id === student.id);
                  const done = pulangActive ? Boolean(record?.timeOut) : Boolean(record);
                  return (
                    <div key={student.id} className="glass-tile p-2.5 flex items-center gap-3">
                      <StudentPortrait index={idx} name={student.name} photoUrl={student.photoUrl} className="w-10 h-10 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="t-300 font-bold truncate">{student.name}</div>
                        <div className="t-200 num text-[var(--text-muted)]">
                          {record ? `${record.status} · ${record.timeIn || "-"}` : t("notYet")}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={done}
                        onClick={() => runScan(student.qrCode)}
                        className={`btn btn-sm shrink-0 ${done ? "btn-ghost" : "btn-primary"}`}
                        aria-label={`Catat ${student.name}`}
                      >
                        {record?.timeOut ? t("dismissed") : done ? t("recorded") : t("scanButton")}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
