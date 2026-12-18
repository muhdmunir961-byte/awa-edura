import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function SiswaPage({ navigate }) {
  const { lang, students, classes, addStudent, updateStudentStatus } = useEdura();
  const t = useT(lang);
  const [filterClass, setFilterClass] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    name: "",
    classId: "6A",
    dob: "2013-05-15",
    guardianName: "",
    relation: "Ibu",
    phone: "",
    photoUrl: "",
  });

  const filtered = students.filter((s) => {
    if (filterClass !== "ALL" && s.classId !== filterClass) return false;
    if (filterStatus !== "ALL" && s.status !== filterStatus) return false;
    if (query && !s.name.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, photoUrl: String(reader.result || "") }));
    reader.readAsDataURL(file);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    addStudent(form);
    setShowAdd(false);
    setForm({ name: "", classId: "6A", dob: "2013-05-15", guardianName: "", relation: "Ibu", phone: "", photoUrl: "" });
  };

  return (
    <AppShell route="/siswa" navigate={navigate} title={t("studentsTitle")} subtitle={t("studentsSub")}>
      {/* Filter Bar — 100% custom GlassSelect */}
      <section className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama siswa..."
            className="glass-input rounded-2xl px-4 py-2.5 text-[12.5px] w-full sm:w-56"
          />
          <GlassSelect
            value={filterClass}
            onChange={setFilterClass}
            className="w-40"
            options={[{ value: "ALL", label: "Semua Kelas" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <GlassSelect
            value={filterStatus}
            onChange={setFilterStatus}
            className="w-36"
            options={[
              { value: "ALL", label: "Semua Status" },
              { value: "aktif", label: "Aktif" },
              { value: "lulus", label: "Lulus" },
              { value: "pindah", label: "Pindah" },
              { value: "keluar", label: "Keluar" },
            ]}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="bg-[var(--accent)] text-[var(--accent-ink)] rounded-full px-5 py-2.5 text-[12.5px] font-extrabold shrink-0 cursor-pointer"
        >
          + Tambah Siswa
        </button>
      </section>

      {/* Centered-Photo Student Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((stu) => {
          const origIdx = students.findIndex((s) => s.id === stu.id);
          return (
            <article key={stu.id} className="glass-card p-5 flex flex-col items-center text-center">
              <div className="w-full flex items-center justify-between mb-3">
                <span className="glass-tile text-[11px] font-bold px-3 py-1 rounded-full">Kelas {stu.classId}</span>
                <span
                  className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase ${
                    stu.status === "aktif" ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-500/25 text-slate-300"
                  }`}
                >
                  {stu.status}
                </span>
              </div>

              {/* Centered Student Portrait */}
              <div className="w-24 h-24 rounded-[24px] p-1 glass-tile mb-3 shadow-lg">
                <StudentPortrait index={origIdx} name={stu.name} photoUrl={stu.photoUrl} className="w-full h-full" />
              </div>

              <h3 className="text-[16px] font-extrabold tracking-tight leading-snug">{stu.name}</h3>

              <div className="w-full glass-tile p-3 mt-3 text-left space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold truncate">
                    {stu.guardian.name} ({stu.guardian.relation})
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      stu.guardian.telegramLinked ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {stu.guardian.telegramLinked ? "Telegram " : "Belum Taut"}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  HP: {stu.guardian.phone} · {stu.guardian.tgHandle}
                </div>
              </div>

              <div className="w-full flex items-center gap-2 mt-3">
                <GlassSelect
                  value={stu.status}
                  onChange={(val) => updateStudentStatus(stu.id, val)}
                  className="flex-1"
                  options={[
                    { value: "aktif", label: "Aktif" },
                    { value: "lulus", label: "Lulus" },
                    { value: "pindah", label: "Pindah" },
                    { value: "keluar", label: "Keluar" },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => navigate(`/kartu-qr?student=${stu.id}`)}
                  className="bg-[var(--accent)] text-[var(--accent-ink)] rounded-full px-4 py-2.5 text-[11.5px] font-extrabold shrink-0 cursor-pointer"
                >
                  Kartu QR
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreate} className="glass-card-strong p-6 w-full max-w-[440px] space-y-3.5 max-h-[90dvh] overflow-auto">
            <h3 className="text-[18px] font-extrabold">Tambah Siswa Baru</h3>
            <div className="flex items-center gap-4 glass-tile p-3">
              <StudentPortrait index={students.length} name="Baru" photoUrl={form.photoUrl} className="w-16 h-16 shrink-0" />
              <div className="text-[12px]">
                <label className="font-bold block mb-1">Foto Siswa</label>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="text-[11px] w-full" />
              </div>
            </div>
            <input
              type="text"
              required
              placeholder="Nama lengkap siswa"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <GlassSelect
                value={form.classId}
                onChange={(v) => setForm({ ...form, classId: v })}
                options={classes.map((c) => ({ value: c.id, label: c.name }))}
              />
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full glass-input rounded-2xl px-3.5 py-2 text-[12.5px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Nama Wali Murid"
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                className="w-full glass-input rounded-2xl px-3.5 py-2.5 text-[13px]"
              />
              <GlassSelect
                value={form.relation}
                onChange={(v) => setForm({ ...form, relation: v })}
                options={["Ibu", "Ayah", "Wali"]}
              />
            </div>
            <input
              type="text"
              required
              placeholder="No. HP (0812-xxxx-xxxx)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full glass-input rounded-2xl px-4 py-2.5 text-[13px]"
            />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-full glass-tile text-[13px] font-bold cursor-pointer">
                Batal
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-extrabold cursor-pointer">
                Simpan &amp; Terbit QR
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
