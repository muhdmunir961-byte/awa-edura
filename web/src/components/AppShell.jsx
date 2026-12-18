import React, { useState } from "react";
import { ROLE_ROUTES, THEMES, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import EduraAiBubble from "./EduraAiBubble";
import SystemBroadcastModal from "./SystemBroadcastModal";

export default function AppShell({ route, navigate, title, subtitle, children }) {
  const { school, user, theme, setTheme, lang, setLang, toastMsg, notifications, maintenance } = useEdura();
  const t = useT(lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const failedCount = notifications.filter((n) => n.status === "gagal").length;

  const allowed = ROLE_ROUTES[user.role] || ROLE_ROUTES.wali_murid;
  const allItems = [
    { path: "/dashboard/admin", label: t("navAdmin") },
    { path: "/dashboard/wali-kelas", label: t("navWali") },
    { path: "/scan", label: t("navScan") },
    { path: "/siswa", label: t("navSiswa") },
    { path: "/kelas", label: "Kelas" },
    { path: "/guru", label: "Guru" },
    { path: "/penilaian", label: "Penilaian" },
    { path: "/info", label: "Info" },
    { path: "/informasi", label: "Informasi" },
    { path: "/kartu-qr", label: t("navKartu") },
    { path: "/pengumuman", label: t("navAcara") },
    { path: "/edura-canvas", label: t("navCanvas") },
    { path: "/tv", label: t("navTv") },
    { path: "/integrasi", label: t("navIntegrasi") },
    { path: "/rekap", label: t("navRekap") },
    { path: "/notifikasi", label: t("navNotif") },
    { path: "/pengaturan", label: t("navSettings") },
  ];
  const navItems = allItems.filter((item) => allowed.includes(item.path));
  const pageAllowed = allowed.includes(route) || route === "/dashboard" || route === "/demo";

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] relative pb-28">
      {/* Static AWA watermark */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none flex items-center justify-center z-0 select-none"
      >
        <img
          src="/assets/awa-logo.svg"
          alt=""
          className="w-[340px] sm:w-[460px] opacity-[0.05] grayscale"
        />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 backdrop-blur-xl border-b border-[var(--glass-border)] bg-[var(--bg-page)]/65">
        <div className="max-w-[1140px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/dashboard/admin")}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-10 h-10 rounded-2xl glass-tile flex items-center justify-center p-1">
              <img src="/assets/sdn-cb-logo.svg" alt="SDN CB 09" className="w-8 h-8" />
            </div>
            <div>
              <div className="text-[13.5px] font-extrabold tracking-tight leading-tight">
                {school.shortName}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                {user.role.toUpperCase()} · {school.entryCutoff}
              </div>
            </div>
          </button>

          {/* Desktop compact pills */}
          <nav className="hidden xl:flex items-center gap-1 glass-card px-2 py-1 rounded-full">
            {navItems.slice(0, 8).map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-full text-[11.5px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              •••
            </button>
          </nav>

          {/* Right controls: Language + Theme + Alerts + Menu */}
          <div className="flex items-center gap-1.5 relative">
            <button
              type="button"
              onClick={() => setLang(lang === "id" ? "en" : "id")}
              className="glass-tile px-2.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase cursor-pointer"
              title="Bahasa / Language"
            >
              {lang.toUpperCase()}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setThemeOpen((v) => !v)}
                className="glass-tile px-2.5 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                title="Pilih Tema Warna"
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/30"
                  style={{ background: THEMES.find((x) => x.id === theme)?.preview[1] }}
                />
                <span className="hidden sm:inline">Tema</span>
              </button>
              {themeOpen && (
                <div className="absolute right-0 mt-2 w-48 glass-card-strong p-1.5 rounded-2xl z-50 space-y-1 shadow-2xl">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => {
                        setTheme(th.id);
                        setThemeOpen(false);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left text-[12px] font-bold flex items-center gap-2.5 cursor-pointer ${
                        theme === th.id
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "hover:bg-[var(--glass-tile-hover)]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                        style={{ background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)` }}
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
              aria-label="Notifikasi"
              className="glass-tile px-2.5 py-1.5 rounded-full text-[11.5px] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {failedCount > 0 && (
                <span className="bg-rose-500 text-white text-[10px] px-1.5 rounded-full">{failedCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="xl:hidden w-9 h-9 rounded-full glass-tile flex items-center justify-center cursor-pointer"
              aria-label="Menu"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Full Drawer Menu */}
        {menuOpen && (
          <div className="max-w-[1140px] mx-auto px-4 pb-3">
            <div className="glass-card-strong p-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => {
                    navigate(item.path);
                    setMenuOpen(false);
                  }}
                  className={`px-3 py-2 rounded-xl text-left text-[12px] font-bold cursor-pointer ${
                    route === item.path
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "glass-tile"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  setMenuOpen(false);
                }}
                className="px-3 py-2 rounded-xl text-left text-[12px] font-bold bg-rose-500/20 text-rose-300 cursor-pointer"
              >
                {t("logout")}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Container */}
      <main className="relative z-10 max-w-[1140px] mx-auto px-4 pt-4 space-y-4">
        {maintenance && !["owner", "edura_admin"].includes(user.role) && (
          <section className="glass-card-strong border border-amber-400/30 p-7 text-center space-y-3 anim-pop-in">
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-400/15 text-amber-300 flex items-center justify-center text-xl font-bold">!</div>
            <h1 className="text-[20px] font-extrabold">Sistem sedang dalam pemeliharaan</h1>
            <p className="text-[13px] text-[var(--text-muted)] max-w-md mx-auto">Akses dihentikan sementara. Coba lagi setelah pemeliharaan selesai.</p>
          </section>
        )}
        {title && (
          <div className="px-1">
            <h1 className="text-[22px] sm:text-[27px] font-extrabold tracking-tight leading-tight">{title}</h1>
            {subtitle && <p className="text-[13px] text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
          </div>
        )}

        <div key={route} className="page-enter space-y-4">
          {maintenance && !["owner", "edura_admin"].includes(user.role) ? null : pageAllowed ? children : (
            <div className="glass-card p-8 text-center space-y-3 anim-pop-in">
              <h2 className="text-[18px] font-extrabold">Akses ditolak</h2>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Halaman ini tidak tersedia untuk peran {user.role}.
              </p>
              <button
                type="button"
                onClick={() => navigate(allowed[0] || "/info")}
                className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[12.5px] font-extrabold cursor-pointer btn-slide"
              >
                Kembali
              </button>
            </div>
          )}
        </div>

        <footer className="pt-5 pb-8 flex items-center justify-center gap-2 text-center">
          <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span className="text-[11px] text-[var(--text-muted)]">
            Powered by <strong className="text-[var(--text-main)]">EDURA</strong> | PT AWA Teknologi Indonesia
          </span>
        </footer>
      </main>

      {/* Floating Glass Dock */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed bottom-3.5 left-1/2 -translate-x-1/2 w-[min(450px,calc(100%-24px))] glass-dock rounded-[32px] px-4 py-2 flex items-center justify-between z-40"
      >
        <DockBtn active={route === "/dashboard/admin"} onClick={() => navigate("/dashboard/admin")} label={t("navAdmin")} icon="home" />
        <DockBtn active={route === "/siswa"} onClick={() => navigate("/siswa")} label={t("navSiswa")} icon="users" />
        <button
          type="button"
          onClick={() => navigate("/scan")}
          aria-label="Scan QR"
          className="w-13 h-13 -mt-5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] ring-4 ring-[var(--bg-page)] flex items-center justify-center shadow-2xl cursor-pointer transition active:scale-95"
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="3" y="3" width="7" height="7" rx="1.2" />
            <rect x="14" y="3" width="7" height="7" rx="1.2" />
            <rect x="3" y="14" width="7" height="7" rx="1.2" />
            <path d="M14 14h3v3h-3zM20 14v3M17 20h4" />
          </svg>
        </button>
        <DockBtn active={route === "/edura-canvas"} onClick={() => navigate("/edura-canvas")} label="Canvas" icon="spark" />
        <DockBtn active={route === "/tv"} onClick={() => navigate("/tv")} label="TV" icon="tv" />
      </nav>

      {/* Global Edura AI Bubble & Owner System Popup */}
      <EduraAiBubble navigate={navigate} route={route} pageTitle={title} />
      <SystemBroadcastModal />

      {toastMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-[var(--accent)] text-[var(--accent-ink)] text-[12.5px] font-bold px-4 py-2.5 rounded-full shadow-2xl z-50 whitespace-nowrap max-w-[90vw] truncate">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function DockBtn({ active, onClick, label, icon }) {
  const paths = {
    home: <path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20v-9.5z" />,
    users: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
      </>
    ),
    spark: <path d="M12 3l2.2 6.2L20 12l-5.8 2.8L12 21l-2.2-6.2L4 12l5.8-2.8z" />,
    tv: (
      <>
        <rect x="2" y="4" width="20" height="14" rx="2.5" />
        <path d="M8 21h8M12 18v3" />
      </>
    ),
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl cursor-pointer transition ${
        active ? "text-[var(--text-main)] font-bold" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
      }`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {paths[icon]}
      </svg>
      <span className="text-[10px]">{label}</span>
    </button>
  );
}
