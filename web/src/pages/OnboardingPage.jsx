import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import Icon from "../components/Icon";
import GlassSelect from "../components/GlassSelect";
import { compressImageFile } from "../lib/image";
import { api, settle } from "../lib/api";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const STEPS = [
  { id: "sekolah", label: "Identitas sekolah" },
  { id: "kelas", label: "Kelas & wali" },
  { id: "siswa", label: "Siswa & wali murid" },
  { id: "akun", label: "Akun staf" },
  { id: "galeri", label: "Galeri login" },
];

const STAFF_ROLES = [
  { id: "admin", label: "Kepsek / Admin Sekolah" },
  { id: "wali", label: "Wali Kelas" },
  { id: "tutor", label: "Tutor" },
  { id: "scan", label: "Petugas Gerbang" },
];

export default function OnboardingPage({ navigate }) {
  const { lang } = useEdura();
  const t = useT(lang);
  const { school, saveSchool, classes, addClass, updateClassWali, addGalleryItem, gallery, user, toast, refresh } = useEdura();
  const [step, setStep] = useState(0);
  const [schoolForm, setSchoolForm] = useState({ name: school.name || "", entryCutoff: school.entryCutoff || "06.30", pulangStart: school.pulangStart || "12.30", pulangEnd: school.pulangEnd || "14.00" });
  const [classForm, setClassForm] = useState({ id: "", wali: "" });
  const [csvText, setCsvText] = useState("");
  const [createParents, setCreateParents] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [staffForm, setStaffForm] = useState({ name: "", email: "", password: "", role: "admin" });
  const [staffBusy, setStaffBusy] = useState(false);
  const [createdStaff, setCreatedStaff] = useState([]);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [done, setDone] = useState(false);

  const progress = useMemo(() => Math.round(((step + 1) / STEPS.length) * 100), [step]);

  const saveIdentity = async (e) => {
    e.preventDefault();
    if (schoolForm.name.trim().length < 3) {
      toast("Nama sekolah minimal 3 karakter.", "warn");
      return;
    }
    await saveSchool({
      name: schoolForm.name.trim(),
      shortName: schoolForm.name.trim(),
      entryCutoff: schoolForm.entryCutoff,
      pulangStart: schoolForm.pulangStart,
      pulangEnd: schoolForm.pulangEnd,
    });
    toast("Identitas sekolah disimpan.", "ok");
    setStep(1);
  };

  const submitClass = (e) => {
    e.preventDefault();
    if (!classForm.id.trim()) {
      toast("Isi nama/ID kelas, mis. 6A.", "warn");
      return;
    }
    const ok = addClass({ id: classForm.id.trim().toUpperCase(), name: `Kelas ${classForm.id.trim().toUpperCase()}`, grade: Number(classForm.id.trim()[0]) || 1, wali: classForm.wali.trim() || "Belum diisi" });
    if (ok) {
      setClassForm({ id: "", wali: "" });
      toast("Kelas ditambahkan.", "ok");
    }
  };

  const submitImport = async (e) => {
    e.preventDefault();
    if (!csvText.trim()) {
      toast("Tempel data siswa dulu (satu baris satu siswa).", "warn");
      return;
    }
    setImporting(true);
    const res = await settle(api.importStudents(csvText, createParents));
    setImporting(false);
    if (res.ok && res.data) {
      setImportResult(res.data);
      toast(`${res.data.created?.length ?? 0} siswa diimpor.`, "ok");
      await refresh({ silent: true });
      setCsvText("");
    } else {
      toast(res.error?.message || "Gagal mengimpor siswa.", "warn");
    }
  };

  const submitStaff = async (e) => {
    e.preventDefault();
    if (staffForm.name.trim().length < 2 || staffForm.email.trim().length < 3) {
      toast("Nama dan email/username wajib diisi.", "warn");
      return;
    }
    setStaffBusy(true);
    const res = await settle(api.createAccount({ name: staffForm.name.trim(), email: staffForm.email.trim(), role: staffForm.role, password: staffForm.password.trim() || undefined }));
    setStaffBusy(false);
    if (res.ok && res.data?.ok) {
      setCreatedStaff((prev) => [{ name: staffForm.name.trim(), email: staffForm.email.trim(), role: staffForm.role, password: res.data.password }, ...prev]);
      setStaffForm({ name: "", email: "", password: "", role: staffForm.role });
      toast("Akun staf dibuat.", "ok");
    } else {
      toast(res.error?.message || "Gagal membuat akun.", "warn");
    }
  };

  const handleGallery = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setGalleryBusy(true);
    for (const file of files.slice(0, 6)) {
      try {
        const out = await compressImageFile(file, { maxSize: 1080, quality: 0.74 });
        addGalleryItem({ title: file.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 60) || "Kegiatan sekolah", caption: "", category: "Kegiatan", photoUrl: out.dataUrl, sort: gallery.length + 1, active: true });
      } catch {
        /* skip bad file */
      }
    }
    setGalleryBusy(false);
    toast("Foto galeri ditambahkan.", "ok");
  };

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <AppShell route="/mulai" navigate={navigate} title={t("mulaiTitle")} subtitle={t("mulaiSub")}>
      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="t-200 font-extrabold uppercase tracking-wide text-[var(--text-muted)]">Langkah {step + 1} dari {STEPS.length} · {STEPS[step].label}</span>
          <span className="t-200 num text-[var(--text-muted)]">{progress}%</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border-soft)" }} aria-hidden="true">
          <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: "var(--accent)" }} />
        </div>
        <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 list-none p-0 m-0">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={i === step ? "step" : undefined}
                className={`w-full text-left px-3 py-2.5 rounded-xl t-200 font-bold cursor-pointer ${
                  i === step ? "bg-[var(--accent)] text-[var(--accent-ink)]" : i < step ? "glass-tile" : "glass-tile text-[var(--text-muted)]"
                }`}
              >
                {i + 1}. {s.label}
              </button>
            </li>
          ))}
        </ol>
      </section>

      {done ? (
        <section className="glass-card p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full grid place-items-center" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}>
            <Icon name="check" size={20} />
          </div>
          <h2 className="t-500 font-extrabold">Sekolah siap dipakai</h2>
          <p className="t-300 text-[var(--text-muted)] max-w-[46ch] mx-auto">
            Identitas, kelas, siswa, akun staf, dan galeri login sudah tersimpan. Anda bisa mengubahnya kapan saja di Pengaturan.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => navigate("/dashboard/admin")} className="btn btn-primary btn-sm">Buka dashboard</button>
            <button type="button" onClick={() => { setDone(false); setStep(0); }} className="btn btn-ghost btn-sm">Ulangi wizard</button>
          </div>
        </section>
      ) : step === 0 ? (
        <form onSubmit={saveIdentity} className="glass-card p-5 space-y-3">
          <h2 className="t-400 font-extrabold">Identitas sekolah &amp; jam</h2>
          <div className="space-y-1.5">
            <label className="t-200 font-bold text-[var(--text-muted)] block" htmlFor="ob-name">Nama sekolah</label>
            <input id="ob-name" type="text" value={schoolForm.name} onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              ["entryCutoff", "Jam masuk", "ob-in"],
              ["pulangStart", "Jam pulang mulai", "ob-ps"],
              ["pulangEnd", "Jam pulang selesai", "ob-pe"],
            ].map(([key, label, id]) => (
              <div key={key} className="space-y-1.5">
                <label className="t-200 font-bold text-[var(--text-muted)] block" htmlFor={id}>{label}</label>
                <input id={id} type="time" value={(schoolForm[key] || "").replace(".", ":")} onChange={(e) => setSchoolForm({ ...schoolForm, [key]: e.target.value.replace(":", ".") })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 num" />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary btn-sm">Simpan &amp; lanjut <Icon name="chevronRight" size={14} /></button>
          </div>
        </form>
      ) : step === 1 ? (
        <section className="glass-card p-5 space-y-4">
          <h2 className="t-400 font-extrabold">Kelas &amp; wali kelas</h2>
          <form onSubmit={submitClass} className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 items-end">
            <div className="space-y-1.5">
              <label className="t-200 font-bold text-[var(--text-muted)] block" htmlFor="ob-class">Kode kelas</label>
              <input id="ob-class" type="text" placeholder="6A" value={classForm.id} onChange={(e) => setClassForm({ ...classForm, id: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 uppercase" />
            </div>
            <div className="space-y-1.5">
              <label className="t-200 font-bold text-[var(--text-muted)] block" htmlFor="ob-wali">Nama wali kelas</label>
              <input id="ob-wali" type="text" placeholder="Bu Ratna S.Pd" value={classForm.wali} onChange={(e) => setClassForm({ ...classForm, wali: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Tambah kelas</button>
          </form>
          {classes.length === 0 ? (
            <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada kelas. Tambahkan minimal satu kelas.</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {classes.map((c) => (
                <li key={c.id} className="glass-tile p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <strong className="t-300 block">{c.name}</strong>
                    <span className="t-200 text-[var(--text-muted)]">Wali: {c.wali}</span>
                  </div>
                  <span className="badge badge-muted">{c.id}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-between gap-2">
            <button type="button" onClick={back} className="btn btn-ghost btn-sm"><Icon name="chevronRight" size={14} className="rotate-180" /> Kembali</button>
            <button type="button" onClick={next} className="btn btn-primary btn-sm">Lanjut <Icon name="chevronRight" size={14} /></button>
          </div>
        </section>
      ) : step === 2 ? (
        <section className="glass-card p-5 space-y-4">
          <h2 className="t-400 font-extrabold">Siswa &amp; akun wali murid</h2>
          <p className="t-200 text-[var(--text-muted)]">Tempel satu baris per siswa: <span className="mono">Nama | Kelas | Nama Wali | Hubungan | No HP</span></p>
          <form onSubmit={submitImport} className="space-y-2.5">
            <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder={"Aisyah Rahma | 6A | Bu Ratna | Ibu | 081234567890\nBima Putra | 6A | Pak Hendra | Ayah | 081298765432"} className="w-full glass-input rounded-2xl p-3 t-300 mono" aria-label="Data siswa" />
            <label className="flex items-center gap-2 t-300 cursor-pointer">
              <input type="checkbox" checked={createParents} onChange={(e) => setCreateParents(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
              Buat akun wali murid otomatis
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" disabled={importing} className="btn btn-primary btn-sm">{importing ? "Mengimpor…" : "Import siswa"}</button>
              {importResult && <span className="badge badge-ok">{importResult.created?.length ?? 0} siswa · {importResult.created?.filter((a) => a.email).length ?? 0} akun wali</span>}
            </div>
          </form>
          {(importResult?.created || []).some((a) => a.email) && (
            <div className="glass-tile p-3 max-h-48 overflow-y-auto scroll-thin space-y-1">
              <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Akun wali murid (tampil sekali — salin sekarang)</span>
              {importResult.created.filter((a) => a.email).map((a, i) => (
                <p key={i} className="t-200 mono break-all">{a.email} · {a.password}</p>
              ))}
            </div>
          )}
          <div className="flex justify-between gap-2">
            <button type="button" onClick={back} className="btn btn-ghost btn-sm"><Icon name="chevronRight" size={14} className="rotate-180" /> Kembali</button>
            <button type="button" onClick={next} className="btn btn-primary btn-sm">Lanjut <Icon name="chevronRight" size={14} /></button>
          </div>
        </section>
      ) : step === 3 ? (
        <section className="glass-card p-5 space-y-4">
          <h2 className="t-400 font-extrabold">Akun staf sekolah</h2>
          <form onSubmit={submitStaff} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="text" placeholder="Nama lengkap" aria-label="Nama staf" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="glass-input rounded-2xl px-4 py-2.5 t-300" />
            <input type="text" placeholder="Email / username" aria-label="Email staf" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} className="glass-input rounded-2xl px-4 py-2.5 t-300" />
            <GlassSelect ariaLabel="Peran staf" value={staffForm.role} onChange={(v) => setStaffForm({ ...staffForm, role: v })} className="w-full" options={STAFF_ROLES.map((r) => ({ value: r.id, label: r.label }))} />
            <input type="text" placeholder="Kata sandi (kosongkan = acak)" aria-label="Kata sandi staf" value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} className="glass-input rounded-2xl px-4 py-2.5 t-300" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" disabled={staffBusy} className="btn btn-primary btn-sm">{staffBusy ? "Membuat…" : "Buat akun staf"}</button>
            </div>
          </form>
          {createdStaff.length > 0 && (
            <ul className="space-y-1.5">
              {createdStaff.map((a, i) => (
                <li key={i} className="glass-tile p-3 t-200">
                  <strong className="t-300 block">{a.name} · {STAFF_ROLES.find((r) => r.id === a.role)?.label || a.role}</strong>
                  <span className="mono break-all">{a.email} · {a.password}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-between gap-2">
            <button type="button" onClick={back} className="btn btn-ghost btn-sm"><Icon name="chevronRight" size={14} className="rotate-180" /> Kembali</button>
            <button type="button" onClick={next} className="btn btn-primary btn-sm">Lanjut <Icon name="chevronRight" size={14} /></button>
          </div>
        </section>
      ) : (
        <section className="glass-card p-5 space-y-4">
          <h2 className="t-400 font-extrabold">Galeri halaman login</h2>
          <p className="t-300 text-[var(--text-muted)]">Unggah 3–6 foto pencapaian, walkthrough, atau kegiatan. Foto tampil di bawah panel login.</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn btn-primary btn-sm cursor-pointer">
              <Icon name="image" size={14} /> {galleryBusy ? "Memproses…" : "Pilih foto"}
              <input type="file" accept="image/*" multiple onChange={handleGallery} className="sr-only" />
            </label>
            <span className="t-200 text-[var(--text-muted)]">{gallery.length} foto di galeri</span>
          </div>
          {gallery.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {gallery.slice(0, 8).map((g) => (
                <img key={g.id} src={g.photoUrl} alt={g.title} className="w-full h-20 object-cover rounded-xl" />
              ))}
            </div>
          )}
          <div className="flex justify-between gap-2">
            <button type="button" onClick={back} className="btn btn-ghost btn-sm"><Icon name="chevronRight" size={14} className="rotate-180" /> Kembali</button>
            <button type="button" onClick={() => { setDone(true); toast("Persediaan sekolah selesai.", "ok"); }} className="btn btn-primary btn-sm">Selesai <Icon name="check" size={14} /></button>
          </div>
        </section>
      )}
    </AppShell>
  );
}
