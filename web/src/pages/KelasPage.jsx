import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function KelasPage({ navigate }) {
  const { classes, students, teachers, addClass, updateClassWali, deleteClass, user, lang, hydrating, togglePulang } = useEdura();
  const t = useT(lang);
  const [form, setForm] = useState({ id: "", wali: teachers[0]?.name || "" });
  const [openClass, setOpenClass] = useState(classes[0]?.id || "6A");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const canManage = ["owner", "edura_admin", "admin"].includes(user.role);

  const activeClass = classes.find((c) => c.id === openClass) || classes[0];
  const roster = students.filter((s) => s.classId === activeClass?.id);

  useEffect(() => {
    if (!classes.some((c) => c.id === openClass) && classes[0]) setOpenClass(classes[0].id);
  }, [classes, openClass]);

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
    }
  };

  return (
    <AppShell route="/kelas" navigate={navigate} title={t("kelasTitle")} subtitle={t("kelasSub")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 glass-card p-5 space-y-4">
          <h2 className="t-400 font-extrabold">Daftar kelas ({classes.length})</h2>
          {hydrating ? (
            <SkeletonList rows={5} avatar={false} />
          ) : (
            <div className="space-y-2 stagger max-h-[420px] overflow-y-auto pr-1 scroll-thin">
              {classes.map((c) => {
                const count = students.filter((s) => s.classId === c.id && s.status === "aktif").length;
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
                      <span className="t-400 font-extrabold block">{c.name}</span>
                      <span className={`t-200 block truncate ${active ? "opacity-75" : "text-[var(--text-muted)]"}`}>
                        {c.wali} · {count} siswa aktif
                      </span>
                    </span>
                    <span className={`badge shrink-0 ${active ? "badge-accent" : c.pulangMode ? "badge-info" : "badge-muted"}`}>
                      {c.pulangMode ? "Pulang" : "Belajar"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {canManage && (
            <form onSubmit={submit} className="glass-tile p-3.5 space-y-2.5">
              <span className="t-300 font-extrabold block">Tambah kelas baru</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                  placeholder="6C"
                  aria-label="Kode kelas"
                  className="glass-input rounded-xl px-3 py-2.5 t-300 mono uppercase"
                />
                <GlassSelect value={form.wali} onChange={(v) => setForm({ ...form, wali: v })} ariaLabel="Wali kelas" options={teachers.map((x) => x.name)} />
              </div>
              {error && (
                <p role="alert" className="badge badge-danger">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary btn-sm w-full">
                <Icon name="plus" size={14} /> Simpan kelas
              </button>
            </form>
          )}
        </section>

        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Anggota {activeClass?.name}</h2>
            <div className="flex items-center gap-2">
              <span className="glass-tile px-3 py-1.5 rounded-full t-200 num font-bold">{roster.length} siswa</span>
              <button
                type="button"
                disabled={!activeClass}
                onClick={() => activeClass && togglePulang(activeClass.id)}
                className={`btn btn-sm ${activeClass?.pulangMode ? "btn-ghost" : "btn-primary"}`}
              >
                {activeClass?.pulangMode ? "Selesai pulang" : "Mulai pulang"}
              </button>
              {canManage && activeClass && (
                confirmDelete === activeClass.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (deleteClass(activeClass.id)) setConfirmDelete(null);
                    }}
                    className="btn btn-danger btn-sm"
                  >
                    Yakin hapus?
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmDelete(activeClass.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus kelas ${activeClass.id}`}>
                    <Icon name="trash" size={13} />
                  </button>
                )
              )}
            </div>
          </div>

            {canManage && activeClass && teachers.length > 0 && (
              <div className="glass-tile p-3 flex flex-wrap items-center gap-2">
                <label className="t-200 font-bold text-[var(--text-muted)]" htmlFor="wali-select">
                  Wali kelas
                </label>
                <GlassSelect
                  id="wali-select"
                  value={activeClass.wali}
                  onChange={(v) => updateClassWali(activeClass.id, v)}
                  className="flex-1 min-w-[180px]"
                  ariaLabel="Wali kelas"
                  options={teachers.map((x) => ({ value: x.name, label: x.name }))}
                />
              </div>
            )}

          {hydrating ? (
            <SkeletonList rows={5} />
          ) : roster.length === 0 ? (
            <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada siswa di kelas ini.</p>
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
