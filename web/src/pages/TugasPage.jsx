import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import Icon from "../components/Icon";
import { compressImageFile } from "../lib/image";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const STATUS_LABEL = { dikumpul: "Dikumpul", dinilai: "Dinilai", perlu_perbaikan: "Perlu perbaikan" };
const STATUS_BADGE = { dikumpul: "badge-info", dinilai: "badge-ok", perlu_perbaikan: "badge-warn" };

export default function TugasPage({ navigate }) {
  const { lang, classes, students, tasks, taskSubmissions, submitTask, reviewTaskSubmission, deleteTask, user, hydrating, toast } = useEdura();
  const t = useT(lang);
  const role = user?.role || "wali_murid";
  const isParent = role === "wali_murid";
  const canReview = ["owner", "edura_admin", "admin", "wali", "tutor"].includes(role);
  const canDelete = ["owner", "edura_admin", "admin", "wali"].includes(role);

  const child = useMemo(() => {
    if (!isParent) return null;
    if (user?.studentId) return students.find((s) => s.id === user.studentId) || null;
    return students[0] || null;
  }, [isParent, students, user?.studentId]);
  const childClass = child?.classId || user?.classId || "";

  const [classFilter, setClassFilter] = useState("ALL");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [note, setNote] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewDraft, setReviewDraft] = useState({});

  const visibleTasks = useMemo(() => {
    if (isParent) return tasks.filter((tk) => tk.classId === childClass);
    return tasks.filter((tk) => classFilter === "ALL" || tk.classId === classFilter);
  }, [tasks, isParent, childClass, classFilter]);

  const selectedTask = visibleTasks.find((tk) => tk.id === selectedTaskId) || visibleTasks[0] || null;

  const subsFor = (taskId) => taskSubmissions.filter((s) => s.taskId === taskId);
  const mySub = (taskId) => taskSubmissions.find((s) => s.taskId === taskId && s.studentId === child?.id);

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      toast("File terlalu besar (maks 8 MB).", "warn");
      return;
    }
    const isImage = /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name);
    if (isImage) {
      try {
        const out = await compressImageFile(f, { maxSize: 1000, quality: 0.72 });
        setPhotoUrl(out.dataUrl);
        setFileName(f.name);
      } catch (err) {
        toast(err.message || "Foto tidak bisa diproses.", "warn");
      }
      return;
    }
    setPhotoUrl("");
    setFileName(f.name);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTask || !child) return;
    if (!note.trim() && !photoUrl && !fileName) {
      toast("Tulis jawaban atau lampirkan file dulu.", "warn");
      return;
    }
    setBusy(true);
    submitTask({ taskId: selectedTask.id, studentId: child.id, classId: selectedTask.classId, note: note.trim(), photoUrl, fileName });
    setBusy(false);
    setNote("");
    setPhotoUrl("");
    setFileName("");
  };

  const saveReview = (sub, status) => {
    const draft = reviewDraft[sub.id] || {};
    reviewTaskSubmission(sub.id, {
      score: draft.score !== undefined ? draft.score : sub.score,
      feedback: draft.feedback !== undefined ? draft.feedback : sub.feedback,
      status,
    });
  };

  return (
    <AppShell
      route="/tugas"
      navigate={navigate}
      title="Tugas kelas"
      subtitle={isParent ? "Lihat tugas dari wali kelas, kirim jawaban, dan baca penilaian guru." : "Pantau tugas per kelas dan nilai pengumpulan siswa."}
    >
      {hydrating ? (
        <p className="glass-card p-6 text-center t-300 text-[var(--text-muted)]" role="status">Memuat tugas…</p>
      ) : visibleTasks.length === 0 ? (
        <section className="glass-card p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full inset grid place-items-center"><Icon name="clipboard" size={20} /></div>
          <h2 className="t-500 font-extrabold">{isParent ? "Belum ada tugas untuk kelas anak Anda" : "Belum ada tugas"}</h2>
          <p className="t-300 text-[var(--text-muted)] max-w-[46ch] mx-auto">
            {isParent
              ? "Tugas dari wali kelas akan muncul di sini. Anda bisa mengumpulkan jawaban berupa foto atau catatan."
              : "Buat tugas per kelas di menu Acara & Tugas, lalu pengumpulan siswa akan masuk ke halaman ini."}
          </p>
          {!isParent && (
            <button type="button" onClick={() => navigate("/pengumuman")} className="btn btn-primary btn-sm">
              <Icon name="send" size={14} /> Buka Acara & Tugas
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-5 glass-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="t-400 font-extrabold">Daftar tugas</h2>
              {!isParent && (
                <GlassSelect
                  value={classFilter}
                  onChange={setClassFilter}
                  className="w-36"
                  ariaLabel="Filter kelas"
                  options={[{ value: "ALL", label: "Semua kelas" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
                />
              )}
            </div>
            <ul className="space-y-2">
              {visibleTasks.map((tk) => {
                const subs = subsFor(tk.id);
                const mine = isParent ? mySub(tk.id) : null;
                const active = selectedTask?.id === tk.id;
                return (
                  <li key={tk.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedTaskId(tk.id)}
                      aria-current={active ? "true" : undefined}
                      className={`w-full text-left p-3.5 rounded-2xl cursor-pointer transition ${
                        active ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className={`t-100 font-bold uppercase tracking-wide ${active ? "opacity-70" : "text-[var(--text-muted)]"}`}>
                            Kelas {tk.classId} · {tk.subject}
                          </span>
                          <strong className="t-300 font-extrabold block break-words">{tk.title}</strong>
                          <span className={`t-200 block ${active ? "opacity-75" : "text-[var(--text-muted)]"}`}>Batas: {tk.dueDate}</span>
                        </div>
                        {isParent ? (
                          <span className={`badge ${mine ? STATUS_BADGE[mine.status] || "badge-info" : "badge-muted"} shrink-0`}>
                            {mine ? STATUS_LABEL[mine.status] || mine.status : "Belum"}
                          </span>
                        ) : (
                          <span className="badge badge-muted shrink-0">{subs.length} kumpul</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="lg:col-span-7 glass-card p-4 sm:p-5 space-y-4">
            {!selectedTask ? null : isParent ? (
              <>
                <header className="space-y-1">
                  <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Kelas {selectedTask.classId} · {selectedTask.subject}
                  </span>
                  <h2 className="t-500 font-extrabold">{selectedTask.title}</h2>
                  <p className="t-200 text-[var(--text-muted)]">Batas pengumpulan: {selectedTask.dueDate}</p>
                </header>

                {mySub(selectedTask.id) && (
                  <div className="glass-tile p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="t-300">Pengumpulan {child?.name || "anak"}</strong>
                      <span className={`badge ${STATUS_BADGE[mySub(selectedTask.id).status] || "badge-info"}`}>
                        {STATUS_LABEL[mySub(selectedTask.id).status] || mySub(selectedTask.id).status}
                      </span>
                    </div>
                    {mySub(selectedTask.id).note && <p className="t-300 text-[var(--text-muted)] break-words">{mySub(selectedTask.id).note}</p>}
                    {mySub(selectedTask.id).photoUrl && (
                      <img src={mySub(selectedTask.id).photoUrl} alt="Jawaban" className="w-full max-h-48 object-cover rounded-xl" />
                    )}
                    {mySub(selectedTask.id).fileName && !mySub(selectedTask.id).photoUrl && (
                      <p className="t-200 text-[var(--text-muted)]">File: {mySub(selectedTask.id).fileName}</p>
                    )}
                    {mySub(selectedTask.id).score !== null && (
                      <p className="t-300 font-extrabold">Nilai: <span className="fg-ok">{mySub(selectedTask.id).score}</span></p>
                    )}
                    {mySub(selectedTask.id).feedback && (
                      <p className="t-200 text-[var(--text-muted)]">Catatan guru: {mySub(selectedTask.id).feedback}</p>
                    )}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-2.5">
                  <label className="t-200 font-bold text-[var(--text-muted)] block" htmlFor="task-note">
                    Jawaban / catatan {mySub(selectedTask.id) ? "(kirim ulang untuk memperbarui)" : ""}
                  </label>
                  <textarea
                    id="task-note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Tulis jawaban atau catatan untuk guru…"
                    className="w-full glass-input rounded-2xl p-3 t-300"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="btn btn-ghost btn-sm cursor-pointer">
                      <Icon name="image" size={14} /> Foto jawaban
                      <input type="file" accept="image/*,.pdf,.doc,.docx,.txt" onChange={handleFile} className="sr-only" />
                    </label>
                    {fileName && (
                      <span className="t-200 text-[var(--text-muted)] truncate max-w-[200px]">{fileName}</span>
                    )}
                    <button type="submit" disabled={busy} className="btn btn-primary btn-sm ml-auto">
                      {busy ? "Mengirim…" : mySub(selectedTask.id) ? "Kirim ulang" : "Kumpulkan tugas"}
                    </button>
                  </div>
                  {photoUrl && <img src={photoUrl} alt="Pratinjau" className="w-28 h-20 object-cover rounded-xl" />}
                </form>
              </>
            ) : (
              <>
                <header className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">
                      Kelas {selectedTask.classId} · {selectedTask.subject}
                    </span>
                    <h2 className="t-500 font-extrabold">{selectedTask.title}</h2>
                    <p className="t-200 text-[var(--text-muted)]">Batas: {selectedTask.dueDate}</p>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => deleteTask(selectedTask.id)}
                      className="btn btn-ghost btn-sm"
                      aria-label={`Hapus tugas ${selectedTask.title}`}
                    >
                      <Icon name="trash" size={13} /> Hapus
                    </button>
                  )}
                </header>

                {(() => {
                  const classStudents = students.filter((s) => s.classId === selectedTask.classId && s.status === "aktif");
                  const subs = subsFor(selectedTask.id);
                  const done = new Set(subs.map((s) => s.studentId));
                  const missing = classStudents.filter((s) => !done.has(s.id));
                  return (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <span className="badge badge-ok">{subs.length} dikumpul</span>
                        <span className="badge badge-warn">{missing.length} belum</span>
                        <span className="badge badge-muted">{classStudents.length} siswa</span>
                      </div>
                      {subs.length === 0 ? (
                        <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada siswa yang mengumpulkan tugas ini.</p>
                      ) : (
                        <ul className="space-y-2">
                          {subs.map((sub) => {
                            const stu = students.find((s) => s.id === sub.studentId);
                            const draft = reviewDraft[sub.id] || {};
                            return (
                              <li key={sub.id} className="glass-tile p-3.5 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <strong className="t-300">{stu?.name || sub.studentId}</strong>
                                  <span className={`badge ${STATUS_BADGE[sub.status] || "badge-info"}`}>
                                    {STATUS_LABEL[sub.status] || sub.status}
                                  </span>
                                </div>
                                {sub.note && <p className="t-300 text-[var(--text-muted)] break-words">{sub.note}</p>}
                                {sub.photoUrl && <img src={sub.photoUrl} alt="Jawaban siswa" className="w-full max-h-52 object-cover rounded-xl" />}
                                {sub.fileName && !sub.photoUrl && <p className="t-200 text-[var(--text-muted)]">File: {sub.fileName}</p>}
                                {canReview && (
                                  <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr_auto] gap-2 items-end">
                                    <div>
                                      <label className="t-100 font-bold text-[var(--text-muted)] block mb-1" htmlFor={`sc-${sub.id}`}>Nilai</label>
                                      <input
                                        id={`sc-${sub.id}`}
                                        type="number"
                                        min="0"
                                        max="100"
                                        value={draft.score !== undefined ? draft.score : sub.score ?? ""}
                                        onChange={(e) => setReviewDraft((d) => ({ ...d, [sub.id]: { ...d[sub.id], score: e.target.value } }))}
                                        className="w-full glass-input rounded-xl px-3 py-2 t-200 num"
                                      />
                                    </div>
                                    <div>
                                      <label className="t-100 font-bold text-[var(--text-muted)] block mb-1" htmlFor={`fb-${sub.id}`}>Catatan</label>
                                      <input
                                        id={`fb-${sub.id}`}
                                        type="text"
                                        value={draft.feedback !== undefined ? draft.feedback : sub.feedback}
                                        onChange={(e) => setReviewDraft((d) => ({ ...d, [sub.id]: { ...d[sub.id], feedback: e.target.value } }))}
                                        placeholder="Catatan untuk siswa…"
                                        className="w-full glass-input rounded-xl px-3 py-2 t-200"
                                      />
                                    </div>
                                    <div className="flex gap-1.5">
                                      <button type="button" onClick={() => saveReview(sub, "dinilai")} className="btn btn-primary btn-sm">Nilai</button>
                                      <button type="button" onClick={() => saveReview(sub, "perlu_perbaikan")} className="btn btn-ghost btn-sm">Minta perbaiki</button>
                                    </div>
                                  </div>
                                )}
                                {!canReview && sub.score !== null && (
                                  <p className="t-200 font-extrabold">Nilai: <span className="fg-ok">{sub.score}</span></p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {missing.length > 0 && (
                        <div className="space-y-1">
                          <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Belum mengumpulkan</span>
                          <div className="flex flex-wrap gap-1.5">
                            {missing.map((s) => (
                              <span key={s.id} className="inset px-2.5 py-1 rounded-full t-200 text-[var(--text-muted)]">{s.name}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
