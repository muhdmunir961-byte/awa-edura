import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { L } from "../i18n/translations";

export default function KelasPage({ navigate }) {
  const { classes, students, teachers, addClass, user, lang } = useEdura();
  const [form, setForm] = useState({ id: "", wali: teachers[0]?.name || "" });
  const [openClass, setOpenClass] = useState(classes[0]?.id || "6A");
  const canManage = ["owner", "edura_admin", "admin"].includes(user.role);

  const roster = students.filter((s) => s.classId === openClass);

  const submit = (e) => {
    e.preventDefault();
    if (addClass(form)) setForm({ id: "", wali: form.wali });
  };

  return (
    <AppShell route="/kelas" navigate={navigate} title={L(lang, "Kelas & Rombel", "Classes & Groups")} subtitle={L(lang, "Pendaftaran kelas, wali kelas, dan anggota rombel.", "Class registration, homeroom teacher, and student roster.")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 glass-card p-5 space-y-4">
          <h3 className="text-[15px] font-extrabold">Daftar Kelas ({classes.length})</h3>
          <div className="space-y-2 stagger">
            {classes.map((c) => {
              const count = students.filter((s) => s.classId === c.id && s.status === "aktif").length;
              const active = openClass === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setOpenClass(c.id)}
                  className={`w-full p-3.5 rounded-2xl flex items-center justify-between gap-3 text-left cursor-pointer btn-slide ${
                    active ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-extrabold">{c.name}</div>
                    <div className={`text-[11px] truncate ${active ? "opacity-75" : "text-[var(--text-muted)]"}`}>
                      {c.wali} · {count} siswa
                    </div>
                  </div>
                  <span className="text-[11px] font-bold shrink-0">
                    {c.pulangMode ? "Pulang" : "Belajar"}
                  </span>
                </button>
              );
            })}
          </div>

          {canManage && (
            <form onSubmit={submit} className="glass-tile p-3.5 space-y-2.5">
              <div className="text-[12px] font-extrabold">Tambah Kelas Baru</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                  placeholder="Kode (mis. 6C)"
                  className="glass-input rounded-xl px-3 py-2.5 text-[12.5px] font-mono"
                />
                <GlassSelect
                  value={form.wali}
                  onChange={(v) => setForm({ ...form, wali: v })}
                  options={teachers.map((t) => t.name)}
                  className="w-full"
                />
              </div>
              <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] py-2.5 rounded-full text-[12px] font-extrabold cursor-pointer btn-slide">
                Simpan Kelas
              </button>
            </form>
          )}
        </section>

        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-extrabold">Anggota Kelas {openClass}</h3>
            <span className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold">{roster.length} siswa</span>
          </div>
          {roster.length === 0 ? (
            <div className="glass-tile p-6 text-center text-[12.5px] text-[var(--text-muted)]">
              Belum ada siswa di kelas ini.
            </div>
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
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold truncate">{stu.name}</div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">Nilai rata-rata {stu.scoreAvg}</div>
                    </div>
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
