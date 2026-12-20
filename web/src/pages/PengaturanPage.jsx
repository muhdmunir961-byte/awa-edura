import React, { useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import Icon from "../components/Icon";
import { SkeletonList } from "../components/Skeleton";
import { SYSTEM_TEMPLATES, THEMES, useEdura } from "../store/eduraStore";
import GalleryManager from "../components/GalleryManager";

/* Task presets: a new agent usually needs one of these jobs, not a blank persona. */
const AGENT_TASKS = [
  {
    id: "admin",
    label: "Admin operasional sekolah",
    tag: "Operasional sekolah",
    temperature: 0.2,
    supportsVision: true,
    persona:
      "Kamu Edura Admin, asisten operasional sekolah. Jawab ringkas dan berbasis data yang diberikan di konteks. Jangan mengarang angka: jika data tidak ada, katakan belum tersedia dan sebutkan menunya. Sebutkan peran pengguna dan apakah ia punya hak tulis.",
  },
  {
    id: "tutor",
    label: "Tutor siswa (Socratic)",
    tag: "Socratic, ramah siswa",
    temperature: 0.4,
    supportsVision: true,
    persona:
      "Kamu Edura Tutor untuk siswa sekolah dasar. Bimbing memahami soal langkah demi langkah dengan pertanyaan pancingan, jangan langsung memberi jawaban akhir. Bahasa Indonesia hangat, kalimat pendek, satu langkah per paragraf.",
  },
  {
    id: "writer",
    label: "Penulis pengumuman",
    tag: "Draft pengumuman",
    temperature: 0.5,
    supportsVision: false,
    persona:
      "Kamu Edura Writer. Ubah instruksi singkat menjadi draft pengumuman sekolah siap kirim ke wali murid: judul jelas, satu kalimat pembuka, poin bila perlu, ajakan tindakan dengan tanggal dan jam. Bahasa Indonesia baku, ramah, tanpa emoji.",
  },
  {
    id: "research",
    label: "Peneliti tautan (rangkum URL)",
    tag: "Rangkum tautan",
    temperature: 0.2,
    supportsVision: false,
    persona:
      "Kamu Edura Research. Saat pengguna memberi URL, rangkum isinya dalam 5 poin dan sebutkan satu hal yang perlu diverifikasi. Selalu tulis url sumber yang dipakai. Jangan menambahkan fakta yang tidak ada di sumber.",
  },
  {
    id: "finance",
    label: "Bendahara / laporan iuran",
    tag: "Laporan & rekap",
    temperature: 0.2,
    supportsVision: false,
    persona:
      "Kamu asisten bendahara sekolah. Bantu menyusun rekap iuran dan pengeluaran dari data yang diberikan. Tampilkan angka dalam tabel ringkas, sebutkan total, dan jangan menambah angka yang tidak ada di data. Jika data kurang, sebutkan kolom yang perlu dilengkapi.",
  },
  {
    id: "counselor",
    label: "Guru BK / wali kelas",
    tag: "Pendampingan siswa",
    temperature: 0.35,
    supportsVision: false,
    persona:
      "Kamu pendamping wali kelas. Bantu menyusun catatan observasi siswa, saran komunikasi dengan wali murid, dan langkah tindak lanjut. Bahasa Indonesia empatik, tidak menghakimi, tidak membuat diagnosis medis, dan selalu menyarankan konfirmasi ke guru/orang tua.",
  },
];
import { useT } from "../i18n/translations";
import { api, settle } from "../lib/api";
import { isZoomAllowed, setZoomAllowed } from "../lib/zoom";
import { CLEAR_GROUPS } from "../lib/clearGroups";

const TABS = [
  { id: "sekolah", label: "Sekolah & sistem" },
  { id: "galeri", label: "Galeri sekolah" },
  { id: "akun", label: "Akun login" },
  { id: "pengumuman", label: "Pengumuman" },
  { id: "ai", label: "Agen AI" },
  { id: "audit", label: "Audit log" },
  { id: "backup", label: "Backup" },
  { id: "reset", label: "Bersihkan data" },
];

const ROLE_LABELS = {
  edura_admin: "EDURA (admin platform)",
  owner: "EDURA (owner)",
  admin: "Kepsek / Admin Sekolah",
  wali: "Wali Kelas",
  tutor: "Tutor Pendamping",
  scan: "Petugas Gerbang",
  wali_murid: "Wali Murid",
};

export default function PengaturanPage({ navigate }) {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    school,
    saveSchool,
    aiConfig,
    setAiConfig,
    aiAgents,
    selectedAgentId,
    setSelectedAgentId,
    addAgent,
    updateAgent,
    removeAgent,
    testAgent,
    agentModels,
    fetchAgentModels,
    serverAgents,
    serverAiConfig,
    saveAiConfig,
    aiAccess,
    auditLog,
    triggerSystemAlert,
    clearSystemNotice,
    systemNotice,
    maintenance,
    setMaintenance,
    dataSource,
    offline,
    syncPending,
    lastSync,
    refresh,
    user,
    toast,
    students,
    classes,
  } = useEdura();
  const t = useT(lang);

  const [name, setName] = useState(school.name);
  const [cutoff, setCutoff] = useState(school.entryCutoff);
  const [pulangStart, setPulangStart] = useState(school.pulangStart || "12.30");
  const [pulangEnd, setPulangEnd] = useState(school.pulangEnd || "14.00");
  const [supportEmail, setSupportEmail] = useState(school.supportEmail || "");
  const [supportPhone, setSupportPhone] = useState(school.supportPhone || "");
  const [supportHours, setSupportHours] = useState(school.supportHours || "");
  const [schoolCsName, setSchoolCsName] = useState(school.schoolCsName || "");
  const [schoolCsEmail, setSchoolCsEmail] = useState(school.schoolCsEmail || "");
  const [schoolCsPhone, setSchoolCsPhone] = useState(school.schoolCsPhone || "");
  const [schoolCsHours, setSchoolCsHours] = useState(school.schoolCsHours || "");
  const [resendApiKey, setResendApiKey] = useState("");
  const [resendFrom, setResendFrom] = useState(school.resendFrom || "");
  const [ticketEmail, setTicketEmail] = useState(school.ticketEmail || "");
  const [ticketTelegramChat, setTicketTelegramChat] = useState(school.ticketTelegramChat || "");
  const [sysSeverity, setSysSeverity] = useState("warning");
  const [sysAudience, setSysAudience] = useState("app");
  const [busyNotice, setBusyNotice] = useState(false);
  const [sysTitle, setSysTitle] = useState(SYSTEM_TEMPLATES[0].title);
  const [sysMsg, setSysMsg] = useState(SYSTEM_TEMPLATES[0].message);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditAction, setAuditAction] = useState("ALL");
  const [testing, setTesting] = useState({});
  const [fetchingModels, setFetchingModels] = useState({});
  const [modelFilter, setModelFilter] = useState("");
  const [showModels, setShowModels] = useState(false);
  const [openAgent, setOpenAgent] = useState(selectedAgentId || aiAgents[0]?.id);
  const [expandedAudit, setExpandedAudit] = useState(false);
  const [tab, setTab] = useState("sekolah");
  useEffect(() => {
    if (tab === "backup" && ["owner", "edura_admin"].includes(user.role)) loadBackups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const [zoomOn, setZoomOn] = useState(() => isZoomAllowed());
  const [clearPick, setClearPick] = useState([]);
  const [clearConfirm, setClearConfirm] = useState("");
  const [clearBusy, setClearBusy] = useState(false);
  const [backupState, setBackupState] = useState({ loading: true, lastAt: "", items: [] });
  const [backupBusy, setBackupBusy] = useState(false);
  const [restoreId, setRestoreId] = useState("");
  const [restoreConfirm, setRestoreConfirm] = useState("");
  const [backupMsg, setBackupMsg] = useState("");

  const loadBackups = async () => {
    const res = await settle(api.backups());
    if (res.ok && res.data?.ok) setBackupState({ loading: false, lastAt: res.data.lastAt || "", items: res.data.items || [] });
    else setBackupState((s) => ({ ...s, loading: false }));
  };
  const makeBackup = async () => {
    setBackupBusy(true);
    const res = await settle(api.createBackup("manual"));
    setBackupBusy(false);
    if (res.ok && res.data?.ok) {
      setBackupMsg(`Backup dibuat: ${Math.round((res.data.backup?.size || 0) / 1024)} KB.`);
      toast("Backup database dibuat.", "ok");
      loadBackups();
    } else toast(res.error?.message || res.data?.error || "Gagal membuat backup.", "danger");
  };
  const downloadBackup = async (id) => {
    const res = await settle(api.backupDetail(id));
    if (!res.ok || !res.data?.ok) return toast("Gagal mengunduh backup.", "danger");
    const blob = new Blob([JSON.stringify(res.data.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `edura-backup-${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Backup diunduh.", "ok");
  };
  const runRestore = async (id) => {
    if (restoreConfirm.trim().toUpperCase() !== "PULIHKAN") return;
    setBackupBusy(true);
    setBackupMsg("");
    const res = await settle(api.restoreBackup(id, restoreConfirm));
    setBackupBusy(false);
    if (res.ok && res.data?.ok) {
      setBackupMsg("Backup berhasil dipulihkan.");
      toast("Data berhasil dipulihkan dari backup.", "ok");
      setRestoreId("");
      setRestoreConfirm("");
      await refresh();
    } else {
      const msg = res.error?.message || res.data?.error || "Gagal memulihkan backup.";
      setBackupMsg(msg);
      toast(msg, "danger");
    }
  };
  const [clearMsg, setClearMsg] = useState("");

  const toggleClearPick = (id) => setClearPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const runClear = async () => {
    if (!clearPick.length || clearConfirm.trim().toUpperCase() !== "HAPUS") return;
    setClearBusy(true);
    setClearMsg("");
    const res = await settle(api.clearData(clearPick, clearConfirm));
    setClearBusy(false);
    if (res.ok && res.data?.ok) {
      const total = Object.values(res.data.deleted || {}).reduce((a, b) => a + Number(b || 0), 0);
      setClearMsg(`Berhasil menghapus ${total} baris dari ${clearPick.length} grup data.`);
      toast("Data terpilih sudah dibersihkan.", "ok");
      setClearPick([]);
      setClearConfirm("");
      await refresh();
    } else {
      const msg = res.error?.message || res.data?.error || "Gagal membersihkan data.";
      setClearMsg(msg);
      toast(msg, "danger");
    }
  };

  const isOwner = ["owner", "edura_admin"].includes(user.role);
  const isAdmin = user.role === "admin";
  const allowedTabs = TABS.filter((x) => {
    if (isOwner) return true;
    if (isAdmin) return ["sekolah", "galeri", "audit"].includes(x.id);
    return false;
  }).map((x) => x.id);
  const activeTab = allowedTabs.includes(tab) ? tab : allowedTabs[0] || "sekolah";
  const [savingAi, setSavingAi] = useState(false);

  /* ---- accounts tab ---- */
  const [accounts, setAccounts] = useState([]);
  const [accBusy, setAccBusy] = useState(false);
  const [accLoading, setAccLoading] = useState(false);
  const [accMsg, setAccMsg] = useState("");
  const [accCreds, setAccCreds] = useState([]);
  const [accForm, setAccForm] = useState({ email: "", name: "", role: "wali", password: "", classId: "", studentId: "" });
  const [accReset, setAccReset] = useState({}); // id → new password shown once

  const loadAccounts = useCallback(async () => {
    setAccLoading(true);
    const res = await settle(api.accounts());
    setAccLoading(false);
    if (res.ok && res.data?.accounts) setAccounts(res.data.accounts);
    else setAccMsg(res.error?.message || "Gagal memuat akun");
  }, []);

  useEffect(() => {
    if (activeTab === "akun" && isOwner) loadAccounts();
  }, [activeTab, isOwner, loadAccounts]);

  const submitAccount = async (e) => {
    e.preventDefault();
    setAccMsg("");
    if (accForm.email.trim().length < 3) return setAccMsg("Email / username minimal 3 karakter.");
    if (accForm.password && accForm.password.length < 6) return setAccMsg("Kata sandi minimal 6 karakter.");
    setAccBusy(true);
    const res = await settle(api.createAccount({
      email: accForm.email.trim(),
      name: accForm.name.trim(),
      role: accForm.role,
      password: accForm.password || undefined,
      classId: accForm.role === "wali" ? accForm.classId || null : null,
      studentId: accForm.role === "wali_murid" ? accForm.studentId || null : null,
    }));
    setAccBusy(false);
    if (res.ok && res.data?.ok) {
      setAccCreds([{ email: res.data.account?.email || accForm.email.trim(), role: accForm.role, password: res.data.password }]);
      toast(`Akun ${ROLE_LABELS[accForm.role] || accForm.role} dibuat. Salin kata sandi sekarang.`, "ok");
      setAccForm({ email: "", name: "", role: accForm.role, password: "", classId: "", studentId: "" });
      loadAccounts();
    } else {
      setAccMsg(res.error?.message || "Gagal membuat akun");
    }
  };

  const resetAccountPassword = async (id) => {
    const res = await settle(api.resetAccount(id));
    if (res.ok && res.data?.password) {
      setAccReset((prev) => ({ ...prev, [id]: res.data.password }));
      toast("Kata sandi baru dibuat.", "ok");
    } else toast(res.error?.message || "Gagal mereset sandi", "danger");
  };

  const removeAccount = async (id) => {
    const res = await settle(api.deleteAccount(id));
    if (res.ok) {
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      toast("Akun dihapus.", "ok");
    } else toast(res.error?.message || "Gagal menghapus akun", "danger");
  };

  const provisionParents = async () => {
    setAccBusy(true);
    const res = await settle(api.provisionParents());
    setAccBusy(false);
    if (res.ok && res.data?.ok) {
      setAccCreds(res.data.created || []);
      toast(`${res.data.created?.length || 0} akun wali murid dibuat${res.data.skipped ? `, ${res.data.skipped} dilewati` : ""}.`, "ok");
      loadAccounts();
    } else setAccMsg(res.error?.message || "Gagal membuat akun wali");
  };

  const auditActions = useMemo(() => ["ALL", ...Array.from(new Set(auditLog.map((a) => a.action)))], [auditLog]);

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return auditLog.filter((a) => {
      if (auditAction !== "ALL" && a.action !== auditAction) return false;
      if (q && !`${a.action} ${a.detail} ${a.actor}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [auditLog, auditQuery, auditAction]);

  const exportAudit = () => {
    const header = ["Waktu", "Aktor", "Aksi", "Detail"];
    const lines = filteredAudit.map((a) => [a.time, a.actor, a.action, a.detail].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const csv = `\uFEFF${[header.join(","), ...lines].join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    toast(`${filteredAudit.length} catatan audit diekspor.`, "ok");
  };

  const saveSettings = (e) => {
    e.preventDefault();
    if (name.trim().length < 3) return toast("Nama sekolah terlalu pendek.", "warn");
    if (!/^\d{2}[.:]\d{2}$/.test(cutoff.trim())) return toast("Format jam masuk harus HH.MM (contoh 06.30).", "warn");
    if (isOwner && supportEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail.trim())) {
      return toast("Format email customer service tidak sah.", "warn");
    }
    if ((isOwner || isAdmin) && schoolCsEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolCsEmail.trim())) {
      return toast("Format email CS sekolah tidak sah.", "warn");
    }
    const patch = { name: name.trim(), entryCutoff: cutoff.trim(), pulangStart: pulangStart.trim(), pulangEnd: pulangEnd.trim() };
    if (isOwner || isAdmin) {
      patch.schoolCsName = schoolCsName.trim();
      patch.schoolCsEmail = schoolCsEmail.trim();
      patch.schoolCsPhone = schoolCsPhone.trim();
      patch.schoolCsHours = schoolCsHours.trim();
    }
    if (isOwner) {
      patch.supportEmail = supportEmail.trim();
      patch.supportPhone = supportPhone.trim();
      patch.supportHours = supportHours.trim();
      patch.resendFrom = resendFrom.trim();
      patch.ticketEmail = ticketEmail.trim();
      patch.ticketTelegramChat = ticketTelegramChat.trim();
      if (resendApiKey.trim()) patch.resendApiKey = resendApiKey.trim();
    }
    saveSchool(patch);
    toast("Pengaturan sekolah disimpan.", "ok");
  };

  const applyTemplate = (tpl) => {
    setSysSeverity(tpl.severity);
    setSysTitle(tpl.title);
    setSysMsg(tpl.message);
  };

  const sendSystemPopup = async (e) => {
    e.preventDefault();
    if (sysTitle.trim().length < 4 || sysMsg.trim().length < 8) {
      toast("Judul dan isi pop-up perlu diisi lebih lengkap.", "warn");
      return;
    }
    setBusyNotice(true);
    if (sysAudience === "maintenance") {
      await setMaintenance(true, { title: sysTitle.trim(), message: sysMsg.trim() });
    } else {
      await triggerSystemAlert({ severity: sysSeverity, title: sysTitle.trim(), message: sysMsg.trim(), audience: sysAudience });
    }
    setBusyNotice(false);
  };

  const stopMaintenance = async () => {
    setBusyNotice(true);
    await setMaintenance(false);
    setBusyNotice(false);
  };

  const removeNotice = async () => {
    setBusyNotice(true);
    await clearSystemNotice();
    setBusyNotice(false);
  };

  const runTest = async (agent) => {
    setTesting((prev) => ({ ...prev, [agent.id]: true }));
    const res = await testAgent(agent.id);
    setTesting((prev) => ({ ...prev, [agent.id]: false }));
    toast(
      res.ok ? `${agent.name} tersambung (${res.latencyMs} ms)${res.detail ? ` · ${res.detail}` : ""}` : `${agent.name}: ${res.detail}`,
      res.ok ? "ok" : "danger"
    );
  };

  const agentForm = aiAgents.find((a) => a.id === openAgent) || aiAgents[0];
  const modelState = agentForm ? agentModels[agentForm.id] : null;

  const runFetchModels = async (agent) => {
    setFetchingModels((prev) => ({ ...prev, [agent.id]: true }));
    const res = await fetchAgentModels(agent.id);
    setFetchingModels((prev) => ({ ...prev, [agent.id]: false }));
    if (res.ok) {
      setShowModels(true);
      setModelFilter("");
      toast(`${agent.name}: ${res.detail}`, "ok");
      if (res.models?.length && !res.models.some((m) => m.id === agent.model)) {
        toast("Model sekarang tidak ada di daftar provider — pilih dari daftar.", "warn");
      }
    } else {
      toast(`${agent.name}: ${res.detail || "gagal mengambil model"}`, "danger");
    }
  };

  const applyTaskPreset = (id) => {
    if (!agentForm || id === "custom") return;
    const preset = AGENT_TASKS.find((x) => x.id === id);
    if (!preset) return;
    updateAgent(agentForm.id, {
      tag: preset.tag,
      persona: preset.persona,
      temperature: preset.temperature,
      supportsVision: preset.supportsVision,
    });
    toast(`Tugas agen diset: ${preset.label}`, "ok");
  };

  return (
    <AppShell route="/pengaturan" navigate={navigate} title={t("settingsTitle")} subtitle={t("settingsSub")}>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Bagian pengaturan">
        {TABS.filter((x) => allowedTabs.includes(x.id)).map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={activeTab === x.id}
            onClick={() => setTab(x.id)}
            className={`px-4 sm:px-5 py-2.5 rounded-full t-300 font-bold cursor-pointer transition ${
              activeTab === x.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-card text-[var(--text-muted)]"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {activeTab === "sekolah" && (
        <div className="space-y-4">
      {/* Appearance + system */}
      <div className="glass-card p-5 space-y-4">
        <h2 className="t-500 font-extrabold">Tampilan &amp; sistem</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="theme-select">
              Tema tampilan
            </label>
            <GlassSelect id="theme-select" value={theme} onChange={setTheme} className="w-full" ariaLabel="Tema" options={THEMES.map((x) => ({ value: x.id, label: x.label }))} />
          </div>
          <div>
            <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="lang-select">
              Bahasa
            </label>
            <GlassSelect
              id="lang-select"
              value={lang}
              onChange={setLang}
              className="w-full"
              ariaLabel="Bahasa"
              options={[
                { value: "id", label: "Indonesia (ID)" },
                { value: "en", label: "English (EN)" },
              ]}
            />
          </div>
        </div>

        <div className="glass-tile p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="t-300 font-extrabold">Izinkan zoom halaman</div>
            <div className="t-200 text-[var(--text-muted)]">Bawaan: zoom dikunci agar tata letak stabil. Aktifkan bila perlu memperbesar teks (perangkat ini).</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={zoomOn}
            onClick={() => {
              const next = !zoomOn;
              setZoomOn(next);
              setZoomAllowed(next);
              toast(next ? "Zoom halaman diizinkan." : "Zoom halaman dikunci.", "ok");
            }}
            className={`badge cursor-pointer ${zoomOn ? "badge-ok" : "badge-muted"}`}
          >
            {zoomOn ? "Zoom aktif" : "Zoom dikunci"}
          </button>
        </div>

        <div className="glass-tile p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="t-400 font-extrabold flex items-center gap-2">
              Status pemeliharaan
              <span className={`badge ${maintenance ? "badge-danger" : "badge-ok"}`}>{maintenance ? "Aktif" : "Normal"}</span>
            </div>
            <p className="t-200 text-[var(--text-muted)] max-w-[46ch]">
              {maintenance
                ? "Semua peran sekolah diblokir; Owner dan EDURA Admin tetap bisa masuk."
                : "Aplikasi berjalan normal. Aktifkan lewat kartu Pengumuman sistem di atas."}
            </p>
          </div>
          {isOwner ? (
            <button
              type="button"
              onClick={() => (maintenance ? stopMaintenance() : setSysAudience("maintenance"))}
              disabled={busyNotice}
              className={`btn btn-sm ${maintenance ? "btn-primary" : "btn-ghost"}`}
            >
              {maintenance ? "Matikan" : "Atur di atas"}
            </button>
          ) : (
            <span className="badge badge-muted">Hanya owner</span>
          )}
        </div>

        <div className="glass-tile p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 t-200">
          <div>
            <span className="text-[var(--text-muted)] block">Sumber data</span>
            <strong className="capitalize">{dataSource}</strong>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Koneksi</span>
            <strong className={offline ? "fg-warn" : "fg-ok"}>{offline ? "lokal" : "server"}</strong>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Antrean</span>
            <strong className="num">{syncPending}</strong>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Sinkron terakhir</span>
            <strong className="num">{lastSync ? new Date(lastSync).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "—"}</strong>
          </div>
        </div>
        <button type="button" onClick={() => refresh()} className="btn btn-ghost btn-sm">
          <Icon name="refresh" size={14} /> Sinkron ulang sekarang
        </button>
      </div>

      {/* School identity */}
      <form onSubmit={saveSettings} className="glass-card p-5 space-y-3">
        <h2 className="t-500 font-extrabold">Identitas sekolah &amp; jam masuk</h2>
        <div>
          <label htmlFor="school-name" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
            Nama sekolah
          </label>
          <input id="school-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full glass-input rounded-2xl px-4 py-2.5 t-400 font-semibold" />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="school-cutoff" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Batas jam masuk
            </label>
            <input id="school-cutoff" type="text" value={cutoff} onChange={(e) => setCutoff(e.target.value)} inputMode="decimal" placeholder="06.30" className="w-24 glass-input rounded-2xl px-4 py-2.5 t-400 num font-bold" />
          </div>
          <div>
            <label htmlFor="school-pulang-start" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Auto pulang mulai
            </label>
            <input id="school-pulang-start" type="text" value={pulangStart} onChange={(e) => setPulangStart(e.target.value)} inputMode="decimal" placeholder="12.30" className="w-24 glass-input rounded-2xl px-4 py-2.5 t-400 num font-bold" />
          </div>
          <div>
            <label htmlFor="school-pulang-end" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Batas akhir pulang
            </label>
            <input id="school-pulang-end" type="text" value={pulangEnd} onChange={(e) => setPulangEnd(e.target.value)} inputMode="decimal" placeholder="14.00" className="w-24 glass-input rounded-2xl px-4 py-2.5 t-400 num font-bold" />
          </div>
          <button type="submit" className="btn btn-primary flex-1 min-w-[140px]">
            Simpan sekolah
          </button>
        </div>
        {(isOwner || isAdmin) && (
          <div className="pt-3 border-t border-[var(--border-soft)] space-y-2.5">
            <div>
              <h3 className="t-300 font-extrabold">Customer Service Sekolah</h3>
              <p className="t-200 text-[var(--text-muted)]">Untuk kendala sekolah (wali kelas, data siswa, absensi, surat izin). Diisi oleh admin sekolah.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="school-cs-name" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Nama unit / petugas</label>
                <input id="school-cs-name" type="text" value={schoolCsName} onChange={(e) => setSchoolCsName(e.target.value)} placeholder="Tata Usaha / Wali Kelas" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <div>
                <label htmlFor="school-cs-email" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Email CS sekolah</label>
                <input id="school-cs-email" type="email" value={schoolCsEmail} onChange={(e) => setSchoolCsEmail(e.target.value)} placeholder="tu@sekolah.sch.id" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <div>
                <label htmlFor="school-cs-phone" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">WhatsApp / telepon sekolah</label>
                <input id="school-cs-phone" type="text" value={schoolCsPhone} onChange={(e) => setSchoolCsPhone(e.target.value)} placeholder="+62 812-0000-0000" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <div>
                <label htmlFor="school-cs-hours" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Jam layanan sekolah</label>
                <input id="school-cs-hours" type="text" value={schoolCsHours} onChange={(e) => setSchoolCsHours(e.target.value)} placeholder="Senin–Jumat, 07.00–14.00 WIB" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
            </div>
          </div>
        )}
        {isOwner && (
          <div className="pt-3 border-t border-[var(--border-soft)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="t-300 font-extrabold">Customer Service Website / Kritis (AWA Teknologi)</h3>
                <p className="t-200 text-[var(--text-muted)]">Khusus owner/EDURA admin. Untuk masalah website/aplikasi & kendala kritis. Tampil di halaman Bantuan, Info, layar login, dan perintah <code>/cs</code> bot Telegram.</p>
              </div>
              <button type="button" onClick={() => navigate("/bantuan")} className="btn btn-ghost btn-sm">
                <Icon name="info" size={13} /> Lihat halaman Bantuan
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="support-email" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Email customer service</label>
                <input id="support-email" type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} placeholder="cs@awateknologi.com" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <div>
                <label htmlFor="support-phone" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">WhatsApp / telepon</label>
                <input id="support-phone" type="text" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} placeholder="+62 812-3456-7890" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <div>
                <label htmlFor="support-hours" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Jam layanan</label>
                <input id="support-hours" type="text" value={supportHours} onChange={(e) => setSupportHours(e.target.value)} placeholder="Senin–Jumat, 08.00–17.00 WIB" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--border-soft)] space-y-2.5">
              <div>
                <h3 className="t-300 font-extrabold">Tiket Customer Service (Email &amp; Telegram)</h3>
                <p className="t-200 text-[var(--text-muted)]">Semua pengaturan di web (bukan env). Email dikirim lewat Resend; tiket juga diteruskan ke chat Telegram owner.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="resend-key" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Resend API key {school.hasResendKey ? "(tersimpan)" : ""}</label>
                  <input id="resend-key" type="password" value={resendApiKey} onChange={(e) => setResendApiKey(e.target.value)} placeholder={school.hasResendKey ? "Tersimpan — isi baru untuk mengganti" : "re_xxxxxxxx"} autoComplete="off" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
                </div>
                <div>
                  <label htmlFor="resend-from" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Alamat pengirim Resend</label>
                  <input id="resend-from" type="text" value={resendFrom} onChange={(e) => setResendFrom(e.target.value)} placeholder="EDURA <noreply@awateknologi.com>" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
                </div>
                <div>
                  <label htmlFor="ticket-email" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Email tujuan tiket (tim AWA)</label>
                  <input id="ticket-email" type="email" value={ticketEmail} onChange={(e) => setTicketEmail(e.target.value)} placeholder="support@awateknologi.com" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
                </div>
                <div>
                  <label htmlFor="ticket-tg" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Chat ID Telegram tujuan tiket</label>
                  <input id="ticket-tg" type="text" value={ticketTelegramChat} onChange={(e) => setTicketTelegramChat(e.target.value)} placeholder="-1001234567890 atau @channel" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
                </div>
              </div>
              <p className="t-200 text-[var(--text-muted)]">Kosongkan Chat ID untuk memakai grup owner yang sudah terdaftar di bot Telegram.</p>
            </div>
          </div>
        )}
        <p className="t-200 text-[var(--text-muted)] max-w-[62ch]">
          Setelah jam <strong>auto pulang</strong>, semua scan QR langsung dicatat sebagai pulang — tidak perlu menekan "Mulai Pulang". Tombol manual tetap bisa memaksa lebih awal. Aktiviti sekolah (kegiatan/event) yang sedang berjalan didahulukan sebagai kehadiran aktiviti.
        </p>
      </form>

        </div>
      )}

      {activeTab === "galeri" && (
        <GalleryManager />
      )}

      {activeTab === "pengumuman" && isOwner && (
<section className="glass-card p-5 space-y-4" style={{ borderColor: "var(--accent-line)" }} aria-label="Broadcast sistem">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="t-200 font-extrabold uppercase tracking-wide fg-warn">Khusus owner / wakil EDURA</span>
            <h2 className="t-500 font-extrabold">Pengumuman sistem &amp; pemeliharaan</h2>
            <p className="t-300 text-[var(--text-muted)] max-w-[62ch]">
              Pilih sasaran pop-up: dashboard + TV untuk kendala/pembaruan, layar login untuk pemberitahuan masuk, atau
              mode pemeliharaan yang menutup semua akses sekolah.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SYSTEM_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  applyTemplate(tpl);
                  if (tpl.severity === "danger" && /pemeliharaan|maintenance/i.test(tpl.title)) setSysAudience("maintenance");
                }}
                className="btn btn-ghost btn-sm"
              >
                Template {tpl.id}
              </button>
            ))}
          </div>
        </div>

        {(systemNotice || maintenance) && (
          <div className="glass-tile p-3.5 space-y-2" role="status">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge ${maintenance ? "badge-danger" : systemNotice?.severity === "danger" ? "badge-danger" : systemNotice?.severity === "warning" ? "badge-warn" : "badge-accent"}`}>
                {maintenance ? "Pemeliharaan aktif" : "Pop-up aktif"}
              </span>
              {systemNotice?.title && <strong className="t-300">{systemNotice.title}</strong>}
              <span className="t-200 text-[var(--text-muted)]">
                {maintenance ? "login + semua peran sekolah diblokir" : systemNotice?.audience === "login" ? "tampil di layar login" : "tampil di dashboard & TV"}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {maintenance ? (
                <button type="button" onClick={stopMaintenance} disabled={busyNotice} className="btn btn-primary btn-sm">
                  <Icon name={busyNotice ? "loader" : "check"} size={13} className={busyNotice ? "animate-spin" : ""} /> Matikan pemeliharaan
                </button>
              ) : (
                <button type="button" onClick={removeNotice} disabled={busyNotice} className="btn btn-ghost btn-sm">
                  <Icon name={busyNotice ? "loader" : "close"} size={13} className={busyNotice ? "animate-spin" : ""} /> Hapus pengumuman
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={sendSystemPopup} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="sys-audience">
                Sasaran pop-up
              </label>
              <GlassSelect
                id="sys-audience"
                value={sysAudience}
                onChange={setSysAudience}
                className="w-full"
                ariaLabel="Sasaran pop-up"
                options={[
                  { value: "app", label: "Dashboard & TV (kendala / info)" },
                  { value: "login", label: "Layar login saja" },
                  { value: "all", label: "Dashboard, TV & login" },
                  { value: "maintenance", label: "Pemeliharaan — blokir akses" },
                ]}
              />
            </div>
            <div>
              <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="sys-severity">
                Tingkat
              </label>
              <GlassSelect
                id="sys-severity"
                value={sysSeverity}
                onChange={setSysSeverity}
                className="w-full"
                ariaLabel="Tingkat keparahan"
                disabled={sysAudience === "maintenance"}
                options={[
                  { value: "warning", label: "Kendala (kuning)" },
                  { value: "info", label: "Pembaruan (hijau)" },
                  { value: "danger", label: "Darurat (merah)" },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="sys-title">
              Judul
            </label>
            <input
              id="sys-title"
              type="text"
              value={sysTitle}
              onChange={(e) => setSysTitle(e.target.value)}
              placeholder="Judul pengumuman sistem…"
              className="w-full glass-input rounded-2xl px-4 py-2.5 t-400 font-bold"
            />
          </div>

          <div>
            <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="sys-msg">
              Isi pesan
            </label>
            <textarea
              id="sys-msg"
              rows={3}
              value={sysMsg}
              onChange={(e) => setSysMsg(e.target.value)}
              className="w-full glass-input rounded-2xl p-3 t-300"
            />
          </div>

          {sysAudience === "maintenance" && (
            <p className="badge badge-danger w-full justify-start py-2 px-3 whitespace-normal text-left">
              <Icon name="alert" size={12} className="shrink-0" />
              <span>
                Pemeliharaan akan memunculkan pop-up ini di layar login dan menolak masuk untuk semua peran sekolah. Owner
                dan EDURA Admin tetap bisa masuk.
              </span>
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busyNotice}
              className={`btn ${sysAudience === "maintenance" ? "btn-danger" : "btn-primary"}`}
            >
              <Icon name={busyNotice ? "loader" : sysAudience === "maintenance" ? "alert" : "send"} size={14} className={busyNotice ? "animate-spin" : ""} />
              {sysAudience === "maintenance" ? "Aktifkan pemeliharaan" : sysAudience === "login" ? "Pasang di layar login" : "Tampilkan pop-up"}
            </button>
          </div>
        </form>
      </section>
      )}

      {activeTab === "akun" && isOwner && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="glass-card p-5 space-y-4">
              <div>
                <h2 className="t-500 font-extrabold">Buat akun login</h2>
                <p className="t-300 text-[var(--text-muted)] max-w-[52ch]">
                  Semua peran bisa dibuat dari sini — kepsek, wali kelas, tutor, petugas gerbang, wali murid, owner. Kata sandi kosong = dibuatkan otomatis.
                </p>
              </div>
              <form onSubmit={submitAccount} className="space-y-3">
                <div>
                  <label htmlFor="acc-role" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Peran</label>
                  <GlassSelect
                    id="acc-role"
                    value={accForm.role}
                    onChange={(v) => setAccForm((f) => ({ ...f, role: v }))}
                    className="w-full"
                    ariaLabel="Peran akun"
                    options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))}
                  />
                </div>
                <div>
                  <label htmlFor="acc-name" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Nama</label>
                  <input id="acc-name" value={accForm.name} onChange={(e) => setAccForm((f) => ({ ...f, name: e.target.value }))} placeholder="Bu Ratna Sari" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300" />
                </div>
                <div>
                  <label htmlFor="acc-email" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Email / username</label>
                  <input id="acc-email" value={accForm.email} onChange={(e) => setAccForm((f) => ({ ...f, email: e.target.value }))} placeholder="wali.kelas6b" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 mono" autoComplete="off" />
                </div>
                <div>
                  <label htmlFor="acc-pass" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Kata sandi (kosong = otomatis)</label>
                  <input id="acc-pass" type="text" value={accForm.password} onChange={(e) => setAccForm((f) => ({ ...f, password: e.target.value }))} placeholder="minimal 6 karakter" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 mono" autoComplete="off" />
                </div>
                {accForm.role === "wali" && (
                  <div>
                    <label htmlFor="acc-class" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Kelas yang diampu</label>
                    <GlassSelect
                      id="acc-class"
                      value={accForm.classId}
                      onChange={(v) => setAccForm((f) => ({ ...f, classId: v }))}
                      className="w-full"
                      ariaLabel="Kelas wali"
                      options={[{ value: "", label: "— pilih kelas (opsional) —" }, ...classes.map((c) => ({ value: c.id, label: `Kelas ${c.id}` }))]}
                    />
                  </div>
                )}
                {accForm.role === "wali_murid" && (
                  <div>
                    <label htmlFor="acc-student" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Terhubung ke siswa</label>
                    <GlassSelect
                      id="acc-student"
                      value={accForm.studentId}
                      onChange={(v) => setAccForm((f) => ({ ...f, studentId: v }))}
                      className="w-full"
                      ariaLabel="Siswa untuk wali murid"
                      options={[{ value: "", label: "— pilih siswa —" }, ...students.map((s) => ({ value: s.id, label: `${s.name} · ${s.classId}` }))]}
                    />
                  </div>
                )}
                {accMsg && <p role="alert" className="badge badge-danger">{accMsg}</p>}
                <button type="submit" disabled={accBusy} className="btn btn-primary w-full justify-center">
                  <Icon name={accBusy ? "loader" : "plus"} size={14} className={accBusy ? "animate-spin" : ""} />
                  Buat akun
                </button>
              </form>
              <div className="glass-tile p-3.5 space-y-2">
                <p className="t-300 font-extrabold">Buat akun wali untuk semua siswa</p>
                <p className="t-200 text-[var(--text-muted)]">Seperti SISTER: setiap siswa aktif dapat 1 akun wali murid dengan sandi acak. Siswa yang sudah punya akun dilewati.</p>
                <button type="button" onClick={provisionParents} disabled={accBusy} className="btn btn-ghost btn-sm w-full justify-center">
                  <Icon name="users" size={13} /> Buat akun wali massal
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {accCreds.length > 0 && (
              <div className="glass-card p-5 space-y-2" role="status">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="t-400 font-extrabold">Kata sandi baru (tampil sekali)</h2>
                  <button type="button" onClick={() => setAccCreds([])} className="btn btn-ghost btn-sm">Tutup</button>
                </div>
                <ul className="space-y-1.5">
                  {accCreds.map((c) => (
                    <li key={c.email} className="glass-tile p-3 t-200 flex flex-wrap items-center justify-between gap-2">
                      <span className="mono break-all">{c.student ? `${c.student} → ` : ""}{c.email}</span>
                      <span className="mono font-bold">{c.password}</span>
                    </li>
                  ))}
                </ul>
                <p className="t-100 text-[var(--text-muted)]">Salin sekarang — sandi disimpan sebagai hash dan tidak bisa dilihat lagi.</p>
              </div>
            )}
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="t-500 font-extrabold">Akun terdaftar ({accounts.length})</h2>
                <button type="button" onClick={loadAccounts} className="btn btn-ghost btn-sm">{accLoading ? "Memuat…" : "Muat ulang"}</button>
              </div>
              {accounts.length === 0 ? (
                <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada akun dari aplikasi. Akun env Coolify tetap berfungsi.</p>
              ) : (
                <ul className="space-y-2">
                  {accounts.map((a) => (
                    <li key={a.id} className="glass-tile p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="t-300 font-bold break-all">{a.email}</p>
                          <p className="t-200 text-[var(--text-muted)]">
                            {ROLE_LABELS[a.role] || a.role}
                            {a.name ? ` · ${a.name}` : ""}
                            {a.source === "telegram" ? " · dari Telegram" : a.source === "auto-parent" ? " · auto wali" : ""}
                          </p>
                        </div>
                        <span className={`badge ${a.active ? "badge-ok" : "badge-muted"}`}>{a.active ? "aktif" : "nonaktif"}</span>
                      </div>
                      {accReset[a.id] && (
                        <p className="t-200">Sandi baru: <span className="mono font-bold">{accReset[a.id]}</span></p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => resetAccountPassword(a.id)} className="btn btn-ghost btn-sm">Reset sandi</button>
                        <button type="button" onClick={() => removeAccount(a.id)} className="btn btn-danger btn-sm">Hapus</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "ai" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-4">
      {/* AI agents */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="t-500 font-extrabold">Agen AI</h2>
            <p className="t-300 text-[var(--text-muted)] max-w-[60ch]">
              Pilih agen untuk chat, atur model &amp; token, lalu uji koneksinya. Kunci yang tersimpan di server dipakai otomatis tanpa dikirim ke browser.
            </p>
          </div>
          <button type="button" onClick={addAgent} className="btn btn-primary btn-sm shrink-0">
            <Icon name="plus" size={14} /> Agen baru
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {aiAgents.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setOpenAgent(a.id)}
              aria-pressed={openAgent === a.id}
              className={`px-3 py-2 rounded-full t-200 font-bold cursor-pointer flex items-center gap-1.5 ${
                openAgent === a.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${a.enabled ? "bg-[var(--ok)]" : "bg-[var(--text-faint)]"}`} aria-hidden="true" />
              {a.name}
            </button>
          ))}
        </div>

        <div className="glass-tile p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="t-300 font-extrabold">Konfigurasi AI bersama (server)</span>
            <span className={`badge ${serverAiConfig?.hasKey ? "badge-ok" : "badge-muted"} shrink-0`} title={(serverAiConfig?.agentIdsWithKey || []).join(", ")}>
              {serverAiConfig?.hasKey ? `kunci aktif · ${(serverAiConfig.agentIdsWithKey || []).length || 1} agen` : "belum ada kunci"}
            </span>
          </div>
          {serverAiConfig?.hasKey && (serverAiConfig.agentIdsWithKey || []).length > 0 && (
            <p className="t-100 text-[var(--text-muted)] break-words">
              Agen berkunci: {(serverAiConfig.agentIdsWithKey || []).join(" · ")}
            </p>
          )}
          <p className="t-200 text-[var(--text-muted)]">
            Kunci provider tidak disimpan dalam env. Owner / EDURA admin simpan di sini sekali — semua pengguna dan perangkat memakai kunci yang sama, dan kunci tidak dihantar balik ke browser (hanya status ada/tidak).
          </p>
          <button
            type="button"
            disabled={!isOwner || savingAi}
            onClick={async () => {
              setSavingAi(true);
              await saveAiConfig(aiAgents, { defaultAgentId: selectedAgentId });
              setSavingAi(false);
            }}
            className="btn btn-primary btn-sm"
          >
            <Icon name={savingAi ? "loader" : "download"} size={13} className={savingAi ? "animate-spin" : ""} />
            {savingAi ? "Menyimpan…" : "Simpan konfigurasi AI ke server"}
          </button>
          {!isOwner && <p className="t-200 text-[var(--text-muted)]">Hanya owner / EDURA admin yang bisa menyimpan kunci ke server.</p>}
        </div>

        {agentForm && (
          <div className="glass-tile p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="badge badge-muted mono">{agentForm.id}</span>
                {selectedAgentId === agentForm.id && <span className="badge badge-accent">Agen aktif di chat</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedAgentId(agentForm.id)}
                  className="btn btn-ghost btn-sm"
                  disabled={selectedAgentId === agentForm.id}
                >
                  Jadikan agen chat
                </button>
                <button
                  type="button"
                  onClick={() => runTest(agentForm)}
                  disabled={testing[agentForm.id]}
                  className="btn btn-primary btn-sm"
                >
                  <Icon name={testing[agentForm.id] ? "loader" : "wifi"} size={13} className={testing[agentForm.id] ? "animate-spin" : ""} />
                  {testing[agentForm.id] ? "Menguji…" : "Uji koneksi"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`name-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Nama agen
                </label>
                <input id={`name-${agentForm.id}`} type="text" value={agentForm.name} onChange={(e) => updateAgent(agentForm.id, { name: e.target.value })} className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300" />
              </div>
              <div>
                <label htmlFor={`tag-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Peran singkat
                </label>
                <input id={`tag-${agentForm.id}`} type="text" value={agentForm.tag || ""} onChange={(e) => updateAgent(agentForm.id, { tag: e.target.value })} className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`base-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Base URL
                </label>
                <input id={`base-${agentForm.id}`} type="url" value={agentForm.baseUrl} onChange={(e) => updateAgent(agentForm.id, { baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-200 mono" />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor={`model-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)]">
                    Model
                  </label>
                  <button
                    type="button"
                    onClick={() => runFetchModels(agentForm)}
                    disabled={fetchingModels[agentForm.id]}
                    className="btn btn-ghost btn-sm"
                    aria-label="Ambil daftar model dari provider"
                  >
                    <Icon name={fetchingModels[agentForm.id] ? "loader" : "refresh"} size={12} className={fetchingModels[agentForm.id] ? "animate-spin" : ""} />
                    {fetchingModels[agentForm.id] ? "Mengambil…" : "Ambil model"}
                  </button>
                </div>
                <input
                  id={`model-${agentForm.id}`}
                  type="text"
                  value={agentForm.model}
                  onChange={(e) => updateAgent(agentForm.id, { model: e.target.value })}
                  placeholder="gpt-4o-mini"
                  className="w-full glass-input rounded-xl px-3.5 py-2.5 t-200 mono"
                />
              </div>
            </div>

            {(fetchingModels[agentForm.id] || modelState) && (
              <div className="glass-tile p-3 space-y-2">
                {fetchingModels[agentForm.id] && !modelState?.models?.length && (
                  <p className="t-200 text-[var(--text-muted)]">Mengambil daftar model dari {agentForm.baseUrl}…</p>
                )}
                {!fetchingModels[agentForm.id] && modelState && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`badge ${modelState.ok ? "badge-ok" : "badge-danger"}`}>
                        {modelState.ok ? `${modelState.count} model tersedia` : "gagal ambil model"}
                      </span>
                      {modelState.ok && modelState.models?.length > 0 && (
                        <button type="button" onClick={() => setShowModels((v) => !v)} className="btn btn-ghost btn-sm">
                          {showModels ? "Sembunyikan daftar" : "Pilih dari daftar"}
                        </button>
                      )}
                    </div>
                    {!modelState.ok && (
                      <p className="t-200 fg-danger break-words">
                        {modelState.detail}
                      </p>
                    )}
                    {modelState.ok && modelState.detail && (
                      <p className="t-200 text-[var(--text-muted)]">
                        {modelState.detail}
                        {modelState.via === "browser" ? " · langsung dari browser" : ""}
                      </p>
                    )}
                    {modelState.ok && showModels && modelState.models?.length > 0 && (
                      <div className="space-y-2">
                        <input
                          type="search"
                          value={modelFilter}
                          onChange={(e) => setModelFilter(e.target.value)}
                          placeholder="Cari model… (mis. gpt-4o, llama)"
                          aria-label="Cari model"
                          className="w-full glass-input rounded-xl px-3 py-2 t-200"
                        />
                        <ul className="max-h-56 overflow-y-auto pr-1 scroll-thin space-y-1" aria-label="Daftar model provider">
                          {modelState.models
                            .filter((m) => !modelFilter.trim() || m.id.toLowerCase().includes(modelFilter.trim().toLowerCase()))
                            .slice(0, 120)
                            .map((m) => (
                              <li key={m.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateAgent(agentForm.id, { model: m.id });
                                    toast(`Model diset: ${m.id}`, "ok");
                                  }}
                                  aria-pressed={agentForm.model === m.id}
                                  className={`w-full text-left px-3 py-2 rounded-xl t-200 mono flex items-center justify-between gap-2 cursor-pointer transition ${
                                    agentForm.model === m.id ? "bg-[var(--accent)] text-[var(--accent-ink)] font-bold" : "glass-tile hover:bg-[var(--surface-2-hover)]"
                                  }`}
                                >
                                  <span className="truncate">{m.id}</span>
                                  {agentForm.model === m.id && <Icon name="check" size={13} />}
                                </button>
                              </li>
                            ))}
                        </ul>
                        <p className="t-200 text-[var(--text-muted)]">
                          {modelState.models.length} model dari provider — klik satu untuk mengisi kolom Model.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`task-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Tugas agen (preset)
                </label>
                <GlassSelect
                  id={`task-${agentForm.id}`}
                  value={AGENT_TASKS.find((x) => x.persona === agentForm.persona)?.id || "custom"}
                  onChange={applyTaskPreset}
                  ariaLabel="Tugas agen"
                  options={[...AGENT_TASKS.map((x) => ({ value: x.id, label: x.label })), { value: "custom", label: "Kustom (tulis sendiri)" }]}
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => runTest(agentForm)}
                  disabled={testing[agentForm.id]}
                  className="btn btn-ghost w-full justify-center"
                >
                  <Icon name={testing[agentForm.id] ? "loader" : "sparkles"} size={13} className={testing[agentForm.id] ? "animate-spin" : ""} />
                  {testing[agentForm.id] ? "Menguji model…" : "Cek model ini berhasil?"}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor={`token-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Token provider (opsional bila kunci sudah ada di server)
              </label>
              <input id={`token-${agentForm.id}`} type="password" value={agentForm.token || ""} onChange={(e) => updateAgent(agentForm.id, { token: e.target.value })} placeholder="sk-… · kirim sebagai Authorization: Bearer" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-200 mono" />
              <p className="t-200 text-[var(--text-muted)] mt-1.5">
                Semua agen memakai <strong>OpenAI-compatible</strong> <code className="mono">POST {"{baseUrl}"}/chat/completions</code>.
              </p>
            </div>

            <div>
              <label htmlFor={`persona-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Persona / instruksi sistem
              </label>
              <textarea id={`persona-${agentForm.id}`} rows={3} value={agentForm.persona} onChange={(e) => updateAgent(agentForm.id, { persona: e.target.value })} className="w-full glass-input rounded-2xl p-3 t-300" />
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <div className="w-24">
                <label htmlFor={`temp-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Suhu
                </label>
                <input id={`temp-${agentForm.id}`} type="number" step="0.1" min="0" max="1" value={agentForm.temperature ?? 0.3} onChange={(e) => updateAgent(agentForm.id, { temperature: Number(e.target.value) })} className="w-full glass-input rounded-xl px-3 py-2.5 t-300 num" />
              </div>
              <div className="w-24">
                <label htmlFor={`prio-${agentForm.id}`} className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Prioritas
                </label>
                <input id={`prio-${agentForm.id}`} type="number" min="1" max="99" value={agentForm.priority ?? 1} onChange={(e) => updateAgent(agentForm.id, { priority: Number(e.target.value) })} className="w-full glass-input rounded-xl px-3 py-2.5 t-300 num" />
              </div>
              <label className="glass-tile px-3 py-3 rounded-xl t-200 font-bold flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(agentForm.enabled)} onChange={(e) => updateAgent(agentForm.id, { enabled: e.target.checked })} className="w-4 h-4 accent-[var(--accent)]" />
                Agen aktif
              </label>
              <label className="glass-tile px-3 py-3 rounded-xl t-200 font-bold flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(agentForm.supportsVision)} onChange={(e) => updateAgent(agentForm.id, { supportsVision: e.target.checked })} className="w-4 h-4 accent-[var(--accent)]" />
                Bisa baca foto
              </label>
              {aiAgents.length > 1 && (
                <button type="button" onClick={() => removeAgent(agentForm.id)} className="btn btn-danger btn-sm ml-auto">
                  <Icon name="trash" size={13} /> Hapus agen
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 t-200 text-[var(--text-muted)]">
              <span className={`badge ${agentForm.status === "siap" ? "badge-ok" : agentForm.status?.startsWith("gagal") ? "badge-danger" : "badge-muted"}`}>
                status: {agentForm.status || "belum diuji"}
              </span>
              {agentForm.latencyMs > 0 && <span className="num">{agentForm.latencyMs} ms</span>}
              <span className="num">{Math.round(agentForm.used || 0).toLocaleString("id-ID")} token terpakai</span>
            </div>
            {agentForm.statusDetail && (
              <p className={`t-200 break-words ${agentForm.status === "siap" ? "fg-ok" : "fg-danger"}`} role="status">
                {agentForm.statusDetail}
              </p>
            )}
          </div>
        )}
      </div>
          </div>
          <div className="lg:col-span-5 space-y-4">
      <div className="glass-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="t-500 font-extrabold">Akses AI peran kamu</h2>
          <span className="badge badge-accent">{aiAccess.label}</span>
        </div>
        <p className="t-300 text-[var(--text-muted)]">{aiAccess.scope}</p>
        <div className="grid grid-cols-2 gap-2 t-200">
          <div className="glass-tile p-3">
            <span className="text-[var(--text-muted)] block">Baca</span>
            <strong>{aiAccess.read ? "Ya" : "Tidak"}</strong>
          </div>
          <div className="glass-tile p-3">
            <span className="text-[var(--text-muted)] block">Tulis</span>
            <strong>{aiAccess.write ? "Ya" : "Tidak"}</strong>
          </div>
        </div>
        <div className="glass-tile p-3 space-y-1.5">
          <span className="t-200 font-bold text-[var(--text-muted)] block">Fallback provider langsung</span>
          <div className="grid grid-cols-2 gap-2">
            <input type="url" value={aiConfig.baseUrl} onChange={(e) => setAiConfig({ ...aiConfig, baseUrl: e.target.value })} placeholder="Base URL" aria-label="Base URL fallback" className="glass-input rounded-xl px-3 py-2 t-200 mono" />
            <input type="password" value={aiConfig.apiKey} onChange={(e) => setAiConfig({ ...aiConfig, apiKey: e.target.value })} placeholder="Token fallback" aria-label="Token fallback" className="glass-input rounded-xl px-3 py-2 t-200 mono" />
          </div>
          <p className="t-200 text-[var(--text-muted)]">Dipakai bila server tidak punya kunci provider dan agen belum punya token sendiri.</p>
        </div>
      </div>

          </div>
        </div>
      )}

      {activeTab === "backup" && (
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="t-500 font-extrabold">Backup database</h2>
            <p className="t-300 text-[var(--text-muted)]">
              Snapshot otomatis setiap hari (disimpan 7 terakhir) dan manual kapan saja. Unduh berkas JSON untuk arsip di luar server, atau pulihkan dari snapshot.
            </p>
          </div>
          <button type="button" onClick={makeBackup} disabled={backupBusy} className="btn btn-primary btn-sm shrink-0">
            <Icon name="download" size={14} /> {backupBusy ? "Membuat…" : "Buat backup sekarang"}
          </button>
        </div>
        <p className="t-200 text-[var(--text-muted)]">
          Terakhir: {backupState.lastAt ? new Date(backupState.lastAt).toLocaleString("id-ID") : "belum pernah"}
        </p>
        {backupState.loading ? (
          <p className="t-300 text-[var(--text-muted)]">Memuat daftar backup…</p>
        ) : backupState.items.length === 0 ? (
          <p className="glass-tile p-4 t-300 text-center text-[var(--text-muted)]">Belum ada backup. Tekan “Buat backup sekarang”.</p>
        ) : (
          <div className="space-y-2">
            {backupState.items.map((b) => (
              <div key={b.id} className="glass-tile p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="t-300 font-bold block truncate">{new Date(b.createdAt).toLocaleString("id-ID")}</span>
                    <span className="t-100 mono text-[var(--text-muted)] block truncate">{b.id} · {Math.round(b.size / 1024)} KB</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" onClick={() => downloadBackup(b.id)} className="btn btn-ghost btn-sm">
                      <Icon name="download" size={13} /> Unduh JSON
                    </button>
                    <button type="button" onClick={() => { setRestoreId(restoreId === b.id ? "" : b.id); setRestoreConfirm(""); }} className="btn btn-ghost btn-sm">
                      Pulihkan
                    </button>
                  </span>
                </div>
                {restoreId === b.id && (
                  <div className="inset rounded-xl p-3 space-y-2">
                    <p className="t-200 fg-warn font-bold">Pemulihan akan mengganti tabel yang ada dengan isi backup. Ketik PULIHKAN untuk melanjutkan.</p>
                    <input
                      type="text"
                      value={restoreConfirm}
                      onChange={(e) => setRestoreConfirm(e.target.value)}
                      placeholder="PULIHKAN"
                      aria-label="Konfirmasi pemulihan backup"
                      className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 mono"
                    />
                    <button type="button" onClick={() => runRestore(b.id)} disabled={backupBusy || restoreConfirm.trim().toUpperCase() !== "PULIHKAN"} className="btn btn-danger btn-sm w-full">
                      {backupBusy ? "Memulihkan…" : "Pulihkan dari backup ini"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {backupMsg && <p role="status" className="t-200 font-bold fg-ok">{backupMsg}</p>}
      </div>
      )}

      {activeTab === "reset" && (
      <div className="glass-card p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="t-500 font-extrabold">Bersihkan data sekolah</h2>
          <p className="t-300 text-[var(--text-muted)]">
            Pilih data yang ingin dihapus dari database. Tindakan ini permanen dan tidak bisa dibatalkan. Akun owner dan EDURA admin tidak ikut terhapus.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Pilih data yang dibersihkan">
          {CLEAR_GROUPS.map((g) => {
            const on = clearPick.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleClearPick(g.id)}
                className={`glass-tile p-3.5 flex items-start gap-3 text-left cursor-pointer min-h-[64px] ${on ? "ring-2 ring-[var(--accent)]" : ""}`}
              >
                <span className={`w-5 h-5 rounded-md border grid place-items-center shrink-0 mt-0.5 ${on ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]" : "border-[var(--border-strong)]"}`}>
                  {on && <Icon name="check" size={13} />}
                </span>
                <span className="min-w-0">
                  <span className="t-300 font-extrabold block">{g.label}</span>
                  <span className="t-200 text-[var(--text-muted)] block">{g.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setClearPick(CLEAR_GROUPS.map((g) => g.id))} className="btn btn-ghost btn-sm">
            Pilih semua
          </button>
          <button type="button" onClick={() => setClearPick([])} className="btn btn-ghost btn-sm">
            Kosongkan pilihan
          </button>
        </div>
        <div className="glass-tile p-3.5 space-y-2.5">
          <label htmlFor="clear-confirm" className="t-300 font-bold block">
            Ketik <span className="mono">HAPUS</span> untuk konfirmasi
          </label>
          <input
            id="clear-confirm"
            type="text"
            value={clearConfirm}
            onChange={(e) => setClearConfirm(e.target.value)}
            placeholder="HAPUS"
            autoComplete="off"
            className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 mono"
          />
          <button
            type="button"
            onClick={runClear}
            disabled={clearBusy || !clearPick.length || clearConfirm.trim().toUpperCase() !== "HAPUS"}
            className="btn btn-danger w-full"
          >
            <Icon name="trash" size={14} /> {clearBusy ? "Membersihkan…" : `Hapus ${clearPick.length} grup data terpilih`}
          </button>
          {clearMsg && (
            <p role="status" className={`t-200 font-bold ${clearMsg.startsWith("Berhasil") ? "fg-ok" : "fg-danger"}`}>{clearMsg}</p>
          )}
        </div>
      </div>
      )}

      {activeTab === "audit" && (
      <div className="glass-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="t-500 font-extrabold">Audit log perubahan</h2>
          <div className="flex flex-wrap items-center gap-2">
            <GlassSelect value={auditAction} onChange={setAuditAction} className="w-40" ariaLabel="Filter aksi audit" options={auditActions.map((x) => ({ value: x, label: x === "ALL" ? "Semua aksi" : x }))} />
            <input
              type="search"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Cari aktivitas…"
              aria-label="Cari audit log"
              className="glass-input rounded-full px-3.5 py-2 t-200 w-40"
            />
            <button type="button" onClick={exportAudit} disabled={!filteredAudit.length} className="btn btn-ghost btn-sm">
              <Icon name="download" size={13} /> CSV
            </button>
          </div>
        </div>
        {filteredAudit.length === 0 ? (
          <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Tidak ada catatan audit.</p>
        ) : (
          <>
            <ul className="space-y-2 max-h-[440px] overflow-y-auto pr-1 scroll-thin" tabIndex={0} role="region" aria-label="Daftar audit log">
              {(expandedAudit ? filteredAudit : filteredAudit.slice(0, 8)).map((item) => (
                <li key={item.id} className="glass-tile p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="t-300 font-bold">{item.action}</span>
                    <span className="t-200 num text-[var(--text-muted)] shrink-0">{item.time}</span>
                  </div>
                  <p className="t-200 text-[var(--text-muted)] break-words">{item.detail}</p>
                  <p className="t-100 text-[var(--text-faint)]">Oleh: {item.actor}</p>
                </li>
              ))}
            </ul>
            {filteredAudit.length > 8 && (
              <button type="button" onClick={() => setExpandedAudit((v) => !v)} className="btn btn-ghost btn-sm w-full">
                {expandedAudit ? "Tampilkan lebih sedikit" : `Lihat semua ${filteredAudit.length} catatan`}
              </button>
            )}
          </>
        )}
      </div>
      )}
    </AppShell>
  );
}
