import React, { useMemo } from "react";
import Icon from "./Icon";
import { isoDate, minutesOfDay, useEdura } from "../store/eduraStore";
import { scheduleState } from "../lib/schedule";
import { attendanceAlerts } from "../lib/attendanceAlerts";

/* Shared "informasi terkini" hub for every role's dashboard:
   today's summary, latest notifications, announcements/info, tasks,
   and a short role-specific guide so customers know what to do. */

const GUIDE_BY_ROLE = {
  owner: [
    "Tekan tombol bintang di tengah (HP) atau 'Edura AI' di kanan atas (desktop) untuk bertanya apa saja atau minta dibawa ke halaman lain.",
    "Isi identitas sekolah dan jam masuk/pulang di Pengaturan → Sekolah.",
    "Tambahkan foto galeri login (pencapaian, walkthrough) di Pengaturan → Galeri sekolah.",
    "Atur agen AI di Pengaturan → Agen AI (hanya owner/EDURA).",
    "Buat akun login semua peran (Kepsek, Wali Kelas, Tutor, Petugas Gerbang, Wali Murid) di Pengaturan → Akun login.",
    "Tekan logo sekolah untuk membuka menu lengkap, pilih tema/bahasa, atau putar ulang tur aplikasi.",
  ],
  edura_admin: [
    "Tekan tombol bintang di tengah (HP) atau 'Edura AI' di kanan atas (desktop) untuk bertanya atau membuka halaman.",
    "Periksa status sekolah dan jam pulang di Pengaturan → Sekolah.",
    "Kelola akun login dan galeri sekolah untuk semua perangkat di Pengaturan.",
    "Pantau absensi hari ini dan notifikasi wali murid di dashboard.",
  ],
  admin: [
    "Tekan tombol bintang (HP) atau 'Edura AI' (desktop) untuk bertanya data sekolah.",
    "Pantau kehadiran hari ini dan tren 7 hari di dashboard.",
    "Kirim pengumuman/acara dan tugas ke wali murid lewat menu Acara & Tugas.",
    "Cetak kartu QR siswa di menu Kartu QR.",
    "Lihat rekap dan ekspor CSV/Excel di menu Rekap.",
  ],
  wali: [
    "Tekan tombol bintang (HP) atau 'Edura AI' (desktop) untuk bertanya atau meminta ringkasan kelas.",
    "Aktifkan mode pulang kelasmu di dashboard wali kelas, lalu koreksi izin/sakit/alpa dengan alasan jelas.",
    "Buat tugas kelas dan pengingat otomatis di menu Acara & Tugas.",
    "Buka Canvas PR untuk menyiapkan bahan belajar dengan bantuan AI.",
    "Pantau nilai siswa di menu Penilaian dan rekap kelas di menu Rekap.",
  ],
  tutor: [
    "Buka menu Canvas PR: tulis atau tempel tugasan, lampirkan file/foto, pilih mode belajar, lalu ikuti langkah di panel Proses AI.",
    "Tekan tombol bintang (HP) atau 'Edura AI' (desktop) di halaman lain untuk bertanya atau membuka halaman.",
    "Daftarkan siswa ke kegiatan dan beri apresiasi/merit lewat menu Scan QR.",
    "Catat penilaian pendampingan di menu Penilaian.",
    "Lihat info dan pengumuman terbaru untuk siswa di menu Info dan Informasi.",
  ],
  scan: [
    "Buka menu Scan QR, lalu arahkan kamera ke kartu QR siswa; jam masuk 06.30.",
    "Selepas scan muncul pilihan: catat pulang, daftar event, apresiasi, 'Lagi apa sekarang', dan info darurat.",
    "Mode pulang otomatis aktif sesuai jam pulang sekolah; tombol utama menyesuaikan waktu.",
    "Tekan tombol bintang (HP) atau 'Edura AI' (desktop) untuk bertanya bila perlu.",
  ],
  wali_murid: [
    "Lihat informasi sekolah, jam belajar, dan pengumuman anak di menu Informasi.",
    "Ajukan surat izin/sakit anak di menu Info Sekolah (boleh sertakan foto bukti).",
    "Buka Canvas PR: tulis soalan, tempel tugasan dari wali kelas, atau kirim file/foto untuk dibimbing Edura.",
    "Tekan tombol bintang di tengah dock untuk bertanya kepada Edura AI di halaman lain.",
    "Pantau notifikasi kehadiran dan aktivitas anak di menu Notifikasi.",
  ],
};

function timeAgoLabel(time = "") {
  return String(time || "").slice(0, 5);
}

export default function DashboardHub({ navigate, allowed = [] }) {
  const { lang, user, school, students, classes, history, notifications, announcements, infoPosts, tasks, activities, leaveLetters, gallery, hydrating } = useEdura();
  const role = user?.role || "wali_murid";
  const today = isoDate();
  const todayRows = history.filter((a) => a.date === today);
  const activeStudents = students.filter((s) => s.status === "aktif");
  const hadir = todayRows.filter((a) => a.status === "hadir").length;
  const terlambat = todayRows.filter((a) => a.status === "terlambat").length;
  const izinSakit = todayRows.filter((a) => ["izin", "sakit", "alpa"].includes(a.status)).length;
  const belum = Math.max(0, activeStudents.length - todayRows.length);
  const autoState = scheduleState({ nowMins: minutesOfDay(), schedule: { entryCutoff: school.entryCutoff, pulangStart: school.pulangStart, pulangEnd: school.pulangEnd } });

  const unread = notifications.filter((n) => !n.read).slice(0, 5);
  const latestInfo = [...infoPosts].slice(0, 4);
  const latestAnn = announcements.slice(0, 3);
  const activeTasks = tasks.filter((t) => (role === "wali_murid" || role === "tutor" ? true : true)).slice(0, 4);
  const activeActs = activities.filter((a) => a.status === "aktif").slice(0, 4);
  const pendingLeave = leaveLetters.filter((l) => l.status === "menunggu").length;
  const guide = GUIDE_BY_ROLE[role] || GUIDE_BY_ROLE.wali_murid;
  const alerts = useMemo(
    () => attendanceAlerts(students.filter((st) => role === "wali_murid" ? (user?.studentId ? st.id === user.studentId : true) : role === "wali" && user?.classId ? st.classId === user.classId : true), history),
    [students, history, role, user?.studentId, user?.classId]
  );

  const quick = useMemo(() => {
    const all = [
      { to: "/scan", icon: "scan", label: "Scan QR", show: allowed.includes("/scan") },
      { to: "/edura-canvas", icon: "sparkles", label: "Canvas PR", show: allowed.includes("/edura-canvas") },
      { to: "/pengumuman", icon: "send", label: "Acara & Tugas", show: allowed.includes("/pengumuman") },
      { to: "/notifikasi", icon: "bell", label: "Notifikasi", show: allowed.includes("/notifikasi") },
      { to: "/tugas", icon: "clipboard", label: "Tugas Kelas", show: allowed.includes("/tugas") },
      { to: "/rapor", icon: "book", label: "Rapor", show: allowed.includes("/rapor") },
      { to: "/rekap", icon: "clipboard", label: "Rekap", show: allowed.includes("/rekap") },
      { to: "/info", icon: "info", label: "Info Sekolah", show: allowed.includes("/info") },
      { to: "/informasi", icon: "globe", label: "Informasi", show: allowed.includes("/informasi") },
      { to: "/kartu-qr", icon: "scan", label: "Kartu QR", show: allowed.includes("/kartu-qr") },
      { to: "/pengaturan", icon: "settings", label: "Pengaturan", show: allowed.includes("/pengaturan") },
    ];
    return all.filter((x) => x.show).slice(0, 6);
  }, [allowed]);

  return (
    <div className="space-y-4">
      {/* Ringkasan hari ini */}
      <section className="glass-card p-4 sm:p-5 space-y-3" aria-label="Informasi terkini hari ini">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="t-500 font-extrabold flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${autoState.id === "belajar" ? "bg-[var(--ok)]" : "bg-[var(--info)]"} live-dot`} aria-hidden="true" />
              Informasi terkini
            </h2>
            <p className="t-200 text-[var(--text-muted)] mt-0.5">
              {school.name} · {autoState.id === "belajar" ? `Jam belajar (masuk ${school.entryCutoff})` : autoState.id === "pulang" ? `Mode pulang (${school.pulangStart})` : autoState.label}
            </p>
          </div>
          <button type="button" onClick={() => navigate?.("/notifikasi")} className="btn btn-ghost btn-sm">
            <Icon name="bell" size={13} /> Notifikasi {unread.length > 0 ? `(${unread.length})` : ""}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Hadir</span>
            <strong className="t-600 num fg-ok">{hadir}</strong>
          </div>
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Terlambat</span>
            <strong className="t-600 num fg-warn">{terlambat}</strong>
          </div>
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Izin / Sakit</span>
            <strong className="t-600 num fg-info">{izinSakit}</strong>
          </div>
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Belum scan</span>
            <strong className="t-600 num fg-danger">{belum}</strong>
          </div>
        </div>

        {quick.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button key={q.to} type="button" onClick={() => navigate?.(q.to)} className="glass-tile px-3 py-2 rounded-full t-200 font-bold flex items-center gap-1.5 cursor-pointer">
                <Icon name={q.icon} size={13} /> {q.label}
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Notifikasi terbaru */}
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Notifikasi terbaru</h2>
            <button type="button" onClick={() => navigate?.("/notifikasi")} className="btn btn-ghost btn-sm">Semua</button>
          </div>
          {hydrating ? (
            <div className="space-y-2" aria-hidden="true">
              {[0, 1, 2].map((i) => <span key={i} className="skeleton block h-12 rounded-xl" />)}
            </div>
          ) : unread.length === 0 ? (
            <p className="glass-tile p-4 text-center t-300 text-[var(--text-muted)]">Belum ada notifikasi baru.</p>
          ) : (
            <ul className="space-y-2">
              {unread.map((n) => (
                <li key={n.id} className="glass-tile p-3 flex items-start gap-2.5">
                  <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.status === "terkirim" ? "bg-[var(--ok)]" : "bg-[var(--warn)]"}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="t-300 font-semibold break-words">{n.message}</p>
                    <p className="t-200 text-[var(--text-muted)] truncate">{n.to} · {timeAgoLabel(n.time)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Pengumuman & info */}
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Pengumuman &amp; info sekolah</h2>
            <button type="button" onClick={() => navigate?.(allowed.includes("/info") ? "/info" : "/informasi")} className="btn btn-ghost btn-sm">Lihat</button>
          </div>
          {latestInfo.length === 0 && latestAnn.length === 0 ? (
            <p className="glass-tile p-4 text-center t-300 text-[var(--text-muted)]">Belum ada pengumuman.</p>
          ) : (
            <ul className="space-y-2">
              {latestAnn.map((a) => (
                <li key={a.id} className="glass-tile p-3">
                  <div className="flex items-center gap-1.5">
                    <span className="badge badge-accent">Acara</span>
                    <span className="t-200 text-[var(--text-muted)] truncate">{a.target}</span>
                  </div>
                  <p className="t-300 font-bold mt-1 truncate">{a.title}</p>
                  <p className="t-200 text-[var(--text-muted)] line-clamp-2">{a.body}</p>
                </li>
              ))}
              {latestInfo.map((p) => (
                <li key={p.id} className="glass-tile p-3">
                  <div className="flex items-center gap-1.5">
                    <span className="badge badge-muted">{p.category}</span>
                    <span className="t-200 text-[var(--text-muted)]">{p.date}</span>
                  </div>
                  <p className="t-300 font-bold mt-1 truncate">{p.title}</p>
                  <p className="t-200 text-[var(--text-muted)] line-clamp-2">{p.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tugas & kegiatan */}
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <h2 className="t-400 font-extrabold">Tugas &amp; kegiatan</h2>
          {activeTasks.length === 0 && activeActs.length === 0 ? (
            <p className="glass-tile p-4 text-center t-300 text-[var(--text-muted)]">Belum ada tugas atau kegiatan aktif.</p>
          ) : (
            <ul className="space-y-2">
              {activeTasks.map((tk) => (
                <li key={tk.id} className="glass-tile p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="t-300 font-bold truncate">{tk.title}</p>
                    <p className="t-200 text-[var(--text-muted)] truncate">{tk.classId} · {tk.subject} · {tk.dueDate}</p>
                  </div>
                  <span className="badge badge-warn shrink-0">Tugas</span>
                </li>
              ))}
              {activeActs.map((a) => (
                <li key={a.id} className="glass-tile p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="t-300 font-bold truncate">{a.title}</p>
                    <p className="t-200 text-[var(--text-muted)] truncate">{a.date} {a.startTime ? `· ${a.startTime}` : ""} {a.place ? `· ${a.place}` : ""}</p>
                  </div>
                  <span className="badge badge-info shrink-0">Kegiatan</span>
                </li>
              ))}
            </ul>
          )}
          {pendingLeave > 0 && ["owner", "edura_admin", "admin", "wali", "tutor"].includes(role) && (
            <p className="badge badge-warn"><Icon name="info" size={12} /> {pendingLeave} surat izin menunggu verifikasi</p>
          )}
        </section>

        {alerts.length > 0 && (
          <section className="glass-card p-5 space-y-3 lg:col-span-12">
            <h2 className="t-400 font-extrabold flex items-center gap-2"><Icon name="alert" size={16} /> Perlu perhatian</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {alerts.slice(0, 6).map((a, i) => (
                <li key={`${a.studentId}-${a.kind}-${i}`} className="glass-tile p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <strong className="t-300 block truncate">{a.name}</strong>
                    <span className="t-200 text-[var(--text-muted)]">{a.classId} · {a.detail}</span>
                  </div>
                  <span className={`badge ${a.kind === "alpa" ? "badge-danger" : "badge-warn"} shrink-0`}>
                    {a.kind === "alpa" ? "Alpa berulang" : "Sering terlambat"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Panduan singkat per peran */}
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <h2 className="t-400 font-extrabold flex items-center gap-2"><Icon name="book" size={16} /> Panduan singkat</h2>
          <ol className="space-y-2 list-none p-0 m-0">
            {guide.map((step, i) => (
              <li key={i} className="glass-tile p-3 flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] grid place-items-center t-200 font-extrabold shrink-0">{i + 1}</span>
                <span className="t-300">{step}</span>
              </li>
            ))}
          </ol>
          {gallery?.length > 0 && (
            <p className="t-200 text-[var(--text-muted)]">Galeri sekolah: {gallery.length} foto tampil di halaman login.</p>
          )}
        </section>
      </div>
    </div>
  );
}
