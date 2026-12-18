import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { useEdura } from "../store/eduraStore";
import { L } from "../i18n/translations";

export default function InfoPage({ navigate }) {
  const { infoPosts, addInfoPost, user, leaveLetters, students, addLeaveLetter, approveLeave, lang } = useEdura();
  const canPost = ["owner", "edura_admin", "admin"].includes(user.role);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("info");
  const [form, setForm] = useState({ title: "", category: "Event", date: "", time: "", target: "Semua Wali Murid", channel: "Telegram", body: "" });
  const [leave, setLeave] = useState({ studentId: students[0]?.id, type: "Izin", date: "Hari ini", reason: "" });

  const filtered = infoPosts.filter((p) => {
    const t = `${p.title} ${p.category} ${p.body}`.toLowerCase();
    return !q || t.includes(q.toLowerCase());
  });

  const submitInfo = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addInfoPost(form);
    setForm({ title: "", category: "Event", date: "", time: "", target: "Semua Wali Murid", channel: "Telegram", body: "" });
  };

  const submitLeave = (e) => {
    e.preventDefault();
    if (!leave.reason.trim()) return;
    addLeaveLetter(leave);
    setLeave({ ...leave, reason: "" });
  };

  return (
    <AppShell route="/info" navigate={navigate} title={L(lang, "Info Sekolah", "School Info")} subtitle={L(lang, "Event, libur, dan surat izin atau sakit.", "Events, holidays, and leave or sick letters.")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex glass-card p-1.5 rounded-full">
          <button type="button" onClick={() => setTab("info")} className={`px-5 py-2 rounded-full text-[12px] font-bold cursor-pointer ${tab === "info" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"}`}>
            Info &amp; Event
          </button>
          <button type="button" onClick={() => setTab("surat")} className={`px-5 py-2 rounded-full text-[12px] font-bold cursor-pointer ${tab === "surat" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"}`}>
            Surat Izin &amp; Sakit
          </button>
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari info..."
          className="glass-input rounded-full px-4 py-2.5 text-[12.5px] w-full sm:w-64"
        />
      </div>

      {tab === "info" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <div className="space-y-2.5 stagger">
              {filtered.map((p) => (
                <article key={p.id} className="glass-tile p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">{p.category}</span>
                    <span className="text-[10.5px] text-[var(--text-muted)]">{p.date} {p.time ? `· ${p.time}` : ""}</span>
                  </div>
                  <h3 className="text-[15px] font-extrabold">{p.title}</h3>
                  <p className="text-[12.5px] text-[var(--text-muted)]">{p.body}</p>
                  <div className="text-[10.5px] text-[var(--text-muted)]">{p.target} · {p.channel}</div>
                </article>
              ))}
              {filtered.length === 0 && (
                <div className="glass-tile p-6 text-center text-[12.5px] text-[var(--text-muted)]">Belum ada info.</div>
              )}
            </div>
          </section>

          {canPost && (
            <form onSubmit={submitInfo} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h3 className="text-[15px] font-extrabold">Publikasikan Info</h3>
              <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Judul" className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]" />
              <div className="grid grid-cols-2 gap-2.5">
                <GlassSelect value={form.category} onChange={(v) => setForm({ ...form, category: v })} options={["Event", "Libur", "Akademik", "Pengumuman"]} />
                <GlassSelect value={form.target} onChange={(v) => setForm({ ...form, target: v })} options={["Semua Wali Murid", "Semua Siswa", "Guru", "Kelas 6A", "Kelas 6B"]} />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input type="text" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="Tanggal" className="w-full glass-input rounded-2xl px-4 py-2.5 text-[12.5px]" />
                <input type="text" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="Waktu" className="w-full glass-input rounded-2xl px-4 py-2.5 text-[12.5px]" />
              </div>
              <GlassSelect value={form.channel} onChange={(v) => setForm({ ...form, channel: v })} options={["Telegram", "Telegram & WhatsApp", "Channel Sekolah", "Grup Wali Murid"]} className="w-full" />
              <textarea rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Isi info" className="w-full glass-input rounded-2xl p-3 text-[12.5px]" />
              <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer btn-slide">
                Publikasikan
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Daftar Surat</h3>
            <div className="space-y-2 stagger">
              {leaveLetters.map((lv) => {
                const stu = students.find((s) => s.id === lv.studentId);
                return (
                  <div key={lv.id} className="glass-tile p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold truncate">{stu?.name || "Siswa"} · {lv.type}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{lv.date} · {lv.reason}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full ${lv.status === "disetujui" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
                        {lv.status}
                      </span>
                      {lv.status !== "disetujui" && canPost && (
                        <button type="button" onClick={() => approveLeave(lv.id)} className="px-3 py-1.5 rounded-full text-[11px] font-bold glass-tile cursor-pointer btn-slide">
                          Setujui
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <form onSubmit={submitLeave} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Kirim Surat</h3>
            <GlassSelect value={leave.studentId} onChange={(v) => setLeave({ ...leave, studentId: v })} options={students.map((s) => ({ value: s.id, label: `${s.name} · ${s.classId}` }))} className="w-full" />
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect value={leave.type} onChange={(v) => setLeave({ ...leave, type: v })} options={["Izin", "Sakit"]} />
              <input type="text" value={leave.date} onChange={(e) => setLeave({ ...leave, date: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 text-[12.5px]" />
            </div>
            <textarea rows={3} required value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} placeholder="Alasan" className="w-full glass-input rounded-2xl p-3 text-[12.5px]" />
            <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer btn-slide">
              Kirim Surat
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
