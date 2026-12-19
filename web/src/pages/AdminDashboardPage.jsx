import React from "react";
import AppShell from "../components/AppShell";
import { BarChart, DonutChart, TrendChart } from "../components/AnalyticsCharts";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonChart, SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { isoDate, useEdura } from "../store/eduraStore";
import { useCountUp } from "../lib/useCountUp";
import { useT } from "../i18n/translations";
import { attendanceStats, classAttendanceRows, donutSlices, gradeBars, trendSeries } from "../lib/stats";
import DashboardHub from "../components/DashboardHub";
import { ROLE_ROUTES } from "../store/eduraStore";

export default function AdminDashboardPage({ navigate }) {
  const { school, user, lang, students, classes, history, notifications, triggerSystemAlert, hydrating, refresh } = useEdura();
  const t = useT(lang);

  const todayRows = history.filter((a) => a.date === isoDate());
  const todayStats = attendanceStats(todayRows, students);
  const slices = donutSlices(todayStats);
  const bars = gradeBars(students, history);
  const trend = trendSeries(students, history, 7);
  const recent = classAttendanceRows(students, history)
    .filter((r) => r.record)
    .slice(0, 6);
  const animatedMasuk = useCountUp(todayStats.masuk);

  return (
    <AppShell
      route="/dashboard/admin"
      navigate={navigate}
      title={t("dashboardAdminTitle")}
      subtitle={t("dashboardAdminSub")}
      actions={
        <button type="button" onClick={refresh} className="btn btn-ghost btn-sm">
          <Icon name="refresh" size={14} /> Segarkan
        </button>
      }
    >
      {["owner", "edura_admin"].includes(user.role) && (classes.length === 0 || students.length === 0) && (
        <section className="glass-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="t-400 font-extrabold">Siapkan sekolah dalam 5 langkah</h2>
            <p className="t-200 text-[var(--text-muted)]">Identitas sekolah, kelas, siswa + akun wali, akun staf, dan galeri login — semuanya dalam satu wizard.</p>
          </div>
          <button type="button" onClick={() => navigate("/mulai")} className="btn btn-primary btn-sm">
            <Icon name="sparkles" size={14} /> Buka wizard persediaan
          </button>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Signature element: the gate count, live. */}
        <section className="lg:col-span-7 luminous-hero p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="t-200 font-extrabold uppercase tracking-wide opacity-70">{school.name}</span>
              <h2 className="t-700 font-extrabold tracking-tight mt-1">
                {lang === "en" ? `Welcome, ${user.name}` : `Selamat datang, ${user.name}`}
              </h2>
            </div>
            <img src="/assets/sdn-cb-logo.svg" alt="" className="w-12 h-12 shrink-0" />
          </div>

          <div
            className="rounded-[20px] p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4"
            style={{ background: "var(--surface-1-solid)", color: "var(--text-main)", border: "1px solid var(--border-soft)" }}
          >
            <div>
              <span className="t-200 text-[var(--text-muted)] block">{t("gateToday")}</span>
              {hydrating ? (
                <span className="skeleton block mt-2" style={{ width: 120, height: 34 }} />
              ) : (
                <div className="num t-800 font-extrabold leading-none mt-1.5 flex items-baseline gap-2">
                  <span className="fg-ok">{animatedMasuk}</span>
                  <span className="t-300 font-semibold text-[var(--text-muted)]">
                    / {todayStats.total} {t("ofActiveStudents")}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[var(--ok)] live-dot ml-1" aria-hidden="true" />
                </div>
              )}
              <div className="t-200 text-[var(--text-muted)] mt-2 flex flex-wrap gap-3">
                <span className="fg-warn">{todayStats.terlambat} terlambat</span>
                <span className="fg-info">{todayStats.izinSakit} izin/sakit</span>
                <span className="fg-danger">{todayStats.belumScan} belum scan</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => navigate("/scan")} className="btn btn-primary btn-sm">
                <Icon name="scan" size={15} /> Scan QR
              </button>
              <button type="button" onClick={() => navigate("/tv")} className="btn btn-ghost btn-sm">
                <Icon name="tv" size={15} /> TV Sekolah
              </button>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 glass-card p-5 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { to: "/pengumuman", icon: "send", top: "Buat", bottom: "Acara / PR" },
              { to: "/edura-canvas", icon: "sparkles", top: "Bantu soal", bottom: "Canvas AI" },
              ["owner", "edura_admin"].includes(user.role)
                ? {
                    to: null,
                    icon: "alert",
                    top: "Owner",
                    bottom: "Pop-up live",
                    run: () =>
                      triggerSystemAlert({
                        severity: "warning",
                        title: "Pemberitahuan Sistem Live",
                        message: "Pemantauan gerbang pagi aktif. Status dikirim ke wali murid melalui Telegram.",
                      }),
                  }
                : { to: "/rekap", icon: "clipboard", top: "Lihat", bottom: "Rekap harian" },
            ].map((tile) => (
              <button
                key={tile.bottom}
                type="button"
                onClick={tile.run || (() => navigate(tile.to))}
                className="glass-tile p-3.5 text-left flex flex-col justify-between min-h-[104px] cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full inset grid place-items-center ml-auto">
                  <Icon name={tile.icon} size={15} />
                </span>
                <span className="block">
                  <span className="t-200 text-[var(--text-muted)] block">{tile.top}</span>
                  <span className="t-300 font-extrabold block">{tile.bottom}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="glass-tile p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="t-200 font-bold text-[var(--text-muted)]">{t("notifSentLabel")}</div>
              <div className="t-400 font-extrabold truncate">
                {notifications.filter((n) => n.status === "terkirim").length} wali murid terkonfirmasi
              </div>
            </div>
            <button type="button" onClick={() => navigate("/notifikasi")} className="btn btn-primary btn-sm shrink-0">
              Log
            </button>
          </div>
        </section>
      </div>

      <DashboardHub navigate={navigate} allowed={ROLE_ROUTES[user.role] || []} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 glass-card p-5 space-y-4 self-start">
          <h2 className="t-400 font-extrabold">{t("compositionTitle")}</h2>
          {hydrating ? (
            <SkeletonChart variant="donut" />
          ) : (
            <DonutChart slices={slices} centerLabel="Tercatat" centerValue={todayStats.masuk} emptyLabel={t("trendWeekEmpty")} ariaLabel={t("compositionTitle")} />
          )}
        </section>

        <section className="lg:col-span-6 glass-card p-5 space-y-3 self-start">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">{t("perGradeTitle")}</h2>
            <button type="button" onClick={() => navigate("/rekap")} className="btn btn-ghost btn-sm">
              Rekap
            </button>
          </div>
          {hydrating ? (
            <SkeletonChart variant="bar" />
          ) : (
            <BarChart items={bars} max={100} unit="%" height={140} emptyLabel={t("perGradeEmpty")} ariaLabel="Kehadiran per jenjang" />
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 glass-card p-5 space-y-3 self-start">
          <h2 className="t-400 font-extrabold">{t("trendWeekTitle")}</h2>
          {hydrating ? <SkeletonChart variant="trend" /> : <TrendChart points={trend} emptyLabel={t("trendWeekEmpty")} ariaLabel="Tren kehadiran 7 hari" />}
        </section>

        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Sudah tercatat hari ini</h2>
            <button type="button" onClick={() => navigate("/scan")} className="btn btn-ghost btn-sm">
              Live scan
            </button>
          </div>
          {hydrating ? (
            <SkeletonList rows={4} />
          ) : recent.length === 0 ? (
            <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada siswa yang tercatat hari ini.</p>
          ) : (
            <div className="space-y-2 stagger">
              {recent.map(({ student, record }) => {
                const idx = students.findIndex((s) => s.id === student.id);
                return (
                  <div key={student.id} className="glass-tile p-2.5 flex items-center gap-3">
                    <StudentPortrait index={idx} name={student.name} photoUrl={student.photoUrl} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="t-300 font-bold truncate">{student.name}</div>
                      <div className="t-200 text-[var(--text-muted)] truncate">
                        Kelas {student.classId} · Wali: {student.guardian.name}
                        {student.guardian.telegramLinked ? " · Telegram terkirim" : " · belum tertaut"}
                      </div>
                    </div>
                    <span className={`badge ${record.status === "hadir" ? "badge-ok" : record.status === "terlambat" ? "badge-warn" : "badge-info"} shrink-0`}>
                      {record.status === "terlambat" ? `Telat ${record.lateMinutes}m` : `${capitalize(record.status)} ${record.timeIn || ""}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="glass-card p-5 space-y-3 self-start">
        <div className="flex items-center justify-between gap-2">
          <h2 className="t-400 font-extrabold">Status {classes.length} kelas</h2>
          <button type="button" onClick={() => navigate("/dashboard/wali-kelas")} className="btn btn-ghost btn-sm">
            Kontrol pulang
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {classes.map((c) => (
            <div key={c.id} className="glass-tile p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="t-300 font-extrabold">{c.name}</div>
                <div className="t-200 text-[var(--text-muted)] truncate">{c.wali}</div>
              </div>
              <span className={`badge ${c.pulangMode ? "badge-info" : "badge-ok"} shrink-0`}>{c.pulangMode ? "Pulang" : "Aktif"}</span>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}


function capitalize(str = "") {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
