import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import CameraQrScanner from "../components/CameraQrScanner";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";

const TIME_PRESETS = [
  { label: "06.20", mins: 6 * 60 + 20 },
  { label: "06.30", mins: 6 * 60 + 30 },
  { label: "06.35", mins: 6 * 60 + 35 },
  { label: "07.02", mins: 7 * 60 + 2 },
];

export default function ScanPage({ navigate }) {
  const { students, classes, attendance, scanQr, togglePulang } = useEdura();
  const [simMins, setSimMins] = useState(TIME_PRESETS[2].mins);
  const [qrInput, setQrInput] = useState("");
  const [lastScan, setLastScan] = useState(null);
  const [filterClass, setFilterClass] = useState("6A");
  const [showManual, setShowManual] = useState(false);

  const currentClass = classes.find((c) => c.id === filterClass);
  const classStudents = students.filter((s) => s.status === "aktif" && s.classId === filterClass);
  const classAttendance = attendance.filter((a) => students.find((s) => s.id === a.studentId)?.classId === filterClass);

  const handleCameraCode = (rawValue) => {
    const res = scanQr(rawValue.trim().toUpperCase(), simMins);
    if (res.ok) setLastScan(res);
  };

  const handleManual = (e) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    const res = scanQr(qrInput.trim().toUpperCase(), simMins);
    if (res.ok) {
      setLastScan(res);
      setQrInput("");
    }
  };

  const handleTap = (student) => {
    const res = scanQr(student.qrCode, simMins);
    if (res.ok) setLastScan(res);
  };

  return (
    <AppShell route="/scan" navigate={navigate} title="Scan Kartu">
      <section className="glass-card p-4 sm:p-5 space-y-4 anim-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <GlassSelect
              value={filterClass}
              onChange={setFilterClass}
              className="w-36"
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            <button
              type="button"
              onClick={() => togglePulang(filterClass)}
              className={`px-4 py-2.5 rounded-full text-[12px] font-bold cursor-pointer btn-slide ${
                currentClass?.pulangMode ? "bg-sky-500 text-white" : "bg-[var(--accent)] text-[var(--accent-ink)]"
              }`}
            >
              {currentClass?.pulangMode ? "Selesai Pulang" : "Mulai Pulang"}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">Jam</span>
            {TIME_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setSimMins(p.mins)}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold tabular-nums cursor-pointer transition ${
                  simMins === p.mins ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="space-y-3">
            <CameraQrScanner onCode={handleCameraCode} />

            {lastScan && (
              <div className="glass-card-strong p-4 flex items-center gap-3.5 anim-pop-in border border-emerald-400/30">
                <StudentPortrait
                  index={students.findIndex((s) => s.id === lastScan.student.id)}
                  name={lastScan.student.name}
                  className="w-14 h-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                    {lastScan.late > 0 ? `Terlambat ${lastScan.late} menit` : lastScan.mode === "pulang" ? "Pulang" : "Hadir"}
                  </div>
                  <div className="text-[15px] font-extrabold truncate">{lastScan.student.name}</div>
                  <div className="text-[11.5px] text-[var(--text-muted)]">
                    {lastScan.student.classId} · {lastScan.timeStr}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              className="text-[11.5px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              {showManual ? "Tutup input kode" : "Input kode manual"}
            </button>
            {showManual && (
              <form onSubmit={handleManual} className="flex gap-2 anim-slide-down">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="EDURA-9F2K-71A"
                  className="flex-1 glass-input rounded-full px-4 py-2.5 text-[12.5px] font-mono"
                />
                <button type="submit" className="bg-[var(--accent)] text-[var(--accent-ink)] rounded-full px-5 py-2.5 text-[12.5px] font-extrabold cursor-pointer btn-slide">
                  Proses
                </button>
              </form>
            )}
          </div>

          <div className="glass-tile p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-extrabold">{currentClass?.name || filterClass}</h3>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">{classAttendance.length}/{classStudents.length} tercatat</span>
            </div>
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {classStudents.length === 0 && (
                <div className="text-[12px] text-[var(--text-muted)] text-center py-4">Belum ada siswa di kelas ini.</div>
              )}
              {classStudents.map((stu) => {
                const idx = students.findIndex((s) => s.id === stu.id);
                const att = attendance.find((a) => a.studentId === stu.id);
                const done = currentClass?.pulangMode ? Boolean(att?.timeOut) : Boolean(att);
                return (
                  <div key={stu.id} className="glass-tile p-2.5 flex items-center gap-3">
                    <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-bold truncate">{stu.name}</div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">
                        {att ? `${att.status} · ${att.timeIn || "-"}` : "belum scan"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => handleTap(stu)}
                      className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-bold shrink-0 cursor-pointer btn-slide ${
                        done ? "opacity-40 glass-tile cursor-default" : "bg-[var(--accent)] text-[var(--accent-ink)]"
                      }`}
                    >
                      {att?.timeOut ? "Pulang" : done ? "Tercatat" : "Scan"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
