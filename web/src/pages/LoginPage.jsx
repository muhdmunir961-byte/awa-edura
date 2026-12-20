import React, { useEffect, useMemo, useState } from "react";
import { THEMES, useEdura } from "../store/eduraStore";
import { api, settle } from "../lib/api";
import { useT } from "../i18n/translations";
import Icon from "../components/Icon";
import SystemBroadcastModal from "../components/SystemBroadcastModal";
import { Skeleton } from "../components/Skeleton";
import SchoolGallery from "../components/SchoolGallery";

const ROLES = [
  { id: "scan", name: "Petugas Gerbang", username: "", dest: "/scan", icon: "scan" },
  { id: "wali", name: "Wali Kelas", username: "", dest: "/dashboard/wali-kelas", icon: "users" },
  { id: "tutor", name: "Tutor", username: "", dest: "/dashboard/wali-kelas", icon: "graduation" },
  { id: "admin", name: "Kepala Sekolah", username: "", dest: "/dashboard/admin", icon: "home" },
  { id: "edura", name: "EDURA", username: "", dest: "/dashboard/admin", icon: "settings" },
  { id: "wali_murid", name: "Wali Murid", username: "", dest: "/informasi", icon: "mail" },
];

export default function LoginPage({ navigate }) {
  const { school, login, theme, setTheme, lang, setLang, toast, maintenance, systemNotice, systemAlert, refreshSystemStatus, publicGallery, loadPublicGallery } = useEdura();
  const t = useT(lang);
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(null);
  const [authCfg, setAuthCfg] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const [noticeSeen, setNoticeSeen] = useState("");
  const [ownerBypass, setOwnerBypass] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [installEvt, setInstallEvt] = useState(null);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallEvt(e);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    let alive = true;
    settle(api.roles()).then((res) => {
      if (alive && res.ok && res.data?.roles) {
        setConfigured(res.data.roles);
        setAuthCfg(res.data);
      }
    });
    refreshSystemStatus();
    Promise.resolve(loadPublicGallery()).finally(() => { if (alive) setGalleryLoading(false); });
    const timer = setInterval(() => refreshSystemStatus(), 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // notifikasi yang ditujukan ke layar login / semua layar
  const loginNotice = useMemo(() => {
    if (ownerBypass) return null;
    const candidates = [systemAlert, systemNotice].filter(Boolean);
    const found = candidates.find((n) => n.audience === "login" || n.audience === "all" || n.kind === "maintenance");
    if (found) {
      if (found.kind !== "maintenance" && found.id === noticeSeen) return null;
      return found;
    }
    // maintenance without a stored notice still gets a blocking pop-up
    if (maintenance) {
      return {
        id: "maintenance-default",
        kind: "maintenance",
        severity: "danger",
        audience: "login",
        title: "Sistem sedang dalam pemeliharaan",
        message:
          "Akses sekolah ditutup sementara untuk pemeliharaan. Semua data absensi tersimpan aman. Silakan coba lagi nanti.",
        author: "Owner EDURA",
      };
    }
    return null;
  }, [systemAlert, systemNotice, noticeSeen, maintenance, ownerBypass]);

  const selectRole = (r) => {
    setRole(r.id);
    setUsername(r.username);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const r = ROLES.find((x) => x.id === role);
    if (!username.trim() || !password.trim()) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }
    if (maintenance && !["owner", "edura_admin", "edura"].includes(role)) {
      setError("Sistem sedang dalam pemeliharaan. Akses ditutup sementara.");
      refreshSystemStatus();
      return;
    }
    setBusy(true);
    let res = await login({ role: role === "edura" ? "edura_admin" : role, email: username.trim(), password, name: r.name });
    if (!res.ok && role === "edura") {
      // the merged card also accepts the Owner account
      res = await login({ role: "owner", email: username.trim(), password, name: r.name });
    }
    setBusy(false);
    if (res.ok) {
      toast(`Masuk sebagai ${r.name}`, "ok");
      navigate(r.dest);
      return;
    }
    if (res.maintenance) refreshSystemStatus();
    setError(res.error || "Belum bisa masuk. Periksa email dan kata sandi.");
  };

  const roleBlocked = maintenance && !["owner", "edura_admin", "edura"].includes(role);

  const roleMeta = [
    { id: "scan", icon: "scan", hint: t("roleScanHint") },
    { id: "wali", icon: "users", hint: t("roleWaliHint") },
    { id: "tutor", icon: "graduation", hint: t("roleTutorHint") },
    { id: "admin", icon: "home", hint: t("roleAdminHint") },
    { id: "wali_murid", icon: "mail", hint: t("roleParentHint") },
    { id: "edura", icon: "settings", hint: t("roleEduraHint") },
  ];

  return (
    <div
      className="min-h-dvh ambient-canvas text-[var(--text-main)] flex flex-col items-center justify-center px-4 py-6 sm:px-6"
      style={{ paddingTop: "calc(20px + env(safe-area-inset-top))", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}
    >
      {loginNotice && (
        <SystemBroadcastModal
          notice={loginNotice}
          blocking={loginNotice.kind === "maintenance"}
          onDismiss={() => setNoticeSeen(loginNotice.id)}
          allowOwnerBypass={loginNotice.kind === "maintenance"}
          onOwnerBypass={() => {
            setOwnerBypass(true);
            selectRole(ROLES.find((r) => r.id === "edura"));
          }}
        />
      )}

      <main className="relative z-10 w-full max-w-[560px] lg:max-w-[1040px] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-5 sm:gap-6 items-start anim-pop-in">
        {/* Brand / identity panel — dark glass, no pastel wash */}
        <section className="glass-card-strong p-6 sm:p-8 flex flex-col gap-5 order-2 lg:order-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="flex items-center gap-3 min-w-0 flex-1 basis-[240px]">
              <img src="/assets/sdn-cb-logo.svg" alt="" className="w-11 h-11 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="t-100 font-bold uppercase tracking-[0.16em] text-[var(--text-faint)]">AWA EDURA</p>
                <h1 className="t-500 font-extrabold tracking-tight leading-snug text-balance">{school.name}</h1>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 glass-tile px-2.5 py-1.5 rounded-full t-100 font-bold uppercase tracking-wide text-[var(--text-muted)] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)] live-dot" aria-hidden="true" />
              {t("systemActive")}
            </span>
          </div>

          <div className="space-y-2.5 max-w-[40ch]">
            <h2 className="t-600 font-extrabold tracking-tight">{t("loginHeading")}</h2>
            <p className="t-300 text-[var(--text-muted)] leading-relaxed">{t("loginSub")}</p>
          </div>

          <ul className="hidden sm:grid grid-cols-2 gap-x-4 gap-y-1.5 t-200 text-[var(--text-muted)]">
            {[
              [t("roleScan"), t("roleScanHint")],
              [t("roleWali"), t("roleWaliHint")],
              [t("roleAdmin"), t("roleAdminHint")],
              [t("roleWaliMurid"), t("roleParentHint")],
            ].map(([name, hint]) => (
              <li key={name} className="flex items-baseline gap-2">
                <span className="w-1 h-1 rounded-full bg-[var(--accent)] shrink-0" aria-hidden="true" />
                <span><strong className="text-[var(--text-main)]">{name}</strong> — {hint}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-2 t-100 text-[var(--text-muted)] pt-2 border-t border-[var(--border-soft)]">
            <span className="glass-tile px-2.5 py-1 rounded-full font-bold num">{t("entryLimit")}</span>
            <span className="glass-tile px-2.5 py-1 rounded-full font-bold">{t("weekdays")}</span>
          </div>
        </section>

        {/* Auth panel */}
        <section className="glass-card-strong p-5 sm:p-6 space-y-5 order-1 lg:order-2">
          <div className="flex items-center justify-end gap-1.5">
            <div className="flex items-center gap-0.5 glass-tile px-1 py-0.5 rounded-full">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setTheme(th.id)}
                  aria-label={`Tema ${th.label}`}
                  aria-pressed={theme === th.id}
                  className="w-8 h-8 sm:w-9 sm:h-9 grid place-items-center cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-full border block transition ${theme === th.id ? "scale-110" : "opacity-70"}`}
                    style={{
                      background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)`,
                      borderColor: theme === th.id ? "var(--accent)" : "var(--border-soft)",
                    }}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLang(lang === "id" ? "en" : "id")}
              className="glass-tile px-2.5 py-1.5 rounded-full t-100 font-extrabold cursor-pointer"
              aria-label="Ganti bahasa"
            >
              {lang.toUpperCase()}
            </button>
          </div>

          <fieldset className="space-y-2">
            <legend className="t-200 font-bold text-[var(--text-muted)] mb-1">{t("loginAs")}</legend>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 auto-rows-fr gap-2 items-stretch">
              {roleMeta.map((r) => {
                const active = role === r.id;
                const blocked = maintenance && !["owner", "edura_admin", "edura"].includes(r.id);
                const missing = configured && !(configured[r.id] || (r.id === "edura" && (configured.edura_admin || configured.owner)));
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => selectRole(ROLES.find((x) => x.id === r.id))}
                    aria-pressed={active}
                    disabled={blocked}
                    title={blocked ? "Ditutup selama pemeliharaan" : r.hint}
                    className={`relative p-3 rounded-2xl text-left cursor-pointer transition flex items-start gap-2.5 h-full min-h-[66px] disabled:cursor-not-allowed ${
                      active
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "glass-tile text-[var(--text-main)] hover:border-[var(--border-strong)]"
                    } ${blocked ? "opacity-45" : ""}`}
                  >
                    <span className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${active ? "bg-black/10" : "inset"}`}>
                      <Icon name={r.icon} size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="t-200 font-extrabold block leading-tight">{roleLabel(r.id, lang)}</span>
                      <span className={`t-100 block leading-snug ${active ? "opacity-70" : "text-[var(--text-muted)]"}`}>{r.hint}</span>
                    </span>
                    {missing && (
                      <span
                        className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[var(--warn)]"
                        title="Belum dikonfigurasi di server"
                        aria-label="Belum dikonfigurasi di server"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <div>
              <label htmlFor="login-email" className="block t-200 font-bold text-[var(--text-muted)] mb-1.5">
                {t("username")}
              </label>
              <input
                id="login-email"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full glass-input rounded-2xl px-4 py-3 t-300"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="block t-200 font-bold text-[var(--text-muted)] mb-1.5">
                {t("password")}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full glass-input rounded-2xl px-4 py-3 pr-12 t-300"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full glass-tile grid place-items-center cursor-pointer"
                >
                  <Icon name="eye" size={15} />
                </button>
              </div>
            </div>

            {maintenance && (
              <p role="alert" className="badge badge-danger w-full justify-start py-2 px-3 whitespace-normal text-left">
                <Icon name="alert" size={12} className="shrink-0" />
                <span>Mode pemeliharaan aktif — hanya EDURA yang bisa masuk.</span>
              </p>
            )}

            {error && (
              <p role="alert" className="badge badge-danger w-full justify-start py-2 px-3 whitespace-normal text-left">
                <Icon name="alert" size={12} className="shrink-0" /> {error}
              </p>
            )}

            <button type="submit" disabled={busy || roleBlocked} className="btn btn-primary w-full" style={{ minHeight: 50 }}>
              {roleBlocked ? (
                <>
                  <Icon name="alert" size={16} /> Akses ditutup — pemeliharaan
                </>
              ) : busy ? (
                <>
                  <Icon name="loader" size={16} className="animate-spin" /> {t("signingIn")}
                </>
              ) : (
                t("loginBtn")
              )}
            </button>
            {configured && !(configured[role] || (role === "edura" && (configured.edura_admin || configured.owner))) && !maintenance && (
              <p className="t-200 text-[var(--text-muted)] leading-relaxed">
                {authCfg?.localSessions && (role === "wali_murid" || role === "wali" || role === "scan")
                  ? "Belum ada akun untuk peran ini — masuk memakai data lokal sekolah."
                  : "Belum ada akun untuk peran ini. Minta admin EDURA membuat akun di Pengaturan → Akun login."}
              </p>
            )}
          </form>

          {installEvt && (
            <button
              type="button"
              onClick={async () => {
                try {
                  installEvt.prompt();
                  await installEvt.userChoice;
                } catch {}
                setInstallEvt(null);
              }}
              className="btn btn-ghost btn-sm w-full"
            >
              <Icon name="download" size={14} /> Pasang aplikasi di perangkat
            </button>
          )}

          <div className="pt-3 border-t border-[var(--border-soft)] space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 t-100">
              <button type="button" onClick={() => navigate("/bantuan")} className="font-bold text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer">
                Bantuan &amp; Customer Service
              </button>
              <span className="text-[var(--text-faint)]" aria-hidden="true">·</span>
              <button type="button" onClick={() => navigate("/privasi")} className="font-bold text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer">
                Kebijakan Privasi
              </button>
              <span className="text-[var(--text-faint)]" aria-hidden="true">·</span>
              <button type="button" onClick={() => navigate("/persetujuan")} className="font-bold text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer">
                Surat Persetujuan
              </button>
              {school.supportEmail && (
                <>
                  <span className="text-[var(--text-faint)]" aria-hidden="true">·</span>
                  <a href={`mailto:${school.supportEmail}`} className="font-bold text-[var(--text-muted)] hover:text-[var(--accent)]">{school.supportEmail}</a>
                </>
              )}
            </div>
            <div className="flex items-center justify-center gap-2">
              <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-4 h-4 shrink-0 opacity-70" />
              <span className="t-100 text-[var(--text-faint)]">
                Powered by <strong className="text-[var(--text-muted)]">EDURA</strong> · PT AWA Teknologi Indonesia
              </span>
            </div>
          </div>
        </section>
      </main>

      <section className="relative z-10 w-full max-w-[560px] lg:max-w-[1040px] mt-4 sm:mt-6 anim-fade-up">
        <div className="glass-card-strong p-4 sm:p-5">
          <SchoolGallery
            items={publicGallery}
            loading={galleryLoading}
            title="Galeri sekolah"
            subtitle="Pencapaian, walkthrough, kegiatan, dan fasilitas sekolah."
            compact
          />
        </div>
      </section>
    </div>
  );
}

function roleLabel(id, lang) {
  const map = {
    scan: lang === "en" ? "Gate Scanner" : "Petugas Gerbang",
    wali: lang === "en" ? "Homeroom" : "Wali Kelas",
    tutor: lang === "en" ? "Tutor" : "Tutor",
    admin: lang === "en" ? "Principal" : "Kepsek",
    edura_admin: "EDURA",
    owner: "EDURA",
    edura: "EDURA",
    wali_murid: lang === "en" ? "Parent" : "Wali Murid",
  };
  return map[id];
}
