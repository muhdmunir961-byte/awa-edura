import React, { useState } from "react";
import { THEMES, useEdura } from "../store/eduraStore";
import { useT, L } from "../i18n/translations";

export default function LoginPage({ navigate }) {
  const { school, setUser, theme, setTheme, lang, setLang, toast } = useEdura();
  const t = useT(lang);
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("admin.sdncb09");
  const [password, setPassword] = useState("••••••••");

  const roles = [
    { id: "scan", label: L(lang, "Petugas", "Scanner"), user: "petugas.gerbang", name: "Petugas Gerbang", dest: "/scan" },
    { id: "wali", label: t("roleWali"), user: "wali.kelas6a", name: "Ibu Ratna Sari", dest: "/dashboard/wali-kelas" },
    { id: "admin", label: L(lang, "Kepala Sekolah", "Principal"), user: "kepsek.sdncb09", name: "Kepala Sekolah SDN CB 09", dest: "/dashboard/admin" },
    { id: "edura_admin", label: L(lang, "EDURA Admin", "EDURA Admin"), user: "admin.edura", name: "EDURA Administration", dest: "/dashboard/admin" },
    { id: "owner", label: L(lang, "Pemilik", "Owner"), user: "owner.edura", name: "Owner EDURA", dest: "/dashboard/admin" },
    { id: "wali_murid", label: t("roleWaliMurid"), user: "wali.aisyah", name: "Bapak Ahmad Fauzi", dest: "/edura-canvas" },
  ];

  const selectRole = (r) => {
    setRole(r.id);
    setUsername(r.user);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const r = roles.find((x) => x.id === role);
    setUser({ name: r.name, role: r.id, classId: "6A" });
    toast(`${r.name}`);
    navigate(r.dest);
  };

  return (
    <div className="min-h-dvh ambient-canvas text-[var(--text-main)] flex items-center justify-center p-4 relative">
      {/* Static AWA watermark */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none flex items-center justify-center z-0">
        <img src="/assets/awa-logo.svg" alt="" className="w-[380px] opacity-[0.05] grayscale" />
      </div>

      <div className="relative z-10 w-full max-w-[440px] glass-card-strong p-6 sm:p-7 space-y-5 anim-pop-in">
        {/* Top bar: status + theme swatches + ID/EN */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 glass-tile px-3 py-1.5 rounded-full text-[10.5px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {t("systemActive")}
          </span>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 glass-tile px-2 py-1 rounded-full">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setTheme(th.id)}
                  title={th.label}
                  className={`w-3.5 h-3.5 rounded-full border cursor-pointer transition ${
                    theme === th.id ? "scale-125 border-white" : "border-white/25 opacity-70"
                  }`}
                  style={{ background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)` }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLang(lang === "id" ? "en" : "id")}
              className="glass-tile px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer"
            >
              {lang.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Luminous Frosted Hero School Card ala reference image */}
        <div className="luminous-hero p-5 text-center space-y-2.5">
          <img src="/assets/sdn-cb-logo.svg" alt={school.name} className="w-20 h-20 mx-auto drop-shadow-lg" />
          <h1 className="text-[19px] font-extrabold tracking-tight leading-snug">{school.name}</h1>
          <p className="text-[12px] opacity-80">{t("appTagline")}</p>
          <div className="inline-flex items-center gap-2 bg-black/15 px-3 py-1 rounded-full text-[11px] font-bold">
            <span>{t("entryLimit")}</span>
            <span>·</span>
            <span>12 Kelas (1A–6B)</span>
          </div>
        </div>

        {/* Role Selector */}
        <div className="grid grid-cols-3 gap-1.5 glass-tile p-1 rounded-2xl">
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => selectRole(r)}
              className={`py-2 px-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                role === r.id
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">{t("username")}</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full glass-input rounded-2xl px-4 py-3 text-[13px] font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">{t("password")}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full glass-input rounded-2xl px-4 py-3 text-[13px] font-semibold"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3.5 text-[14px] font-extrabold flex items-center justify-center gap-2 shadow-xl hover:opacity-95 transition cursor-pointer mt-1"
          >
            {t("loginBtn")} 
          </button>
        </form>

        {/* Bot & TV channel buttons — registration also happens via Telegram bot */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => navigate("/integrasi")}
            className="glass-tile py-2.5 px-2 text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer hover:bg-[var(--glass-tile-hover)] transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 4L3 11l7 2 2 7 9-16z" />
            </svg>
            Telegram
          </button>
          <button
            type="button"
            onClick={() => navigate("/integrasi")}
            className="glass-tile py-2.5 px-2 text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer hover:bg-[var(--glass-tile-hover)] transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3a9 9 0 0 0-9 9c0 1.6.4 3.1 1.2 4.4L3 21l4.7-1.2A9 9 0 1 0 12 3z" />
            </svg>
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => navigate("/informasi")}
            className="glass-tile py-2.5 px-2 text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer hover:bg-[var(--glass-tile-hover)] transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 8h.01" />
            </svg>
            {L(lang, "Informasi", "Information")}
          </button>
        </div>

        {/* AWA brand lockup */}
        <div className="pt-4 border-t border-[var(--glass-border)] flex items-center justify-center gap-2">
          <img src="/assets/awa-mark.svg" alt="" aria-hidden="true" className="w-5 h-5 shrink-0" />
          <span className="text-[11px] text-[var(--text-muted)]">
            Powered by <strong className="text-[var(--text-main)]">EDURA</strong> | PT AWA Teknologi Indonesia
          </span>
        </div>
      </div>
    </div>
  );
}
