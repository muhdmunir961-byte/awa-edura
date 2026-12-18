import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { useEdura } from "../store/eduraStore";
import { L } from "../i18n/translations";

export default function GuruPage({ navigate }) {
  const { teachers, classes, assessments, addTeacher, user, lang } = useEdura();
  const canManage = ["owner", "edura_admin", "admin"].includes(user.role);
  const [form, setForm] = useState({ name: "", nip: "", role: "Guru", subject: "Guru Kelas", classId: "6A", phone: "" });

  const ratingOf = (id) => assessments.find((a) => a.type === "guru" && a.teacherId === id)?.score;

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    addTeacher(form);
    setForm({ name: "", nip: "", role: "Guru", subject: "Guru Kelas", classId: "6A", phone: "" });
  };

  return (
    <AppShell route="/guru" navigate={navigate} title={L(lang, "Guru & Wali Kelas", "Teachers & Homeroom")} subtitle={L(lang, "Pendaftaran guru, penugasan kelas, dan kontak.", "Teacher registration, class assignment, and contact.")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-extrabold">Daftar Guru ({teachers.length})</h3>
          </div>
          <div className="space-y-2 stagger">
            {teachers.map((t) => (
              <div key={t.id} className="glass-tile p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-extrabold truncate">{t.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {t.role} · {t.subject} · Kelas {t.classId}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">NIP {t.nip || "-"} · {t.phone}</div>
                </div>
                <span className="glass-tile px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0">
                  {ratingOf(t.id) ? `Rating ${ratingOf(t.id).toFixed(2)}` : "Belum dinilai"}
                </span>
              </div>
            ))}
          </div>
        </section>

        {canManage && (
          <form onSubmit={submit} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h3 className="text-[15px] font-extrabold">Daftarkan Guru</h3>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Nama lengkap dan gelar"
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]"
            />
            <input
              type="text"
              value={form.nip}
              onChange={(e) => setForm({ ...form, nip: e.target.value })}
              placeholder="NIP"
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px] font-mono"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect
                value={form.role}
                onChange={(v) => setForm({ ...form, role: v })}
                options={["Guru", "Wali Kelas", "Kepala Sekolah", "Guru BK", "Tenaga Administrasi"]}
              />
              <GlassSelect
                value={form.classId}
                onChange={(v) => setForm({ ...form, classId: v })}
                options={classes.map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Mata pelajaran"
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]"
            />
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Nomor HP"
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]"
            />
            <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-3 text-[13px] font-extrabold cursor-pointer btn-slide">
              Daftarkan Guru
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
