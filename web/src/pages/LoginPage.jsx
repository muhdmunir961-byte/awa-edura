import React, { useEffect, useMemo, useState } from "react";
import { THEMES, useEdura } from "../store/eduraStore";
import { api, settle } from "../lib/api";
import { useT } from "../i18n/translations";
import Icon from "../components/Icon";
import SystemBroadcastModal from "../components/SystemBroadcastModal";
import { Skeleton } from "../components/Skeleton";

const ROLES = [
  { id: "scan", name: "Petugas Gerbang", username: "petugas.gerbang", dest: "/scan", icon: "scan" },
  { id: "wali", name: "Ibu Ratna Sari", username: "wali.kelas6a", dest: "/dashboard/wali-kelas", icon: "users" },
  { id: "admin", name: "Kepala Sekolah SDN CB 09", username: "kepsek.sdncb09", dest: "/dashboard/admin", icon: "home" },
  { id: "edura_admin", name: "EDURA Administration", username: "admin.edura", dest: "/dashboard/admin", icon: "bot" },
  { id: "owner", name: "Owner EDURA", username: "owner.edura", dest: "/dashboard/admin", icon: "settings" },
  { id: "wali_murid", name: "Bapak Ahmad Fauzi", username: "wali.aisyah", dest: "/informasi", icon: "mail" },
];

export default function LoginPage({ navigate }) {
  const { school, login, theme, setTheme, lang, setLang, toast, maintenance, systemNotice, systemAlert, refreshSystemStatus } = useEdura();
  const t = useT(lang);
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("kepsek.sdncb09");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const [noticeSeen, setNoticeSeen] = useState("");
  const [ownerBypass, setOwnerBypass] = useState(false);

  useEffect(() => {
    let alive = true;
    settle(api.roles()).then((res) => {
      if (alive && res.ok && res.data?.roles) setConfigured(res.data.roles);
    });
    refreshSystemStatus();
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
    if (maintenance && !["owner", "edura_admin"].includes(role)) {
      setError("Sistem sedang dalam pemeliharaan. Akses ditutup sementara.");
      refreshSystemStatus();
      return;
    }
    setBusy(true);
    const res = await login({ role, email: username.trim(), password, name: r.name });
    setBusy(false);
    if (res.ok) {
      toast(`Masuk sebagai ${r.name}`, "ok");
      navigate(r.dest);
      return;
    }
    if (res.maintenance) refreshSystemStatus();
    setError(res.error || "Belum bisa masuk. Periksa email dan kata sandi.");
  };

  const roleBlocked = maintenance && !["owner", "edura_admin"].includes(role);

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] flex items-center justify-center p-4" style={{ paddingTop: "calc(16px + env(safe-area-inset-top))" }}>
      {loginNotice && (
        <SystemBroadcastModal
          notice={loginNotice}
          blocking={loginNotice.kind === "maintenance"}
          onDismiss={() => setNoticeSeen(loginNotice.id)}
          allowOwnerBypass={loginNotice.kind === "maintenance"}
          onOwnerBypass={() => {
            setOwnerBypass(true);
            selectRole(ROLES.find((r) => r.id === "owner"));
          }}
        />
      )}
      <main className="relative z-10 w-full max-w-[440px] glass-card-strong p-6 sm:p-7 space-y-5 anim-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 glass-tile px-3 py-2 rounded-full t-200 font-bold uppercase tracking-wide text-[var(--text-muted)]">
            <span className="w-2 h-2 rounded-full bg-[var(--ok)] live-dot" aria-hidden="true" />
            {t("systemActive")}
          </span>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 glass-tile px-1 py-0.5 rounded-full">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setTheme(th.id)}
                  aria-label={`Tema ${th.label}`}
                  aria-pressed={theme === th.id}
                  className="w-9 h-9 sm:w-11 sm:h-11 grid place-items-center cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-full border block transition ${theme === th.id ? "scale-110" : "opacity-70"}`}
                    style={{
                      background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)`,
                      borderColor: theme === th.id ? "var(--accent)" : "var(--border-soft)",
                    }}
                  />
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setLang(lang === "id" ? "en" : "id")} className="glass-tile px-3 py-2 rounded-full t-200 font-extrabold cursor-pointer">
              {lang.toUpperCase()}
            </button>
          </div>
        </div>

        <div className="luminous-hero p-5 text-center space-y-2.5">
          <img src="/assets/sdn-cb-logo.svg" alt="" className="w-20 h-20 mx-auto" />
          <h1 className="t-600 font-extrabold tracking-tight">{school.name}</h1>
          <p className="t-300 fg-hero-muted">{t("appTagline")}</p>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full t-200 font-bold" style={{ background: "rgba(0,0,0,.14)" }}>
            <span>{t("entryLimit")}</span>
            <span aria-hidden="true">·</span>
            <span>Senin–Jumat</span>
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="t-200 font-bold text-[var(--text-muted)] mb-2">Masuk sebagai</legend>
          <div className="grid grid-cols-3 gap-1.5">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => selectRole(r)}
                aria-pressed={role === r.id}
                disabled={maintenance && !["owner", "edura_admin"].includes(r.id)}
                title={maintenance && !["owner", "edura_admin"].includes(r.id) ? "Ditutup selama pemeliharaan" : undefined}
                className={`py-2.5 px-2 rounded-2xl t-200 font-bold cursor-pointer transition flex flex-col items-center gap-1 min-h-[56px] disabled:cursor-not-allowed ${
                  role === r.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"
                } ${maintenance && !["owner", "edura_admin"].includes(r.id) ? "opacity-50" : ""}`}
              >
                <Icon name={r.icon} size={15} />
                <span className="leading-tight text-center">{roleLabel(r.id, lang)}</span>
                {configured && !configured[r.id] && <span className="w-1.5 h-1.5 rounded-full bg-[var(--warn)]" title="Belum dikonfigurasi di server" aria-label="Belum dikonfigurasi di server" />}
              </button>
            ))}
          </div>
        </fieldset>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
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
              className="w-full glass-input rounded-2xl px-4 py-3 t-400"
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
                className="w-full glass-input rounded-2xl px-4 py-3 pr-12 t-400"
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
              <span>
                Mode pemeliharaan aktif — hanya Owner dan EDURA Admin yang bisa masuk.
              </span>
            </p>
          )}

          {error && (
            <p role="alert" className="badge badge-danger">
              <Icon name="alert" size={12} /> {error}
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
          {configured && !configured[role] && !maintenance && (
            <p className="t-200 text-[var(--text-muted)]">
              Server belum punya akun untuk peran ini — masuk memakai data lokal sekolah.
            </p>
          )}
        </form>

        <div className="grid grid-cols-3 gap-2">
          {[
            { to: "/integrasi", icon: "bot", label: "Telegram" },
            { to: "/integrasi", icon: "send", label: "WhatsApp" },
            { to: "/informasi", icon: "info", label: lang === "en" ? "Information" : "Informasi" },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={() => navigate(b.to)}
              className="glass-tile py-3 px-2 t-200 font-bold flex flex-col items-center gap-1.5 cursor-pointer transition"
            >
              <Icon name={b.icon} size={16} />
              {b.label}
            </button>
          ))}
        </div>

        <div className="pt-4 border-t border-[var(--border-soft)] flex items-center justify-center gap-2">
          <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-5 h-5 shrink-0 opacity-70" />
          <span className="t-200 text-[var(--text-muted)]">
            Powered by <strong className="text-[var(--text-main)]">EDURA</strong> · PT AWA Teknologi Indonesia
          </span>
        </div>
      </main>
    </div>
  );
}

function roleLabel(id, lang) {
  const map = {
    scan: lang === "en" ? "Scanner" : "Petugas",
    wali: lang === "en" ? "Homeroom" : "Wali Kelas",
    admin: lang === "en" ? "Principal" : "Kepsek",
    edura_admin: "EDURA",
    owner: lang === "en" ? "Owner" : "Pemilik",
    wali_murid: lang === "en" ? "Parent" : "Wali Murid",
  };
  return map[id];
}
