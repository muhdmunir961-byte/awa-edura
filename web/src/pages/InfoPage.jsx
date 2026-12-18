import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const CATEGORIES = ["Event", "Libur", "Akademik", "Pengumuman"];
const CHANNELS = ["Telegram", "Telegram & WhatsApp", "Channel Sekolah", "Grup Wali Murid"];

export default function InfoPage({ navigate }) {
  const { infoPosts, addInfoPost, deleteInfoPost, user, leaveLetters, students, addLeaveLetter, approveLeave, lang, hydrating } = useEdura();
  const t = useT(lang);
  const canPost = ["owner", "edura_admin", "admin"].includes(user.role);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("info");
  const [form, setForm] = useState({ title: "", category: "Event", date: "", time: "", target: "Semua Wali Murid", channel: "Telegram", body: "" });
  const [error, setError] = useState("");
  const [leave, setLeave] = useState({ studentId: students[0]?.id || "", type: "Izin", date: "Hari ini", reason: "" });
  const [leaveError, setLeaveError] = useState("");

  const targets = useMemo(
    () => ["Semua Wali Murid", "Semua Siswa", "Guru", ...Array.from(new Set(students.map((s) => `Kelas ${s.classId}`))).sort()],
    [students]
  );

  const filtered = infoPosts.filter((p) => {
    const haystack = `${p.title} ${p.category} ${p.body} ${p.target}`.toLowerCase();
    return !q || haystack.includes(q.toLowerCase());
  });

  const submitInfo = (e) => {
    e.preventDefault();
    if (form.title.trim().length < 4) return setError("Judul minimal 4 karakter.");
    if (!form.date.trim()) return setError("Tanggal wajib diisi.");
    if (form.body.trim().length < 8) return setError("Isi info minimal 8 karakter.");
    setError("");
    addInfoPost({ ...form, title: form.title.trim(), body: form.body.trim() });
    setForm({ title: "", category: "Event", date: "", time: "", target: "Semua Wali Murid", channel: "Telegram", body: "" });
  };

  const submitLeave = (e) => {
    e.preventDefault();
    if (!leave.studentId) return setLeaveError("Pilih siswa dulu.");
    if (leave.reason.trim().length < 4) return setLeaveError("Alasan minimal 4 karakter.");
    setLeaveError("");
    addLeaveLetter({ ...leave, reason: leave.reason.trim() });
    setLeave({ ...leave, reason: "" });
  };

  return (
    <AppShell route="/info" navigate={navigate} title={t("infoTitle")} subtitle={t("infoSub")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex glass-card p-1.5 rounded-full" role="tablist" aria-label="Bagian info">
          {[
            { id: "info", label: "Info & event" },
            { id: "surat", label: "Surat izin & sakit" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-4 sm:px-5 py-2.5 rounded-full t-300 font-bold cursor-pointer transition ${
                tab === item.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari info…"
          aria-label="Cari info"
          className="glass-input rounded-full px-4 py-2.5 t-300 w-full sm:w-64"
        />
      </div>

      {tab === "info" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Info sekolah ({filtered.length})</h2>
            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : filtered.length === 0 ? (
              <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada info yang cocok.</p>
            ) : (
              <div className="space-y-2.5 stagger">
                {filtered.map((p) => (
                  <article key={p.id} className="glass-tile p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">{p.category}</span>
                      <span className="t-200 text-[var(--text-muted)]">
                        {p.date}
                        {p.time ? ` · ${p.time}` : ""}
                      </span>
                    </div>
                    <h3 className="t-400 font-extrabold">{p.title}</h3>
                    <p className="t-300 text-[var(--text-muted)]">{p.body}</p>
                    <div className="flex items-center justify-between gap-2">
                      <div className="t-200 text-[var(--text-muted)]">
                        {p.target} · {p.channel}
                        {p.sent > 0 ? ` · terkirim ke ${p.sent} wali` : ""}
                      </div>
                      {canPost && (
                        <button type="button" onClick={() => deleteInfoPost(p.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus info ${p.title}`}>
                          <Icon name="trash" size={13} />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {canPost && (
            <form onSubmit={submitInfo} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h2 className="t-400 font-extrabold">Publikasikan info</h2>
              <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Judul" aria-label="Judul info" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              <div className="grid grid-cols-2 gap-2.5">
                <GlassSelect value={form.category} onChange={(v) => setForm({ ...form, category: v })} ariaLabel="Kategori" options={CATEGORIES} />
                <GlassSelect value={form.target} onChange={(v) => setForm({ ...form, target: v })} ariaLabel="Target" options={targets} />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input type="text" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="Tanggal (mis. 22 Des 2026)" aria-label="Tanggal" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
                <input type="text" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="Waktu (mis. 07.00–10.00)" aria-label="Waktu" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <GlassSelect value={form.channel} onChange={(v) => setForm({ ...form, channel: v })} ariaLabel="Kanal" options={CHANNELS} className="w-full" />
              <textarea rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Isi info" aria-label="Isi info" className="w-full glass-input rounded-2xl p-3 t-300" />
              {error && (
                <p role="alert" className="badge badge-danger">
                  <Icon name="alert" size={12} /> {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary w-full">
                Publikasikan
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Daftar surat ({leaveLetters.length})</h2>
            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : leaveLetters.length === 0 ? (
              <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada surat izin atau sakit.</p>
            ) : (
              <div className="space-y-2 stagger">
                {leaveLetters.map((lv) => {
                  const stu = students.find((s) => s.id === lv.studentId);
                  return (
                    <article key={lv.id} className="glass-tile p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="t-300 font-extrabold truncate">
                          {stu?.name || "Siswa"} · {lv.type}
                        </h3>
                        <p className="t-200 text-[var(--text-muted)]">
                          {lv.date} · {lv.reason}
                          {lv.attachment ? ` · ${lv.attachment}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`badge ${lv.status === "disetujui" ? "badge-ok" : "badge-warn"}`}>{lv.status}</span>
                        {lv.status !== "disetujui" && canPost && (
                          <button type="button" onClick={() => approveLeave(lv.id)} className="btn btn-primary btn-sm">
                            Setujui
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <form onSubmit={submitLeave} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Kirim surat</h2>
            <GlassSelect value={leave.studentId} onChange={(v) => setLeave({ ...leave, studentId: v })} ariaLabel="Pilih siswa" placeholder="Pilih siswa" options={students.map((s) => ({ value: s.id, label: `${s.name} · ${s.classId}` }))} className="w-full" />
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect value={leave.type} onChange={(v) => setLeave({ ...leave, type: v })} ariaLabel="Jenis surat" options={["Izin", "Sakit"]} />
              <input type="text" value={leave.date} onChange={(e) => setLeave({ ...leave, date: e.target.value })} aria-label="Tanggal surat" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
            </div>
            <textarea rows={3} required value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} placeholder="Alasan" aria-label="Alasan" className="w-full glass-input rounded-2xl p-3 t-300" />
            {leaveError && (
              <p role="alert" className="badge badge-danger">
                {leaveError}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full">
              Kirim surat
            </button>
            <p className="t-200 text-[var(--text-muted)]">Setelah disetujui, status absensi siswa hari itu otomatis berubah.</p>
          </form>
        </div>
      )}
    </AppShell>
  );
}
