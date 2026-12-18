import React, { useEffect, useState } from "react";
import { AttendancePieChart, PastelPillBarChart } from "../components/AnalyticsCharts";
import { StudentPortrait } from "../components/StudentPortrait";
import SystemBroadcastModal from "../components/SystemBroadcastModal";
import GlassSelect from "../components/GlassSelect";
import { useEdura } from "../store/eduraStore";

export default function TvDisplayPage({ navigate }) {
  const { school, students, classes, attendance, tasks, tvAccounts, lang, setLang, infoPosts, leaveLetters, createTask, saveAssessment, addTeacher, toast } = useEdura();
  const [search, setSearch] = useState("");
  const [taskForm, setTaskForm] = useState({ classId: "6A", subject: "Matematika", title: "", dueDate: "Besok, 06.30 WIB" });
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [activeTvId, setActiveTvId] = useState(tvAccounts[0]?.id || "tv-1");
  const [unlocked, setUnlocked] = useState(true);
  const [tokenInput, setTokenInput] = useState(tvAccounts[0]?.token || "");
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const currentTv = tvAccounts.find((x) => x.id === activeTvId) || tvAccounts[0];
  const activeStudents = students.filter((s) => s.status === "aktif");
  const hadir = attendance.filter((a) => a.status === "hadir").length;
  const terlambat = attendance.filter((a) => a.status === "terlambat").length;
  const izinSakit = attendance.filter((a) => a.status === "izin" || a.status === "sakit" || a.status === "alpa").length;
  const belum = Math.max(0, activeStudents.length - attendance.length);

  const pieSlices = [
    { label: "Hadir", value: hadir, color: "#86EFAC" },
    { label: "Terlambat", value: terlambat, color: "#FDE68A" },
    { label: "Izin/Sakit", value: izinSakit, color: "#BFDBFE" },
    { label: "Belum", value: belum, color: "#FBCFE8" },
  ];

  const gradeBars = [1, 2, 3, 4, 5, 6].map((g) => {
    const gs = activeStudents.filter((s) => s.classId.startsWith(String(g)));
    const ga = gs.filter((s) => attendance.some((a) => a.studentId === s.id));
    return { label: `Kls ${g}`, pct: gs.length ? Math.max(25, Math.round((ga.length / gs.length) * 100)) : 90 };
  });

  const topStudents = [...activeStudents].sort((a, b) => (b.scoreAvg || 0) - (a.scoreAvg || 0)).slice(0, 5);
  const topTeachers = [...classes].sort((a, b) => b.rating - a.rating).slice(0, 5);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] p-4 sm:p-6 relative">
      {/* Static non-moving AWA watermark */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none flex items-center justify-center z-0">
        <img src="/assets/awa-logo.svg" alt="" className="w-[460px] opacity-[0.03] grayscale" />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto space-y-4">
        {/* Widescreen TV Top Bar */}
        <header className="glass-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img src="/assets/sdn-cb-logo.svg" alt={school.name} className="w-12 h-12" />
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                  TV BANTUAN KERAJAAN · LIVE SYNC
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">{currentTv?.username}</span>
              </div>
              <h1 className="text-[20px] sm:text-[24px] font-extrabold tracking-tight">{school.name}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <GlassSelect
              value={activeTvId}
              onChange={(v) => setActiveTvId(v)}
              className="w-56"
              options={tvAccounts.map((a) => ({ value: a.id, label: `${a.label} (${a.token})` }))}
            />
            <div className="luminous-hero px-4 py-2 rounded-2xl text-right">
              <div className="text-[20px] font-extrabold tabular-nums leading-none">
                {clock.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </div>
              <div className="text-[10px] font-bold uppercase opacity-75">Batas Masuk {school.entryCutoff}</div>
            </div>
            <button type="button" onClick={toggleFullscreen} className="glass-tile px-3.5 py-2.5 rounded-full text-[12px] font-bold cursor-pointer">
              Fullscreen
            </button>
            <button type="button" onClick={() => setLang(lang === "id" ? "en" : "id")} className="glass-tile px-3 py-2.5 rounded-full text-[12px] font-bold cursor-pointer">
              {lang.toUpperCase()}
            </button>
            <button type="button" onClick={() => navigate("/integrasi")} className="glass-tile px-3.5 py-2.5 rounded-full text-[12px] font-bold cursor-pointer">
              Akun TV (Bot)
            </button>
            <button type="button" onClick={() => navigate("/dashboard/admin")} className="bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2.5 rounded-full text-[12px] font-extrabold cursor-pointer">
              Dashboard
            </button>
          </div>
        </header>

        {!unlocked ? (
          <div className="glass-card p-8 max-w-md mx-auto text-center space-y-4">
            <h2 className="text-[18px] font-extrabold">Login Layar TV Sekolah</h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">Masukkan token akun TV yang dibuat lewat Bot Telegram {school.botUsername}</p>
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="w-full glass-input rounded-2xl px-4 py-3 text-center font-mono font-bold"
            />
            <button type="button" onClick={() => setUnlocked(true)} className="w-full bg-[var(--accent)] text-[var(--accent-ink)] py-3 rounded-full font-extrabold cursor-pointer">
              Aktifkan Display TV
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Col 1: Live Attendance Feed (Siapa Sudah Absen) */}
            <section className="lg:col-span-4 glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-extrabold">Siapa Sudah Absen Hari Ini</h2>
                <span className="text-[11px] font-bold text-emerald-400">{attendance.length} Tercatat</span>
              </div>
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {attendance.map((att) => {
                  const stu = students.find((s) => s.id === att.studentId);
                  if (!stu) return null;
                  const idx = students.findIndex((s) => s.id === stu.id);
                  return (
                    <div key={att.id} className="glass-tile p-2.5 flex items-center gap-3">
                      <StudentPortrait index={idx} name={stu.name} className="w-10 h-10 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold truncate">{stu.name}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Kelas {stu.classId} · {att.timeIn || "-"}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                          att.status === "hadir"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : att.status === "terlambat"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-sky-500/20 text-sky-300"
                        }`}
                      >
                        {att.status === "terlambat" ? `Telat ${att.lateMinutes}m` : att.status.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Col 2: Charts + PR + IPK / Penilaian Preview */}
            <section className="lg:col-span-4 space-y-4">
              <div className="glass-card p-5 space-y-3">
                <h2 className="text-[16px] font-extrabold">Statistik Kerja &amp; Kehadiran</h2>
                <AttendancePieChart slices={pieSlices} centerLabel="Hadir" centerValue={hadir + terlambat} />
              </div>

              <div className="glass-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold">Kehadiran Jenjang 1–6</h2>
                  <span className="text-[10.5px] font-bold text-[var(--text-muted)]">IPK Rata² Sekolah: 3.74</span>
                </div>
                <PastelPillBarChart items={gradeBars} />
              </div>

              <div className="glass-card p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold">PR &amp; Penilaian Aktif</h2>
                  <span className="text-[10px] glass-tile px-2 py-0.5 rounded-full">Preview Penilaian</span>
                </div>
                {tasks.slice(0, 3).map((tk) => (
                  <div key={tk.id} className="glass-tile p-2.5 flex items-center justify-between text-[12px]">
                    <div className="truncate pr-2">
                      <strong>{tk.classId} · {tk.subject}:</strong> {tk.title}
                    </div>
                    <span className="text-[10.5px] text-emerald-300 font-bold shrink-0">{tk.dueDate.split(",")[0]}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Col 3: Top Pelajar + Rating Guru */}
            <section className="lg:col-span-4 space-y-4">
              <div className="glass-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-extrabold">Top Pelajar &amp; Nilai Rata-rata</h2>
                  <span className="text-[10.5px] font-bold text-amber-300">Prestasi</span>
                </div>
                <div className="space-y-2">
                  {topStudents.map((stu, rank) => {
                    const origIdx = students.findIndex((s) => s.id === stu.id);
                    return (
                      <div key={stu.id} className="glass-tile p-2.5 flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {rank + 1}
                        </span>
                        <StudentPortrait index={origIdx} name={stu.name} className="w-9 h-9 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-bold truncate">{stu.name}</div>
                          <div className="text-[10.5px] text-[var(--text-muted)]">Kelas {stu.classId}</div>
                        </div>
                        <span className="text-[13px] font-extrabold text-emerald-300 tabular-nums">{stu.scoreAvg}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="glass-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-extrabold">Rating Guru &amp; Wali Kelas</h2>
                  <span className="text-[10.5px] font-bold text-[var(--text-muted)]">Respon &amp; Disiplin</span>
                </div>
                <div className="space-y-2">
                  {topTeachers.map((c) => (
                    <div key={c.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-bold truncate">{c.wali}</div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">{c.name}</div>
                      </div>
                      <span className="bg-amber-400/20 text-amber-300 text-[11.5px] font-extrabold px-2.5 py-1 rounded-full shrink-0">
                        {c.rating.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

          {/* Bottom band: Info Sekolah, Surat Izin, Tugas Cepat */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-5 glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-extrabold">Info &amp; Event Sekolah</h2>
                <button type="button" onClick={() => navigate("/info")} className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer btn-slide">Semua Info</button>
              </div>
              <div className="space-y-2">
                {infoPosts.slice(0, 3).map((p) => (
                  <div key={p.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold truncate">{p.title}</div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">{p.category} · {p.date}</div>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-300 shrink-0">{p.channel}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-4 glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-extrabold">Surat Izin &amp; Sakit</h2>
                <button type="button" onClick={() => navigate("/info")} className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer btn-slide">Kelola</button>
              </div>
              <div className="space-y-2">
                {leaveLetters.slice(0, 3).map((lv) => {
                  const stu = students.find((s) => s.id === lv.studentId);
                  return (
                    <div key={lv.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-bold truncate">{stu?.name || "Siswa"}</div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">{lv.type} · {lv.date}</div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${lv.status === "disetujui" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>{lv.status}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-3 glass-card p-5 space-y-3">
              <h2 className="text-[16px] font-extrabold">Cari &amp; Aksi Cepat</h2>
              <form
                onSubmit={(e) => { e.preventDefault(); if (search.trim()) window.open(`https://www.google.com/search?q=${encodeURIComponent(search)}`, "_blank", "noopener"); }}
                className="flex gap-2"
              >
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari di web" className="flex-1 glass-input rounded-full px-3.5 py-2 text-[11.5px]" />
                <button type="submit" className="px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-extrabold cursor-pointer btn-slide">Cari</button>
              </form>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => navigate("/edura-canvas")} className="glass-tile p-2.5 rounded-xl text-[11.5px] font-bold cursor-pointer btn-slide">Canvas AI</button>
                <button type="button" onClick={() => navigate("/integrasi")} className="glass-tile p-2.5 rounded-xl text-[11.5px] font-bold cursor-pointer btn-slide">Bot Telegram</button>
                <button type="button" onClick={() => navigate("/kelas")} className="glass-tile p-2.5 rounded-xl text-[11.5px] font-bold cursor-pointer btn-slide">Kelas</button>
                <button type="button" onClick={() => navigate("/penilaian")} className="glass-tile p-2.5 rounded-xl text-[11.5px] font-bold cursor-pointer btn-slide">Penilaian</button>
              </div>
            </section>
          </div>

        <footer className="flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)] pt-2">
          <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>Powered by <strong className="text-[var(--text-main)]">EDURA</strong> | PT AWA Teknologi Indonesia</span>
        </footer>
      </div>
      <SystemBroadcastModal />
    </div>
  );
}
