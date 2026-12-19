import React, { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import Dialog from "../components/Dialog";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonGrid } from "../components/Skeleton";
import { filterStudents } from "../lib/studentProfile";
import { OPEN_STUDENT_EVENT } from "../lib/studentEvents";
import Icon from "../components/Icon";
import { compressImageFile } from "../lib/image";
import { useEdura } from "../store/eduraStore";
import { api, settle } from "../lib/api";
import { useT } from "../i18n/translations";

const RELATIONS = ["Ibu", "Ayah", "Wali", "Kakak", "Nenek", "Kakek"];
const STATUSES = ["aktif", "lulus", "pindah", "keluar"];
const emptyForm = { name: "", classId: "", dob: "", guardianName: "", relation: "Ibu", phone: "", tgHandle: "", photoUrl: "" };

export default function SiswaPage({ navigate }) {
  const { lang, students, classes, addStudent, updateStudent, deleteStudent, updateStudentStatus, hydrating, user, toast, refresh } = useEdura();
  const t = useT(lang);
  const canEdit = ["owner", "edura_admin", "admin", "wali"].includes(user.role);
  const [filterClass, setFilterClass] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [importAccounts, setImportAccounts] = useState(true);
  const [form, setForm] = useState({ ...emptyForm, classId: "" });
  const [formError, setFormError] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const openProfile = (stu) => {
    try {
      window.dispatchEvent(new CustomEvent(OPEN_STUDENT_EVENT, { detail: stu }));
    } catch {}
  };

  const filtered = useMemo(() => {
    const byQuery = filterStudents(students, query);
    return byQuery.filter((s) => {
      if (filterClass !== "ALL" && s.classId !== filterClass) return false;
      if (filterStatus !== "ALL" && s.status !== filterStatus) return false;
      return true;
    });
  }, [students, filterClass, filterStatus, query]);
  useEffect(() => {
    setPage(1);
  }, [query, filterClass, filterStatus]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const out = await compressImageFile(file, { maxSize: 320, square: true, quality: 0.72 });
      setForm((f) => ({ ...f, photoUrl: out.dataUrl }));
      setFormError("");
    } catch (err) {
      setFormError(err.message || "Foto tidak bisa diproses.");
    }
  };

  const openEdit = (stu) => {
    setEditingId(stu.id);
    setFormError("");
    setForm({
      name: stu.name,
      classId: stu.classId,
      dob: stu.dob || "",
      guardianName: stu.guardian?.name || "",
      relation: stu.guardian?.relation || "Ibu",
      phone: (stu.guardian?.phone || "").replace(/[^0-9+]/g, ""),
      tgHandle: stu.guardian?.tgHandle && stu.guardian.tgHandle !== "-" ? stu.guardian.tgHandle : "",
      photoUrl: stu.photoUrl || "",
    });
    setShowAdd(true);
  };

  const closeDialog = () => {
    setShowAdd(false);
    setEditingId(null);
    setForm({ ...emptyForm, classId: "" });
    setFormError("");
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError("Nama siswa wajib diisi.");
    if (!form.classId) return setFormError("Kelas wajib dipilih.");
    if (!form.guardianName.trim()) return setFormError("Nama wali murid wajib diisi.");
    if (!/^0\d{8,12}$|^\+62\d{8,13}$/.test(form.phone.trim())) return setFormError("Nomor HP wali belum valid (contoh 0812-3456-7890).");
    setFormError("");
    if (editingId) {
      updateStudent(editingId, {
        name: form.name.trim(),
        classId: form.classId,
        dob: form.dob,
        photoUrl: form.photoUrl,
        guardian: {
          name: form.guardianName.trim(),
          relation: form.relation,
          phone: form.phone.trim(),
          tgHandle: form.tgHandle.trim() || "-",
          telegramLinked: Boolean(form.tgHandle.trim().startsWith("@")),
        },
      });
    } else {
      addStudent(form);
    }
    closeDialog();
  };

  return (
    <AppShell route="/siswa" navigate={navigate} title={t("studentsTitle")} subtitle={t("studentsSub")}>
      <section className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[180px] sm:min-w-[220px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" aria-hidden="true">
              <Icon name="search" size={15} />
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, kode QR, kelas, atau wali…"
              aria-label="Cari siswa"
              className="glass-input rounded-2xl pl-10 pr-4 py-2.5 t-300 w-full"
            />
          </div>
          <GlassSelect
            value={filterClass}
            onChange={setFilterClass}
            className="w-40"
            ariaLabel="Filter kelas"
            options={[{ value: "ALL", label: "Semua kelas" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <GlassSelect
            value={filterStatus}
            onChange={setFilterStatus}
            className="w-36"
            ariaLabel="Filter status"
            options={[{ value: "ALL", label: "Semua status" }, ...STATUSES.map((s) => ({ value: s, label: labelStatus(s) }))]}
          />
        </div>

        {canEdit && (
          <div className="flex flex-wrap gap-2 shrink-0">
            {["owner", "edura_admin", "admin"].includes(user.role) && (
              <button type="button" onClick={() => { setImportResult(null); setImportOpen(true); }} className="btn btn-ghost btn-sm">
                <Icon name="download" size={14} /> Import CSV
              </button>
            )}
            <button type="button" onClick={() => setShowAdd(true)} className="btn btn-primary shrink-0">
              <Icon name="plus" size={15} /> Tambah siswa
            </button>
          </div>
        )}
      </section>

      {hydrating ? (
        <SkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <div className="glass-card p-10 text-center space-y-2">
          <p className="t-400 font-extrabold">Tidak ada siswa yang cocok</p>
          <p className="t-300 text-[var(--text-muted)]">Ubah filter kelas/status, atau tambahkan siswa baru.</p>
          {canEdit && (
            <button type="button" onClick={() => setShowAdd(true)} className="btn btn-primary btn-sm">
              Tambah siswa
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paged.map((stu) => {
            const origIdx = students.findIndex((s) => s.id === stu.id);
            return (
              <article key={stu.id} className="glass-card p-5 flex flex-col items-center text-center">
                <div className="w-full flex items-center justify-between mb-3">
                  <span className="glass-tile t-200 font-bold px-3 py-1.5 rounded-full">Kelas {stu.classId}</span>
                  <span className={`badge ${stu.status === "aktif" ? "badge-ok" : "badge-muted"}`}>{labelStatus(stu.status)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => openProfile(stu)}
                  className="flex flex-col items-center cursor-pointer"
                  aria-label={`Lihat profil dan statistik ${stu.name}`}
                >
                  <div className="w-24 h-24 rounded-[24px] p-1 glass-tile mb-3">
                    <StudentPortrait index={origIdx} name={stu.name} photoUrl={stu.photoUrl} className="w-full h-full" />
                  </div>
                  <h3 className="t-500 font-extrabold tracking-tight leading-snug">{stu.name}</h3>
                </button>
                <p className="t-200 text-[var(--text-muted)] mt-1">
                  {stu.dob ? `Lahir ${stu.dob}` : "Tanggal lahir belum dicatat"}
                  {Number(stu.scoreAvg) > 0 ? ` · nilai rata-rata ${stu.scoreAvg}` : ""}
                </p>

                <div className="w-full glass-tile p-3 mt-3 text-left space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="t-300 font-bold truncate">
                      {stu.guardian.name} ({stu.guardian.relation})
                    </span>
                    <span className={`badge ${stu.guardian.telegramLinked ? "badge-ok" : "badge-warn"} shrink-0`}>
                      {stu.guardian.telegramLinked ? "Telegram" : "Belum tertaut"}
                    </span>
                  </div>
                  <div className="t-200 num text-[var(--text-muted)]">
                    {stu.guardian.phone} · {stu.guardian.tgHandle}
                  </div>
                </div>

                <div className="w-full flex items-center gap-2 mt-3">
                  <GlassSelect
                    value={stu.status}
                    onChange={(val) => updateStudentStatus(stu.id, val)}
                    className="flex-1 min-w-0"
                    ariaLabel={`Ubah status ${stu.name}`}
                    disabled={!canEdit}
                    options={STATUSES.map((s) => ({ value: s, label: labelStatus(s) }))}
                  />
                  <button
                    type="button"
                    onClick={() => navigate(`/kartu-qr?student=${stu.id}`)}
                    className="btn btn-primary btn-sm shrink-0"
                  >
                    Kartu QR
                  </button>
                </div>
                {canEdit && (
                  <div className="w-full flex items-center justify-center gap-2 mt-2">
                    <button type="button" onClick={() => openEdit(stu)} className="btn btn-ghost btn-sm">
                      <Icon name="edit" size={13} /> Edit
                    </button>
                    {confirmDelete === stu.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            deleteStudent(stu.id);
                            setConfirmDelete(null);
                          }}
                          className="btn btn-danger btn-sm"
                        >
                          Yakin hapus?
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="btn btn-ghost btn-sm">
                          Batal
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setConfirmDelete(stu.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus ${stu.name}`}>
                        <Icon name="trash" size={13} />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
        {pageCount > 1 && (
          <nav className="glass-card p-3 flex flex-wrap items-center justify-between gap-2" aria-label="Halaman daftar siswa">
            <span className="t-200 text-[var(--text-muted)]">
              Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(filtered.length, safePage * PAGE_SIZE)} dari {filtered.length} siswa
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="btn btn-ghost btn-sm">
                Sebelumnya
              </button>
              <span className="t-200 font-bold num">{safePage} / {pageCount}</span>
              <button type="button" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={safePage >= pageCount} className="btn btn-ghost btn-sm">
                Berikutnya
              </button>
            </div>
          </nav>
        )}
        </div>
      )}

      <Dialog open={showAdd} onClose={closeDialog} title={editingId ? "Edit data siswa" : "Tambah siswa baru"} description={editingId ? "Kode QR dan riwayat absensi tidak berubah." : "Data disimpan ke server dan QR acak langsung terbit."} width={480}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="flex items-center gap-4 glass-tile p-3">
            <StudentPortrait index={students.length} name="Baru" photoUrl={form.photoUrl} className="w-16 h-16 shrink-0" />
            <div className="t-300">
              <label htmlFor="siswa-photo" className="t-300 font-bold block mb-1.5">
                Foto siswa (opsional)
              </label>
              <input id="siswa-photo" type="file" accept="image/*" onChange={handlePhotoUpload} className="t-200 w-full" />
              {form.photoUrl && (
                <button type="button" onClick={() => setForm((f) => ({ ...f, photoUrl: "" }))} className="t-200 fg-danger cursor-pointer mt-1">
                  Hapus foto
                </button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="siswa-name" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Nama lengkap <span className="fg-danger">*</span>
            </label>
            <input id="siswa-name" type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-3 t-400" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <GlassSelect value={form.classId} onChange={(v) => setForm({ ...form, classId: v })} placeholder="Pilih kelas" ariaLabel="Kelas" options={classes.map((c) => ({ value: c.id, label: c.name }))} />
            <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} aria-label="Tanggal lahir" className="w-full glass-input rounded-2xl px-3.5 py-2 t-300" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input type="text" required placeholder="Nama wali murid" aria-label="Nama wali murid" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
            <GlassSelect value={form.relation} onChange={(v) => setForm({ ...form, relation: v })} ariaLabel="Hubungan" options={RELATIONS} />
          </div>

          <input type="text" required placeholder="No. HP wali (0812-xxxx-xxxx)" aria-label="Nomor HP wali" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300 num" />
          <input type="text" placeholder="Handle Telegram wali (opsional, @nama)" aria-label="Handle Telegram wali" value={form.tgHandle} onChange={(e) => setForm({ ...form, tgHandle: e.target.value })} className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />

          {formError && (
            <p role="alert" className="badge badge-danger">
              <Icon name="alert" size={12} /> {formError}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={closeDialog} className="btn btn-ghost flex-1">
              Batal
            </button>
            <button type="submit" className="btn btn-primary flex-1">
              {editingId ? "Simpan perubahan" : "Simpan & terbit QR"}
            </button>
          </div>
        </form>
      </Dialog>

      <Dialog open={importOpen} onClose={() => setImportOpen(false)} title="Import murid dari CSV / Excel" description="Satu murid satu baris — sama seperti perintah /murid Telegram." width={560}>
        <div className="space-y-3">
          <div className="glass-tile p-3.5 space-y-1.5">
            <p className="t-200 font-bold">Format baris (hanya Nama + Kelas wajib)</p>
            <p className="t-200 mono text-[var(--text-muted)] break-words">Nama | Kelas | Nama Wali | Hubungan | No HP | TTL</p>
            <p className="t-200 mono text-[var(--text-muted)] break-words">Aisyah Rahma | 6A | Bu Ratna | Ibu | 081234567890</p>
            <p className="t-100 text-[var(--text-muted)]">Boleh juga pisah dengan koma atau tab. Baris yang sudah ada (nama + kelas sama) dilewati.</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="csv-file" className="t-200 font-bold text-[var(--text-muted)] block">Muat dari fail .csv</label>
            <a href="/contoh-sekolah-720.csv" download className="btn btn-ghost btn-sm">
              <Icon name="download" size={13} /> Unduh contoh CSV (1 sekolah · 720 murid)
            </a>
          </div>
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv,text/plain"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const text = await file.text();
              setImportText(text.replace(/^\uFEFF/, ""));
              setImportResult(null);
            }}
            className="t-200 w-full"
          />
          <textarea
            id="import-text"
            rows={6}
            value={importText}
            onChange={(e) => { setImportText(e.target.value); setImportResult(null); }}
            placeholder={"Aisyah Rahma | 6A | Bu Ratna | Ibu | 081234567890\nBima Putra, 6A, Pak Ahmad"}
            aria-label="Senarai murid"
            className="w-full glass-input rounded-2xl p-3 t-200 mono"
          />
          <label className="glass-tile px-3 py-3 rounded-xl t-200 font-bold flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={importAccounts} onChange={(e) => setImportAccounts(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
            Terbitkan akun wali murid untuk setiap murid
          </label>
          {importResult && (
            <div className="glass-tile p-3.5 space-y-2" role="status">
              <p className="t-300 font-extrabold">{importResult.created.length} murid ditambahkan · {importResult.skipped.length} dilewati</p>
              {importResult.created.length > 0 && (
                <ul className="space-y-1 max-h-40 overflow-y-auto scroll-thin">
                  {importResult.created.map((c) => (
                    <li key={c.qrCode} className="t-200 mono break-all">
                      {c.name} ({c.classId}) · {c.qrCode}{c.email ? ` · ${c.email} · ${c.password}` : ""}
                    </li>
                  ))}
                </ul>
              )}
              {importResult.skipped.length > 0 && (
                <ul className="space-y-1 max-h-32 overflow-y-auto scroll-thin">
                  {importResult.skipped.map((x, i) => (
                    <li key={i} className="t-200 fg-warn">{x.line}: {x.reason}</li>
                  ))}
                </ul>
              )}
              <p className="t-100 text-[var(--text-muted)]">Salin kredensial sekarang — sandi disimpan sebagai hash.</p>
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setImportOpen(false)} className="btn btn-ghost flex-1">Tutup</button>
            <button
              type="button"
              disabled={importBusy || !importText.trim()}
              onClick={async () => {
                setImportBusy(true);
                const res = await settle(api.importStudents(importText, importAccounts));
                setImportBusy(false);
                if (res.ok && res.data?.ok) {
                  setImportResult(res.data);
                  toast(`${res.data.created.length} murid diimport.`, res.data.created.length ? "ok" : "warn");
                  refresh({ silent: true });
                } else toast(res.error?.message || "Import gagal", "danger");
              }}
              className="btn btn-primary flex-1"
            >
              {importBusy ? "Mengimport…" : `Import ${importText.trim() ? importText.trim().split(/\n/).filter(Boolean).length : 0} baris`}
            </button>
          </div>
        </div>
      </Dialog>

    </AppShell>
  );
}

function labelStatus(status) {
  return { aktif: "Aktif", lulus: "Lulus", pindah: "Pindah", keluar: "Keluar" }[status] || status;
}
