import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { teacherRatings } from "../lib/stats";
import { TeacherPortrait } from "../components/TeacherPortrait";
import { compressImageFile } from "../lib/image";

const ROLES = ["Guru", "Wali Kelas", "Kepala Sekolah", "Guru BK", "Tenaga Administrasi"];
const SUBJECTS = ["Guru Kelas", "Matematika", "Bahasa Indonesia", "IPA", "IPS", "Pendidikan Pancasila", "Seni Budaya", "PJOK"];

export default function GuruPage({ navigate }) {
  const { teachers, classes, assessments, addTeacher, updateTeacher, deleteTeacher, user, lang, hydrating } = useEdura();
  const t = useT(lang);
  const canManage = ["owner", "edura_admin", "admin"].includes(user.role);
  const [form, setForm] = useState({ name: "", nip: "", role: "Guru", subject: "Guru Kelas", classId: classes[0]?.id || "6A", phone: "", photoUrl: "" });
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const out = await compressImageFile(file, { maxSize: 360, square: true, quality: 0.72 });
      setForm((f) => ({ ...f, photoUrl: out.dataUrl }));
      setError("");
    } catch (err) {
      setError(err.message || "Foto tidak bisa diproses.");
    }
  };

  const ratings = teacherRatings(teachers, assessments);
  const ratingOf = (id) => ratings.find((r) => r.id === id)?.score;
  const visible = teachers.filter((x) => {
    const q = query.trim().toLowerCase();
    return !q || `${x.name} ${x.nip} ${x.subject} ${x.role}`.toLowerCase().includes(q);
  });

  const submit = (e) => {
    e.preventDefault();
    if (form.name.trim().length < 3) return setError("Nama guru minimal 3 karakter.");
    if (form.nip && !/^\d{8,20}$/.test(form.nip.trim())) return setError("NIP harus berupa 8–20 angka.");
    if (form.phone && !/^0\d{8,12}$|^\+62\d{8,13}$/.test(form.phone.trim())) return setError("Nomor HP belum valid (contoh 0812-xxxx-xxxx).");
    setError("");
    if (editingId) {
      updateTeacher(editingId, { ...form, name: form.name.trim() });
      setEditingId(null);
      setForm({ name: "", nip: "", role: "Guru", subject: "Guru Kelas", classId: classes[0]?.id || "6A", phone: "", photoUrl: "" });
      return;
    }
    addTeacher(form);
    setForm({ name: "", nip: "", role: "Guru", subject: "Guru Kelas", classId: classes[0]?.id || "6A", phone: "", photoUrl: "" });
  };

  return (
    <AppShell route="/guru" navigate={navigate} title={t("guruTitle")} subtitle={t("guruSub")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Daftar guru ({teachers.length})</h2>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari guru, NIP, mapel…"
              aria-label="Cari guru"
              className="glass-input rounded-full px-4 py-2 t-200 w-52"
            />
          </div>

          {hydrating ? (
            <SkeletonList rows={4} avatar={false} />
          ) : visible.length === 0 ? (
            <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada guru yang cocok.</p>
          ) : (
            <div className="space-y-2 stagger">
              {visible.map((tc) => (
                <article key={tc.id} className="glass-tile p-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <TeacherPortrait name={tc.name} photoUrl={tc.photoUrl} className="w-12 h-12" />
                    <div className="min-w-0">
                      <h3 className="t-400 font-extrabold truncate">{tc.name}</h3>
                      <p className="t-200 text-[var(--text-muted)]">
                        {tc.role} · {tc.subject} · Kelas {tc.classId}
                      </p>
                      <p className="t-200 num text-[var(--text-muted)]">
                        NIP {tc.nip || "-"} · {tc.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`badge ${ratingOf(tc.id) ? "badge-warn" : "badge-muted"}`}>
                      {ratingOf(tc.id) ? `Rating ${ratingOf(tc.id).toFixed(2)}` : "Belum dinilai"}
                    </span>
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(tc.id);
                            setForm({ name: tc.name, nip: tc.nip, role: tc.role, subject: tc.subject, classId: tc.classId, phone: tc.phone, photoUrl: tc.photoUrl || "" });
                            setError("");
                          }}
                          className="btn btn-ghost btn-sm"
                          aria-label={`Edit ${tc.name}`}
                        >
                          <Icon name="edit" size={13} />
                        </button>
                        {confirmId === tc.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              deleteTeacher(tc.id);
                              setConfirmId(null);
                            }}
                            className="btn btn-danger btn-sm"
                          >
                            Yakin?
                          </button>
                        ) : (
                          <button type="button" onClick={() => setConfirmId(tc.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus ${tc.name}`}>
                            <Icon name="trash" size={13} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {canManage && (
          <form onSubmit={submit} className="lg:col-span-5 glass-card p-5 space-y-3">
            <h2 className="t-400 font-extrabold">{editingId ? "Edit data guru" : "Daftarkan guru"}</h2>
            <div className="flex items-center gap-3">
              <TeacherPortrait name={form.name || "Guru"} photoUrl={form.photoUrl} className="w-16 h-16" />
              <label className="btn btn-ghost btn-sm cursor-pointer">
                <Icon name="image" size={14} /> {form.photoUrl ? "Ganti foto" : "Unggah foto"}
                <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
              </label>
              {form.photoUrl && (
                <button type="button" onClick={() => setForm((f) => ({ ...f, photoUrl: "" }))} className="t-200 font-bold fg-danger cursor-pointer px-2 py-2">
                  Hapus foto
                </button>
              )}
            </div>
            <div>
              <label htmlFor="guru-name" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Nama lengkap &amp; gelar <span className="fg-danger">*</span>
              </label>
              <input id="guru-name" type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ibu Ratna Sari, S.Pd" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
            </div>
            <div>
              <label htmlFor="guru-nip" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                NIP
              </label>
              <input id="guru-nip" type="text" inputMode="numeric" value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} placeholder="198704122010012" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 mono" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect value={form.role} onChange={(v) => setForm({ ...form, role: v })} ariaLabel="Jabatan" options={ROLES} />
              <GlassSelect value={form.classId} onChange={(v) => setForm({ ...form, classId: v })} ariaLabel="Kelas" options={classes.map((c) => ({ value: c.id, label: c.name }))} />
            </div>
            <GlassSelect value={form.subject} onChange={(v) => setForm({ ...form, subject: v })} ariaLabel="Mata pelajaran" options={SUBJECTS} />
            <div>
              <label htmlFor="guru-phone" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Nomor HP
              </label>
              <input id="guru-phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0812-8810-2211" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 num" />
            </div>
            {error && (
              <p role="alert" className="badge badge-danger">
                <Icon name="alert" size={12} /> {error}
              </p>
            )}
            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm({ name: "", nip: "", role: "Guru", subject: "Guru Kelas", classId: classes[0]?.id || "6A", phone: "", photoUrl: "" });
                  }}
                  className="btn btn-ghost flex-1"
                >
                  Batal
                </button>
              )}
              <button type="submit" className="btn btn-primary flex-1">
                <Icon name={editingId ? "check" : "plus"} size={14} /> {editingId ? "Simpan perubahan" : "Daftarkan guru"}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
