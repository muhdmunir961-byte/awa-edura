import React, { useEffect, useMemo, useRef, useState } from "react";
import { BarChart, DonutChart } from "../components/AnalyticsCharts";
import { StudentPortrait } from "../components/StudentPortrait";
import SystemBroadcastModal from "../components/SystemBroadcastModal";
import GlassSelect from "../components/GlassSelect";
import Icon from "../components/Icon";
import { SkeletonChart } from "../components/Skeleton";
import { isoDate, useEdura } from "../store/eduraStore";
import { attendanceStats, donutSlices, gradeBars, schoolScoreAverage, teacherRatings, topStudents } from "../lib/stats";

export default function TvDisplayPage({ navigate }) {
  const { school, students, classes, history, tasks, tvAccounts, lang, setLang, infoPosts, leaveLetters, hydrating, user } = useEdura();
  const [activeTvId, setActiveTvId] = useState(tvAccounts[0]?.id || "");
  const pendingAutoToken = useRef(null);
  const [tokenInput, setTokenInput] = useState("");
  const [unlocked, setUnlocked] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlToken = (params.get("token") || "").trim().toUpperCase();
      if (!urlToken) return false;
      const match = tvAccounts.find((a) => a.token.toUpperCase() === urlToken && a.active);
      if (match) {
        pendingAutoToken.current = match.id;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });
  const [kiosk, setKiosk] = useState(() => new URLSearchParams(window.location.search).get("kiosk") === "1");
  const [gateError, setGateError] = useState("");
  const [clock, setClock] = useState(() => new Date());
  const [search, setSearch] = useState("");

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Auto-apply the token from ?token= once the accounts are hydrated
  useEffect(() => {
    if (pendingAutoToken.current) {
      const match = tvAccounts.find((a) => a.id === pendingAutoToken.current);
      if (match) setActiveTvId(match.id);
      pendingAutoToken.current = null;
    }
  }, [tvAccounts]);

  // Kiosk: try to go fullscreen and hide the header chrome
  useEffect(() => {
    if (!kiosk || !unlocked) return;
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, [kiosk, unlocked]);

  const currentTv = tvAccounts.find((x) => x.id === activeTvId) || tvAccounts[0];
  const today = history.filter((a) => a.date === isoDate());
  const stats = attendanceStats(today, students);
  const slices = donutSlices(stats);
  const bars = gradeBars(students, history);
  const top = topStudents(students, 5);
  const ratings = teacherRatings(classes.map((c) => ({ id: c.id, name: c.wali, role: c.name })), []);
  const schoolAvg = schoolScoreAverage(students);

  const todayTasks = useMemo(() => tasks.slice(0, 3), [tasks]);

  const unlock = (e) => {
    e.preventDefault();
    const clean = tokenInput.trim().toUpperCase();
    const match = tvAccounts.find((a) => a.token.toUpperCase() === clean && a.active);
    if (!match) {
      setGateError("Token tidak dikenali atau akun TV nonaktif.");
      return;
    }
    setActiveTvId(match.id);
    setUnlocked(true);
    setGateError("");
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] p-4 sm:p-6 relative">
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none flex items-center justify-center z-0 select-none"
      >
        <img src="/assets/awa-logo.svg" alt="" className="w-[460px] opacity-[0.03] grayscale" />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto space-y-4">
        <header className="glass-card px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <img src="/assets/sdn-cb-logo.svg" alt="" className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-ok">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)] live-dot" aria-hidden="true" /> TV sekolah · live
                </span>
                {currentTv && <span className="mono t-200 text-[var(--text-muted)]">{currentTv.username}</span>}
              </div>
              <h1 className="t-600 font-extrabold tracking-tight truncate">{school.name}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlassSelect
              value={activeTvId}
              onChange={(v) => setActiveTvId(v)}
              className="w-56"
              ariaLabel="Pilih layar TV"
              options={tvAccounts.map((a) => ({ value: a.id, label: `${a.label} (${a.token})` }))}
            />
            <div className="luminous-hero px-4 py-2 rounded-2xl text-right">
              <div className="num t-500 font-extrabold leading-none">
                {clock.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Jakarta" })}
              </div>
              <div className="t-100 font-bold uppercase opacity-75">Batas masuk {school.entryCutoff}</div>
            </div>
            <button type="button" onClick={toggleFullscreen} className="btn btn-ghost btn-sm">
              <Icon name="tv" size={14} /> Fullscreen
            </button>
            <button
              type="button"
              onClick={() => setKiosk((v) => !v)}
              aria-pressed={kiosk}
              className={`btn btn-sm ${kiosk ? "btn-primary" : "btn-ghost"}`}
              title="Mode kiosk menyembunyikan kontrol dan mencoba layar penuh"
            >
              Kiosk
            </button>
            <button type="button" onClick={() => setLang(lang === "id" ? "en" : "id")} className="btn btn-ghost btn-sm">
              {lang.toUpperCase()}
            </button>
            {!kiosk && (
              <>
                <button type="button" onClick={() => navigate("/integrasi")} className="btn btn-ghost btn-sm">
                  Akun TV
                </button>
                <button type="button" onClick={() => navigate("/dashboard/admin")} className="btn btn-primary btn-sm">
                  Dashboard
                </button>
              </>
            )}
          </div>
        </header>

        {!unlocked ? (
          <form onSubmit={unlock} className="glass-card p-6 sm:p-8 max-w-md mx-auto text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full glass-tile grid place-items-center">
              <Icon name="tv" size={20} />
            </div>
            <h2 className="t-600 font-extrabold">Login layar TV sekolah</h2>
            <p className="t-300 text-[var(--text-muted)]">
              Masukkan token akun TV yang dibuat lewat bot Telegram {school.botUsername}. Token ada di menu Integrasi.
            </p>
            <div>
              <label htmlFor="tv-token" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5 text-left">
                Token TV
              </label>
              <input
                id="tv-token"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="TV-XXXX-0000"
                data-autofocus
                className="w-full glass-input rounded-2xl px-4 py-3 t-400 mono text-center"
              />
            </div>
            {gateError && (
              <p role="alert" className="badge badge-danger">
                <Icon name="alert" size={12} /> {gateError}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full">
              Aktifkan display TV
            </button>
            {["owner", "edura_admin", "admin"].includes(user?.role) && (
              <button
                type="button"
                onClick={() => {
                  setUnlocked(true);
                  setActiveTvId(currentTv?.id || "");
                }}
                className="t-200 font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer py-3 px-2 min-h-11"
              >
                Masuk sebagai pengelola (lewati token)
              </button>
            )}
          </form>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <section className="lg:col-span-4 glass-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="t-500 font-extrabold">Sudah absen hari ini</h2>
                  <span className="t-200 num fg-ok font-bold">{today.length} tercatat</span>
                </div>
                <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1 scroll-thin">
                  {today.length === 0 ? (
                    <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada yang tercatat hari ini.</p>
                  ) : (
                    today.map((att) => {
                      const stu = students.find((s) => s.id === att.studentId);
                      if (!stu) return null;
                      const idx = students.findIndex((s) => s.id === stu.id);
                      return (
                        <div key={att.id} className="glass-tile p-2.5 flex items-center gap-3">
                          <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-10 h-10 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="t-300 font-bold truncate">{stu.name}</div>
                            <div className="t-200 num text-[var(--text-muted)]">
                              Kelas {stu.classId} · {att.timeIn || "-"}
                            </div>
                          </div>
                          <span className={`badge shrink-0 ${att.status === "hadir" ? "badge-ok" : att.status === "terlambat" ? "badge-warn" : "badge-info"}`}>
                            {att.status === "terlambat" ? `Telat ${att.lateMinutes}m` : att.status}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="lg:col-span-4 space-y-4">
                <div className="glass-card p-5 space-y-3">
                  <h2 className="t-500 font-extrabold">Komposisi kehadiran</h2>
                  {hydrating ? (
                    <SkeletonChart variant="donut" />
                  ) : (
                    <DonutChart slices={slices} centerLabel="Masuk" centerValue={stats.masuk} emptyLabel="Belum ada data hari ini" />
                  )}
                </div>

                <div className="glass-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="t-500 font-extrabold">Kehadiran jenjang 1–6</h2>
                    <span className="t-200 num text-[var(--text-muted)]">
                      Rata-rata sekolah: {schoolAvg === null ? "belum ada" : schoolAvg}
                    </span>
                  </div>
                  {hydrating ? <SkeletonChart variant="bar" /> : <BarChart items={bars} max={100} unit="%" height={130} emptyLabel="Belum ada siswa aktif" ariaLabel="Kehadiran per jenjang" />}
                </div>

                <div className="glass-card p-5 space-y-2.5">
                  <h2 className="t-500 font-extrabold">PR aktif</h2>
                  {todayTasks.length === 0 ? (
                    <p className="t-300 text-[var(--text-muted)]">Belum ada tugas aktif.</p>
                  ) : (
                    todayTasks.map((tk) => (
                      <div key={tk.id} className="glass-tile p-2.5 flex items-center justify-between gap-2 t-300">
                        <div className="truncate pr-2 min-w-0">
                          <strong>
                            {tk.classId} · {tk.subject}:
                          </strong>{" "}
                          {tk.title}
                        </div>
                        <span className="t-200 fg-ok font-bold shrink-0">{String(tk.dueDate).split(",")[0]}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="lg:col-span-4 space-y-4">
                <div className="glass-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="t-500 font-extrabold">Top pelajar</h2>
                    <span className="badge badge-warn">Prestasi</span>
                  </div>
                  {top.length === 0 ? (
                    <p className="t-300 text-[var(--text-muted)]">Belum ada nilai tersimpan.</p>
                  ) : (
                    <div className="space-y-2">
                      {top.map((stu, rank) => {
                        const origIdx = students.findIndex((s) => s.id === stu.id);
                        return (
                          <div key={stu.id} className="glass-tile p-2.5 flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] t-200 font-extrabold grid place-items-center shrink-0">
                              {rank + 1}
                            </span>
                            <StudentPortrait index={origIdx} name={stu.name} className="w-9 h-9 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="t-300 font-bold truncate">{stu.name}</div>
                              <div className="t-200 text-[var(--text-muted)]">Kelas {stu.classId}</div>
                            </div>
                            <span className="num t-400 font-extrabold fg-ok">{stu.score}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="glass-card p-5 space-y-3">
                  <h2 className="t-500 font-extrabold">Wali kelas &amp; rombel</h2>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 scroll-thin">
                    {ratings.slice(0, 6).map((c) => (
                      <div key={c.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="t-300 font-bold truncate">{c.name}</div>
                          <div className="t-200 text-[var(--text-muted)]">{c.role}</div>
                        </div>
                        <span className="badge badge-muted shrink-0 num">
                          {students.filter((s) => s.classId === c.id && s.status === "aktif").length} siswa
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <section className="lg:col-span-5 glass-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="t-500 font-extrabold">Info &amp; event sekolah</h2>
                  <button type="button" onClick={() => navigate("/info")} className="btn btn-ghost btn-sm">
                    Semua info
                  </button>
                </div>
                <div className="space-y-2">
                  {infoPosts.slice(0, 3).map((p) => (
                    <div key={p.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="t-300 font-bold truncate">{p.title}</div>
                        <div className="t-200 text-[var(--text-muted)]">
                          {p.category} · {p.date}
                        </div>
                      </div>
                      <span className="t-200 fg-ok font-bold shrink-0">{p.channel}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="lg:col-span-4 glass-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="t-500 font-extrabold">Surat izin &amp; sakit</h2>
                  <button type="button" onClick={() => navigate("/info")} className="btn btn-ghost btn-sm">
                    Kelola
                  </button>
                </div>
                <div className="space-y-2">
                  {leaveLetters.length === 0 && <p className="t-300 text-[var(--text-muted)]">Belum ada surat.</p>}
                  {leaveLetters.slice(0, 3).map((lv) => {
                    const stu = students.find((s) => s.id === lv.studentId);
                    return (
                      <div key={lv.id} className="glass-tile p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="t-300 font-bold truncate">{stu?.name || "Siswa"}</div>
                          <div className="t-200 text-[var(--text-muted)]">
                            {lv.type} · {lv.date}
                          </div>
                        </div>
                        <span className={`badge shrink-0 ${lv.status === "disetujui" ? "badge-ok" : "badge-warn"}`}>{lv.status}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="lg:col-span-3 glass-card p-5 space-y-3">
                <h2 className="t-500 font-extrabold">Cari &amp; aksi cepat</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (search.trim()) window.open(`https://www.google.com/search?q=${encodeURIComponent(search)}`, "_blank", "noopener");
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari di web"
                    aria-label="Cari di web"
                    className="flex-1 glass-input rounded-full px-3.5 py-2 t-200 min-w-0"
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    Cari
                  </button>
                </form>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { to: "/edura-canvas", label: "Canvas AI", icon: "sparkles" },
                    { to: "/integrasi", label: "Bot Telegram", icon: "bot" },
                    { to: "/kelas", label: "Kelas", icon: "book" },
                    { to: "/penilaian", label: "Penilaian", icon: "chart" },
                  ].map((b) => (
                    <button key={b.to} type="button" onClick={() => navigate(b.to)} className="glass-tile p-2.5 rounded-xl t-200 font-bold cursor-pointer btn-slide flex items-center gap-1.5">
                      <Icon name={b.icon} size={13} /> {b.label}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        <footer className="flex items-center justify-center gap-2 t-200 text-[var(--text-muted)] pt-2">
          <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-4 h-4 shrink-0 opacity-70" />
          <span>
            Powered by <strong className="text-[var(--text-main)]">EDURA</strong> · PT AWA Teknologi Indonesia
          </span>
        </footer>
      </div>
      <SystemBroadcastModal />
    </div>
  );
}
