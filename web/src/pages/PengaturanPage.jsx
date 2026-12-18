import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { SYSTEM_TEMPLATES, THEMES, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function PengaturanPage({ navigate }) {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    school,
    setSchool,
    aiConfig,
    setAiConfig,
    aiPool,
    setAiPool,
    auditLog,
    addAudit,
    triggerSystemAlert,
    maintenance,
    setMaintenance,
    toast,
  } = useEdura();
  const t = useT(lang);

  const [name, setName] = useState(school.name);
  const [cutoff, setCutoff] = useState(school.entryCutoff);

  // Owner / Wakil EDURA Global Popup Broadcast
  const [sysSeverity, setSysSeverity] = useState("warning");
  const [sysTitle, setSysTitle] = useState(SYSTEM_TEMPLATES[0].title);
  const [sysMsg, setSysMsg] = useState(SYSTEM_TEMPLATES[0].message);

  const saveSettings = (e) => {
    e.preventDefault();
    setSchool((s) => ({ ...s, name, entryCutoff: cutoff }));
    addAudit("Admin Sekolah", "Ubah Pengaturan", `Sekolah: ${name}, Jam masuk: ${cutoff}`);
    toast("Pengaturan sekolah disimpan.");
  };

  const applyTemplate = (tpl) => {
    setSysSeverity(tpl.severity);
    setSysTitle(tpl.title);
    setSysMsg(tpl.message);
  };

  const sendSystemPopup = (e) => {
    e.preventDefault();
    triggerSystemAlert({ severity: sysSeverity, title: sysTitle, message: sysMsg });
  };

  return (
    <AppShell route="/pengaturan" navigate={navigate} title={t("settingsTitle")} subtitle={t("settingsSub")}>
      {/* Owner / Wakil EDURA System Broadcast Pop-up Studio */}
      <section className="glass-card p-5 space-y-4 border border-amber-400/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300">
              KHUSUS OWNER / WAKIL EDURA · LIVE POP-UP
            </span>
            <h3 className="text-[17px] font-extrabold">Broadcast Notifikasi Sistem ke Semua Layar</h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              Langsung muncul sebagai Pop-up besar di semua tab &amp; TV Sekolah saat ada kendala sistem atau pembaruan.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SYSTEM_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="glass-tile px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
              >
                Template: {tpl.id.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={sendSystemPopup} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <GlassSelect
              value={sysSeverity}
              onChange={setSysSeverity}
              className="w-full"
              options={[
                { value: "warning", label: "Kendala (Kuning)" },
                { value: "info", label: "Pembaruan (Hijau)" },
                { value: "danger", label: "Darurat (Merah)" },
              ]}
            />
          </div>
          <div className="md:col-span-9">
            <input
              type="text"
              required
              value={sysTitle}
              onChange={(e) => setSysTitle(e.target.value)}
              placeholder="Judul pengumuman sistem..."
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px] font-bold"
            />
          </div>
          <div className="md:col-span-9">
            <textarea
              rows={2}
              required
              value={sysMsg}
              onChange={(e) => setSysMsg(e.target.value)}
              className="w-full glass-input rounded-2xl p-3 text-[12.5px]"
            />
          </div>
          <div className="md:col-span-3 flex items-stretch">
            <button
              type="submit"
              className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-2xl font-extrabold text-[13px] py-3 cursor-pointer"
            >
              Tampilkan Pop-up Live
            </button>
          </div>
        </form>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Theme, Language & OpenAI-Compatible AI Config */}
        <section className="lg:col-span-6 glass-card p-5 space-y-4">
          <h3 className="text-[16px] font-extrabold">Tema Warna, Bahasa &amp; Model AI</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Tema Tampilan</label>
              <GlassSelect
                value={theme}
                onChange={setTheme}
                className="w-full"
                options={THEMES.map((x) => ({ value: x.id, label: x.label }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">Bahasa / Language</label>
              <GlassSelect
                value={lang}
                onChange={setLang}
                className="w-full"
                options={[
                  { value: "id", label: "Indonesia (ID)" },
                  { value: "en", label: "English (EN)" },
                ]}
              />
            </div>
          </div>

          <div className="glass-tile p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-extrabold">Mode Pemeliharaan</div>
                <div className="text-[10.5px] text-[var(--text-muted)]">Semua akses sekolah berhenti; Owner dan EDURA Admin tetap masuk.</div>
              </div>
              <button type="button" onClick={() => setMaintenance(!maintenance)} className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ${maintenance ? "bg-amber-500/20 text-amber-300" : "glass-tile"}`}>
                {maintenance ? "Aktif" : "Nonaktif"}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-extrabold">AI Model Pool &amp; Kuota Bersama</div>
              </div>
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-1 rounded-full">LIVE ROUTER</span>
            </div>
            <div className="space-y-2">
              {aiPool.map((model) => {
                const pct = Math.min(100, Math.round((model.used / Math.max(1, model.quota)) * 100));
                return (
                  <div key={model.id} className="bg-black/15 border border-white/10 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12px] font-bold truncate">{model.label} · {model.model}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{model.provider} · {model.latencyMs || "—"}ms · {model.status}</div>
                      </div>
                      <button type="button" onClick={() => setAiPool((prev) => prev.map((x) => x.id === model.id ? { ...x, enabled: !x.enabled } : x))} className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${model.enabled ? "bg-emerald-500/20 text-emerald-300" : "glass-tile"}`}>
                        {model.enabled ? "Aktif" : "Standby"}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" value={model.baseUrl} onChange={(e) => setAiPool((prev) => prev.map((x) => x.id === model.id ? { ...x, baseUrl: e.target.value } : x))} placeholder="Base URL" className="glass-input rounded-xl px-2.5 py-2 text-[10.5px] font-mono" />
                      <input type="text" value={model.model} onChange={(e) => setAiPool((prev) => prev.map((x) => x.id === model.id ? { ...x, model: e.target.value } : x))} placeholder="Model" className="glass-input rounded-xl px-2.5 py-2 text-[10.5px] font-mono" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="password" value={model.token} onChange={(e) => setAiPool((prev) => prev.map((x) => x.id === model.id ? { ...x, token: e.target.value } : x))} placeholder="Isi token provider" className="glass-input rounded-xl px-2.5 py-2 text-[10.5px]" />
                      <div className="glass-input rounded-xl px-2.5 py-2 text-[10.5px] flex items-center justify-between gap-2"><span>Kuota</span><strong>{model.used.toLocaleString()} / {model.quota.toLocaleString()}</strong></div>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={aiConfig.baseUrl} onChange={(e) => setAiConfig({ ...aiConfig, baseUrl: e.target.value })} placeholder="Default fallback base URL" className="glass-input rounded-2xl px-3.5 py-2 text-[11px] font-mono" />
              <input type="password" value={aiConfig.apiKey} onChange={(e) => setAiConfig({ ...aiConfig, apiKey: e.target.value })} placeholder="Default fallback token" className="glass-input rounded-2xl px-3.5 py-2 text-[11px]" />
            </div>
          </div>

          <form onSubmit={saveSettings} className="space-y-2.5">
            <div className="text-[13px] font-extrabold">Identitas Sekolah &amp; Jam Masuk</div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full glass-input rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={cutoff}
                onChange={(e) => setCutoff(e.target.value)}
                className="w-32 glass-input rounded-2xl px-3.5 py-2.5 text-[13px] font-bold tabular-nums"
              />
              <button type="submit" className="flex-1 bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-2.5 text-[12.5px] font-extrabold cursor-pointer">
                Simpan Sekolah
              </button>
            </div>
          </form>
        </section>

        {/* Audit Log */}
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-extrabold">Audit Log Perubahan</h3>
            </div>
            <span className="glass-tile px-3 py-1 rounded-full text-[10.5px] font-bold">BACKUP HARIAN ON</span>
          </div>
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {auditLog.map((item) => (
              <div key={item.id} className="glass-tile p-3.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold">{item.action}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">{item.time}</span>
                </div>
                <div className="text-[12px] text-[var(--text-muted)]">{item.detail}</div>
                <div className="text-[10.5px] opacity-75">Oleh: {item.actor}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
