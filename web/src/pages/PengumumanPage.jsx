import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { compressImageFile } from "../lib/image";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const SCHEDULES = ["Kirim Sekarang", "Besok, 07.00 WIB", "Jumat, 19.00 WIB"];
const SUBJECTS = ["Matematika", "Bahasa Indonesia", "IPA", "IPS", "Pendidikan Pancasila", "Seni Budaya", "PJOK"];

export default function PengumumanPage({ navigate }) {
  const { lang, classes, announcements, tasks, createAnnouncement, deleteAnnouncement, createTask, deleteTask, toggleTaskReminder, hydrating, students, merits, activities, telegram } = useEdura();
  const t = useT(lang);
  const [tab, setTab] = useState("acara");

  const [annForm, setAnnForm] = useState({ title: "", target: "Semua Wali Murid", schedule: SCHEDULES[0], body: "", photoUrl: "" });
  const [annError, setAnnError] = useState("");
  const [taskForm, setTaskForm] = useState({ classId: classes[0]?.id || "6A", subject: SUBJECTS[0], title: "", dueDate: "" });
  const [taskError, setTaskError] = useState("");

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const out = await compressImageFile(file, { maxSize: 960, quality: 0.72 });
      setAnnForm((f) => ({ ...f, photoUrl: out.dataUrl }));
    } catch (err) {
      setAnnError(err.message || "Foto tidak bisa diproses.");
    }
  };

  const submitAnn = (e) => {
    e.preventDefault();
    if (annForm.title.trim().length < 4) return setAnnError("Judul minimal 4 karakter.");
    if (annForm.body.trim().length < 8) return setAnnError("Isi pesan minimal 8 karakter.");
    setAnnError("");
    createAnnouncement({ ...annForm, hasPhoto: Boolean(annForm.photoUrl) });
    setAnnForm({ title: "", target: "Semua Wali Murid", schedule: SCHEDULES[0], body: "", photoUrl: "" });
  };

  const submitTask = (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return setTaskError("Isi tugas wajib ditulis.");
    if (!taskForm.dueDate) return setTaskError("Batas pengumpulan wajib diisi.");
    setTaskError("");
    const dt = new Date(`${taskForm.dueDate}T${taskForm.dueTime || "06:30"}:00`);
    const dueDate = Number.isNaN(dt.getTime())
      ? taskForm.dueDate
      : `${dt.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}${taskForm.dueTime ? `, ${taskForm.dueTime}` : ", 06.30"} WIB`;
    const dueAt = `${taskForm.dueDate}T${taskForm.dueTime || "06:30"}`;
    createTask({ ...taskForm, dueDate, dueAt });
    setTaskForm({ ...taskForm, title: "", dueDate: "" });
  };

  const linkedStats = telegram.linkStats || { total: 0, byRole: {} };
  const linkedTotal = Number(linkedStats.total || 0);
  const linkedBreakdown = Object.entries(linkedStats.byRole || {})
    .filter(([, n]) => Number(n) > 0)
    .map(([r, n]) => `${n} ${({ wali_murid: "wali murid", wali: "wali kelas", tutor: "tutor", admin: "admin", owner: "owner", edura_admin: "EDURA", scan: "petugas" }[r] || r)}`)
    .join(", ");

  return (
    <AppShell route="/pengumuman" navigate={navigate} title={t("eventsTitle")} subtitle={t("eventsSub")}>
      <p className="t-300 text-[var(--text-muted)] max-w-[70ch]">
        Halaman ini untuk <strong className="text-[var(--text-main)]">mengirim pengumuman ke semua peran</strong> (wali murid, guru, staf, atau kelas tertentu)
        dan <strong className="text-[var(--text-main)]">memberi tugas per kelas</strong> dengan pengingat otomatis H-1 19.00 dan 06.00 WIB.
        Untuk <strong className="text-[var(--text-main)]">acara/kegiatan sekolah</strong> yang ada pendaftaran &amp; scan kehadiran, buka halaman{" "}
        <button type="button" onClick={() => navigate("/aktiviti")} className="underline font-bold text-[var(--text-main)] cursor-pointer">Aktiviti</button>.
      </p>

      <div className="inline-flex glass-card p-1.5 rounded-full" role="tablist" aria-label="Jenis publikasi">
        {[
          { id: "acara", label: "Pengumuman" },
          { id: "tugas", label: "Tugas per kelas" },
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

      {tab === "acara" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form onSubmit={submitAnn} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Buat pengumuman</h2>
            <p className="t-200 text-[var(--text-muted)]">
              {linkedTotal > 0
                ? `${linkedTotal} akun sudah tertaut Telegram dan siap menerima pesan${linkedBreakdown ? ` (${linkedBreakdown})` : ""}.`
                : "Belum ada akun yang tertaut Telegram. Kaitkan di Pengaturan → Integrasi agar pengumuman terkirim ke chat pribadi."}
            </p>
            <input
              type="text"
              required
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              placeholder="Judul pengumuman…"
              aria-label="Judul pengumuman"
              className="w-full glass-input rounded-2xl px-4 py-2.5 t-300"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect value={annForm.target} onChange={(v) => setAnnForm({ ...annForm, target: v })} ariaLabel="Target penerima" options={["Semua Wali Murid", "Semua Guru & Staf", "Wali Kelas & Tutor", "Admin & Owner", "Petugas Gerbang", "Semua Akun (semua peran)", ...classes.map((c) => c.name)]} />
              <GlassSelect value={annForm.schedule} onChange={(v) => setAnnForm({ ...annForm, schedule: v })} ariaLabel="Jadwal kirim" options={SCHEDULES} />
            </div>
            <button type="button" onClick={() => navigate("/kelas")} className="btn btn-ghost btn-sm w-full justify-center">
              <Icon name="plus" size={13} /> Belum ada kelas? Buat / kelola kelas
            </button>
            <textarea
              rows={4}
              required
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
              placeholder="Isi pengumuman yang dikirim ke Telegram…"
              aria-label="Isi pengumuman"
              className="w-full glass-input rounded-2xl p-3 t-300"
            />
            <label className="glass-tile p-3 flex items-center justify-between gap-2 cursor-pointer t-300 font-semibold">
              <span className="flex items-center gap-2">
                <Icon name="image" size={15} /> {annForm.photoUrl ? "Foto terlampir (ganti)" : "Lampirkan foto acara"}
              </span>
              <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
              {annForm.photoUrl && <img src={annForm.photoUrl} alt="Pratinjau" className="w-10 h-10 rounded-lg object-cover" />}
            </label>
            {annError && (
              <p role="alert" className="badge badge-danger">
                <Icon name="alert" size={12} /> {annError}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full">
              Kirim / jadwalkan pengumuman
            </button>
            <p className="t-100 text-[var(--text-muted)]">
              Pengumuman dikirim otomatis ke chat Telegram setiap akun yang tertaut sesuai target di atas, dan tercatat di Riwayat pengumuman.
            </p>
          </form>

          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Riwayat pengumuman</h2>
            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : announcements.length === 0 ? (
              <p className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">Belum ada pengumuman terkirim.</p>
            ) : (
              <div className="space-y-2.5">
                {announcements.map((a) => (
                  <article key={a.id} className="glass-tile p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="t-400 font-extrabold">{a.title}</h3>
                        <p className="t-200 text-[var(--text-muted)]">
                          Target {a.target} · {a.schedule}
                          {a.hasPhoto ? " · lampiran foto" : ""}
                        </p>
                      </div>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className={`badge num ${a.status === "terkirim" ? "badge-ok" : "badge-warn"}`}>
                          Terkirim {a.sentCount}/{a.totalCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteAnnouncement(a.id)}
                          className="btn btn-ghost btn-sm"
                          aria-label={`Hapus pengumuman ${a.title}`}
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </span>
                    </div>
                    {a.photoUrl && <img src={a.photoUrl} alt={a.title} className="w-full max-h-44 object-cover rounded-xl" />}
                    <p className="t-300 text-[var(--text-muted)]">{a.body}</p>
                  </article>
                ))}
              </div>
            )}
          </section>

          {merits.length > 0 && (
            <section className="lg:col-span-12 glass-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="t-400 font-extrabold">Kartu apresiasi murid</h2>
                <span className="badge badge-ok num">{merits.length} apresiasi</span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 list-none p-0 m-0">
                {merits.slice(0, 6).map((m) => {
                  const stu = students.find((s) => s.id === m.studentId);
                  if (!stu) return null;
                  const act = activities.find((a) => a.id === m.activityId);
                  return (
                    <li key={m.id} className="glass-tile p-3 flex items-center gap-3">
                      <StudentPortrait index={students.findIndex((s) => s.id === stu.id)} name={stu.name} photoUrl={stu.photoUrl} className="w-12 h-12 shrink-0" />
                      <div className="min-w-0">
                        <strong className="t-300 block truncate">{stu.name}</strong>
                        <span className="t-200 text-[var(--text-muted)] block">
                          Kelas {stu.classId} · +{m.points} merit{m.badge ? ` · ${m.badge}` : ""}
                        </span>
                        <span className="t-200 text-[var(--text-muted)] block truncate">
                          {m.reason || act?.title || "Apresiasi sekolah"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form onSubmit={submitTask} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Input tugas per kelas</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect value={taskForm.classId} onChange={(v) => setTaskForm({ ...taskForm, classId: v })} ariaLabel="Kelas" options={classes.map((c) => ({ value: c.id, label: c.name }))} />
              <GlassSelect value={taskForm.subject} onChange={(v) => setTaskForm({ ...taskForm, subject: v })} ariaLabel="Mata pelajaran" options={SUBJECTS} />
            </div>
            <button type="button" onClick={() => navigate("/kelas")} className="btn btn-ghost btn-sm w-full justify-center">
              <Icon name="plus" size={13} /> Buat / kelola kelas (wali, nama, hapus)
            </button>
            <textarea
              rows={3}
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="Isi tugas / PR…"
              aria-label="Isi tugas"
              className="w-full glass-input rounded-2xl p-3 t-300"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="task-due" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Batas pengumpulan
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300"
                />
              </div>
              <div>
                <label htmlFor="task-time" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Jam (opsional)
                </label>
                <input
                  id="task-time"
                  type="time"
                  value={taskForm.dueTime || ""}
                  onChange={(e) => setTaskForm({ ...taskForm, dueTime: e.target.value })}
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300"
                />
              </div>
            </div>
            <p className="glass-tile p-3 t-200 fg-ok">
              Pengingat Telegram dikirim otomatis: saat dibuat, malam H-1 pukul 19.00, dan pagi sebelum 06.30.
            </p>
            {taskError && (
              <p role="alert" className="badge badge-danger">
                <Icon name="alert" size={12} /> {taskError}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full">
              Simpan tugas &amp; aktifkan pengingat
            </button>
          </form>

          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">Tugas aktif &amp; penjadwal</h2>
            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : tasks.length === 0 ? (
              <p className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">
                Belum ada tugas aktif. Isi form di sebelah untuk menambah tugas pertama.
              </p>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto scroll-thin">
                  <table className="data-table min-w-[560px]">
                    <caption className="sr-only">Daftar tugas per kelas</caption>
                    <thead>
                      <tr>
                        <th scope="col">Judul</th>
                        <th scope="col">Kelas</th>
                        <th scope="col">Mapel</th>
                        <th scope="col">Batas</th>
                        <th scope="col">Pengingat</th>
                        <th scope="col" className="text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tasks.map((tk) => (
                        <tr key={tk.id}>
                          <td className="font-bold max-w-[220px]">{tk.title}</td>
                          <td className="num font-semibold">{tk.classId}</td>
                          <td>{tk.subject}</td>
                          <td className="num">{tk.dueDate}</td>
                          <td>
                            <button
                              type="button"
                              onClick={() => toggleTaskReminder(tk.id)}
                              aria-pressed={tk.reminderEnabled}
                              className={`badge cursor-pointer ${tk.reminderEnabled ? "badge-ok" : "badge-muted"}`}
                            >
                              {tk.reminderEnabled ? "aktif" : "mati"}
                            </button>
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={() => deleteTask(tk.id)}
                              className="btn btn-ghost btn-sm"
                              aria-label={`Hapus tugas ${tk.title}`}
                            >
                              <Icon name="trash" size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="md:hidden space-y-2.5">
                  {tasks.map((tk) => (
                    <li key={tk.id} className="glass-tile p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">
                            Kelas {tk.classId} · {tk.subject}
                          </span>
                          <h3 className="t-300 font-bold break-words">{tk.title}</h3>
                          <p className="t-200 text-[var(--text-muted)]">Batas: {tk.dueDate}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteTask(tk.id)}
                          className="btn btn-ghost btn-sm shrink-0"
                          aria-label={`Hapus tugas ${tk.title}`}
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleTaskReminder(tk.id)}
                          aria-pressed={tk.reminderEnabled}
                          className={`badge cursor-pointer ${tk.reminderEnabled ? "badge-ok" : "badge-muted"}`}
                        >
                          Pengingat {tk.reminderEnabled ? "aktif" : "mati"}
                        </button>
                        {tk.reminders.map((r, i) => (
                          <span key={i} className="inset px-2.5 py-1 rounded-full t-200 text-[var(--text-muted)]">
                            {r}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
