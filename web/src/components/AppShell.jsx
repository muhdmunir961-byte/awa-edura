import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ROLE_ROUTES, THEMES, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import Icon from "./Icon";
import EduraAiBubble from "./EduraAiBubble";
import SystemBroadcastModal from "./SystemBroadcastModal";
import ScanSheet from "./ScanSheet";
import GuidedTour from "./GuidedTour";

const NAV = [
  { path: "/dashboard/wali-kelas", key: "navWali", icon: "users", group: "utama", short: "Kelas" },
  { path: "/dashboard/admin", key: "navAdmin", icon: "home", group: "utama", short: "Dashboard" },
  { path: "/scan", key: "navScan", icon: "scan", group: "utama", short: "Scan" },
  { path: "/edura-canvas", key: "navCanvas", icon: "sparkles", group: "utama", short: "Canvas" },
  { path: "/notifikasi", key: "navNotif", icon: "bell", group: "utama", short: "Notif" },
  { path: "/siswa", key: "navSiswa", icon: "users", group: "data", short: "Siswa" },
  { path: "/kelas", key: "navKelas", icon: "book", group: "data", short: "Kelas" },
  { path: "/guru", key: "navGuru", icon: "graduation", group: "data", short: "Guru" },
  { path: "/penilaian", key: "navNilai", icon: "chart", group: "data", short: "Nilai" },
  { path: "/kartu-qr", key: "navKartu", icon: "scan", group: "data", short: "Kartu QR" },
  { path: "/aktiviti", key: "navAktiviti", icon: "sparkles", group: "kegiatan", short: "Aktiviti" },
  { path: "/pengumuman", key: "navAcara", icon: "send", group: "kegiatan", short: "Acara" },
  { path: "/info", key: "navInfo", icon: "info", group: "kegiatan", short: "Info" },
  { path: "/informasi", key: "navInformasi", icon: "globe", group: "kegiatan", short: "Informasi" },
  { path: "/rekap", key: "navRekap", icon: "clipboard", group: "laporan", short: "Rekap" },
  { path: "/tv", key: "navTv", icon: "tv", group: "laporan", short: "TV" },
  { path: "/integrasi", key: "navIntegrasi", icon: "bot", group: "laporan", short: "Bot" },
  { path: "/pengaturan", key: "navSettings", icon: "settings", group: "laporan", short: "Atur" },
];

const GROUPS = [
  { id: "utama", label: "Utama" },
  { id: "data", label: "Data sekolah" },
  { id: "kegiatan", label: "Kegiatan & info" },
  { id: "laporan", label: "Laporan & pengaturan" },
];

const RAIL = 'aside[aria-label="Navigasi samping"]';
const DOCK = 'nav[aria-label="Navigasi utama"]';
const WORDMARK = 'header button[aria-label="Buka menu navigasi"]';
const NOTIF = 'header button[aria-label^="Notifikasi"]';

const TOUR_BY_ROLE = {
  owner: [
    { title: "Selamat datang di EDURA", body: "Tur singkat 8 langkah: kenali menu samping, notifikasi, pencarian, dan cara membuka menu lengkap. Bisa dilewati kapan saja.", target: WORDMARK },
    { title: "Semua menu di sisi kiri", body: "Di layar lebar, semua halaman tersusun di rel kiri: Utama, Data sekolah, Kegiatan & info, dan Laporan & pengaturan. Satu klik untuk pindah.", target: RAIL },
    { title: "Notifikasi", body: "Lonceng menampilkan pengumuman, tugas, dan aktivitas terbaru. Angka kecil berarti belum dibaca.", target: NOTIF },
    { title: "Menu lengkap & preferensi", body: "Ketuk logo sekolah untuk membuka drawer: navigasi berkelompok, pilihan tema, bahasa, dan tombol keluar.", target: WORDMARK },
    { title: "Edura AI", body: "Tombol Edura di kanan bawah membuka asisten. Di ponsel, tombol tengah dock juga membuka Edura AI. Ia bisa menjelaskan halaman dan membawa Anda ke menu lain.", target: ['button[aria-label^="Buka chat Edura AI"]', 'button[aria-label="Buka Edura AI"]'] },
    { title: "Panduan per peran", body: "Setiap dashboard punya kartu Panduan singkat berisi tugas utama peran Anda dan tombol cepat ke halaman penting.", target: ['[data-tour="hub-guide"]', 'main'] },
    { title: "Cari & aksi cepat", body: "Halaman data punya pencarian dan tombol utama (mis. Tambah siswa, Import CSV). Gunakan itu dulu sebelum membuka menu lain.", target: 'main' },
    { title: "Selesai", body: "Tur bisa diulang kapan saja dari menu → Panduan singkat → Putar ulang tur. Selamat bekerja!", target: null },
  ],
  edura_admin: null,
  admin: null,
  wali: null,
  tutor: null,
  scan: null,
  wali_murid: null,
};
TOUR_BY_ROLE.edura_admin = TOUR_BY_ROLE.owner;
TOUR_BY_ROLE.admin = [
  { title: "Selamat datang, Kepala Sekolah", body: "Tur singkat: dashboard, menu samping, notifikasi, dan Edura AI.", target: WORDMARK },
  { title: "Menu di sisi kiri", body: "Semua halaman sekolah ada di rel kiri. Pilih Siswa, Kelas, Guru, Penilaian, atau Rekap.", target: RAIL },
  { title: "Notifikasi", body: "Pantau pengumuman dan aktivitas terbaru lewat lonceng di kanan atas.", target: NOTIF },
  { title: "Menu lengkap", body: "Ketuk logo sekolah untuk drawer: navigasi, tema, bahasa, dan keluar.", target: WORDMARK },
  { title: "Edura AI", body: "Tanya Edura tentang data sekolah atau minta ia membuka halaman tertentu.", target: ['button[aria-label^="Buka chat Edura AI"]', 'button[aria-label="Buka Edura AI"]'] },
  { title: "Selesai", body: "Panduan singkat tersedia di dashboard dan bisa memutar ulang tur ini.", target: null },
];
TOUR_BY_ROLE.wali = [
  { title: "Selamat datang, Wali Kelas", body: "Tur singkat: dashboard kelas, menu samping, notifikasi, dan Edura AI.", target: WORDMARK },
  { title: "Menu kelas di sisi kiri", body: "Dari rel kiri Anda bisa membuka Siswa, Penilaian, Aktiviti, Acara, dan Rekap kelas sendiri.", target: RAIL },
  { title: "Notifikasi", body: "Lonceng menampilkan pengumuman, tugas, dan aktivitas terbaru.", target: NOTIF },
  { title: "Scan kartu QR", body: "Dari ponsel, tombol tengah dock membuka scan cepat untuk absensi dan kegiatan.", target: ['button[aria-label="Scan kartu QR"]', 'button[aria-label="Buka Edura AI"]'] },
  { title: "Edura AI", body: "Minta Edura merangkum absensi kelas atau menyiapkan tugas.", target: ['button[aria-label^="Buka chat Edura AI"]', 'button[aria-label="Buka Edura AI"]'] },
  { title: "Selesai", body: "Panduan singkat kelas ada di dashboard dan tur bisa diputar ulang.", target: null },
];
TOUR_BY_ROLE.tutor = [
  { title: "Selamat datang, Tutor", body: "Tur singkat: Canvas PR, menu pendampingan, dan scan kegiatan.", target: WORDMARK },
  { title: "Menu pendampingan", body: "Rel kiri membuka Canvas PR, Siswa, Penilaian, Aktiviti, dan Acara untuk mendampingi belajar.", target: RAIL },
  { title: "Notifikasi", body: "Pantau pengumuman dan tugas terbaru lewat lonceng.", target: NOTIF },
  { title: "Canvas PR", body: "Buka Canvas PR untuk membuat soal, memandu siswa langkah demi langkah, dan menerbitkan tugas.", target: ['button[aria-label="Canvas"]', 'button[aria-label="Buka Edura AI"]'] },
  { title: "Edura AI", body: "Edura siap membantu menjelaskan materi dan menyiapkan latihan.", target: ['button[aria-label^="Buka chat Edura AI"]', 'button[aria-label="Buka Edura AI"]'] },
  { title: "Selesai", body: "Panduan singkat tutor ada di dashboard.", target: null },
];
TOUR_BY_ROLE.scan = [
  { title: "Selamat datang, Petugas Gerbang", body: "Tur singkat: scan kartu, menu, dan notifikasi.", target: WORDMARK },
  { title: "Menu petugas", body: "Rel kiri berisi Scan, Aktiviti, Info, Informasi, dan Notifikasi.", target: RAIL },
  { title: "Scan cepat", body: "Di ponsel, tombol tengah dock membuka kamera scan kartu QR siswa.", target: ['button[aria-label="Scan kartu QR"]', 'button[aria-label="Buka Edura AI"]'] },
  { title: "Notifikasi", body: "Lonceng menampilkan pemberitahuan penting di gerbang.", target: NOTIF },
  { title: "Selesai", body: "Panduan singkat petugas ada di halaman Scan.", target: null },
];
TOUR_BY_ROLE.wali_murid = [
  { title: "Selamat datang, Wali Murid", body: "Tur singkat: informasi sekolah, absensi anak, dan Canvas PR.", target: WORDMARK },
  { title: "Menu di sisi kiri", body: "Rel kiri membuka Info, Informasi, Canvas PR, Notifikasi, dan Kartu QR.", target: RAIL },
  { title: "Notifikasi", body: "Lonceng menampilkan kabar sekolah dan aktivitas anak.", target: NOTIF },
  { title: "Menu lengkap", body: "Ketuk logo sekolah untuk drawer: navigasi, tema, bahasa, dan keluar.", target: WORDMARK },
  { title: "Edura AI", body: "Di ponsel, tombol tengah dock membuka Edura AI untuk membantu belajar anak.", target: ['button[aria-label="Buka Edura AI"]', 'button[aria-label^="Buka chat Edura AI"]'] },
  { title: "Selesai", body: "Panduan singkat wali murid ada di halaman Informasi.", target: null },
];

const AI_PAGES = ["/edura-canvas", "/dashboard/admin", "/dashboard/wali-kelas", "/informasi", "/rekap", "/pengaturan", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/aktiviti", "/pengumuman", "/info", "/kartu-qr", "/notifikasi"];

export default function AppShell({ route, navigate, title, subtitle, actions, children }) {
  const { school, user, theme, setTheme, lang, setLang, toastMsg, toastKind, notifications, maintenance, offline, authRequired, ensureSession, refreshSystemStatus, lastSync, logout } =
    useEdura();
  const t = useT(lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(() => {
    try {
      return localStorage.getItem("edura_rail") !== "0";
    } catch {
      return true;
    }
  });
  const [scanOpen, setScanOpen] = useState(false);
  const [aiOpenTick, setAiOpenTick] = useState(0);
  const [tourStep, setTourStep] = useState(-1);
  const [tourReady, setTourReady] = useState(false);

  const tourSteps = useMemo(() => TOUR_BY_ROLE[user.role] || TOUR_BY_ROLE.wali_murid, [user.role]);
  const tourKey = `edura_tour_v1_${user.role || "guest"}`;
  const startTour = useCallback(() => setTourStep(0), []);
  const closeTour = useCallback(() => {
    setTourStep(-1);
    try {
      localStorage.setItem(tourKey, "1");
    } catch {}
  }, [tourKey]);

  // Auto-start once per role, after the first render settles.
  useEffect(() => {
    if (tourReady || !user?.role || route === "/" || route.startsWith("/tv")) return;
    let seen = "1";
    try {
      seen = localStorage.getItem(tourKey) || "";
    } catch {}
    if (seen) {
      setTourReady(true);
      return;
    }
    const t = setTimeout(() => {
      setTourReady(true);
      setTourStep(0);
    }, 650);
    return () => clearTimeout(t);
  }, [tourReady, tourKey, user?.role, route]);

  useEffect(() => {
    try {
      localStorage.setItem("edura_rail", railOpen ? "1" : "0");
    } catch {}
  }, [railOpen]);
  const closeScan = useCallback(() => setScanOpen(false), []);
  const drawerRef = useRef(null);
  const openerRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const failedCount = notifications.filter((n) => n.status === "gagal").length;
  const allowed = ROLE_ROUTES[user.role] || ROLE_ROUTES.wali_murid;
  const navItems = useMemo(() => NAV.filter((item) => allowed.includes(item.path)), [allowed]);

  // Drawer: Escape closes, body scroll locks, focus returns to opener.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector("button, a")?.focus?.();
    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      openerRef.current?.focus?.();
    };
  }, [menuOpen]);

  const canScan = allowed.includes("/scan");
  const centreAction = canScan ? "/scan" : allowed.includes("/edura-canvas") ? "/edura-canvas" : allowed[0];
  const primaryNav = useMemo(() => {
    const first = (allowed[0] || "/").replace("/dashboard/", "/dashboard/");
    const order = [allowed[0], ...NAV.map((n) => n.path).filter((p) => allowed.includes(p) && p !== allowed[0])];
    return order.slice(0, 4).map((p) => NAV.find((n) => n.path === p)).filter(Boolean).map((n) => ({ ...n, path: n.path === first ? allowed[0] : n.path }));
  }, [allowed]);
  const aiAllowed = user.role !== "wali_murid" || allowed.includes("/edura-canvas");

  const blocked = maintenance && !["owner", "edura_admin"].includes(user.role);

  useEffect(() => {
    const id = setInterval(() => refreshSystemStatus(), 45000);
    const onFocus = () => refreshSystemStatus();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshSystemStatus]);
  const pageAllowed = allowed.includes(route) || route === "/dashboard";

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] relative">
      <a href="#edura-main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn btn-primary">
        Lompat ke konten
      </a>

      {/* Top bar — deliberately quiet: identity + notifications + one menu button */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-soft)]" style={{ background: "var(--surface-float)", paddingTop: "env(safe-area-inset-top)" }}>
        <div className="max-w-[1140px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            ref={openerRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            aria-label="Buka menu navigasi"
            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
          >
            <div className="w-10 h-10 rounded-2xl glass-tile grid place-items-center p-1 shrink-0">
              <img src="/assets/sdn-cb-logo.svg" alt="" className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="t-400 font-extrabold tracking-tight truncate max-w-[46vw] sm:max-w-none">{school.shortName}</div>
              <div className="t-200 font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${offline ? "bg-[var(--warn)]" : "bg-[var(--ok)]"} live-dot`} aria-hidden="true" />
                <span className="truncate max-w-[40vw] sm:max-w-none">{roleLabel(user.role)}</span>
                <span className="hidden sm:inline">· masuk {school.entryCutoff}</span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 relative shrink-0">
            {offline && (
              <span className="badge badge-warn" title="Server tidak terjangkau; perubahan disimpan di antrean lokal">
                <Icon name="wifiOff" size={12} />
                <span className="hidden sm:inline">Lokal</span>
              </span>
            )}
            {authRequired && (
              <button
                type="button"
                onClick={() => ensureSession(user.role).then(() => window.location.reload())}
                className="badge badge-danger cursor-pointer"
                title="Sesi tidak valid — tekan untuk meminta sesi baru"
              >
                <Icon name="alert" size={12} /> Sesi
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu lengkap"
              aria-haspopup="dialog"
              className="glass-tile w-11 h-11 rounded-full grid place-items-center cursor-pointer lg:hidden"
            >
              <Icon name="filter" size={16} />
            </button>

            <button
              type="button"
              onClick={() => navigate("/notifikasi")}
              aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
              className="glass-tile w-11 h-11 rounded-full grid place-items-center cursor-pointer relative"
            >
              <Icon name="bell" size={16} />
              {(unreadCount > 0 || failedCount > 0) && (
                <span className={`absolute -top-0.5 -right-0.5 badge ${failedCount ? "badge-danger" : "badge-accent"}`} style={{ padding: "0 5px" }}>
                  {failedCount || unreadCount}
                </span>
              )}
            </button>

          </div>
        </div>
      </header>

      {/* Side drawer: grouped navigation + preferences + logout in one place */}
      {menuOpen && (
        <div className="fixed inset-0 z-[120] flex justify-end" role="presentation" style={{ background: "var(--scrim)", backdropFilter: "blur(6px)" }} onClick={(e) => e.target === e.currentTarget && setMenuOpen(false)}>
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi dan pengaturan"
            className="glass-card-strong h-full w-[min(360px,calc(100vw-32px))] p-4 space-y-4 overflow-y-auto scroll-thin anim-fade-up"
            style={{ borderRadius: "24px 0 0 24px", paddingTop: "calc(16px + env(safe-area-inset-top))", paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="t-400 font-extrabold truncate">{school.shortName}</div>
                <div className="t-200 text-[var(--text-muted)] truncate">{roleLabel(user.role)} · {user.name || user.email || ""}</div>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Tutup menu" className="w-11 h-11 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0">
                <Icon name="close" size={16} />
              </button>
            </div>

            {GROUPS.map((grp) => {
              const items = navItems.filter((i) => i.group === grp.id);
              if (!items.length) return null;
              return (
                <nav key={grp.id} aria-label={grp.label} className="space-y-1">
                  <div className="t-100 font-bold uppercase tracking-wide text-[var(--text-faint)] px-1">{grp.label}</div>
                  <div className="space-y-1">
                    {items.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        aria-current={route === item.path ? "page" : undefined}
                        onClick={() => {
                          navigate(item.path);
                          setMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-left t-300 font-bold flex items-center gap-2 cursor-pointer ${
                          route === item.path ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                        }`}
                      >
                        <Icon name={item.icon} size={15} />
                        <span className="truncate">{t(item.key)}</span>
                      </button>
                    ))}
                  </div>
                </nav>
              );
            })}

            <div className="space-y-2 pt-2 border-t border-[var(--border-soft)]">
              <div className="t-100 font-bold uppercase tracking-wide text-[var(--text-faint)] px-1">Tampilan</div>
              <div className="flex flex-wrap gap-1.5">
                {THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setTheme(th.id)}
                    aria-pressed={theme === th.id}
                    className={`glass-tile px-2.5 py-2 rounded-full t-200 font-bold flex items-center gap-1.5 cursor-pointer ${theme === th.id ? "ring-2" : ""}`}
                    style={theme === th.id ? { borderColor: "var(--accent)" } : undefined}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border shrink-0" style={{ background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)`, borderColor: "var(--border-strong)" }} aria-hidden="true" />
                    {th.label}
                  </button>
                ))}
                <button type="button" onClick={() => setLang(lang === "id" ? "en" : "id")} className="glass-tile px-3 py-2 rounded-full t-200 font-extrabold cursor-pointer">
                  {lang.toUpperCase()}
                </button>
              </div>
              {lastSync && !offline && (
                <p className="t-100 text-[var(--text-faint)] px-1">Sinkron terakhir {new Date(lastSync).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</p>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[var(--border-soft)]">
              <div className="t-100 font-bold uppercase tracking-wide text-[var(--text-faint)] px-1">Panduan singkat</div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setTourStep(0);
                }}
                className="w-full px-3 py-2.5 rounded-xl text-left t-300 font-bold glass-tile flex items-center gap-2 cursor-pointer"
              >
                <Icon name="sparkles" size={15} />
                Putar ulang tur aplikasi
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                logout();
                navigate("/");
              }}
              className="btn btn-danger w-full"
            >
              <Icon name="logout" size={15} /> {t("logout")}
            </button>
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto flex w-full max-w-[1280px]">
        {/* Desktop icon rail — same grouped navigation as the drawer, always visible on lg+ */}
        <aside className="hidden lg:flex sticky top-[73px] h-[calc(100dvh-73px)] shrink-0 flex-col items-center gap-2 py-5 pl-3 pr-2" aria-label="Navigasi samping">
          <div className="glass-card-strong rounded-[26px] p-2 flex flex-col items-center gap-1.5 w-[64px] overflow-y-auto scroll-thin" style={{ maxHeight: "calc(100dvh - 100px)" }}>
            {GROUPS.map((grp) => {
              const items = navItems.filter((i) => i.group === grp.id);
              if (!items.length) return null;
              return (
                <React.Fragment key={grp.id}>
                  <div className="w-7 h-px bg-[var(--border-soft)] my-0.5" aria-hidden="true" />
                  {items.map((item) => {
                    const active = route === item.path;
                    return (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => navigate(item.path)}
                        aria-current={active ? "page" : undefined}
                        title={t(item.key)}
                        aria-label={t(item.key)}
                        className={`w-12 h-12 rounded-2xl grid place-items-center cursor-pointer transition relative ${
                          active ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-lg" : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <Icon name={item.icon} size={18} stroke={active ? 2.1 : 1.8} />
                      </button>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </div>
        </aside>

        <main
          id="edura-main"
          className="relative z-10 flex-1 min-w-0 max-w-[1140px] px-4 sm:px-6 space-y-4"
          style={{ paddingTop: 16, paddingBottom: `calc(128px + env(safe-area-inset-bottom))` }}
        >
        {title && (
          <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
            <div className="min-w-0">
              <h1 className="t-700 font-extrabold tracking-tight">{title}</h1>
              {subtitle && <p className="t-300 text-[var(--text-muted)] mt-1 max-w-[62ch]">{subtitle}</p>}
            </div>
            {actions && <div className="flex items-center gap-2">{actions}</div>}
          </div>
        )}

        {blocked ? (
          <section className="glass-card p-8 text-center space-y-4 anim-pop-in" role="status" aria-live="polite">
            <div className="mx-auto w-12 h-12 rounded-full badge-danger grid place-items-center">
              <Icon name="alert" size={20} />
            </div>
            <h2 className="t-600 font-extrabold">Sistem sedang dalam pemeliharaan</h2>
            <p className="t-300 text-[var(--text-muted)] max-w-md mx-auto">
              Akses peran <strong className="text-[var(--text-main)]">{roleLabel(user.role)}</strong> ditutup sementara. Semua data
              absensi tetap tersimpan aman dan halaman akan terbuka lagi begitu pemeliharaan selesai.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={() => refreshSystemStatus()} className="btn btn-ghost btn-sm">
                <Icon name="refresh" size={13} /> Cek lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                className="btn btn-primary btn-sm"
              >
                <Icon name="logout" size={13} /> Keluar
              </button>
            </div>
          </section>
        ) : !pageAllowed ? (
          <div className="glass-card p-8 text-center space-y-3 anim-pop-in">
            <div className="mx-auto w-11 h-11 rounded-full glass-tile grid place-items-center">
              <Icon name="alert" size={18} />
            </div>
            <h2 className="t-600 font-extrabold">Akses ditolak</h2>
            <p className="t-300 text-[var(--text-muted)]">Halaman ini tidak tersedia untuk peran {roleLabel(user.role)}.</p>
            <button type="button" onClick={() => navigate(allowed[0] || "/info")} className="btn btn-primary">
              Kembali
            </button>
          </div>
        ) : (
          <div key={route} className="page-enter space-y-4">
            {children}
          </div>
        )}

        <footer className="pt-5 pb-2 flex items-center justify-center gap-2 text-center">
          <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-4 h-4 shrink-0 opacity-70" />
          <span className="t-200 text-[var(--text-muted)]">
            Powered by <strong className="text-[var(--text-main)]">EDURA</strong> · PT AWA Teknologi Indonesia
          </span>
        </footer>
        </main>
      </div>

      {/* Mobile dock — 4 role-aware shortcuts + Edura AI centre action (desktop uses the side rail) */}
      <nav
        aria-label="Navigasi utama"
        className="glass-dock fixed left-1/2 -translate-x-1/2 rounded-[28px] px-3 py-2 flex items-center justify-between gap-1 z-40 lg:hidden"
        style={{ bottom: `calc(14px + env(safe-area-inset-bottom))`, width: "min(460px, calc(100% - 24px))" }}
      >
        {primaryNav.slice(0, 2).map((item) => (
          <DockBtn key={item.path} active={route === item.path} onClick={() => navigate(item.path)} label={item.short || t(item.key)} icon={item.icon} />
        ))}
        <button
          type="button"
          onClick={() => {
            if (allowed.includes("/edura-canvas")) {
              setAiOpenTick((n) => n + 1);
            } else if (canScan) {
              setScanOpen(true);
            } else {
              navigate(centreAction);
            }
          }}
          aria-label={allowed.includes("/edura-canvas") ? "Buka Edura AI" : canScan ? "Scan kartu QR" : "Aksi utama"}
          aria-haspopup={canScan ? "dialog" : undefined}
          className="w-12 h-12 -mt-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shadow-2xl cursor-pointer transition active:scale-95 shrink-0"
          style={{ border: "4px solid var(--bg-page)" }}
        >
          <Icon name={allowed.includes("/edura-canvas") ? "sparkles" : canScan ? "scan" : "sparkles"} size={20} />
        </button>
        {primaryNav.slice(2, 4).map((item) => (
          <DockBtn key={item.path} active={route === item.path} onClick={() => navigate(item.path)} label={item.short || t(item.key)} icon={item.icon} />
        ))}
      </nav>

      {!blocked && <EduraAiBubble navigate={navigate} route={route} pageTitle={title} openTick={aiOpenTick} />}
      {!blocked && tourStep >= 0 && <GuidedTour steps={tourSteps} step={tourStep} onStep={setTourStep} onClose={closeTour} />}
      {!blocked && <ScanSheet open={scanOpen} onClose={closeScan} navigate={navigate} />}
      <SystemBroadcastModal />

      {toastMsg && !scanOpen && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 px-4 py-3 rounded-full shadow-2xl z-[130] t-300 font-bold max-w-[calc(100vw-24px)] truncate anim-pop-in ${
            toastKind === "danger" ? "badge-danger" : toastKind === "warn" ? "badge-warn" : "badge-accent"
          }`}
          style={{ bottom: `calc(84px + env(safe-area-inset-bottom))` }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function roleLabel(role) {
  return (
    {
      owner: "Pemilik EDURA",
      edura_admin: "EDURA Admin",
      admin: "Kepala Sekolah",
      wali: "Wali Kelas",
      tutor: "Tutor",
      scan: "Petugas Gerbang",
      wali_murid: "Wali Murid",
    }[role] || String(role || "").replace("_", " ")
  );
}

function DockBtn({ active, onClick, label, icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition ${
        active ? "text-[var(--text-main)] font-bold" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
      }`}
    >
      <Icon name={icon} size={18} stroke={active ? 2.1 : 1.8} />
      <span className="t-100 truncate max-w-full">{label}</span>
    </button>
  );
}
