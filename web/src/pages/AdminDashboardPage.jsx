import React from "react";
import AppShell from "../components/AppShell";
import { AttendancePieChart, PastelPillBarChart, TrendAreaChart } from "../components/AnalyticsCharts";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function AdminDashboardPage({ navigate }) {
  const { school, user, lang, students, classes, attendance, notifications, triggerSystemAlert } = useEdura();
  const t = useT(lang);

  const activeStudents = students.filter((s) => s.status === "aktif");
  const hadir = attendance.filter((a) => a.status === "hadir").length;
  const terlambat = attendance.filter((a) => a.status === "terlambat").length;
  const izinSakit = attendance.filter((a) => a.status === "izin" || a.status === "sakit" || a.status === "alpa").length;
  const belumScan = Math.max(0, activeStudents.length - attendance.length);

  const pieSlices = [
    { label: t("presentLabel"), value: hadir, color: "#86EFAC" },
    { label: t("lateLabel"), value: terlambat, color: "#FDE68A" },
    { label: "Izin / Sakit", value: izinSakit, color: "#BFDBFE" },
    { label: t("unscannedLabel"), value: belumScan, color: "#FBCFE8" },
  ];

  // Computed per-grade stats across all 12 classes (Grade 1-6)
  const gradeBars = [1, 2, 3, 4, 5, 6].map((g) => {
    const gradeStu = activeStudents.filter((s) => s.classId.startsWith(String(g)));
    const gradeAtt = gradeStu.filter((s) => attendance.some((a) => a.studentId === s.id && (a.status === "hadir" || a.status === "terlambat")));
    const pct = gradeStu.length ? Math.round((gradeAtt.length / gradeStu.length) * 100) : 92;
    return { label: `Kls ${g}`, pct: Math.max(25, pct) };
  });

  const trendPoints = [
    { label: "Sen", value: 93 },
    { label: "Sel", value: 96 },
    { label: "Rab", value: 91 },
    { label: "Kam", value: 95 },
    { label: "Jum", value: activeStudents.length ? Math.round(((hadir + terlambat) / activeStudents.length) * 100) : 94 },
  ];

  const recentCheckins = attendance.slice(0, 5).map((a) => ({
    att: a,
    stu: students.find((s) => s.id === a.studentId),
  }));

  return (
    <AppShell
      route="/dashboard/admin"
      navigate={navigate}
      title={t("dashboardAdminTitle")}
      subtitle={t("dashboardAdminSub")}
    >
      {/* Top Split Hero ala reference image: Luminous Frosted Greeting Card + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 luminous-hero p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-75">
                {school.name}
              </span>
              <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight leading-tight mt-0.5">
                {lang === "en" ? `Welcome, ${user.name}!` : `Selamat Datang, ${user.name}`}
              </h2>
            </div>
            <img src="/assets/sdn-cb-logo.svg" alt={school.shortName} className="w-12 h-12 shrink-0 drop-shadow-md" />
          </div>

          {/* Dark nested balance/attendance card inside luminous hero (exact anatomy of reference!) */}
          <div className="bg-[#0B0D11]/90 text-white rounded-[22px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-white/10">
            <div>
              <span className="text-[11px] text-slate-300 font-semibold block">
                {lang === "en" ? "Today's Recorded Presence" : "Kehadiran Tercatat Hari Ini"}
              </span>
              <div className="text-[30px] sm:text-[34px] font-extrabold tracking-tight tabular-nums leading-none mt-1">
                {hadir + terlambat} <span className="text-[14px] font-semibold text-slate-400">/ {activeStudents.length} sampel aktif</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate("/scan")}
                className="px-4 py-2.5 rounded-full bg-white text-[#0B0F17] text-[12px] font-extrabold cursor-pointer"
              >
                Scan QR
              </button>
              <button
                type="button"
                onClick={() => navigate("/tv")}
                className="px-4 py-2.5 rounded-full bg-white/15 text-white text-[12px] font-bold cursor-pointer"
              >
                TV Sekolah
              </button>
            </div>
          </div>
        </section>

        {/* Right: 3 Quick Action Tiles + Live Parent Confirmation */}
        <section className="lg:col-span-5 glass-card p-5 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/pengumuman")}
              className="glass-tile p-3.5 text-left flex flex-col justify-between min-h-[104px] cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full border border-[var(--glass-border)] flex items-center justify-center text-[13px] ml-auto">
                +
              </span>
              <div>
                <div className="text-[10.5px] text-[var(--text-muted)]">Buat</div>
                <div className="text-[13px] font-extrabold">Acara / PR</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate("/edura-canvas")}
              className="glass-tile p-3.5 text-left flex flex-col justify-between min-h-[104px] cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full border border-[var(--glass-border)] flex items-center justify-center text-[13px] ml-auto">
                
              </span>
              <div>
                <div className="text-[10.5px] text-[var(--text-muted)]">Bantu Soal</div>
                <div className="text-[13px] font-extrabold">Canvas AI</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerSystemAlert({
                  severity: "warning",
                  title: "Pemberitahuan Sistem Live",
                  message: "Pemantauan gerbang pagi aktif. Seluruh wali murid menerima notifikasi Telegram real-time.",
                })
              }
              className="glass-tile p-3.5 text-left flex flex-col justify-between min-h-[104px] cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full border border-[var(--glass-border)] flex items-center justify-center text-[13px] ml-auto">
                !
              </span>
              <div>
                <div className="text-[10.5px] text-[var(--text-muted)]">Owner</div>
                <div className="text-[13px] font-extrabold">Pop-up Live</div>
              </div>
            </button>
          </div>

          <div className="glass-tile p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-[var(--text-muted)]">{t("notifSentLabel")}</div>
              <div className="text-[16px] font-extrabold">
                {notifications.filter((n) => n.status === "terkirim").length} wali murid terkonfirmasi
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/notifikasi")}
              className="px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11.5px] font-bold cursor-pointer shrink-0"
            >
              Log
            </button>
          </div>
        </section>
      </div>

      {/* Rich Charts Row: Pie Chart + Pastel Pill Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-extrabold">Komposisi Kehadiran (Pie Chart)</h3>
            </div>
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full glass-tile">REAL-TIME</span>
          </div>
          <AttendancePieChart slices={pieSlices} centerLabel="Sampel" centerValue={activeStudents.length} />
        </section>

        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-extrabold">Kehadiran Per Jenjang (Kelas 1–6)</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate("/rekap")}
              className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
            >
              Export
            </button>
          </div>
          <PastelPillBarChart items={gradeBars} />
        </section>
      </div>

      {/* Trend + Live Parent Notification Feed + 12 Classes Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 glass-card p-5 space-y-4">
          <div>
            <h3 className="text-[15px] font-extrabold">Tren Kehadiran Mingguan</h3>
          </div>
          <TrendAreaChart points={trendPoints} />
        </section>

        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-extrabold">Siswa Sudah Absen &amp; Kabar Wali Murid</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate("/scan")}
              className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
            >
              Live Scan
            </button>
          </div>

          <div className="space-y-2">
            {recentCheckins.map(({ att, stu }) => {
              if (!stu) return null;
              const idx = students.findIndex((s) => s.id === stu.id);
              return (
                <div key={att.id} className="glass-tile p-2.5 flex items-center gap-3">
                  <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-10 h-10 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">{stu.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      Kelas {stu.classId} · Wali: {stu.guardian.name} ({stu.guardian.telegramLinked ? "Telegram Terkirim " : "Belum Taut"})
                    </div>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                      att.status === "hadir"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : att.status === "terlambat"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-sky-500/20 text-sky-300"
                    }`}
                  >
                    {att.status === "terlambat" ? `Telat ${att.lateMinutes}m` : `${att.status.toUpperCase()} ${att.timeIn || ""}`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* All 12 Classes Status Grid */}
      <section className="glass-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-extrabold">Status 12 Kelas (1A – 6B)</h3>
          <button
            type="button"
            onClick={() => navigate("/dashboard/wali-kelas")}
            className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
          >
            Kontrol Pulang
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {classes.map((c) => (
            <div key={c.id} className="glass-tile p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold">{c.name}</div>
                <div className="text-[10.5px] text-[var(--text-muted)] truncate">{c.wali}</div>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                  c.pulangMode ? "bg-sky-500/20 text-sky-300" : "bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {c.pulangMode ? "Pulang" : "Aktif"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
