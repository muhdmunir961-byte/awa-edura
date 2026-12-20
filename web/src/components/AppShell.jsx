import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ROLE_ROUTES, THEMES, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import Icon from "./Icon";
import EduraAiBubble from "./EduraAiBubble";
import SystemBroadcastModal from "./SystemBroadcastModal";
import ScanSheet from "./ScanSheet";
import GuidedTour from "./GuidedTour";
import WelcomeTour from "./WelcomeTour";
import { buildTour } from "../lib/tours";
import BootLoader from "./BootLoader";
import CommandPalette from "./CommandPalette";
import StudentDetailSheet from "./StudentDetailSheet";
import { OPEN_STUDENT_EVENT } from "../lib/studentEvents";

const NAV = [
  { path: "/dashboard/wali-kelas", key: "navWali", icon: "users", group: "utama", short: "Kelas" },
  { path: "/dashboard/admin", key: "navAdmin", icon: "home", group: "utama", short: "Dashboard" },
  { path: "/scan", key: "navScan", icon: "scan", group: "utama", short: "Scan" },
  { path: "/edura-canvas", key: "navCanvas", icon: "edit", group: "utama", short: "Canvas" },
  { path: "/notifikasi", key: "navNotif", icon: "bell", group: "utama", short: "Notif" },
  { path: "/siswa", key: "navSiswa", icon: "users", group: "data", short: "Siswa" },
  { path: "/kelas", key: "navKelas", icon: "book", group: "data", short: "Kelas" },
  { path: "/guru", key: "navGuru", icon: "graduation", group: "data", short: "Guru" },
  { path: "/penilaian", key: "navNilai", icon: "chart", group: "data", short: "Nilai" },
  { path: "/kartu-qr", key: "navKartu", icon: "scan", group: "data", short: "Kartu QR" },
  { path: "/aktiviti", key: "navAktiviti", icon: "sparkles", group: "kegiatan", short: "Aktiviti" },
  { path: "/pengumuman", key: "navAcara", icon: "send", group: "kegiatan", short: "Acara" },
  { path: "/tugas", key: "navTugas", icon: "clipboard", group: "kegiatan", short: "Tugas" },
  { path: "/info", key: "navInfo", icon: "info", group: "kegiatan", short: "Info" },
  { path: "/rapor", key: "navRapor", icon: "book", group: "laporan", short: "Rapor" },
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

const AI_PAGES = ["/edura-canvas", "/dashboard/admin", "/dashboard/wali-kelas", "/informasi", "/rekap", "/pengaturan", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/aktiviti", "/pengumuman", "/info", "/kartu-qr", "/notifikasi"];

export default function AppShell({ route, navigate, title, subtitle, actions, children }) {
  const { school, user, theme, setTheme, lang, setLang, toastMsg, toastKind, notifications, maintenance, offline, authRequired, ensureSession, refreshSystemStatus, lastSync, logout, hydrating } =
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
  const [aiOpen, setAiOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalStudent, setGlobalStudent] = useState(null);
  const allowed = ROLE_ROUTES[user.role] || ROLE_ROUTES.wali_murid;
  const [isMobile, setIsMobile] = useState(() => (typeof window !== "undefined" ? window.matchMedia("(max-width: 1023px)").matches : false));
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  const tourSteps = useMemo(() => buildTour(user.role, allowed, { mobile: isMobile }), [user.role, allowed, isMobile]);
  const tourKey = `edura_tour_v2_${user.role || "guest"}`;
  const tourSessionKey = `edura_tour_active_${user.role || "guest"}`;
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const welcomeKey = `edura_welcome_v1_${user.role || "guest"}`;

  // Tour state survives page changes: each page mounts its own AppShell, so the
  // active step is kept in sessionStorage and restored on mount.
  const [tourStep, setTourStep] = useState(() => {
    try {
      const raw = sessionStorage.getItem(`edura_tour_active_${user.role || "guest"}`);
      return raw === null || raw === "" ? -1 : Number(raw);
    } catch {
      return -1;
    }
  });
  const [tourReady, setTourReady] = useState(() => {
    try {
      const raw = sessionStorage.getItem(`edura_tour_active_${user.role || "guest"}`);
      return raw !== null && raw !== "";
    } catch {
      return false;
    }
  });
  // While a tour is running, /tv and other non-shell screens are skipped: the
  // tour list already omits them (buildTour filters), so nothing to do here.

  useEffect(() => {
    try {
      if (tourStep >= 0) sessionStorage.setItem(tourSessionKey, String(tourStep));
      else sessionStorage.removeItem(tourSessionKey);
    } catch {}
  }, [tourStep, tourSessionKey]);

  const startTour = useCallback(() => setTourStep(0), []);
  const finishWelcome = useCallback(() => {
    setWelcomeOpen(false);
    try {
      localStorage.setItem(welcomeKey, "1");
    } catch {}
    setTourStep(0);
  }, [welcomeKey]);

  const closeTour = useCallback(() => {
    setTourStep(-1);
    try {
      localStorage.setItem(tourKey, "1");
      sessionStorage.removeItem(tourSessionKey);
    } catch {}
  }, [tourKey, tourSessionKey]);

  // Welcome tour (bright center card) runs once per role before the page tour.
  useEffect(() => {
    if (hydrating || !user?.role || route === "/" || route.startsWith("/tv")) return;
    try {
      if (localStorage.getItem(welcomeKey)) return;
    } catch {}
    const t = setTimeout(() => setWelcomeOpen(true), 500);
    return () => clearTimeout(t);
  }, [hydrating, user?.role, route, welcomeKey]);

  // Each tour stop with a path opens that page for the user. The ref stops
  // the effect from re-firing when the page re-renders with the new route.
  const tourNavRef = useRef(tourStep >= 0 ? tourStep : -1);
  useEffect(() => {
    if (tourStep < 0) {
      tourNavRef.current = -1;
      return;
    }
    if (tourNavRef.current === tourStep) return;
    const target = tourSteps[tourStep]?.path;
    if (target) {
      tourNavRef.current = tourStep;
      if (target !== route) navigate(target);
    }
  }, [tourStep, tourSteps, route, navigate]);

  // Auto-start once per role, after the first render settles.
  useEffect(() => {
    if (welcomeOpen || tourReady || !user?.role || route === "/" || route.startsWith("/tv")) return;
    let seen = "1";
    try {
      seen = localStorage.getItem(tourKey) || "";
      const active = sessionStorage.getItem(tourSessionKey);
      if (active !== null && active !== "") seen = "1";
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
  }, [welcomeOpen, tourReady, tourKey, tourSessionKey, user?.role, route]);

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
  const showAiFab = route !== "/edura-canvas";
  const centreAction = canScan ? "/scan" : allowed.includes("/edura-canvas") ? "/edura-canvas" : allowed[0];
  const primaryNav = useMemo(() => {
    const first = (allowed[0] || "/").replace("/dashboard/", "/dashboard/");
    const order = [allowed[0], ...NAV.map((n) => n.path).filter((p) => allowed.includes(p) && p !== allowed[0])];
    return order.slice(0, 4).map((p) => NAV.find((n) => n.path === p)).filter(Boolean).map((n) => ({ ...n, path: n.path === first ? allowed[0] : n.path }));
  }, [allowed]);
  const aiAllowed = user.role !== "wali_murid" || allowed.includes("/edura-canvas");

  const blocked = maintenance && !["owner", "edura_admin"].includes(user.role);

  // Ctrl/Cmd+K opens the command palette; global student event opens the profile sheet.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    const onStudent = (e) => setGlobalStudent(e.detail || null);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_STUDENT_EVENT, onStudent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_STUDENT_EVENT, onStudent);
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => refreshSystemStatus(), 45000);
    const onFocus = () => refreshSystemStatus();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshSystemStatus]);
  const pageAllowed = allowed.includes(route) || route === "/dashboard" || route === "/bantuan" || route === "/persetujuan";

  // One boot loader for the whole app: while the first data sync runs, show the
  // middle-screen card instead of per-page skeletons (which dropped the sidebar).
  if (hydrating && !blocked) return <BootLoader />;

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] relative">
      {/* Top bar — deliberately quiet: identity + notifications + one menu button */}
      <header className="relative z-30 border-b border-[var(--border-soft)]" style={{ background: "var(--surface-float)", paddingTop: "env(safe-area-inset-top)" }}>
        <a href="#edura-main" className="skip-link">
          Lompat ke konten
        </a>
        <div className="max-w-[1140px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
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
          </div>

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
              onClick={() => setPaletteOpen(true)}
              aria-label={t("searchQuick") + " (Ctrl K)"}
              data-tour="quick-search"
              className="glass-tile h-11 px-3.5 rounded-full hidden sm:flex items-center gap-2 cursor-pointer"
            >
              <Icon name="search" size={15} />
              <span className="t-200 font-bold hidden md:inline">{t("searchQuick")}</span>
              <kbd className="t-100 mono hidden md:inline opacity-60">Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label={t("searchQuick")}
              data-tour="quick-search-mobile"
              className="glass-tile w-11 h-11 rounded-full grid place-items-center cursor-pointer sm:hidden"
            >
              <Icon name="search" size={16} />
            </button>
            <button
              ref={openerRef}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              aria-label="Buka menu navigasi"
              className="glass-tile w-11 h-11 rounded-full grid place-items-center cursor-pointer hidden sm:grid"
            >
              <Icon name="filter" size={16} />
            </button>

            {route !== "/edura-canvas" && !blocked && (
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                aria-label="Buka Edura AI"
                aria-haspopup="dialog"
                className="glass-tile h-11 px-3.5 rounded-full hidden lg:flex items-center gap-2 cursor-pointer"
              >
                <Icon name="sparkles" size={16} />
                <span className="t-200 font-extrabold">Edura AI</span>
              </button>
            )}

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

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu & profil"
              aria-haspopup="dialog"
              className="w-11 h-11 rounded-full grid place-items-center cursor-pointer shrink-0 t-200 font-extrabold"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              {userInitials(user)}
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
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-full grid place-items-center t-300 font-extrabold shrink-0" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
                  {userInitials(user)}
                </span>
                <div className="min-w-0">
                  <div className="t-400 font-extrabold truncate">{user.name || school.shortName}</div>
                  <div className="t-200 text-[var(--text-muted)] truncate">{roleLabel(user.role)} · {user.email || school.shortName}</div>
                </div>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Tutup menu" className="w-11 h-11 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0">
                <Icon name="close" size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setPaletteOpen(true);
              }}
              className="w-full px-3 py-2.5 rounded-xl t-300 font-bold glass-tile flex items-center gap-2 cursor-pointer"
            >
              <Icon name="search" size={15} />
              Cari cepat: halaman, aksi, siswa…
            </button>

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
                  setWelcomeOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl text-left t-300 font-bold glass-tile flex items-center gap-2 cursor-pointer"
              >
                <Icon name="sparkles" size={15} />
                Putar ulang tur singkat
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setWelcomeOpen(false);
                  setTourStep(0);
                }}
                className="w-full px-3 py-2.5 rounded-xl text-left t-300 font-bold glass-tile flex items-center gap-2 cursor-pointer"
              >
                <Icon name="book" size={15} />
                Tur lengkap semua halaman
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

        <footer className="pt-6 pb-3 flex items-center justify-center text-center">
          <span className="edura-watermark" aria-label="Powered by EDURA — PT AWA Teknologi Indonesia">
            <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-5 h-5 shrink-0" />
            <span>EDURA</span>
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
        {showAiFab && (
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            aria-label="Buka Edura AI"
            aria-haspopup="dialog"
            title="Edura AI"
            className="w-12 h-12 -mt-6 rounded-full grid place-items-center shadow-2xl cursor-pointer transition active:scale-95 shrink-0"
            style={{ border: "4px solid var(--bg-page)", background: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <SparkMark size={22} />
          </button>
        )}
        {primaryNav.slice(2, 4).map((item) => (
          <DockBtn key={item.path} active={route === item.path} onClick={() => navigate(item.path)} label={item.short || t(item.key)} icon={item.icon} />
        ))}
      </nav>

      {!blocked && <EduraAiBubble navigate={navigate} route={route} pageTitle={title} open={aiOpen} onOpenChange={setAiOpen} />}
      {!blocked && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          navigate={(to) => {
            setPaletteOpen(false);
            navigate(to);
          }}
          onStartTour={() => {
            setPaletteOpen(false);
            setWelcomeOpen(false);
            setTourStep(0);
          }}
        />
      )}
      {!blocked && (
        <StudentDetailSheet
          student={globalStudent}
          open={Boolean(globalStudent)}
          onClose={() => setGlobalStudent(null)}
          canScore={["owner", "edura_admin", "admin", "wali"].includes(user.role)}
          canAttendance={["owner", "edura_admin", "admin", "wali", "tutor", "scan"].includes(user.role)}
          canMerit={["owner", "edura_admin", "admin", "wali", "tutor"].includes(user.role)}
        />
      )}
      {!blocked && welcomeOpen && <WelcomeTour onFinish={finishWelcome} />}
      {!blocked && !welcomeOpen && tourStep >= 0 && <GuidedTour steps={tourSteps} step={tourStep} onStep={setTourStep} onClose={closeTour} />}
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

function userInitials(user) {
  const source = String(user?.name || user?.email || user?.role || "E").trim();
  const parts = source.split(/[\s._@-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2)).toUpperCase();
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

/* Gemini-style four-point spark; inherits currentColor so it stays crisp on
   the solid accent button in every theme. */
function SparkMark({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <path
        d="M12 1.8c.5 4.9 2.9 7.3 7.8 7.8v.8c-4.9.5-7.3 2.9-7.8 7.8h-.8c-.5-4.9-2.9-7.3-7.8-7.8v-.8c4.9-.5 7.3-2.9 7.8-7.8h.8Z"
        fill="currentColor"
      />
    </svg>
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
