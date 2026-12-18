import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ROLE_ROUTES, THEMES, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import Icon from "./Icon";
import EduraAiBubble from "./EduraAiBubble";
import SystemBroadcastModal from "./SystemBroadcastModal";
import ScanSheet from "./ScanSheet";

const NAV = [
  { path: "/dashboard/admin", key: "navAdmin", icon: "home" },
  { path: "/dashboard/wali-kelas", key: "navWali", icon: "users" },
  { path: "/scan", key: "navScan", icon: "scan" },
  { path: "/siswa", key: "navSiswa", icon: "users" },
  { path: "/kelas", key: "navKelas", icon: "book" },
  { path: "/guru", key: "navGuru", icon: "graduation" },
  { path: "/penilaian", key: "navNilai", icon: "chart" },
  { path: "/info", key: "navInfo", icon: "info" },
  { path: "/informasi", key: "navInformasi", icon: "globe" },
  { path: "/kartu-qr", key: "navKartu", icon: "scan" },
  { path: "/aktiviti", key: "navAktiviti", icon: "sparkles" },
  { path: "/pengumuman", key: "navAcara", icon: "send" },
  { path: "/edura-canvas", key: "navCanvas", icon: "sparkles" },
  { path: "/tv", key: "navTv", icon: "tv" },
  { path: "/integrasi", key: "navIntegrasi", icon: "bot" },
  { path: "/rekap", key: "navRekap", icon: "clipboard" },
  { path: "/notifikasi", key: "navNotif", icon: "bell" },
  { path: "/pengaturan", key: "navSettings", icon: "settings" },
];

export default function AppShell({ route, navigate, title, subtitle, actions, children }) {
  const { school, user, theme, setTheme, lang, setLang, toastMsg, toastKind, notifications, maintenance, offline, syncPending, hydrating, lastSync, logout, authRequired, ensureSession, refreshSystemStatus } =
    useEdura();
  const t = useT(lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const closeScan = useCallback(() => setScanOpen(false), []);
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const failedCount = notifications.filter((n) => n.status === "gagal").length;
  const allowed = ROLE_ROUTES[user.role] || ROLE_ROUTES.wali_murid;
  const navItems = useMemo(() => NAV.filter((item) => allowed.includes(item.path)), [allowed]);

  useEffect(() => {
    if (!themeOpen) return undefined;
    const onDown = (e) => {
      if (themeRef.current && !themeRef.current.contains(e.target)) setThemeOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setThemeOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [themeOpen]);

  const canScan = allowed.includes("/scan");
  const centreAction = canScan ? "/scan" : allowed.includes("/edura-canvas") ? "/edura-canvas" : allowed[0];
  const dock = navItems.filter((i) => i.path !== centreAction).slice(0, 4);

  const blocked = maintenance && !["owner", "edura_admin"].includes(user.role);

  // keep maintenance + system notice fresh while the shell is open
  useEffect(() => {
    const id = setInterval(() => refreshSystemStatus(), 45000);
    const onFocus = () => refreshSystemStatus();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshSystemStatus]);
  const pageAllowed = allowed.includes(route) || route === "/dashboard" || route === "/demo";

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] relative">
      <a
        href="#edura-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn btn-primary"
      >
        Lompat ke konten
      </a>

      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-soft)]" style={{ background: "var(--surface-float)", paddingTop: "env(safe-area-inset-top)" }}>
        <div className="max-w-[1140px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button type="button" onClick={() => navigate(allowed[0] || "/")} className="flex items-center gap-2.5 text-left cursor-pointer min-w-0">
            <div className="w-10 h-10 rounded-2xl glass-tile grid place-items-center p-1 shrink-0">
              <img src="/assets/sdn-cb-logo.svg" alt="" className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="t-400 font-extrabold tracking-tight truncate max-w-[38vw] sm:max-w-none">{school.shortName}</div>
              <div className="t-200 font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${offline ? "bg-[var(--warn)]" : "bg-[var(--ok)]"} live-dot`} aria-hidden="true" />
                <span className="truncate max-w-[38vw] sm:max-w-none">{roleLabel(user.role)}</span>
                <span className="hidden sm:inline">· masuk {school.entryCutoff}</span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 relative shrink-0">
            {syncPending > 0 && (
              <span className="badge badge-warn hidden sm:inline-flex" title="Perubahan menunggu dikirim ke server">
                <Icon name="refresh" size={12} /> {syncPending}
              </span>
            )}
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
              onClick={() => setLang(lang === "id" ? "en" : "id")}
              className="glass-tile h-11 min-w-11 px-3 rounded-full t-200 font-extrabold cursor-pointer grid place-items-center"
              title={lang === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
              aria-label={lang === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
            >
              {lang.toUpperCase()}
            </button>

            <div className="relative" ref={themeRef}>
              <button
                type="button"
                onClick={() => setThemeOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={themeOpen}
                aria-label="Pilih tema warna"
                className="glass-tile h-11 px-3 rounded-full t-200 font-bold flex items-center gap-1.5 cursor-pointer"
                title="Pilih tema warna"
              >
                <Icon name="palette" size={15} />
                <span className="hidden sm:inline">Tema</span>
              </button>
              {themeOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-52 glass-card-strong p-1.5 rounded-2xl z-50 space-y-0.5 anim-pop-in">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={theme === th.id}
                      onClick={() => {
                        setTheme(th.id);
                        setThemeOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-left t-300 font-bold flex items-center gap-2.5 cursor-pointer ${
                        theme === th.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "hover:bg-[var(--surface-2-hover)]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border shrink-0"
                        style={{ background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)`, borderColor: "var(--border-strong)" }}
                        aria-hidden="true"
                      />
                      <span>{th.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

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
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Menu navigasi"
              className="glass-tile w-11 h-11 rounded-full grid place-items-center cursor-pointer"
            >
              <Icon name={menuOpen ? "close" : "more"} size={16} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="max-w-[1140px] mx-auto px-4 pb-3 anim-slide-down">
            <div className="glass-card-strong p-2.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  aria-current={route === item.path ? "page" : undefined}
                  onClick={() => {
                    navigate(item.path);
                    setMenuOpen(false);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-left t-300 font-bold flex items-center gap-2 cursor-pointer ${
                    route === item.path ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                  }`}
                >
                  <Icon name={item.icon} size={15} />
                  <span className="truncate">{t(item.key)}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                  navigate("/");
                }}
                className="px-3 py-2.5 rounded-xl text-left t-300 font-bold flex items-center gap-2 badge-danger cursor-pointer"
              >
                <Icon name="logout" size={15} />
                {t("logout")}
              </button>
            </div>
          </div>
        )}
      </header>

      <main
        id="edura-main"
        className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6 space-y-4"
        style={{ paddingTop: 16, paddingBottom: `calc(104px + env(safe-area-inset-bottom))` }}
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
            <p className="t-300 text-[var(--text-muted)]">Halaman ini tidak tersedia untuk peran {user.role}.</p>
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
            {lastSync && !offline ? ` · sinkron ${new Date(lastSync).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : ""}
          </span>
        </footer>
      </main>

      {/* Bottom dock — role aware */}
      <nav
        aria-label="Navigasi utama"
        className="glass-dock fixed left-1/2 -translate-x-1/2 rounded-[28px] px-3 py-2 flex items-center justify-between gap-1 z-40"
        style={{ bottom: `calc(14px + env(safe-area-inset-bottom))`, width: "min(460px, calc(100% - 24px))" }}
      >
        {dock.slice(0, 2).map((item) => (
          <DockBtn key={item.path} active={route === item.path} onClick={() => navigate(item.path)} label={t(item.key)} icon={item.icon} />
        ))}
        <button
          type="button"
          onClick={() => (canScan ? setScanOpen(true) : navigate(centreAction))}
          aria-label={canScan ? "Scan kartu QR" : "Canvas"}
          aria-haspopup={canScan ? "dialog" : undefined}
          aria-current={!canScan && route === centreAction ? "page" : undefined}
          className="w-12 h-12 -mt-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shadow-2xl cursor-pointer transition active:scale-95 shrink-0"
          style={{ border: "4px solid var(--bg-page)" }}
        >
          <Icon name={canScan ? "scan" : "sparkles"} size={20} />
        </button>
        {dock.slice(2, 4).map((item) => (
          <DockBtn key={item.path} active={route === item.path} onClick={() => navigate(item.path)} label={t(item.key)} icon={item.icon} />
        ))}
      </nav>

      {!blocked && <EduraAiBubble navigate={navigate} route={route} pageTitle={title} />}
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
      scan: "Petugas Scan",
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
