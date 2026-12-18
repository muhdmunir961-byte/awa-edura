import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function PengumumanPage({ navigate }) {
  const { lang, classes, announcements, tasks, createAnnouncement, createTask, toggleTaskReminder } = useEdura();
  const t = useT(lang);
  const [tab, setTab] = useState("acara");

  const [annForm, setAnnForm] = useState({
    title: "",
    target: "Semua Wali Murid",
    schedule: "Kirim Sekarang",
    body: "",
    photoUrl: "",
  });

  const [taskForm, setTaskForm] = useState({
    classId: "6A",
    subject: "Matematika",
    title: "",
    dueDate: "Besok, 06.30 WIB",
  });

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAnnForm((f) => ({ ...f, photoUrl: String(reader.result || "") }));
    reader.readAsDataURL(file);
  };

  const submitAnn = (e) => {
    e.preventDefault();
    if (!annForm.title.trim()) return;
    createAnnouncement({ ...annForm, hasPhoto: Boolean(annForm.photoUrl) });
    setAnnForm({ title: "", target: "Semua Wali Murid", schedule: "Kirim Sekarang", body: "", photoUrl: "" });
  };

  const submitTask = (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    createTask(taskForm);
    setTaskForm({ classId: "6A", subject: "Matematika", title: "", dueDate: "Besok, 06.30 WIB" });
  };

  return (
    <AppShell route="/pengumuman" navigate={navigate} title={t("eventsTitle")} subtitle={t("eventsSub")}>
      <div className="inline-flex glass-card p-1.5 rounded-full">
        <button
          type="button"
          onClick={() => setTab("acara")}
          className={`px-5 py-2 rounded-full text-[12px] font-bold cursor-pointer transition ${
            tab === "acara" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"
          }`}
        >
          Acara &amp; Pengumuman (Admin)
        </button>
        <button
          type="button"
          onClick={() => setTab("tugas")}
          className={`px-5 py-2 rounded-full text-[12px] font-bold cursor-pointer transition ${
            tab === "tugas" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"
          }`}
        >
          Tugas Per Kelas (Wali Kelas)
        </button>
      </div>

      {tab === "acara" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form onSubmit={submitAnn} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Buat Acara / Pengumuman</h3>
            <input
              type="text"
              required
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              placeholder="Judul acara atau pengumuman..."
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect
                value={annForm.target}
                onChange={(v) => setAnnForm({ ...annForm, target: v })}
                options={["Semua Wali Murid", ...classes.map((c) => c.name)]}
              />
              <GlassSelect
                value={annForm.schedule}
                onChange={(v) => setAnnForm({ ...annForm, schedule: v })}
                options={["Kirim Sekarang", "Besok, 07.00 WIB", "Jumat, 19.00 WIB"]}
              />
            </div>
            <textarea
              rows={3}
              required
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
              placeholder="Isi pesan Telegram & Channel..."
              className="w-full glass-input rounded-2xl p-3 text-[13px]"
            />
            <label className="glass-tile p-3 flex items-center justify-between gap-2 cursor-pointer text-[12px] font-semibold">
              <span>{annForm.photoUrl ? "Foto terlampir (ganti)" : "Lampirkan foto acara"}</span>
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              {annForm.photoUrl && <img src={annForm.photoUrl} alt="Preview" className="w-10 h-10 rounded-lg object-cover" />}
            </label>
            <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer">
              Kirim / Jadwalkan Pengumuman
            </button>
          </form>

          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Riwayat Acara &amp; Pengumuman</h3>
            {announcements.map((a) => (
              <div key={a.id} className="glass-tile p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[14.5px] font-extrabold">{a.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Target: {a.target} · {a.schedule} {a.hasPhoto ? "· Lampiran foto" : ""}
                    </div>
                  </div>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[10.5px] font-bold px-2.5 py-1 rounded-full shrink-0">
                    Terkirim {a.sentCount}/{a.totalCount}
                  </span>
                </div>
                {a.photoUrl && <img src={a.photoUrl} alt={a.title} className="w-full max-h-44 object-cover rounded-xl" />}
                <p className="text-[12.5px] text-[var(--text-muted)]">{a.body}</p>
              </div>
            ))}
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form onSubmit={submitTask} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Input Tugas Per Kelas</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect
                value={taskForm.classId}
                onChange={(v) => setTaskForm({ ...taskForm, classId: v })}
                options={classes.map((c) => ({ value: c.id, label: c.name }))}
              />
              <input
                type="text"
                required
                value={taskForm.subject}
                onChange={(e) => setTaskForm({ ...taskForm, subject: e.target.value })}
                placeholder="Mata Pelajaran"
                className="w-full glass-input rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
            </div>
            <textarea
              rows={3}
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="Isi tugas / PR..."
              className="w-full glass-input rounded-2xl p-3 text-[13px]"
            />
            <input
              type="text"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
              className="w-full glass-input rounded-2xl px-3.5 py-2.5 text-[13px]"
            />
            <div className="glass-tile p-3 text-[11.5px] text-emerald-300">
              Pengingat otomatis dikirim lewat Telegram wali murid: <strong>saat dibuat</strong>, <strong>malam H-1</strong>, dan <strong>pagi sebelum 06.30</strong>.
            </div>
            <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer">
              Simpan Tugas &amp; Aktifkan Pengingat
            </button>
          </form>

          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Daftar Tugas Aktif &amp; Penjadwal</h3>
            {tasks.map((tk) => (
              <div key={tk.id} className="glass-tile p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-400">
                      Kelas {tk.classId} · {tk.subject}
                    </span>
                    <div className="text-[14px] font-bold">{tk.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Batas: {tk.dueDate}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaskReminder(tk.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ${
                      tk.reminderEnabled ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                    }`}
                  >
                    {tk.reminderEnabled ? "Pengingat Aktif" : "Pengingat Mati"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tk.reminders.map((r, i) => (
                    <span key={i} className="glass-tile px-2.5 py-1 rounded-full text-[10.5px] font-semibold text-[var(--text-muted)]">
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </AppShell>
  );
}
