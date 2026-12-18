import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { minutesOfDay, useEdura } from "../store/eduraStore";
import { scheduleState } from "../lib/schedule";
import { useT } from "../i18n/translations";

export default function KelasPage({ navigate }) {
  const { classes, students, teachers, addClass, updateClassWali, renameClass, deleteClass, user, lang, hydrating, togglePulang, school } = useEdura();
  const t = useT(lang);
  const [form, setForm] = useState({ id: "", wali: teachers[0]?.name || "" });
  const [openClass, setOpenClass] = useState(classes[0]?.id || "6A");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const canManage = ["owner", "edura_admin", "admin"].includes(user.role);

  const activeClass = classes.find((c) => c.id === openClass) || classes[0];
  const autoPulang = scheduleState({ nowMins: minutesOfDay(), schedule: { entryCutoff: school.entryCutoff, pulangStart: school.pulangStart, pulangEnd: school.pulangEnd } }).id !== "belajar";
  const roster = students.filter((s) => s.classId === activeClass?.id);
  const activeCount = (classId) => students.filter((s) => s.classId === classId && s.status === "aktif").length;

  useEffect(() => {
    if (!classes.some((c) => c.id === openClass) && classes[0]) setOpenClass(classes[0].id);
  }, [classes, openClass]);

  useEffect(() => {
    setNameDraft(activeClass?.name || "");
  }, [activeClass?.id, activeClass?.name]);

  const submit = (e) => {
    e.preventDefault();
    const id = form.id.toUpperCase().trim();
    if (!/^[1-6][A-Z]$/.test(id)) {
      setError("Kode kelas harus seperti 6C (angka 1–6 + huruf).");
      return;
    }
    setError("");
    if (addClass({ ...form, id })) {
      setForm({ id: "", wali: form.wali });
      setOpenClass(id);
      setShowCreate(false);
    }
  };

  const saveName = (e) => {
    e.preventDefault();
    if (!activeClass) return;
    if (nameDraft.trim() === activeClass.name) return;
    renameClass(activeClass.id, nameDraft);
  };

  return (
    <AppShell route="/kelas" navigate={navigate} title={t("kelasTitle")} subtitle={t("kelasSub")}>
      {/* Purpose + primary action */}
      <section className="flex flex-wrap items-start justify-between gap-3">
        <p className="t-300 text-[var(--text-muted)] max-w-[64ch]">
          Di sini kamu <strong className="text-[var(--text-main)]">membuat dan mengurus kelas</strong>: tambah kelas baru,
          ganti nama, pilih wali kelas, aktifkan mode pulang, dan hapus kelas yang sudah kosong.
        </p>
        {canManage && (
          <button type="button" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate} className="btn btn-primary btn-sm">
            <Icon name={showCreate ? "close" : "plus"} size={14} /> {showCreate ? "Tutup" : "Kelas baru"}
          </button>
        )}
      </section>

      {canManage && showCreate && (
        <form onSubmit={submit} className="glass-card p-4 sm:p-5 space-y-3" aria-label="Tambah kelas baru">
          <h2 className="t-400 font-extrabold">Tambah kelas baru</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="new-class-id" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Kode kelas
              </label>
              <input
                id="new-class-id"
                type="text"
                value={form.id}
                onChange={(e) => setForm({ ...form, id: e.target.value })}
                placeholder="6C"
                className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 mono uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="new-class-wali">
                Wali kelas
              </label>
              <GlassSelect
                id="new-class-wali"
                value={form.wali}
                onChange={(v) => setForm({ ...form, wali: v })}
                ariaLabel="Wali kelas baru"
                className="w-full"
                options={teachers.map((x) => x.name)}
                placeholder="Pilih guru"
              />
            </div>
          </div>
          <p className="t-200 text-[var(--text-muted)]">
            Kode kelas dipakai untuk kelas 1–6 dengan huruf rombel (mis. <code className="mono">1A</code> sampai{" "}
            <code className="mono">6Z</code>).
          </p>
          {error && (
            <p role="alert" className="badge badge-danger">
              <Icon name="alert" size={12} /> {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-sm">
              <Icon name="plus" size={14} /> Simpan kelas
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setError("");
                setForm({ id: "", wali: teachers[0]?.name || "" });
              }}
              className="btn btn-ghost btn-sm"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 glass-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Daftar kelas</h2>
            <span className="badge badge-muted num">{classes.length} kelas</span>
          </div>
          {hydrating ? (
            <SkeletonList rows={5} avatar={false} />
          ) : (
            <div className="space-y-2 stagger max-h-[520px] overflow-y-auto pr-1 scroll-thin" tabIndex={0} role="region" aria-label="Daftar kelas">
              {classes.map((c) => {
                const count = activeCount(c.id);
                const active = openClass === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setOpenClass(c.id)}
                    aria-pressed={active}
                    className={`w-full p-3.5 rounded-2xl flex items-center justify-between gap-3 text-left cursor-pointer min-h-[60px] ${
                      active ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="t-400 font-extrabold block truncate">{c.name}</span>
                      <span className={`t-200 block truncate ${active ? "opacity-75" : "text-[var(--text-muted)]"}`}>
                        {c.wali} · {count} siswa aktif
                      </span>
                    </span>
                    <span className={`badge shrink-0 ${active ? "badge-accent" : c.pulangMode || autoPulang ? "badge-info" : "badge-muted"}`}>
                      {c.pulangMode ? "Pulang" : autoPulang ? "Auto pulang" : "Belajar"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 glass-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="t-400 font-extrabold truncate">{activeClass?.name || "Kelas"}</h2>
              <p className="t-200 text-[var(--text-muted)]">
                {roster.length} siswa · wali {activeClass?.wali || "-"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!activeClass}
                onClick={() => activeClass && togglePulang(activeClass.id)}
                className={`btn btn-sm ${activeClass?.pulangMode ? "btn-ghost" : "btn-primary"}`}
              >
                <Icon name={activeClass?.pulangMode ? "check" : "clock"} size={13} />
                {activeClass?.pulangMode ? "Selesai pulang" : "Mulai pulang"}
              </button>
              {autoPulang && !activeClass?.pulangMode && (
                <span className="badge badge-info">Auto pulang {school.pulangStart}</span>
              )}
              {canManage && activeClass && (confirmDelete === activeClass.id ? (
                  <span className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (deleteClass(activeClass.id)) setConfirmDelete(null);
                      }}
                      className="btn btn-danger btn-sm"
                    >
                      Yakin hapus?
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(null)} className="btn btn-ghost btn-sm">
                      Batal
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(activeClass.id)}
                    className="btn btn-ghost btn-sm"
                    aria-label={`Hapus kelas ${activeClass.id}`}
                    disabled={activeCount(activeClass.id) > 0}
                    title={activeCount(activeClass.id) > 0 ? "Kelas masih punya siswa aktif" : "Hapus kelas"}
                  >
                    <Icon name="trash" size={13} />
                  </button>
                ))}
            </div>
          </div>

          {canManage && activeClass && (
            <div className="glass-tile p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <form onSubmit={saveName} className="flex items-end gap-2">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="class-name" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                      Nama kelas
                    </label>
                    <input
                      id="class-name"
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="w-full glass-input rounded-xl px-3 py-2.5 t-300"
                    />
                  </div>
                  <button type="submit" disabled={nameDraft.trim() === activeClass.name || nameDraft.trim().length < 3} className="btn btn-ghost btn-sm">
                    Simpan
                  </button>
                </form>
                <div>
                  <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="wali-select">
                    Wali kelas
                  </label>
                  <GlassSelect
                    id="wali-select"
                    value={activeClass.wali}
                    onChange={(v) => updateClassWali(activeClass.id, v)}
                    className="w-full"
                    ariaLabel="Wali kelas"
                    options={teachers.map((x) => ({ value: x.name, label: x.name }))}
                  />
                </div>
              </div>
              <p className="t-200 text-[var(--text-muted)]">
                {activeCount(activeClass.id) > 0
                  ? "Kelas hanya bisa dihapus setelah siswanya dipindahkan atau dinonaktifkan."
                  : "Kelas kosong — aman dihapus bila sudah tidak dipakai."}
              </p>
            </div>
          )}

          {hydrating ? (
            <SkeletonList rows={5} />
          ) : roster.length === 0 ? (
            <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">
              Belum ada siswa di kelas ini. Tambahkan siswa di menu <strong>Siswa</strong>.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 stagger">
              {roster.map((stu) => {
                const idx = students.findIndex((s) => s.id === stu.id);
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => navigate(`/kartu-qr?student=${stu.id}`)}
                    className="glass-tile p-3 flex items-center gap-3 text-left cursor-pointer btn-slide"
                  >
                    <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-11 h-11 shrink-0" />
                    <span className="min-w-0">
                      <span className="t-300 font-bold block truncate">{stu.name}</span>
                      <span className="t-200 text-[var(--text-muted)] block">
                        {Number(stu.scoreAvg) > 0 ? `Nilai rata-rata ${stu.scoreAvg}` : "Belum ada nilai"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
